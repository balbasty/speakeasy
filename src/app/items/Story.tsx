import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { inWords } from '../lib/clock.ts';
import { asSentence, Icon, plain } from '../ui/bits.tsx';
import { Session } from '../ui/Session.tsx';
import type { Form } from './forms.ts';
import type { Hands } from '../lib/hands.ts';
import { HeardIt } from './HeardIt.tsx';
import { Bar, Replay, useOnce, useSeen, type Hearing } from './Round.tsx';
import { CUT, SILENT } from '../screens/Talk.tsx';
import { Heard, Says, type Place, type Said } from './Speak.tsx';
import * as story from './story.ts';
import { TYPED_MAX, answersTo, headOf, isGood, nounOf, pointsFor, questionIn, verdictOf, type Question, type Story, type Telling } from './story.ts';
import { hadEach, type Told } from './told.ts';

/** A story, and three questions about it. Everything is heard once, and after each question somebody speaks or types. The order is plain data, in story.ts. Recordings and typed words are only in the memory of this one exercise. */

/** What came of one question. `said` is null where the answer was typed. */
export interface Given { said: Said | null; typed: string; secs: number }
const PAUSE = 1, LONGEST = 120; // seconds: before each question, so that the microphone is off and the learner is ready. And the most that counts for one typed answer

/** What is known of it already: first the seconds, and the points of what was typed, and later what the learner says. */
type Part = Pick<Told, 'secs'> & Partial<Told>;
interface Props extends Place { form: Form; item: Story; timed: boolean; typed: boolean; mic: { current: boolean }; hands: Hands | null; hearing: Hearing; again: boolean; last: boolean; onTold: (t: Part) => void; onPass: () => void; onRedo: () => void; /** `back`: the learner has not had all of it. */ onNext: (back: boolean) => void }
export function StoryTurn({ form, item, timed, typed, mic, hands, hearing, again, last, onTold, onPass, onRedo, onNext, ...place }: Props) {
  const [c, set] = useState<Telling<Given>>(() => story.begin(item.asks.length)), over = story.isOver(c), { turn, at, given } = c;
  // With a clock nothing waits for somebody who has left the page. Typing has no clock, so only a sound can be cut there, and once.ts sees that.
  useEffect(() => { if (typed || !timed) return; const seen = () => { if (document.hidden) set(x => story.cut(x)); }; document.addEventListener('visibilitychange', seen); return () => document.removeEventListener('visibilitychange', seen); }, []);
  useEffect(() => { if (over) onTold({ secs: given.reduce((n, g) => n + g.secs, 0), ...(typed && given.some(g => g.typed.trim()) && { score: pointsFor(item, given.map(g => g.typed)) }) }); }, [over]);
  const anew = () => { hearing.player.stop(); hearing.player.open(); hands?.wake(); set(story.anew); };
  if (over) return <After {...place} item={item} given={given} typed={typed} again={again} last={last} hearing={hearing} onTold={onTold} onRedo={onRedo} onNext={onNext} />;
  if (c.cut) return <Session {...place} scrollKey="cut" actions={<button type="button" class="btn main" onClick={anew}>Start this exercise again</button>}><header class="item-head"><h1>{item.title}</h1></header><Says>Something came between. Start this exercise again with the {nounOf(item)}: it still counts once.</Says></Session>;
  const rest = { ...place, form, timed, mic, hands, hearing, onPass };
  if (at < 0) return <Heard key={turn} {...rest} item={item} onHeard={() => set(x => story.told(x, turn))} onDone={() => {}} />;
  const q = item.asks[at]!, props = { ...rest, item: { ...item, recording: q.recording, look: PAUSE }, head: headOf(item, at), onAnew: anew }, give = (g: Given) => set(x => story.answered(x, turn, at, g));
  return typed ? <TypeIt key={`${turn} ${at}`} {...props} onText={(text, secs) => give({ said: null, typed: text, secs: text.trim() ? secs : 0 })} />
    // A call, or a headset that was taken off. Silence is an answer like any other.
    : <Heard key={`${turn} ${at}`} {...props} onDone={said => (said.cut && said.cut !== SILENT ? set(x => story.cut(x, turn, at)) : give({ said, typed: '', secs: said.secs }))} />;
}

/** The same in the test: nothing begins again, and what something has cut counts as heard. The answers are for the end of the exam. */
export function StoryOnce({ onCut, onDone, ...rest }: Place & { form: Form; item: Story; mic: { current: boolean }; hands: Hands | null; hearing: Hearing; onCut: () => void; onPass: () => void; onDone: (given: readonly Given[]) => void }) {
  const { item } = rest, [c, set] = useState<Telling<Given>>(() => story.begin(item.asks.length)), { at, given } = c, over = story.isOver(c), q = item.asks[at];
  useLayoutEffect(() => { if (over) onDone(given); }, [over]);
  if (at < 0) return <Heard key={at} {...rest} timed onCut={onCut} onHeard={() => set(x => story.told(x, 0))} onDone={() => {}} />;
  return q ? <Heard key={at} {...rest} timed onCut={onCut} item={{ ...item, recording: q.recording, look: PAUSE }} head={headOf(item, at)} onDone={said => { if (said.cut && Object.values(CUT).includes(said.cut)) onCut(); set(x => story.answered(x, 0, at, { said, typed: '', secs: said.secs })); }} /> : null;
}

/** The field is there while the question is heard, so that nobody waits for a keyboard. */
function TypeIt({ form, item, head, hearing, title, aside, onLeave, onAnew, onPass, onText }: Place & { form: Form; item: Story; head: string; hearing: Hearing; onAnew: () => void; onPass: () => void; onText: (text: string, secs: number) => void }) {
  const { o, left, play } = useOnce(form, item, hearing), [text, setText] = useState(''), [sure, setSure] = useState(false), since = useRef(Date.now()), field = useRef<HTMLInputElement | null>(null), over = o.is === 'over'; useSeen();
  useLayoutEffect(() => { field.current?.focus({ preventScroll: true }); }, []);
  const done = () => { if (!over) return; if (!text.trim() && !sure) return setSure(true); onText(text, Math.min(LONGEST, (Date.now() - since.current) / 1000)); };
  const main = o.is === 'cut' ? <button key="main" type="button" class="btn main" onClick={onAnew}>Start this exercise again</button> : o.is === 'blocked' || o.is === 'missing' ? <button key="main" type="button" class="btn main" onClick={play}>Play the sound</button> : <button key="main" type="button" class="btn main" aria-disabled={!over} onClick={done}>{sure ? 'Go on anyway' : 'Next'}</button>;
  return <Session title={title} onLeave={onLeave} aside={aside} scrollKey="do" actions={<>{over && <p class="ask-first" role="status">{sure && 'You have not written anything.'}</p>}{main}{o.is === 'missing' && <button type="button" class="btn quiet" onClick={onPass}>Go on without it</button>}</>}>
    <Bar o={o} left={left} soon="The question comes in" />
    <header class="item-head"><h1 tabIndex={-1}>{head}</h1><p>Listen, and answer in a few words.</p></header>
    {o.is === 'blocked' ? <Says>Your browser wants a tap before it plays a sound.</Says> : o.is === 'missing' ? <Says>This sound is not here. Check your connection. If you go on without it, this exercise is not counted.</Says> : o.is === 'cut' && <Says>The sound was interrupted. Start this exercise again with the {nounOf(item)}: it still counts once.</Says>}
    <section class="card dictated"><label for="answer">Your answer</label><input id="answer" type="text" value={text} maxLength={TYPED_MAX} autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="next" ref={e => { field.current = e; plain(e); }} onKeyDown={e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(); } }} onInput={e => { setSure(false); setText(e.currentTarget.value); }} /></section>
  </Session>;
}

/** The questions in writing, and the answers that count. What was typed is marked, and what was said only the learner can judge. */
function After({ item, given, typed, again, last, hearing, title, aside, onLeave, onTold, onRedo, onNext }: Place & { item: Story; given: readonly Given[]; typed: boolean; again: boolean; last: boolean; hearing: Hearing; onTold: (t: Part) => void; onRedo: () => void; onNext: (back: boolean) => void }) {
  const { player } = hearing, [had, setHad] = useState<readonly (boolean | null)[]>(item.asks.map(() => null)), [asked, setAsked] = useState(false), top = useRef<HTMLHeadingElement>(null);
  const secs = given.reduce((n, g) => n + g.secs, 0), [right, of] = pointsFor(item, given.map(g => g.typed)), open = !typed && had.includes(null), back = !again && (typed ? right < of : had.includes(false));
  useLayoutEffect(() => { top.current?.focus({ preventScroll: true }); return () => player.stop(); }, []);
  const say = (k: number, yes: boolean) => { const now = had.map((h, i) => (i === k ? yes : h)); setHad(now); setAsked(false); onTold({ secs, ...hadEach(item, now) }); };
  return <Session title={title} onLeave={onLeave} aside={aside} scrollKey="after" actions={<><p class="ask-first" role="status">{asked && open && (item.asks.length > 1 ? 'Say for each question if you had it.' : 'Say if you had it.')}</p><button type="button" class="btn main" aria-disabled={open} onClick={() => (open ? setAsked(true) : onNext(back))}>{last && !back ? 'End the round' : 'Next'}</button></>}>
    <header class="item-head"><h1 ref={top} tabIndex={-1}>{typed ? `${right} of ${of} right` : 'Did you have it?'}</h1><p><b>{asSentence(item.title)}</b>{!typed && secs > 0 && <> You spoke for {inWords(Math.max(1, secs))}.</>}{again && ' Not counted this time.'}{back && !open && ' This one comes back at the end of the round.'}</p></header>
    <Questions item={item} given={given} typed={typed} had={had} onHad={say} hearing={hearing} onRedo={onRedo} />
  </Session>;
}
/** Each question, with the answers that count and what somebody gave. Without `onHad` there is nothing to judge, and without `onRedo` this is the look back at a mock exam. */
function Questions({ item, given, typed = false, had, onHad, hearing, onRedo }: { item: Story; given: readonly Given[]; typed?: boolean; had: readonly (boolean | null)[]; onHad?: ((k: number, yes: boolean) => void) | undefined; hearing: Hearing; onRedo?: () => void }) {
  const { player, sound } = hearing, [mine, setMine] = useState(-1), yours = mine >= 0 && (sound === 'playing' || sound === 'loading'), took = given.some(g => g.said?.take);
  const listen = (k: number) => { if (yours && mine === k) player.stop(); else { setMine(k); void player.play(given[k]!.said!.take!.blob); } };
  return <>
    <section class="card flat"><h2 class="sr">The questions</h2><ol class="results">{item.asks.map((q, k) => { const { said, typed: text } = given[k]!, { best, more } = answersTo(q); return <li key={k}><p><b>{questionIn(q)}</b></p>
      {typed && <Marked q={q} text={text} />}<p class="heard-sentence">Answer: <b>{best}</b></p>{more.length > 0 && <p class="soft">Also right: {more.join(', ')}.</p>}
      {!typed && <>{said!.cut ? <p>{said!.cut}</p> : said!.take && <p class="row"><button type="button" class="btn" data-now={yours && mine === k} onClick={() => listen(k)}><Icon name={yours && mine === k ? 'close' : 'play'} size={20} /> {yours && mine === k ? 'Stop' : 'Your answer'}<span class="sr"> to question {k + 1}</span></button></p>}
        {onHad && <div class="seg" role="group" aria-label={`Question ${k + 1}`}><button type="button" aria-pressed={had[k] === false} onClick={() => onHad(k, false)}>I did not</button><button type="button" aria-pressed={had[k] === true} onClick={() => onHad(k, true)}>I had it</button></div>}</>}</li>; })}</ol>
      {sound === 'blocked' && <p role="alert">Your browser did not play it. Tap again.</p>}
      <p class="soft">{typed ? 'The app knows only these answers. If yours means the same, it was right too.' : 'Your words can be different. Only the meaning counts.'}{took && onRedo && ' The recordings are deleted when you go on or leave.'}</p>
      {onRedo && <p><button type="button" class="btn quiet" onClick={onRedo}>Do it again</button></p>}</section>
    {!typed && took && <HeardEach item={item} given={given} />}
    <div onClickCapture={() => setMine(-1)}><Replay of={item.recording} hearing={yours ? { ...hearing, sound: 'idle' } : hearing} /></div>
  </>;
}
/** A story in the look back at a mock exam. What the learner says about it is kept by the page. */
export function StoryBack({ item, given, had, onHad, hearing }: { item: Story; given: readonly Given[]; had: readonly (boolean | null)[]; onHad: (had: readonly (boolean | null)[]) => void; hearing: Hearing }) {
  const top = useRef<HTMLHeadingElement>(null), secs = given.reduce((n, g) => n + g.secs, 0); useLayoutEffect(() => { top.current?.focus({ preventScroll: true }); return () => hearing.player.stop(); }, []);
  return <><header class="item-head"><h1 ref={top} tabIndex={-1}>{secs > 0 ? 'Did you have it?' : 'Nothing was recorded'}</h1><p><b>{asSentence(item.title)}</b>{secs > 0 && <> You spoke for {inWords(Math.max(1, secs))}. The app did not mark it: say {item.asks.length > 1 ? 'for each question ' : ''}if you had it.</>}</p></header>
    <Questions item={item} given={given} had={had} onHad={secs > 0 ? (k, yes) => onHad(had.map((h, i) => (i === k ? yes : h))) : undefined} hearing={hearing} /></>;
}
/** One question at a time: another one ends the model, which listens to one recording only. */
function HeardEach({ item, given }: { item: Story; given: readonly Given[] }) {
  const takes = item.asks.flatMap((q, k) => { const take = given[k]!.said?.take; return take ? [{ k, wav: take.blob, accept: q.accept }] : []; }), [k, setK] = useState(takes[0]!.k), now = takes.find(t => t.k === k)!, moved = useRef(false);
  useLayoutEffect(() => { if (moved.current) document.getElementById(`heard-${k}`)?.focus({ preventScroll: true }); }, [k]); // the card is a new one
  return <HeardIt key={k} item={item} wav={now.wav} against={{ is: 'answer', accept: now.accept }}>{takes.length > 1 && <div class="how-many"><p id="heard-which">Your answer to</p><div class="seg" role="group" aria-labelledby="heard-which">{takes.map(t => <button key={t.k} id={`heard-${t.k}`} type="button" aria-pressed={t.k === k} onClick={() => { moved.current = true; setK(t.k); }}><span class="sr">question </span>{t.k + 1}</button>)}</div></div>}</HeardIt>;
}
/** Right or wrong in words and with a sign. What was typed is only ever shown as text. */
function Marked({ q, text }: { q: Question; text: string }) {
  const v = verdictOf(q, text), good = isGood(v);
  if (v.is === 'none') return <p class="msg bad"><Icon name="close" size={20} /> <span>You wrote nothing.</span></p>;
  return <><p>You wrote: <span class="lines">{text.trim()}</span></p><p class={`msg ${good ? '' : 'bad'}`}><Icon name={good ? 'tick' : 'close'} size={20} /> <span>{v.is === 'slip' ? <>Right. The word is spelled <b>{v.spelled}</b>.</> : good ? 'Right' : 'Not one of the right answers'}</span></p></>;
}
