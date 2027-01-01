import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { inWords, minutes } from '../lib/clock.ts';
import { useOffline } from '../lib/offline.ts';
import { wordCount } from '../lib/paper.ts';
import { go as goTo, useGuard, useUnload } from '../lib/router.ts';
import { addPractice, mark, prepOf } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { recordingsIn, type Exam } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { inHours } from '../lib/whole.ts';
import { useListener } from '../screens/Listen.tsx';
import { LeaveQuestion } from '../screens/MockTalk.tsx';
import { CUT } from '../screens/Talk.tsx';
import { Dialog, Icon, Title, plural } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { EASY, easyMock } from './easy.ts';
import { formOf, often, type Form } from './forms.ts';
import { KINDS } from './kinds.ts';
import { emptyIn, isHeard, isPlayed, markOf, sumIn, type Answers, type Heard, type Played } from './mark.ts';
import { frontOf, isWhole, mockNameOf, sectionName, type Mock } from './names.ts';
import { Bar, Control, DO, Getting, Why, emptyWords, useOnce, useSeen, type Hearing } from './Round.tsx';
import { usesIn } from './run.ts';
import { hasSound, isSpoken } from './say.ts';
import * as sit from './sit.ts';
import type { Got, Sit } from './sit.ts';
import { Heard as HeardFirst, Says, Speak, type Said } from './Speak.tsx';
import { AskMic, Compare, useMic } from './Speaking.tsx';
import { StoryBack, StoryOnce, type Given } from './Story.tsx';
import type { Story } from './story.ts';
import { isWritten } from './text.ts';
import type { Item, SectionId } from './types.ts';
import { Desk, Heard as TalkFirst, WrittenBack, type Handed } from './Writing.tsx';

/**
 * A section of the test, or all three, with the clocks of the test: one exercise after the other, only forwards, and nothing is marked before the end. How far somebody got is in sit.ts. Here is what the page shows,
 * and what stays in its memory: answers, texts and recordings. Only numbers are saved, and a note in this tab so that a reload costs one exercise.
 */
const TICK = 500, NOTE = 15_000; // milliseconds: how often the page looks at the clock, and writes it down
const ofItem = (s: Sit) => sit.sectionOfItem(s.form, s.items[Math.min(s.at, s.items.length - 1)]!);
/** Whether the section that is next, or going on, has something to say. */
const speaks = (s: Sit, from = s.at) => s.items.slice(from).some(isSpoken);
const soundsOf = (items: readonly Item[]) => items.flatMap(i => recordingsIn(i).map(r => r.id));
const secsOf = (told: readonly Given[]) => told.reduce((n, g) => n + g.secs, 0), NEW = (i: Story) => i.asks.map(() => null);
/** What is only on the page, and is gone with it. */
const mineIn = (form: Form) => (form.tests.includes('writing') ? 'answers, texts and recordings' : 'recordings');
/** What stays on this page, by the id of the exercise. */
interface Kept { said: Record<string, Said>; stories: Record<string, readonly Given[]>; had: Record<string, readonly (boolean | null)[]>; texts: Record<string, Handed>; shown: string[] }

export function ItemTest({ exam, of }: { exam: Exam; of: Mock }) {
  const form = formOf(exam), named = (id: SectionId) => sectionName(exam, id), low = (id: SectionId) => named(id).toLowerCase(), name = mockNameOf(exam, of), hearing = useListener(exam), { hands, quiet, ask } = useMic(), mic = useRef(true), practices = () => prepOf(store.state, exam.id).practices;
  /** A note of another section, or of all of them, is not for this page. */
  const [noted] = useState(() => sit.readRun(exam, Date.now())), mine = noted && (of === 'all' ? noted.mode === 'test' : noted.mode === 'section' && ofItem(noted) === of) ? noted : null;
  const [s, setS] = useState(mine), ref = useRef(s), [stage, setStage] = useState<'before' | 'again' | 'mic' | 'sounds' | 'run'>(mine ? 'again' : 'before'), [problem, setProblem] = useState(''), next = useRef<Sit | null>(null), loaded = useRef(false), wrote = useRef(0);
  const [answers, setAnswers] = useState<Answers>({}), given = useRef(answers), [kept, setKept] = useState<Kept>({ said: {}, stories: {}, had: {}, texts: {}, shown: [] }), [late, setLate] = useState<SectionId[]>([]), [look, setLook] = useState<string | null>(null), [ending, setEnding] = useState<'end' | 'leave' | null>(null), broke = useRef(false), [now, setNow] = useState(Date.now);
  const marked = form.tests.includes('reading'); // where nothing is read, somebody only speaks, and nothing gives points
  const item = s && stage === 'run' ? sit.itemOf(s) : null, going = stage === 'run' && (s?.is === 'item' || s?.is === 'held'), risk = stage === 'run' && (going || kept.shown.length > 0), way = useGuard(risk, 'practise'), { player } = hearing; useUnload(risk);

  const write = () => { const x = ref.current; if (!x || x.is === 'over') return; wrote.current = Date.now(); sit.writeRun(sit.noteOf(x, exam.id, wrote.current)); };
  const put = (x: Sit) => { ref.current = x; setS(x); if (x.is === 'over') sit.dropRun(); else write(); if (x.is === 'break' || x.is === 'over') quiet(); };
  /** What came of the exercise on the screen goes into the practice of its kind. */
  const settle = (x: Sit, got: Got | null): Sit => { const i = x.items[x.at]!, before = sit.goingOn(practices(), x), p = got && sit.practiceWith(before, i, got, Date.now()); if (!p || p === before) return x; store.update(y => addPractice(y, exam.id, p)); return { ...x, pid: p.id }; };
  /** What somebody says of a story, in the look back. Only which questions they had is saved. */
  const judge = (i: Story, had: readonly (boolean | null)[]) => { setKept(k => ({ ...k, had: { ...k.had, [i.id]: had } })); const x = sit.withHad(practices(), ref.current!, i, had); if (x) store.update(y => mark(y, exam.id, x.id, x.ticked, x.missed)); };
  const gotOf = (i: Played, x: Sit): Got => ({ mark: markOf(i, given.current), secs: (Date.now() - x.from) / 1000 });
  const shown = (i: Item, more: Partial<Pick<Kept, 'said' | 'stories' | 'texts'>> = {}) => setKept(k => ({ ...k, said: { ...k.said, ...more.said }, stories: { ...k.stories, ...more.stories }, texts: { ...k.texts, ...more.texts }, shown: [...k.shown, i.id] }));
  /** On to the next one, from a tap or because its time is over. Each tap gets the sound and the microphone ready for what comes later by itself. */
  const move = (at: number, got: Got | null, more?: Parameters<typeof shown>[1]) => {
    const x = ref.current; if (!x || x.is !== 'item' || x.at !== at) return; player.stop(); player.open(); hands.current?.wake();
    if (got) shown(x.items[at]!, more); put(sit.done(settle(x, got), at, Date.now(), !document.hidden)); if (ref.current!.is === 'held') onCut(); setNow(Date.now());
  };
  /** Something came between. While the page is hidden, that is one interruption, whatever it cuts. */
  const onCut = () => { if (!ref.current || (document.hidden && broke.current)) return; broke.current = document.hidden; put(sit.cut(ref.current)); };
  /** Somebody looks at the page again, so the exercise that waits can begin. */
  const looks = () => { const x = ref.current; broke.current = false; if (x?.is === 'held') { put(sit.looks(x, Date.now())); setNow(Date.now()); } };

  const start = (x: Sit) => { if (!x.items.length) { quiet(); return goTo('practise'); } loaded.current = true; put(sit.begin(x, Date.now())); setNow(Date.now()); setStage('run'); setEnding(null); scrollTo(0, 0); }, sounds = (x: Sit) => { next.current = x; if (loaded.current || !soundsOf(x.items.slice(x.at)).length) start(x); else setStage('sounds'); };
  /** Without the sounds that are not here. If they were all that was left of a section, there is a break. */
  const heard = (x: Sit, here?: ReadonlySet<string>) => { const y = here ? sit.without(x, new Set(x.items.flatMap(i => (recordingsIn(i).every(r => here.has(r.id)) ? [] : [i.id]))), Date.now()) : x; if (y.is === 'break' && x.is !== 'break') { put(y); setStage('run'); } else start(y); };
  /** From a tap. */
  const go = async (x: Sit, record: boolean) => {
    next.current = x; mic.current = record; player.stop(); player.open(); setProblem(''); if (!record || !speaks(x)) { quiet(); return sounds(x); }
    if (!hands.current?.on) setStage('mic'); const no = await ask(); if (no) setProblem(no); else if (no === '') sounds(x);
  };
  const fresh = (record: boolean) => { const uses = usesIn(practices()); void go(sit.sit(exam, of === 'all' ? 'test' : 'section', of === 'all' ? sit.testOf(exam, uses) : sit.sectionOf(exam, of, uses), Date.now()), record); };
    const lost = (x: Sit): Sit => { const i = x.items[x.at]!, y = settle(x, sit.lostOf(i)); put(y); return sit.past(y, Date.now()); };
  const goOn = (record: boolean) => { const x = ref.current!; if (x.is !== 'ready') return void go(x, record); const y = lost(x); if (y.is === 'ready') void go(y, record); else { put(y); setStage('run'); } };
  const end = () => { const x = ref.current!; player.stop(); setEnding(null); put(sit.stop(stage === 'again' && x.is === 'ready' ? lost(x) : x, Date.now())); setStage('run'); };

  useEffect(() => { if (!going) return; const awake = stayAwake(), seen = () => { if (!document.hidden) looks(); }; seen(); document.addEventListener('visibilitychange', seen); return () => { document.removeEventListener('visibilitychange', seen); awake(); }; }, [going]);
  const shared = !!s && going && sit.leftIn(s, now) !== null;
  // The clock of a section goes on while the page is hidden, as in the test.
  useEffect(() => {
    if (!going) return; const timer = setInterval(() => {
      const t = Date.now(), x = ref.current!; if (t - wrote.current >= NOTE) write(); if (x.is === 'held' && !document.hidden) looks(); /* not every phone says that the page is there again */ if (!shared) return; const i = sit.itemOf(x);
      if (i && isPlayed(i) && sit.isUp(x, t)) { player.stop(); shown(i); setLate(l => [...l, sit.sectionOfItem(form, i)]); put(sit.up(settle(x, gotOf(i, x)), t)); } setNow(t);
    }, TICK); return () => clearInterval(timer);
  }, [going, shared]);
  // Whoever leaves can come back. A phone can close a hidden page without another word, so the clock is written down as soon as it is hidden.
  useEffect(() => { const away = () => { if (document.hidden) write(); }; document.addEventListener('visibilitychange', away); addEventListener('pagehide', write); return () => { document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', write); write(); }; }, []);

  if (stage === 'before') return <Before exam={exam} of={of} name={name} other={!!noted && !mine} onStart={fresh} />;
  if (stage === 'mic') return <AskMic title={name} problem={problem} onLeave={() => { quiet(); setStage(s ? 'again' : 'before'); }} onWithout={() => void go(next.current!, false)} onRetry={() => void go(next.current!, true)} />;
  if (stage === 'sounds') { const x = next.current!, left = x.items.slice(x.at), ids = soundsOf(left); return <Getting title={name} ids={ids} alone={left.every(i => recordingsIn(i).length > 0)} player={player} onReady={here => heard(x, here)} onExit={() => { quiet(); setStage(s ? 'again' : 'before'); }} />; }
  if (!s) return null;
  const stay = () => { setEnding(null); way.stay(); }, leaves = way.asked || ending === 'leave', waits = stage === 'again' || !going;
  const asks = (ending || way.asked) && <Dialog title="End the exam?" onClose={stay}><p>What you finished is counted. {waits ? 'If you end it here, the rest is not.' : 'The exercise that is open is not. The clock goes on while you decide.'}{leaves && ` If you leave the page, your ${mineIn(form)} are deleted. For four hours, you can go on in this tab with the next ${waits ? 'part' : 'exercise'}.`}</p>
    <p class="row"><button type="button" class="btn main" onClick={stay}>{waits ? 'Stay' : 'Go on'}</button><button type="button" class="btn" onClick={end}>End the exam</button>{leaves && <button type="button" class="btn" onClick={way.leave}>Leave the page</button>}</p></Dialog>;
  if (stage === 'again') return <><Again exam={exam} s={s} name={name} onGo={goOn} onEnd={() => setEnding('end')} onLeave={way.exit} />{asks}</>;

  const leave = () => setEnding('end');
  if (going) {
    if (!item) return <Session title={name} onLeave={leave} scrollKey="held" actions={<button type="button" class="btn main" onClick={() => { player.open(); hands.current?.wake(); looks(); }}>Go on</button>}><Title>The next exercise waits for you</Title>{asks}</Session>;
    const { at } = s, left = sit.leftIn(s, now), title = `Exercise ${at + 1} of\u00a0${s.items.length}`, place = { form, title, onLeave: leave, onCut };
    const aside = left !== null && <p class={`timer ${left <= 60_000 ? 'low' : ''}`} role="timer" aria-label={`Time left: ${inWords(Math.max(0, Math.ceil(left / 60_000)) * 60)}`}><span>{minutes(left)}</span> left</p>;
    const change = (more: Answers) => { given.current = { ...given.current, ...more }; setAnswers(given.current); };
    const talked = (x: Said) => { if (x.cut && Object.values(CUT).includes(x.cut)) onCut(); move(at, { secs: x.secs }, { said: { [item.id]: x } }); }, wrote_ = (d: Handed) => move(at, { secs: d.ms / 1000, words: d.hand ? null : wordCount(d.text) }, { texts: { [item.id]: d } });
    const sheet = { ...place, aside, answers, onAnswer: change, onNext: (skip?: boolean) => move(at, skip ? null : gotOf(item as Played, ref.current!)) }, speech = { ...place, aside: null, timed: true, mic, hands: hands.current, onDone: talked };
    return <>{isPlayed(item) ? (isHeard(item) ? <Listening key={at} item={item} hearing={hearing} {...sheet} /> : <Reading key={at} item={item} {...sheet} />)
      : item.kind === 'hear-answer' ? <StoryOnce key={at} item={item} hearing={hearing} mic={mic} hands={hands.current} aside={null} onPass={() => move(at, null)} onDone={told => move(at, { secs: secsOf(told) }, { stories: { [item.id]: told } })} {...place} />
      : isSpoken(item) ? (hasSound(item) ? <HeardFirst key={at} item={item} hearing={hearing} onPass={() => move(at, null)} {...speech} /> : <Speak key={at} item={item} {...speech} />)
      : isWritten(item) && (item.kind === 'sum-heard' ? <TalkFirst key={at} item={item} hearing={hearing} timed {...place} onDone={wrote_} /> : <Desk key={at} item={item} timed {...place} onDone={wrote_} />)}
      {left !== null && <p class="sr" role="status">{left <= 60_000 && 'One minute left.'}</p>}{asks}</>;
  }

  /* A section is over, or all of it. */
  const parts = sit.partsOf(form, s.items), after = s.is === 'break' ? parts.find(p => p.from === s.at)! : null, here = parts.filter(p => !after || p.to === after.from), results = sit.resultsOf(practices(), s).filter(r => here.some(p => p.id === r.id)), question = after ? asks : way.asked && <LeaveQuestion title="Leave without looking back?" way={way}>Your {mineIn(form)} are only on this page. If you leave it, they are deleted. {marked ? 'Your points stay.' : 'Your times stay.'}</LeaveQuestion>;
  const open = (id: string | null) => { player.stop(); setLook(id); }, seen = s.items.filter(i => kept.shown.includes(i.id)), at = seen.findIndex(i => i.id === look);
  if (at >= 0) return <><Session title="Your answers" back="Your results" onLeave={() => open(null)} scrollKey={look!} actions={<>{seen[at + 1] && <button type="button" class="btn main" onClick={() => open(seen[at + 1]!.id)}>Next</button>}<BackButton to="your results" main={!seen[at + 1]} onClick={() => open(null)} /></>}><LookBack form={form} key={look} item={seen[at]!} answers={answers} kept={kept} hearing={hearing} onHad={judge} /></Session>{question}</>;
  const all = Math.max(1, Math.round((s.ended - s.since) / 60e3)), rest = Math.floor(s.rest / 60e3);
  return <Session title={name} back="Practise" onLeave={after ? () => setEnding('leave') : way.exit} scrollKey={s.is === 'break' ? `break ${s.at}` : 'end'} actions={after ? <button type="button" class="btn main" onClick={() => void go(ref.current!, mic.current)}>Go on: {named(after.id)}</button> : <BackButton to="Practise" main onClick={way.exit} />}>
    <Title sub={after ? undefined : `${mine && mine.is !== 'break' ? '' : `It took ${inHours(all)}${rest ? `, with ${inHours(rest)} of breaks` : ''}.`}${s.cuts ? ` It was interrupted ${s.cuts === 1 ? 'once' : `${s.cuts} times`}.` : ''}`} art={<Spot part="mock" />}>{after ? `End of the ${low(here.at(-1)!.id)}` : of === 'all' ? 'Your whole exam' : `Your ${low(of)}`}</Title>
    {after && <section class="card"><h2>Next: {named(after.id)}</h2><p>You can take a break now. When you go on, the clock starts at once.</p><p class="row"><button type="button" class="btn quiet" onClick={() => setEnding('end')}>End the exam here</button></p></section>}
    {results.map(r => <section key={r.id} class="card"><h2>{named(r.id)}</h2>{late.includes(r.id) && <p>The time was over.</p>}{r.lines.some(l => l.text) ? <ul class="log">{r.lines.map(l => <li key={l.kind}><b>{KINDS[l.kind].name}</b><span>{l.text ?? 'Not counted'}</span></li>)}</ul> : <p>Nothing was counted.</p>}{r.unseen > 0 && <p class="soft">{plural(r.unseen, 'exercise')} had no turn, and {r.unseen === 1 ? 'is' : 'are'} not counted.</p>}</section>)}
    {seen.length > 0 && <section class="card"><h2>Your answers</h2><p>{seen.some(isPlayed) && 'See what was right, and why. '}{seen.some(isSpoken) && 'Listen to yourself, and compare. '}{seen.some(i => i.kind === 'hear-answer') && `In “${KINDS['hear-answer'].name}”, say for each question if you had it. `}{seen.some(isWritten) && 'Compare your text with a model. '}All this is only on this page, until you leave it.{mine && ' What you did before this page was opened again is gone.'}</p>
      {here.map(p => { const own = seen.filter(i => sit.sectionOfItem(form, i) === p.id); return own.length > 0 && <details key={p.id} open={here.length === 1}><summary>{named(p.id)}</summary><ul class="topics">{own.map(i => <li key={i.id}><button type="button" onClick={() => open(i.id)}><span><b>{i.title}</b><span>{KINDS[i.kind].name}</span><small>{came(i, answers, kept)}</small></span><Icon name="next" /></button></li>)}</ul></details>; })}</section>}
    {!after && <section class="card"><h2>What this says</h2><p>{marked ? <>These are your points here. The app did not mark what you said or wrote, and it cannot tell you {form.score} or a level.</> : form.easy ? EASY.end : 'The app did not mark what you said. What is right or not, you have checked yourself. This is not a test result, and it does not say if you will pass.'}</p><p><a class="onward" href="#/progress">See your progress</a></p></section>}{question}
  </Session>;
}

/** What came of an exercise, in a few words. */
const came = (i: Item, answers: Answers, kept: Kept): string => { if (i.kind === 'hear-answer') { const secs = secsOf(kept.stories[i.id] ?? []), had = kept.had[i.id] ?? NEW(i); return !secs ? 'Nothing was recorded' : `${inWords(Math.max(1, secs))}. ${had.includes(null) ? 'Not checked yet' : `${had.filter(Boolean).length} of ${had.length} right, you say`}`; } if (isPlayed(i)) return `${sumIn(markOf(i, answers), !!KINDS[i.kind].minus)} points`; const d = kept.texts[i.id], x = kept.said[i.id]; return d ? (d.hand ? 'By hand' : plural(wordCount(d.text), 'word')) : x?.secs ? inWords(Math.max(1, x.secs)) : 'Nothing was recorded'; };
function LookBack({ form, item, answers, kept, hearing, onHad }: { form: Form; item: Item; answers: Answers; kept: Kept; hearing: Hearing; onHad: (i: Story, had: readonly (boolean | null)[]) => void }) {
  const top = useRef<HTMLHeadingElement>(null); useLayoutEffect(() => { top.current?.focus({ preventScroll: true }); return () => hearing.player.stop(); }, []); // at once, and not after the next paint
  if (item.kind === 'hear-answer') return <StoryBack item={item} given={kept.stories[item.id]!} had={kept.had[item.id] ?? NEW(item)} onHad={had => onHad(item, had)} hearing={hearing} />;
  return isPlayed(item) ? <Why item={item} answers={answers} top={top} hearing={hearing} /> : isSpoken(item) ? <Compare form={form} item={item} said={kept.said[item.id]!} open={false} hearing={hearing} /> : isWritten(item) ? <WrittenBack item={item} done={kept.texts[item.id]!} hearing={hearing} /> : null;
}

/* ---------- Exercises with a clock for all of them ---------- */
interface Sheet<I> { form: Form; item: I; title: string; aside: ComponentChildren; answers: Answers; onAnswer: (more: Answers) => void; onNext: (skip?: boolean) => void; onLeave: () => void }
/** One more question before somebody goes on without an answer, as in the test. */
function useNext({ item, answers, onAnswer, onNext }: Sheet<Played>) {
  const [sure, setSure] = useState(false), empty = emptyIn(item, answers), top = useRef<HTMLHeadingElement>(null); useLayoutEffect(() => { top.current?.focus({ preventScroll: true }); }, []); useSeen();
  return { control: <Control item={item} answers={answers} onAnswer={more => { setSure(false); onAnswer(more); }} />, head: <header class="item-head"><h1 ref={top} tabIndex={-1}>{item.title}</h1><p>{DO[item.kind]}</p></header>,
    asking: <p class="ask-first" role="status">{sure && `${emptyWords(item, empty)} Go on anyway?`}</p>, text: sure ? 'Go on anyway' : 'Next', press: () => (empty && !sure ? setSure(true) : onNext()) };
}
function Reading(p: Sheet<Played>) { const { control, head, asking, text, press } = useNext(p); return <Session title={p.title} aside={p.aside} onLeave={p.onLeave} scrollKey="do" actions={<>{asking}<button type="button" class="btn main" onClick={press}>{text}</button></>}>{head}{control}</Session>; }
/** The sound begins by itself. While it plays there is nothing to press. */
function Listening({ hearing, onCut, ...p }: Sheet<Heard> & { hearing: Hearing; onCut: () => void }) {
  const { control, head, asking, text, press } = useNext(p), { o, left, play } = useOnce(p.form, p.item, hearing, onCut), over = o.is === 'over';
  return <Session title={p.title} aside={p.aside} onLeave={p.onLeave} scrollKey="do" actions={<>{over && asking}{o.is === 'blocked' || o.is === 'missing' ? <button key="main" type="button" class="btn main" onClick={play}>Play the sound</button> : <button key="main" type="button" class="btn main" aria-disabled={!over} onClick={() => { if (over) press(); }}>{text}</button>}{o.is === 'missing' && <button type="button" class="btn quiet" onClick={() => p.onNext(true)}>Go on without it</button>}</>}>
    <Bar o={o} left={left} soon="The sound starts in" />{head}{o.is === 'blocked' ? <Says>Your browser wants a tap before it plays a sound.</Says> : o.is === 'missing' && <Says>This sound is not here. If you go on without it, this exercise is not counted.</Says>}
    {control}<p class="sr" role="status">{over ? 'The recording is over.' : ''}</p>
  </Session>;
}

/* ---------- Before it begins ---------- */
/** Which clocks are ours, in one sentence for each. */
const OURS: Record<SectionId, (s: sit.Section, given: string) => string> = {
  'speaking-writing': () => 'The times to speak and to write are those of the test.',
  reading: (s, given) => `One clock runs for the whole part. Its ${s.clock} minutes are our choice: the test gives ${given}.`,
  listening: s => `The first text has 10 minutes, as in the test. One clock of ${s.clock} minutes for all the rest is our choice, because we could not find out how the test does it.`,
  'speaking-listening': () => 'In the test, the pictures and both kinds of stories come 4 to 5 times each. The order here is that of Pearson’s page. The time to get ready for a picture and the time to tell a story are those of the test. The others are our choice, because Pearson does not publish them.',
};
function Before({ exam, of, name, other, onStart }: { exam: Exam; of: Mock; name: string; other: boolean; onStart: (record: boolean) => void }) {
  const { easy } = formOf(exam), ours = (s: sit.Section) => { const given = frontOf(exam).sections.find(x => x.id === s.id)!.minutes; return easy ? easyMock(given) : OURS[s.id](s, given); }, parts = sit.sectionsHere(exam).filter(s => of === 'all' || s.id === of), whole = isWhole(exam), all = of === 'all' && !whole, says = parts.some(s => s.id.startsWith('speaking')), heard = parts.some(s => s.id !== 'reading'), stored = useOffline().state, long = parts.reduce((n, s) => n + s.minutes, 0), n = parts.reduce((k, s) => k + sit.countIn(s), 0);
  return <Frame page="practise">
    <Title sub={`${n} exercises, one after the other. It takes about ${inHours(whole ? long : Math.round(long / 5) * 5)}.`} art={<Spot part="mock" />}>{name}</Title>
    <section class="card"><h2>What will happen</h2>{all ? <ol class="how">{parts.map(s => <li key={s.id}><b>{sectionName(exam, s.id)}, about {s.minutes} minutes.</b> {ours(s)}</li>)}</ol> : <>{whole && <ol class="how">{parts[0]!.blocks.map(b => <li key={b.kind}><b>{KINDS[b.kind].name}:</b> {often({ inTest: [b.count, b.count] })}</li>)}</ol>}<p>{ours(parts[0]!)}</p></>}
      {easy ? EASY.mock.map(x => <p key={x}>{x}</p>) : <p>As in the test, you cannot go back to an exercise{heard && ', and you hear every recording once'}. {says && 'The sounds and the microphone start by themselves. '}{parts.every(s => s.id.startsWith('speaking')) ? 'At the end you listen to yourself, and compare.' : `You see what was right, and why, at the end${all ? ' of each part' : ''}.`}</p>}{all && <p>The real test has no break. Here you can take one between two parts.</p>}</section>
    <section class="card"><h2>What you need</h2><ul class="bullets"><li>A quiet place{heard && ', and sound: headphones are best'}.</li>{says && <li>A microphone. You can also do it without recording.</li>}{long > 40 && <li>A full battery, or a charger.</li>}{heard && stored !== 'done' && stored !== 'none' && <li>A connection until the sounds are ready.</li>}<li>Keep this page open. If something closes it, you lose one exercise and can go on for four hours.</li></ul></section>
    <section class="card start"><h2>Ready?</h2>{other && <p><b>You have another mock exam that is not finished.</b> If you start here, you cannot go on with it.</p>}
      <div class="row">{says ? <><button type="button" class="btn main" onClick={() => onStart(true)}>Start and record</button><button type="button" class="btn" onClick={() => onStart(false)}>Start without recording</button></> : <button type="button" class="btn main" onClick={() => onStart(false)}>Start</button>}</div>
      <p class="soft">Your {says ? mineIn(formOf(exam)) : `answers${heard ? ' and your text' : ''}`} are only on this page until you leave it. The app saves {whole ? (parts[0]!.blocks.some(b => b.kind === 'hear-answer') ? 'your times, and which answers you say were right' : 'your times') : 'your points and times'}.</p></section>
  </Frame>;
}
/** After a reload, or for somebody who comes back. */
function Again({ exam, s, name, onGo, onEnd, onLeave }: { exam: Exam; s: Sit; name: string; onGo: (record: boolean) => void; onEnd: () => void; onLeave: () => void }) {
  const points = s.form.tests.includes('reading'), cut = s.is === 'ready', broke = s.is !== 'break', id = ofItem(s), record = speaks(s, s.at + Number(cut)), last = cut && s.at === s.items.length - 1;
  return <Session title={name} onLeave={onLeave} scrollKey="again" actions={record && !last ? <><button type="button" class="btn main" onClick={() => onGo(true)}>Go on and record</button><button type="button" class="btn" onClick={() => onGo(false)}>Without recording</button></> : <button type="button" class="btn main" onClick={() => onGo(false)}>{last ? 'See your results' : 'Go on'}</button>}>
    <Title art={<Spot part="mock" />}>{broke ? 'Your exam was interrupted' : `Next: ${sectionName(exam, id)}`}</Title>
    <section class="card">{cut ? <p>It stopped at exercise {s.at + 1} of {s.items.length}. That exercise is gone, and {points ? 'counts as one without an answer' : 'is not counted'}.{!last && ' You go on with the next one. The time that you were away is not counted.'}</p> : broke ? <p>You finished exercise {s.at} of {s.items.length}, and you go on with the next one. The time that you were away is not counted.</p> : <p>When you go on, the clock starts at once.</p>}<p>Your {points ? 'points' : 'times'} are saved. Your {mineIn(s.form)} are gone.</p>
      {!last && <p class="row"><button type="button" class="btn quiet" onClick={onEnd}>End the exam here</button></p>}</section>
  </Session>;
}
