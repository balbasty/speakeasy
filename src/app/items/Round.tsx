import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { minutes } from '../lib/clock.ts';
import { around } from '../lib/paper.ts';
import type { Player } from '../lib/player.ts';
import { useGuard, useUnload } from '../lib/router.ts';
import { addPractice, prepOf, type Practice } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import type { Exam, Recording } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { useListener, type Ears } from '../screens/Listen.tsx';
import { LeaveQuestion } from '../screens/MockTalk.tsx';
import { Paragraphs } from '../screens/Sheets.tsx';
import { asSentence, Icon, Title, plural, upper, type IconName } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { Bank, Lists, Order, Sentence, Spots, Ticks, Write } from './Controls.tsx';
import { formOf, often, placeOf, type Form } from './forms.ts';
import { KINDS } from './kinds.ts';
import { askOf, bareWord, chosenIn, dictationOf, emptyIn, gapId, givenIn, isHeard, isMany, markOf, orderIn, pairsOf, sumIn, tapped, typedIn, wordsOf, type Answers, type Asked, type Heard, type Played, type WordState } from './mark.ts';
import { BOTH_MIX, HEARD_MIX, QUICK } from './names.ts';
import * as once from './once.ts';
import type { Once } from './once.ts';
import { FEWEST, MOST, answer, anew, away, back, begin, check, checkedIn, finish, next, offeredIn, pass, pointsIn, practiceOfRun, roundOf, stepOf, usesIn, type Filter, type Going, type Run } from './run.ts';
import type { SpokenTo } from './say.ts';
import type { ItemOf, Kind } from './types.ts';

/** Rounds of short items: one on the screen at a time, then what was right and why. The answers stay in the memory of this page. */

/** What to do, above an item. */
export const DO: Record<Played['kind'], string> = {
  'gap-list': 'Choose the word that fits each gap.',
  'gap-bank': 'Put a word into each gap. Some words are left over.',
  order: 'Put the parts in the right order.',
  'all-right': 'Choose all the right answers. A wrong answer takes a point away.',
  'one-right': 'Choose the best answer.',
  'hear-gaps': 'Write the missing words while you listen.',
  'hear-end': 'Listen, and choose the words that are missing at the end.',
  spot: 'A few words are not the same as in the recording. Tap them. A wrong tap takes a point away.',
  dictation: 'Listen, and write the sentence.',
  'hear-all': 'Listen, and choose all the right answers. A wrong answer takes a point away.',
  'hear-one': 'Listen, and choose the best answer.',
  'hear-summary': 'Listen, and choose the summary that is right in every point.',
};
const HOW: Record<Played['kind'], string[]> = {
  'gap-list': ['You read a short text with gaps. Under it, each gap has four words.', 'Often one small word beside the gap decides, such as “of” or “as”.', 'Each right word is one point.'],
  'gap-bank': ['You read a short text with gaps and a list of words. Tap a gap, then a word. Or tap only a word: it goes into the next empty gap.', 'Tap a gap with a word to take the word out.', 'Each right word is one point.'],
  order: ['The parts of a text are mixed up. Move them up or down with the buttons.', 'Look for words that point back, such as “this”, “they” or “then”.', 'Two parts that belong together, one right after the other, are one point.'],
  'all-right': ['You read a text and a question. More than one answer is right, and nobody tells you how many.', 'Each right answer is one point. Each wrong one takes a point away, but you never have less than 0. So do not guess.'],
  'one-right': ['You read a short text and a question. One answer is right, and it is one point.', 'A wrong answer takes nothing away. So always choose one.'],
  'hear-gaps': ['You get a few seconds for the text. Then somebody reads it aloud, once.', 'Write the missing words while you listen, or afterwards.', 'Each right word is one point. A wrong letter makes a word wrong.'],
  'hear-end': ['You hear somebody talk, once. A tone stands in place of the last words.', 'Choose the words that fit there. The rest of the talk tells you which.', 'The right answer is one point, and a wrong one takes nothing away. So always choose one.'],
  spot: ['You get a few seconds for the text. Then you hear it, once, and a few words are different.', 'Tap each word that is not the same as in the recording. A second tap takes it back.', 'Each right tap is one point. Each wrong one takes a point away, but you never have less than 0. So do not guess.'],
  'hear-all': ['You get a few seconds for the question. Then you hear somebody talk, once.', 'More than one answer is right, and nobody tells you how many. Choose while you listen, or afterwards.', 'Each right answer is one point. Each wrong one takes a point away, but you never have less than 0. So do not guess.'],
  'hear-one': ['You get a few seconds for the question. Then you hear somebody talk, once.', 'One answer is right, and it is one point. A wrong answer takes nothing away. So always choose one.'],
  'hear-summary': ['You get a few seconds to look at four summaries. Then you hear somebody talk, once.', 'Three summaries say something that is not so. Listen for what differs between them.', 'The right one is one point. A wrong one takes nothing away. So always choose one.'],
  dictation: ['You hear one sentence, once. Write it while you listen, or afterwards.', 'Each word in its right place is one point. A wrong letter makes a word wrong.', 'A word too many takes nothing away. Capital letters and full stops do not matter.'],
};
const COMES_BACK = 'A mistake comes back once, at the end of the round. That time it does not count.', NUMBERS = [FEWEST, 5, MOST] as const;

export function ItemRounds({ exam, of }: { exam: Exam; of: Kind | Filter }) {
  const form = formOf(exam), kind = offeredIn(exam).find(k => k === of) ?? null, mix = of === 'sound' ? HEARD_MIX : of === 'no-speaking' ? BOTH_MIX : QUICK, name = kind ? KINDS[kind].name : mix.name, sound = kind ? !!KINDS[kind].needs.sound : of !== 'no-sound', [n, setN] = useState<number>(5), [run, setRun] = useState<Run | null>(null), [ready, setReady] = useState<Going | null>(null), count = useRef(0), hearing = useListener(exam);
  const start = () => { const r = roundOf(exam, of, n, usesIn(prepOf(store.state, exam.id).practices)); count.current++; hearing.player.stop(); hearing.player.open(); setRun(r); setReady(r.steps.some(s => isHeard(s.item)) ? null : begin(r, Date.now())); };
  if (run && !ready) return <Getting key={count.current} title={name} player={hearing.player} ids={soundsIn(run)} alone={run.steps.every(s => isHeard(s.item))} onReady={here => { const r = here ? { ...run, steps: run.steps.filter(({ item }) => !isHeard(item) || here.has(item.recording.id)) } : run; setReady(begin(r, Date.now())); }} onExit={() => setRun(null)} />;
  if (ready) return <Round key={count.current} exam={exam} title={name} mixed={!kind} first={ready} hearing={hearing} onAgain={start} />;
  const info = kind && placeOf(form, kind);
  return <Frame page="practise">
    <Title sub={kind ? undefined : mix.short} art={<Spot part={kind ?? 'mix'} />}>{name}</Title>
    <section class="card"><h2>How it works</h2><ol class="how">{(kind ? HOW[kind] : ['You see one exercise at a time. Check it, and the app shows what is right, and why.', 'Each exercise gives points, as in the test.', ...(sound ? ['You hear each recording once. After the check you can listen again.'] : [])]).map(x => <li key={x}>{x}</li>)}<li>{COMES_BACK}</li></ol>
      {info && <p class="soft">In the test this is “{info.official}”. It comes {often(info, 'or')}.</p>}</section>
    <section class="card start"><h2>Ready?</h2><div class="how-many"><p id="how-many">How many exercises?</p><div class="seg" role="group" aria-labelledby="how-many">{NUMBERS.map(x => <button key={x} type="button" aria-pressed={x === n} onClick={() => setN(x)}>{x}</button>)}</div></div>
      <p class="row"><button type="button" class="btn main" onClick={start}>Start</button></p>
      <p class="soft">{sound ? 'You need sound: headphones are best.' : 'There is no clock.'} Your points are saved from the third exercise on, and your answers are not.</p></section>
  </Frame>;
}

/** What was not done yet, as a question before the check. */
export const emptyWords = (i: Played, n: number): string => (i.kind === 'dictation' ? 'You have not written anything.' : i.kind === 'spot' ? 'You have not chosen any words.' : 'gaps' in i ? `${n} ${n === 1 ? 'gap is' : 'gaps are'} empty.` : i.kind === 'order' ? 'You have not moved anything.' : 'You have not chosen anything.');

const soundsIn = (r: Run): string[] => r.steps.flatMap(({ item }) => (isHeard(item) ? [item.recording.id] : []));
/** The sounds come before the exercises, so that nobody waits in the middle of one. `onReady`: with those that are here, if somebody goes on without the others. `alone`: nothing is left without them. */
export function Getting({ title, ids, alone = false, player, onReady, onExit }: { title: string; ids: readonly string[]; alone?: boolean; player: Player; onReady: (here?: ReadonlySet<string>) => void; onExit: () => void }) {
  const [tried, setTried] = useState(0), [lost, setLost] = useState<number | null>(null), live = useRef(true);
  const get = () => { setTried(0); setLost(null); void player.load(ids, n => { if (live.current) setTried(n); }).then(n => { if (!live.current) return; if (n) setLost(n); else onReady(); }); };
  useEffect(() => { get(); return () => { live.current = false; }; }, []);
  const rest = async () => { const here = new Set(await player.have(ids)); if (live.current) onReady(here); }, some = lost !== null && (lost < ids.length || !alone);
  return <Session title={title} onLeave={onExit} scrollKey="get" actions={lost === null ? null : <><button type="button" class="btn main" onClick={() => { player.open(); get(); }}>Try again</button>{some && <button type="button" class="btn" onClick={() => { player.open(); void rest(); }}>Go on without {lost === 1 ? 'it' : 'them'}</button>}</>}>
    {lost === null ? <><Title>{ids.length > 1 ? 'Getting the sounds ready' : 'Getting the sound ready'}</Title><p role="status">{tried} of {ids.length}</p><progress value={tried} max={ids.length} aria-label="Sounds" /></>
      : <><Title>{lost === ids.length ? (lost > 1 ? 'The sounds are not here' : 'The sound is not here') : `${plural(lost, 'sound')} ${lost === 1 ? 'is' : 'are'} missing`}</Title><p role="alert">Check your connection, and try again.</p></>}
  </Session>;
}

export type Hearing = ReturnType<typeof useListener>;
function Round({ exam, title, mixed, first, hearing, onAgain }: { exam: Exam; title: string; mixed: boolean; first: Going; hearing: Hearing; onAgain: () => void }) {
  const [g, set] = useState(first), [sure, setSure] = useState(false), [leaving, setLeaving] = useState(false), saved = useRef<Practice | null>(null), top = useRef<HTMLHeadingElement>(null);
  const step = stepOf(g), done = checkedIn(g).length, begun = !!step && g.stage === 'do' && !step.again && emptyIn(step.item, g.answers) < emptyIn(step.item, {}), few = done > 0 && done < FEWEST, risk = g.stage !== 'end' && (begun || few);
  const way = useGuard(risk, 'practise'); useUnload(risk);
  // Each new thing on the screen takes the focus, so that a keyboard and a screen reader begin at its top.
  useLayoutEffect(() => { top.current?.focus({ preventScroll: true }); }, [g.at, g.stage]);
  useEffect(() => { const seen = () => set(x => (document.hidden ? away(x, Date.now()) : back(x, Date.now()))); document.addEventListener('visibilitychange', seen); return () => document.removeEventListener('visibilitychange', seen); }, []);
  const change = (more: Answers) => { setSure(false); set(x => answer(x, more)); };
  if (!step) return <Ending g={g} score={formOf(exam).score} title={title} mixed={mixed} onAgain={onAgain} onExit={way.exit} />;
  const { item, again } = step, mark = g.marks[item.id], counted = g.run.steps.filter(s => !s.again).length, later = g.run.steps.length - counted, empty = emptyIn(item, g.answers), upNext = g.run.steps[g.at + 1], last = g.stage === 'why' && !again && !!upNext?.again;
  const look = () => {
    if (empty && !sure) return setSure(true);
    const now = check(g, Date.now()); setSure(false); set(now);
    const p = again ? null : practiceOfRun(now, saved.current); if (p) { saved.current = p; store.update(s => addPractice(s, exam.id, p)); }
  };
  const { player } = hearing, go = () => { player.stop(); player.open(); set(x => next(x, Date.now())); }, leave = () => (risk ? setLeaving(true) : way.exit());
  const count = <p class="timer">{again ? 'Again' : `${g.at + 1} of ${counted}`}</p>, asking = <p class="ask-first" role="status">{sure && `${emptyWords(item, empty)} Check anyway?`}</p>, leaves = (leaving || way.asked) && <LeaveQuestion title="Leave this round?" way={{ ...way, stay: () => { setLeaving(false); way.stay(); } }}>{few ? 'Points are saved from the third exercise on. If you leave now, nothing of this round is kept.' : done ? 'The points so far are saved. Your answer here is not checked yet, and it will be lost.' : 'Your answer is not checked yet, and it will be lost.'}</LeaveQuestion>;
  if (g.stage === 'do' && isHeard(item)) return <><Hear key={g.at} form={formOf(exam)} item={item} title={title} aside={count} top={top} asking={asking} sure={sure} hearing={hearing} onLeave={leave} onCheck={look} onAnew={() => { setSure(false); set(anew); }} onPass={() => { player.stop(); setSure(false); set(x => pass(x, Date.now())); }}><Control item={item} answers={g.answers} onAnswer={change} /></Hear>{leaves}</>;
  const actions = g.stage === 'do' ? <>{asking}<button type="button" class="btn main" onClick={look}>{sure ? 'Check anyway' : 'Check'}</button></>
    : last ? <><button type="button" class="btn main" onClick={go}>Repeat {plural(later, 'mistake')}</button><button type="button" class="btn" onClick={() => { player.stop(); set(finish); }}>End the round</button></>
    : <button type="button" class="btn main" onClick={go}>{upNext ? 'Next' : 'End the round'}</button>;
  return <><Session title={title} onLeave={leave} aside={count} actions={actions} scrollKey={`${g.at} ${g.stage}`}>
    {g.stage === 'do' ? <div key={g.at}><header class="item-head"><h1 ref={top} tabIndex={-1}>{item.title}</h1><p>{DO[item.kind]}</p></header><Control item={item} answers={g.answers} onAnswer={change} /></div>
      : <Why key={`why ${g.at}`} item={item} answers={g.answers} top={top} again={!!again} back={!again && !!mark && mark.points < mark.of} hearing={hearing} />}
  </Session>{leaves}</>;
}

/* ---------- Something heard once ---------- */
/** Lets the player follow the state in once.ts. Nothing else starts or stops the sound here, and what comes too late finds another state or another turn. `onCut`: this is the test, where nothing is heard again and nothing waits, and this hears of a sound that was cut. */
export function useOnce(form: Form, item: Heard | ItemOf<'sum-heard'> | SpokenTo, { player, on }: { player: Player; on: Ears }, onCut?: () => void) {
  const secs = item.look ?? placeOf(form, item.kind).look ?? 0, [o, set] = useState(() => once.look(secs * 1000, Date.now())), ref = useRef(o), [now, setNow] = useState(Date.now);
  const act = (f: (o: Once, now: number) => Once): boolean => { const t = Date.now(), was = ref.current, is = ref.current = f(was, t); set(is); setNow(t); return is !== was; };
  /** Called by the timer, or by the tap itself: a browser that wants a tap must see it. */
  const play = () => { if (!act(once.ask)) return; const { turn } = ref.current; void player.play(item.recording.id).then(() => act(x => once.ended(x, turn))); };
  const heard = (f: (o: Once) => Once) => { const was = ref.current; if (!act(f)) return false; if (was.is === 'playing' && ref.current.is === 'over') onCut?.(); return true; };
  const stopped = () => { if (onCut ? heard(once.lost) : act(once.cut)) player.stop(); }, seen = () => { if (onCut) return; if (!document.hidden) act(once.back); else { const was = ref.current; act(once.away); if (was.is === 'start' || was.is === 'playing') player.stop(); } };
  useLayoutEffect(() => {
    on.current = { sound: s => { if (onCut) heard(x => once.saidOnce(x, s)); else act(x => once.said(x, s)); }, cut: stopped }; if (document.hidden) seen(); document.addEventListener('visibilitychange', seen); const awake = stayAwake();
    return () => { document.removeEventListener('visibilitychange', seen); on.current = null; awake(); player.stop(); };
  }, []);
  useEffect(() => { if (o.is !== 'look') return; const timer = setInterval(() => { if (once.isDue(ref.current, Date.now())) play(); else setNow(Date.now()); }, 200); return () => clearInterval(timer); }, [o.is]);
  useEffect(() => { if (o.is !== 'start') return; let was = Date.now(); const timer = setInterval(() => { const t = Date.now(), ms = t - was; was = t; if (document.hidden || ms > 1500 /* the device was asleep */) return; act(x => once.waits(x, ms)); if (ref.current.is === 'blocked') player.stop(); }, 500); return () => clearInterval(timer); }, [o.is]);
  return { o, left: once.lookLeft(o, now), play, again: () => act(once.again) };
}
/** A keyboard on the screen covers the page in some browsers, and does not make it smaller. So the page takes only the part that can be seen, and its button stays above the keys. Not when somebody has made the page larger with two fingers. */
export function useSeen() {
  useEffect(() => {
    const v = window.visualViewport, { style } = document.documentElement; if (!v) return;
    const fit = () => { const keys = v.scale < 1.05 && innerHeight - v.height > 100; for (const [name, px] of [['--seen', v.height], ['--seen-top', v.offsetTop]] as const) if (keys) style.setProperty(name, `${Math.round(px)}px`); else style.removeProperty(name); };
    fit(); v.addEventListener('resize', fit); v.addEventListener('scroll', fit);
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); style.removeProperty('--seen'); style.removeProperty('--seen-top'); };
  }, []);
}
const NOW: Record<Once['is'], [IconName, string]> = { look: ['clock', 'Time to look'], start: ['clock', 'Getting the sound'], playing: ['play', 'You hear this once'], over: ['tick', 'The recording is over'], blocked: ['info', 'No sound yet'], missing: ['info', 'No sound'], cut: ['info', 'Interrupted'] };
/** What the sound is doing. `soon`: what is said while there is time to look. */
export const Bar = ({ o, left, soon }: { o: Once; left: number | null; soon?: string | false }) => <div class={`soundbar once ${o.is}`}><Icon name={NOW[o.is][0]} size={22} /><p><b>{soon && o.is === 'look' ? soon : NOW[o.is][1]}</b>{left !== null && <span class="count"> {minutes(left)}</span>}</p></div>;
function Hear({ form, item, title, aside, top, asking, sure, hearing, onLeave, onCheck, onAnew, onPass, children }: { form: Form; item: Heard; title: string; aside: ComponentChildren; top: { current: HTMLHeadingElement | null }; asking: ComponentChildren; sure: boolean; hearing: Hearing; onLeave: () => void; onCheck: () => void; onAnew: () => void; onPass: () => void; children: ComponentChildren }) {
  const { o, left, play, again } = useOnce(form, item, hearing), secs = item.look ?? placeOf(form, item.kind).look ?? 0, sentence = item.kind === 'dictation'; useSeen();
  const soon = () => { play(); if (sentence) document.getElementById('sentence')?.focus(); };
  // One button, so that the focus stays on it when it changes. While the sound plays there is nothing to press.
  const main = o.is === 'look' ? <button key="main" type="button" class="btn main" onClick={soon}>Play it now</button> : o.is === 'cut' ? <button key="main" type="button" class="btn main" onClick={() => { hearing.player.open(); onAnew(); again(); }}>Start this exercise again</button>
    : o.is === 'blocked' || o.is === 'missing' ? <button key="main" type="button" class="btn main" onClick={play}>Play the sound</button> : <button key="main" type="button" class="btn main" aria-disabled={o.is !== 'over'} onClick={() => { if (o.is === 'over') onCheck(); }}>{sure ? 'Check anyway' : 'Check'}</button>;
  return <Session title={title} onLeave={onLeave} aside={aside} scrollKey="hear" actions={<>{o.is === 'over' && asking}{main}{o.is === 'missing' && <button type="button" class="btn quiet" onClick={onPass}>Go on without it</button>}</>}>
    <Bar o={o} left={left} soon={sentence && 'The sentence starts in'} />
    <header class="item-head"><h1 ref={top} tabIndex={-1}>{item.title}</h1><p>{DO[item.kind]}</p></header>
    {o.is === 'blocked' ? <p class="msg" role="alert"><Icon name="info" size={20} /> <span>Your browser wants a tap before it plays a sound.</span></p> : o.is === 'missing' ? <p class="msg" role="alert"><Icon name="info" size={20} /> <span>This sound is not here. Check your connection. If you go on without it, this exercise is not counted.</span></p>
      : o.is === 'cut' && <p class="msg" role="alert"><Icon name="info" size={20} /> <span>The sound was interrupted. Start this exercise again: it still counts once.</span></p>}
    {children}
    <p class="sr" role="status">{o.is === 'look' ? `The sound starts in ${secs} seconds.` : o.is === 'over' ? 'The recording is over.' : ''}</p>
  </Session>;
}
/** “Woman”, or “First woman” where there are two. */
const nameIn = ({ speakers }: Recording, by: number): string => { const { sex } = speakers[by]!, same = speakers.flatMap((s, i) => (s.sex === sex ? [i] : [])), who = sex === 'f' ? 'woman' : 'man'; return same.length > 1 ? `${['First', 'Second', 'Third'][same.indexOf(by)]} ${who}` : upper(who); };
/** The sound as often as somebody likes, and its words, if they do not stand on the page already. `marks`: the words that decide. */
export function Replay({ of: r, marks = [], tone = false, words = true, hearing: { player, sound } }: { of: Recording; marks?: readonly string[]; tone?: boolean; words?: boolean; hearing: Hearing }) {
  const on = sound === 'playing' || sound === 'loading', many = r.speakers.length > 1;
  const said = (t: string): ComponentChildren => { let from = 0; const out: ComponentChildren[] = []; for (const [at, m] of marks.flatMap(m => (t.includes(m) ? [[t.indexOf(m), m] as const] : [])).sort((a, b) => a[0] - b[0])) if (at >= from) { out.push(t.slice(from, at), <mark>{m}</mark>); from = at + m.length; } return <>{out}{t.slice(from)}</>; };
  return <section class="card"><h2>Listen again</h2><p class="row"><button type="button" class="btn" onClick={() => { if (on) player.stop(); else void player.play(r.id); }}><Icon name={on ? 'close' : 'play'} size={20} /> {on ? 'Stop' : 'Play'}</button></p>{sound === 'missing' && <p role="alert">This sound is not here. Check your connection, and try again.</p>}{sound === 'blocked' && <p role="alert">Your browser did not play it. Tap again.</p>}
    {words && <details><summary>Read what was said</summary><div class="transcript">{r.turns.map((t, i) => <p key={i}>{many && <b>{nameIn(r, t.by)}: </b>}{said(t.text)}{tone && i === r.turns.length - 1 && ' …'}</p>)}</div></details>}</section>;
}

export function Control({ item, ...rest }: { item: Played; answers: Answers; onAnswer: (more: Answers) => void }) {
  return item.kind === 'order' ? <Order item={item} {...rest} /> : item.kind === 'gap-bank' ? <Bank item={item} {...rest} /> : item.kind === 'gap-list' ? <Lists item={item} {...rest} /> : item.kind === 'hear-gaps' ? <Write item={item} {...rest} /> : item.kind === 'spot' ? <Spots item={item} {...rest} /> : item.kind === 'dictation' ? <Sentence item={item} {...rest} /> : <Ticks item={item} {...rest} />;
}

/* ---------- Afterwards ---------- */
/** Right or wrong in words and with a sign. Why something is wrong is there at once, and the rest is folded. */
const Line = ({ right, head, says, children, more }: { right: boolean; head: ComponentChildren; says: ComponentChildren; children?: ComponentChildren; more?: ComponentChildren }) => <li class={right ? 'right' : 'wrong'}><p>{head}</p><p class="msg"><Icon name={right ? 'tick' : 'close'} size={20} /> <span>{says}</span></p>{right && !children && !more ? null : right ? <details><summary>Why</summary>{children}{more}</details> : <>{children}{more}</>}</li>;
export function Why({ item, answers, top, again = false, back = false, hearing }: { item: Played; answers: Answers; top: { current: HTMLHeadingElement | null }; again?: boolean; back?: boolean; hearing: Hearing }) {
  const m = markOf(item, answers);
  return <><header class="item-head"><h1 ref={top} tabIndex={-1}>{m.points === m.of ? 'All right' : m.points ? 'Partly right' : 'Not right'}</h1><p><b>{asSentence(item.title)}</b> {sumIn(m, !!KINDS[item.kind].minus)} {m.of === 1 ? 'point' : 'points'}{again ? ', not counted this time' : ''}.{back && ' This one comes back at the end of the round.'}</p></header>
    {item.kind === 'order' ? <Pairs item={item} answers={answers} /> : item.kind === 'gap-list' || item.kind === 'gap-bank' ? <Gaps item={item} answers={answers} /> : item.kind === 'hear-gaps' ? <Written item={item} answers={answers} /> : item.kind === 'spot' ? <Spotted item={item} answers={answers} /> : item.kind === 'dictation' ? <Dictated item={item} answers={answers} /> : <Chosen item={item} answers={answers} />}
    {isHeard(item) && <Replay of={item.recording} hearing={hearing} words={item.kind !== 'dictation' && item.kind !== 'spot'} tone={item.kind === 'hear-end'} marks={item.kind === 'hear-gaps' ? item.gaps.map(g => g.answer) : 'options' in item ? item.options.flatMap(o => o.proof ?? []) : []} />}</>;
}
/** Each answer that could be chosen: whether it is right, whether it was chosen, and why. */
function Chosen({ item, answers }: { item: Asked; answers: Answers }) {
  const chosen = chosenIn(item, answers);
  return <><section class="card"><h2>{askOf(item)}</h2><ol class="results">{item.options.map((o, k) => { const mine = chosen[k]!, yes = !!o.correct; return <Line key={k} right={mine === yes} head={o.text} says={yes ? (mine ? <><b>Right.</b> You chose it.</> : <><b>This is {isMany(item) ? 'a' : 'the'} right answer.</b> You did not choose it.</>) : mine ? <><b>Not right.</b> You chose it.</> : 'Not right, and you did not choose it.'}><p>{o.why}</p>{o.proof && <p>{'text' in item ? 'The text' : 'The recording'}: “{o.proof}”</p>}</Line>; })}</ol></section>
    {'text' in item && <section class="card flat"><details><summary>Read the text again</summary><Paragraphs text={item.text} /></details></section>}</>;
}
function Gaps({ item, answers }: { item: ItemOf<'gap-list' | 'gap-bank'>; answers: Answers }) {
  return <><section class="card flat"><h2 class="sr">Your answers</h2><ol class="results">{item.gaps.map((gap, k) => {
    const mine = answers[gapId(item, k + 1)] ?? '', right = mine === gap.answer, not = 'not' in gap ? gap.not : null, others = not ? Object.entries(not).filter(([w]) => right || w !== mine) : [];
    const against = mine && !right ? not?.[mine] ?? (item.kind === 'gap-bank' ? item.spares.find(s => s.word === mine)?.why : undefined) : undefined;
    return <Line key={k} right={right} head={<><b>{k + 1}.</b> {around(item.text, k + 1).join('…').replace('….', '…')}</>} says={right ? <><b>Right.</b> “{mine}”</> : <><b>{mine ? 'Not right.' : 'No answer.'}</b> {mine && <>You: “{mine}”. </>}Answer: <b>“{gap.answer}”</b>.</>}
      more={others.length > 0 && (right ? <Others of={others} /> : <details><summary>The other words</summary><Others of={others} /></details>)}>{against && <p>“{mine}”: {against}</p>}<p>{against && `“${gap.answer}”: `}{gap.why}</p></Line>; })}</ol>
    {item.kind === 'gap-bank' && <details><summary>The words that are left over</summary><Others of={item.spares.map(s => [s.word, s.why])} /></details>}</section>
    <section class="card flat"><details><summary>Read the whole text</summary><Paragraphs text={item.text} put={n => <b key={n} class="put">{item.gaps[n - 1]!.answer}</b>} /></details></section></>;
}
const Others = ({ of }: { of: [string, string][] }) => <ul class="bullets">{of.map(([w, why]) => <li key={w}>“{w}”: {why}</li>)}</ul>;

/** Typed words. The words of the recording are the reason, and they are below. */
function Written({ item, answers }: { item: ItemOf<'hear-gaps'>; answers: Answers }) {
  const given = givenIn(item, answers), is = typedIn(item, answers);
  return <section class="card flat"><h2 class="sr">Your answers</h2><ol class="results">{item.gaps.map((g, k) => { const mine = given[k]!.trim(), right = is[k] === 'right', others = [g.answer, ...(g.accept ?? [])].filter(w => w !== g.answer).map(w => `“${w}”`).join(', ');
    return <li key={k} class={right ? 'right' : 'wrong'}><p><b>{k + 1}.</b> {around(item.text, k + 1).join('…').replace('….', '…')}</p><p class="msg"><Icon name={right ? 'tick' : 'close'} size={20} /> <span>{right ? <><b>Right.</b> “{mine}”</> : <><b>{is[k] === 'almost' ? 'Nearly, but the spelling is wrong.' : mine ? 'Not right.' : 'No answer.'}</b> {mine && <>You: “{mine}”. </>}Answer: <b>“{g.answer}”</b>.</>}{others && ` Also right: ${others}.`}</span></p></li>; })}</ol></section>;
}
/** Every word that was changed, found or not, and then those that were tapped and were right. */
function Spotted({ item, answers }: { item: ItemOf<'spot'>; answers: Answers }) {
  const mine = tapped(item, answers), words = wordsOf(item.text), wrong = new Map(item.wrong.map(w => [w.at, w.said])), extra = mine.filter(k => !wrong.has(k));
  return <><section class="card"><h2>The wrong words</h2><ol class="results">{item.wrong.map(w => <Line key={w.at} right={mine.includes(w.at)} head={<>The text: <b>“{bareWord(words[w.at]!)}”</b>. The recording: <b>“{w.said}”</b>.</>} says={mine.includes(w.at) ? 'You found it.' : 'You did not find it.'} />)}</ol>
    {extra.length > 0 && <><h3>These words were right</h3><p class="msg bad"><Icon name="close" size={20} /> <span>You tapped {extra.map(k => `“${bareWord(words[k]!)}”`).join(', ')}. {extra.length === 1 ? 'It takes a point away.' : 'Each one takes a point away.'}</span></p></>}</section>
    <section class="card flat"><details><summary>Read what was said</summary><p>The words of the page that were wrong are crossed out.</p><p class="lines">{words.map((w, k) => <Fragment key={k}>{wrong.has(k) ? <><s>{w}</s> <b>{wrong.get(k)}</b></> : w} </Fragment>)}</p></details></section></>;
}
const STATE: Record<WordState, string> = { right: 'right', moved: 'in another place', spelling: 'nearly', missing: 'missing' };
/** Each word of the sentence, with a sign and a word for what became of it. */
function Dictated({ item, answers }: { item: ItemOf<'dictation'>; answers: Answers }) {
  const { words, extra } = dictationOf(item.text, answers[item.id] ?? '', item.accept);
  return <section class="card"><h2>The sentence</h2><p class="heard-sentence">{item.text}</p><ol class="wordlist" aria-label="Word by word">{words.map((w, k) => <li key={k} class={w.state}><b>{w.word}</b><small>{w.state === 'right' ? <><Icon name="tick" size={16} /><span class="sr">right</span></> : <>{STATE[w.state]}{w.typed && `: “${w.typed}”`}</>}</small></li>)}</ol>
    {extra.length > 0 && <p>Not in the sentence: {extra.map(w => `“${w}”`).join(', ')}. Extra words take nothing away.</p>}
    {words.some(w => w.state === 'moved') && <p class="soft">We do not know if the test counts a word in the wrong place. We count it as wrong.</p>}</section>;
}
/** The order of the learner, with the pairs that stand together. If something is wrong, the right order follows, and each pair that was missed has its reason. */
function Pairs({ item, answers }: { item: ItemOf<'order'>; answers: Answers }) {
  const shown = orderIn(item, answers), { pairs } = pairsOf(shown), whole = pairs.every(Boolean), stood = new Set(shown.slice(1).flatMap((p, i) => (pairs[i] ? [p] : [])));
  const right = <ol class="order">{item.parts.map((text, i) => <li key={i}><p>{text}</p>{i > 0 && (whole || !stood.has(i)) && <p class="because">{item.links[i - 1]}</p>}</li>)}</ol>;
  return whole ? right : <><h2>Your order</h2><ol class="order">{shown.map((p, i) => <li key={p}><p>{item.parts[p]}</p>{pairs[i] && <p class="join">Right pair with the next part</p>}</li>)}</ol><h2>The right order</h2>{right}</>;
}

function Ending({ g, score, title, mixed, onAgain, onExit }: { g: Going; score: string; title: string; mixed: boolean; onAgain: () => void; onExit: () => void }) {
  const items = checkedIn(g), marks = items.map(i => g.marks[i.id]!), [points, of] = pointsIn(marks);
  return <Session title={title} back="Practise" onLeave={onExit} scrollKey="end" actions={<><button type="button" class="btn main" onClick={onAgain}>Another round</button><BackButton to="Practise" onClick={onExit} /></>}>
    <Title sub={items.length ? <><b>{points} of {of} points</b> in {plural(items.length, 'exercise')}.</> : 'Nothing was counted.'}>End of the round</Title>
    {items.length > 0 && <section class="card"><h2>Your exercises</h2><ol class="results">{items.map((i, k) => { const m = marks[k]!; return <li key={i.id} class={m.points === m.of ? 'right' : 'wrong'}><p><b>{i.title}</b></p><p class="msg"><Icon name={m.points === m.of ? 'tick' : 'close'} size={20} /> <span>{sumIn(m, !!KINDS[i.kind].minus)} {m.of === 1 ? 'point' : 'points'}{mixed && `. ${KINDS[i.kind].name}`}</span></p></li>; })}</ol></section>}
    <p class="soft">These points are only for this round. They are not {score}, and they do not say if you will pass.</p>
  </Session>;
}
