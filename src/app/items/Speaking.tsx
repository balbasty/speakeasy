import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MicError } from '../../recorder.ts';
import { inWords, minutes } from '../lib/clock.ts';
import { Hands, OPENS } from '../lib/hands.ts';
import { recordTurn, type Recording as Taking, type Take } from '../lib/recorder.ts';
import { go, useGuard, useUnload } from '../lib/router.ts';
import { addPractice, prepOf, type Practice } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import type { Exam } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { useListener } from '../screens/Listen.tsx';
import { LeaveQuestion } from '../screens/MockTalk.tsx';
import { Choice } from '../screens/Practice.tsx';
import { Checks } from '../screens/Review.tsx';
import { Paragraphs } from '../screens/Sheets.tsx';
import { CUT, MIC, SILENT } from '../screens/Talk.tsx';
import { asSentence, Icon, Title, plural, type IconName } from '../ui/bits.tsx';
import { Figures } from '../ui/Figures.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { HeardIt } from './HeardIt.tsx';
import { formOf, isOurs, often, placeOf, type Form } from './forms.ts';
import { KINDS } from './kinds.ts';
import { SAID_MIX } from './names.ts';
import { Bar, Getting, Replay, useOnce, type Hearing } from './Round.tsx';
import { FEWEST, usesIn } from './run.ts';
import * as say from './say.ts';
import { answersOf, hasSound, isBrief, isSpoken, ownMost, pointsOf, timesOf, turnsOf, type Speech, type Spoken, type SpokenTo, type Turn } from './say.ts';
import { hadIt, practiceOfTalk, ticksOf, type Told } from './told.ts';
import { MIXED } from './types.ts';

/**
 * Speaking without an examiner: something to read, to look at or to hear, time to get ready, and time to speak. The microphone is that of the other exams: the sound context is opened by a tap on
 * Start and stays for the whole round, so that the microphone can open by itself after a sound (hands.ts). Nobody marks it. A recording is only in the memory of one exercise.
 */

const DO: Record<Spoken['kind'], string> = {
  intro: 'Say a few words about yourself.', 'read-aloud': 'Read the text aloud.', repeat: 'Listen, and say the same sentence.', figure: 'Say what the figure shows. Begin with the most important thing.',
  retell: 'Listen, and say in your own words what it was about.', 'short-answer': 'Listen, and answer in a word or two.', discussion: 'Listen, and say who thinks what, and how it ends.', situation: 'Read and listen. Then say what you would say to this person.',
};
const HOW: Record<Spoken['kind'], string[]> = {
  intro: ['Read the question, and get ready.', 'Then say a few words about yourself.', 'This does not count in the test. But everybody begins with it, so it helps to have it ready.'],
  'read-aloud': ['Read the text for yourself first. Where do you want to pause?', 'Then read it aloud, clearly and without hurry.', 'Afterwards you can listen to yourself, and read along.'],
  repeat: ['You hear one sentence, once.', 'Say it again at once, word for word.', 'Afterwards you hear both, and see the words.'],
  figure: ['Look at the figure. What is the most important thing? Choose two or three details.', 'Then describe it.', 'Afterwards you check the main points, and compare what you said with a model. All numbers are invented.'],
  retell: ['You hear a talk of about a minute and a half, once. Take notes on paper: that is closest to the board that you get in the test.', 'Then say what it was about.', 'Afterwards you check the main points, and compare what you said with a model.'],
  'short-answer': ['You hear one question, once.', 'Answer at once. One word or two are enough.', 'Then you see the answer, and say if you had it.'],
  discussion: ['You hear three people, once, for about two and a half minutes. Take notes on paper, as on the board that you get in the test: who says what?', 'Then sum up the discussion.', 'Afterwards you check the main points, and compare what you said with a model.'],
  situation: ['You read about a situation, and hear the same words once.', 'Then speak as you would to that person.', 'Afterwards you compare what you said with an example.'],
};
const HARD = 'In the test, three seconds of silence can end the recording. Here they never do, so you can stop and think.', JUDGE = 'The app does not mark what you say.';
const NUMBERS = [3, 5, 10] as const;
/** What came of the time to speak. `take`: null without a recording. In memory only, and only until the next exercise. */
export interface Said { take: Take | null; secs: number; cut?: string }

/** The microphone of a page, asked for in the tap on Start. `ask`: what went wrong, or nothing if it is ready, or null if somebody has left meanwhile. */
export function useMic() {
  const hands = useRef<Hands | null>(null), asking = useRef<AbortController | null>(null), quiet = () => { asking.current?.abort(); hands.current?.sleep(); hands.current = null; }; useEffect(() => quiet, []);
  const ask = async (): Promise<string | null> => {
    if (hands.current?.on) { hands.current.wake(); return ''; } // it has worked before
    quiet(); const h = hands.current = new Hands(false), mine = asking.current = new AbortController(); h.noisy = true; // `noisy`: the app never ends a turn because of silence
    try { await h.turn({ kind: 'answer', begun: true, most: 1 }, mine.signal, () => {}, () => {}); if (mine.signal.aborted) return null; mine.abort(); return ''; } catch (e) { if (mine.signal.aborted) return null; quiet(); return MIC[e instanceof MicError ? e.problem : 'busy']; }
  };
  return { hands, quiet, ask };
}
/** While the browser asks, and when there is no microphone. */
export const AskMic = ({ title, problem, onLeave, onWithout, onRetry }: { title: string; problem: string; onLeave: () => void; onWithout: () => void; onRetry: () => void }) => <Session title={title} onLeave={onLeave} scrollKey="mic" actions={problem ? <><button type="button" class="btn main" onClick={onWithout}>Go on without recording</button><button type="button" class="btn" onClick={onRetry}>Try again</button></> : null}>
  {problem ? <><Title key="no">No microphone</Title><p role="alert">{problem}</p><p>You can do every exercise without recording: speak aloud, and compare from memory.</p></> : <><Title key="ask">Starting the microphone</Title><p role="status">Your browser may ask to use it.</p></>}</Session>;

export function ItemSpeaking({ exam, of }: { exam: Exam; of: Spoken['kind'] | 'speaking' }) {
  const s = useStore(), kind = of === 'speaking' ? null : of, form = formOf(exam), info = kind && placeOf(form, kind), long = !!kind && !isBrief(kind), all = exam.bank!.filter(isSpoken).filter(i => i.kind === kind), uses = usesIn(prepOf(s, exam.id).practices), ours = !!kind && isOurs(form, kind), name = kind ? KINDS[kind].name : SAID_MIX.name, { prepare, speak } = kind ? timesOf(form, kind) : { prepare: 0, speak: 0 };
  const [pick, setPick] = useState('any'), [n, setN] = useState<number>(5), [timed, setTimed] = useState(true), [turns, setTurns] = useState<Turn[] | null>(null), [stage, setStage] = useState<'setup' | 'mic' | 'sounds' | 'round'>('setup'), [record, setRecord] = useState(true), [problem, setProblem] = useState(''), count = useRef(0), hearing = useListener(exam), { hands, quiet, ask } = useMic();
  const sounds = (ts: readonly Turn[]) => ts.flatMap(t => (hasSound(t.item) ? [t.item.recording.id] : [])), ahead = (ts: readonly Turn[]) => setStage(sounds(ts).length ? 'sounds' : 'round'), exit = () => { quiet(); go('practise'); };
  /** From a tap. The browser asks for the microphone now, and not when somebody has just heard a sentence. */
  const begin = async (mic: boolean, ts = turnsOf(exam, of, n, uses, pick === 'any' ? undefined : pick)) => {
    count.current++; hearing.player.stop(); hearing.player.open(); setTurns(ts); setRecord(mic); setProblem(''); if (!mic) { quiet(); return ahead(ts); }
    if (!hands.current?.on) setStage('mic'); const no = await ask(); if (no) setProblem(no); else if (no === '') ahead(ts);
  };
  const again = () => { setPick('any'); void begin(record, turnsOf(exam, of, n, uses)); };
  if (stage === 'mic') return <AskMic title={name} problem={problem} onLeave={() => { quiet(); setStage('setup'); }} onWithout={() => void begin(false, turns!)} onRetry={() => void begin(true, turns!)} />;
  if (stage === 'sounds') return <Getting key={count.current} title={name} ids={sounds(turns!)} alone={turns!.every(t => hasSound(t.item))} player={hearing.player} onReady={here => { if (here) setTurns(turns!.filter(t => !hasSound(t.item) || here.has(t.item.recording.id))); setStage('round'); }} onExit={() => { quiet(); setStage('setup'); }} />;
  if (stage === 'round') return <Round key={count.current} exam={exam} phase={kind ?? MIXED} title={name} first={turns!} timed={timed} record={record} hands={hands.current} hearing={hearing} onAgain={again} onExit={exit} />;
  return <Frame page="practise">
    <Title sub={kind ? undefined : SAID_MIX.short} art={<Spot part={kind ?? 'mix'} />}>{name}</Title>
    <section class="card"><h2>How it works</h2><ol class="how">{(kind ? HOW[kind] : ['You see or hear one exercise at a time, and speak.', 'Afterwards you compare what you said with the text or the answer.']).map(x => <li key={x}>{x}</li>)}</ol><p><b>{JUDGE}</b></p>
      {form.silence && kind !== 'intro' && <p>{HARD}</p>}{info && <p class="soft">In the test this is “{info.official}”. It comes {often(info)}.</p>}</section>
    {long && all.length > 1 && <section class="card"><h2>What it is about</h2><Choice label="Practise with" value={pick} folded="Choose a subject" onChange={setPick} options={[{ value: 'any', name: 'Surprise me', more: 'As in the test' }, ...all.map(i => ({ value: i.id, name: i.title, more: uses(i.id) ? 'Practised before.' : '' }))]} /></section>}
    <section class="card start"><h2>Ready?</h2>{!long && <div class="how-many"><p id="how-many">How many exercises?</p><div class="seg" role="group" aria-labelledby="how-many">{NUMBERS.map(x => <button key={x} type="button" aria-pressed={x === n} onClick={() => setN(x)}>{x}</button>)}</div></div>}
      <div class="how-many"><p id="how-long">How much time?</p><div class="seg" role="group" aria-labelledby="how-long"><button type="button" aria-pressed={timed} onClick={() => setTimed(true)}>{ours ? 'With a clock' : 'As in the test'}</button><button type="button" aria-pressed={!timed} onClick={() => setTimed(false)}>My own time</button></div>
        <p class="soft">{!timed ? 'There is no clock while you get ready and speak. You begin and stop with a tap.' : kind ? `${prepare ? `You have ${inWords(prepare)} to get ready, and ` : 'You have '}${inWords(speak)} to speak. ${ours ? 'This is our choice, because Pearson does not publish the time of the test. ' : ''}The microphone opens by itself.` : 'The microphone opens by itself, and the time to speak is short.'}</p></div>
      <div class="row"><button type="button" class="btn main" onClick={() => void begin(true)}>Start and record</button><button type="button" class="btn" onClick={() => void begin(false)}>Start without recording</button></div>
      <p class="soft">{(kind ? KINDS[kind].needs.sound : true) && 'You need sound: headphones are best. '}The microphone is on only while you speak. A recording is only on this page. It is deleted when you go on or leave.</p></section>
  </Frame>;
}

/** The exercises one after the other, and what came of each. */
function Round({ exam, phase, title, first, timed, record, hands, hearing, onAgain, onExit }: { exam: Exam; phase: Spoken['kind'] | typeof MIXED; title: string; first: Turn[]; timed: boolean; record: boolean; hands: Hands | null; hearing: Hearing; onAgain: () => void; onExit: () => void }) {
  const [turns, setTurns] = useState(first), [at, setAt] = useState(0), [tries, setTries] = useState(0), [said, setSaid] = useState<Said | null>(null), [told, setTold] = useState<Record<string, Told>>({}), [leaving, setLeaving] = useState(false), saved = useRef<Practice | null>(null), mic = useRef(record); // `tries`: how often this one was begun again
  const form = formOf(exam), turn = turns[at], alone = phase !== MIXED && !isBrief(phase), done = Object.values(told).filter(t => t.secs > 0).length, risk = !!turn && (!said || !!said.take || (!alone && done > 0 && done < FEWEST)), way = useGuard(risk, 'practise'); useUnload(risk);
  const keep = (item: Spoken, t: Told, list = turns) => { const now = { ...told, [item.id]: t }; setTold(now); const p = practiceOfTalk(phase, list, now, saved.current); if (p) { saved.current = p; store.update(x => addPractice(x, exam.id, p)); } };
  /** Each tap that brings a new exercise gets the sound and the microphone ready for what comes later by itself. */
  const tapped = () => { hearing.player.stop(); hearing.player.open(); hands?.wake(); setSaid(null); };
  const next = () => { tapped(); setTries(0); setAt(at + 1); }, over = (x: Said) => { setSaid(x); if (!turn!.again) keep(turn!.item, { ticked: [], missed: [], ...told[turn!.item.id], secs: Math.max(told[turn!.item.id]?.secs ?? 0, x.secs) }); };
  const tick = (more: Pick<Told, 'ticked' | 'missed'>, list = turns) => { if (!turn!.again) keep(turn!.item, { secs: told[turn!.item.id]?.secs ?? 0, ...more }, list); };
  const answered = (yes: boolean) => { const list = yes || turn!.again ? turns : [...turns, { item: turn!.item, again: true as const }]; setTurns(list); tick(hadIt(turn!.item, yes), list); next(); };
  const exit = () => (risk ? way.exit() : onExit()); if (!turn) return <Ending turns={turns} told={told} counted={!!saved.current} title={title} onAgain={onAgain} onExit={exit} />;
  const { item, again } = turn, counted = turns.filter(t => !t.again).length, leave = () => (risk ? setLeaving(true) : onExit()), key = `${at} ${tries}`;
  const question = (leaving || way.asked) && <LeaveQuestion title="Leave this exercise?" way={{ ...way, stay: () => { setLeaving(false); way.stay(); } }}>{said?.take ? 'Your recording is only on this page. If you leave it, the recording is gone.' : 'This exercise is not finished.'}{!alone && done > 0 && (done < FEWEST ? ' A round is saved from the third exercise on, so nothing of it is kept.' : ' What you did before is saved.')}</LeaveQuestion>;
  const props = { title, aside: alone ? null : <p class="timer">{again ? 'Again' : `${at + 1} of ${counted}`}</p>, onLeave: leave };
  return <>{said ? <After key={key} {...props} item={item} said={said} alone={alone} again={!!again} last={at === turns.length - 1} hearing={hearing} onTick={ts => tick(ticksOf(item, ts))} onRedo={() => { tapped(); setTries(tries + 1); }} onNext={next} onAnswered={answered} onAgain={onAgain} onExit={exit} />
    : hasSound(item) ? <Heard key={key} {...props} form={form} item={item} timed={timed} mic={mic} hands={hands} hearing={hearing} onDone={over} onPass={next} /> : <Speak key={key} {...props} form={form} item={item} timed={timed} mic={mic} hands={hands} onDone={over} />}{question}</>;
}

interface Place { title: string; aside: ComponentChildren; onLeave: () => void }
/** `onCut`: this is the test. Nothing begins sooner, nothing waits, and nothing is heard again. It hears of a sound that something has cut. */
interface Speaking extends Place { form: Form; item: Spoken; timed: boolean; mic: { current: boolean }; hands: Hands | null; onCut?: () => void; onDone: (x: Said) => void }
/** The sound comes first, once, and then the time to get ready. */
export function Heard({ item, hearing, onPass, ...rest }: Omit<Speaking, 'item'> & { item: SpokenTo; hearing: Hearing; onPass: () => void }) {
  const { o, left, play, again } = useOnce(rest.form, item, hearing, rest.onCut); if (o.is === 'over') return <Speak item={item} heard {...rest} />;
  const main = o.is === 'look' && !rest.onCut ? <button key="main" type="button" class="btn main" onClick={play}>Play it now</button> : o.is === 'cut' ? <button key="main" type="button" class="btn main" onClick={() => { hearing.player.open(); rest.hands?.wake(); again(); }}>Start this exercise again</button> : o.is === 'blocked' || o.is === 'missing' ? <button key="main" type="button" class="btn main" onClick={play}>Play the sound</button> : <button key="main" type="button" class="btn main" aria-disabled>{rest.onCut ? 'Next' : 'Listen'}</button>;
  return <Session title={rest.title} onLeave={rest.onLeave} aside={rest.aside} scrollKey="do" actions={<>{main}{o.is === 'missing' && <button type="button" class="btn quiet" onClick={onPass}>Go on without it</button>}</>}>
    <Bar o={o} left={left} soon="The sound starts in" /><Head item={item} />
    {o.is === 'blocked' ? <Says>Your browser wants a tap before it plays a sound.</Says> : o.is === 'missing' ? <Says>This sound is not here. Check your connection. If you go on without it, this exercise is not counted.</Says> : o.is === 'cut' && <Says>The sound was interrupted. Start this exercise again: it still counts once.</Says>}
    <Matter item={item} /><p class="sr" role="status">{o.is === 'look' && `The sound starts in ${item.look ?? placeOf(rest.form, item.kind).look} seconds.`}</p>
  </Session>;
}
export const Says = ({ children }: { children: ComponentChildren }) => <p class="msg" role="alert"><Icon name="info" size={20} /> <span>{children}</span></p>;
function Head({ item, focus = true }: { item: Spoken; focus?: boolean }) { const top = useRef<HTMLHeadingElement>(null); useLayoutEffect(() => { if (focus) top.current?.focus({ preventScroll: true }); }, []); return <header class="item-head"><h1 ref={top} tabIndex={-1}>{item.title}</h1><p>{DO[item.kind]}</p></header>; }
/** What stays on the page while somebody gets ready and speaks. */
const Matter = ({ item }: { item: Spoken }) => (item.kind === 'intro' ? <section class="card"><p>{item.prompt}</p></section> : item.kind === 'read-aloud' ? <section class="card reading"><Paragraphs text={item.text} /></section> : item.kind === 'situation' ? <section class="card"><Paragraphs text={item.text} /></section> : item.kind === 'figure' ? <Figures of={[item.figure]} /> : null);

const NOW: Record<Speech['is'], [IconName, string]> = { prepare: ['clock', 'Get ready'], wait: ['info', 'Your turn'], opening: ['clock', 'Starting the microphone'], speaking: ['practise', 'Speak now'], over: ['tick', 'Finished'] };
/** The time to get ready, and the time to speak. The words change each time, so nobody needs a tone or a colour. */
export function Speak({ form, item, heard = false, timed, mic, hands, title, aside, onCut, onLeave, onDone }: Speaking & { heard?: boolean }) {
  const { prepare, speak } = timesOf(form, item.kind), secs = timed ? speak : null;
  const [s, set] = useState(() => { const x = say.ready(timed ? prepare : null, Date.now()); return timed || !heard ? x : say.holdOn(x); }), ref = useRef(s), [now, setNow] = useState(Date.now), [problem, setProblem] = useState(''), taking = useRef<Taking | null>(null), stop = useRef<AbortController | null>(null), meter = useRef<HTMLMeterElement>(null), finished = useRef(false);
  const act = (f: (s: Speech, now: number) => Speech): boolean => { const t = Date.now(), was = ref.current, is = ref.current = f(was, t); set(is); setNow(t); return is !== was; };
  const done = (x: Said) => { if (finished.current) return; finished.current = true; onDone(x); };
  /** Without a recording. The seconds are those between the two taps, or until the time is over, while the page could be seen. */
  const aloud = () => { const was = say.spokenFor(ref.current, secs ?? ownMost(item.kind), Date.now()); if (act(say.over)) done({ take: null, secs: was }); };
  /** `alone`: nobody has tapped, so there is a moment between the sound and the microphone. */
  async function start(alone: boolean) {
    if (alone && mic.current && !hands?.on) { act(say.holdOn); return; } // here the microphone needs a tap
    if (!act(say.open)) return; const { turn } = ref.current; setProblem('');
    if (!mic.current) { act((x, t) => say.speaks(x, turn, secs, t)); if (document.hidden) act(say.unseen); return; }
    const renewed = !alone && !!hands?.renews(); // after a lock or a call. The tap opens the microphone as it always did, and then the next one can come by itself again
    const mine = stop.current = new AbortController(), level = (l: number) => { if (meter.current) meter.current.value = l; }, most = secs ?? ownMost(item.kind);
    try {
      if (alone && heard) await new Promise(r => setTimeout(r, OPENS)); if (mine.signal.aborted) return;
      const r = hands?.on ? await hands.turn({ kind: 'answer', begun: true, most }, mine.signal, level, () => {}) : await recordTurn(most, mine.signal, level); if (mine.signal.aborted) return;
      if (!r) { act(say.holdOn); setProblem(CUT.hidden!); return; } if (renewed) hands!.back(); else if (alone) hands?.opened();
      taking.current = r; act((x, t) => say.speaks(x, turn, secs, t)); const take = await r.done; taking.current = null; if (mine.signal.aborted) return;
      if (hands?.asks) hands.on = false; // the browser asks each time, so the rest goes on with taps
      act(say.over); done(take && take.secs > 0 && !take.silent ? { take, secs: take.secs, ...(take.cut && CUT[take.cut] && { cut: CUT[take.cut]! }) } : { take: null, secs: 0, cut: (take?.cut && CUT[take.cut]) || SILENT });
    } catch (e) {
      if (mine.signal.aborted) return; const what = e instanceof MicError ? e.problem : 'busy'; act(say.holdOn);
      if (what === 'busy') { if (hands?.on) hands.fail(); setProblem(`${MIC.busy} Tap to try again.`); } else { mic.current = false; setProblem(`${MIC[what]} You can speak without recording.`); }
    }
  }
  const latest = useRef(start); latest.current = start;
  useLayoutEffect(() => {
    const awake = stayAwake(), timer = setInterval(() => { const t = Date.now(); if (say.isDue(ref.current, t)) { if (ref.current.is === 'prepare' && onCut && document.hidden) { if (act(say.lapse)) done({ take: null, secs: 0, cut: CUT.hidden! }); } else if (ref.current.is === 'prepare') void latest.current(true); else if (!taking.current) aloud(); /* a recording ends by itself */ } setNow(t); }, 200);
    const seen = () => { if (onCut) return void act(document.hidden ? say.unseen : say.seen); if (!document.hidden) return void act(say.back); act(say.away); if (ref.current.is === 'speaking' && !taking.current) aloud(); };
    if (timed && !prepare) void start(true); if (document.hidden) seen(); document.addEventListener('visibilitychange', seen);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', seen); stop.current?.abort(); awake(); };
  }, []);
  const left = say.leftOf(s, now), rec = mic.current, [icon, what] = NOW[s.is];
  const main = s.is === 'speaking' ? <button key="main" type="button" class="btn main" onClick={() => (taking.current ? taking.current.stop() : aloud())}>{onCut ? 'Next' : rec ? 'Stop' : 'I have finished'}</button> : s.is === 'opening' || s.is === 'over' || (onCut && s.is === 'prepare') ? <button key="main" type="button" class="btn main" aria-disabled>{onCut ? 'Next' : rec ? 'Starting…' : 'Speak'}</button> : <button key="main" type="button" class="btn main" onClick={() => void start(false)}>{rec ? 'Record' : 'Speak'}{s.is === 'prepare' && timed && ' now'}</button>;
  return <Session title={title} onLeave={onLeave} aside={aside} scrollKey="do" actions={<>{main}{s.is === 'wait' && rec && !!problem && <button type="button" class="btn quiet" onClick={() => { mic.current = false; void start(false); }}>Without recording</button>}</>}>
    <div class={`soundbar once saying ${s.is}`}><Icon name={icon} size={22} /><p><b>{s.is === 'opening' && !rec ? NOW.speaking[1] : what}</b>{left !== null && <span class="count"> {minutes(left)}</span>}{s.is === 'speaking' && rec && <meter ref={meter} min={0} max={0.6} value={0} aria-label="Sound level" />}</p></div>
    <Head item={item} focus={!heard} />{problem && <Says>{problem}</Says>}<Matter item={item} />
    <p class="sr" role="status">{s.is === 'prepare' && left !== null ? `Get ready. You have ${inWords(prepare)}.` : s.is === 'speaking' ? `Speak now.${rec ? ' We are recording.' : ''}` : ''}</p>
  </Session>;
}

/* ---------- Afterwards ---------- */
/** The recording, the original, and what it can be compared with. The model comes when somebody asks for it. */
function After({ item, said, alone, again, last, hearing, title, aside, onLeave, onTick, onRedo, onNext, onAnswered, onAgain, onExit }: Place & { item: Spoken; said: Said; alone: boolean; again: boolean; last: boolean; hearing: Hearing; onTick: (ticks: string[]) => void; onRedo: () => void; onNext: () => void; onAnswered: (yes: boolean) => void; onAgain: () => void; onExit: () => void }) {
  const [open, setOpen] = useState(!('model' in item)), end = last ? (again || !alone ? 'End the round' : '') : 'Next';
  const actions = item.kind === 'short-answer' ? <><button type="button" class="btn even" onClick={() => onAnswered(false)}>Not yet</button><button type="button" class="btn even" onClick={() => onAnswered(true)}>I had it</button></>
    : !open ? <button type="button" class="btn main" onClick={() => setOpen(true)}>Show an example</button> : alone ? <><button type="button" class="btn main" onClick={item.kind === 'intro' ? onRedo : onAgain}>{item.kind === 'intro' ? 'Do it again' : 'Another one'}</button><BackButton to="Practise" onClick={onExit} /></> : <button type="button" class="btn main" onClick={onNext}>{end}</button>;
  return <Session title={title} {...(alone && open && { back: 'Practise' })} onLeave={alone && open ? onExit : onLeave} aside={aside} scrollKey="after" actions={actions}><Compare item={item} said={said} open={open} again={again} hearing={hearing} onTick={onTick} onRedo={onRedo} /></Session>;
}
/** Without `onRedo` it is a look back at the test: there the model is folded, and the recording stays as long as the page. */
export function Compare({ item, said, open, again = false, hearing, onTick, onRedo }: { item: Spoken; said: Said; open: boolean; again?: boolean; hearing: Hearing; onTick?: (ticks: string[]) => void; onRedo?: () => void }) {
  const { player, sound } = hearing, [mine, setMine] = useState(false), [ticks, setTicks] = useState<string[]>([]), top = useRef<HTMLHeadingElement>(null), model = useRef<HTMLHeadingElement>(null), points = pointsOf(item), on = sound === 'playing' || sound === 'loading', yours = mine && on;
  useLayoutEffect(() => { top.current?.focus({ preventScroll: true }); return () => player.stop(); }, []); // at once: after the next paint it would take the focus from a quick key, and stop the sound of the next exercise
  useEffect(() => { if (open && 'model' in item) { model.current?.scrollIntoView({ block: 'start' }); model.current?.focus({ preventScroll: true }); } }, [open]);
  const listen = () => { if (yours) player.stop(); else { setMine(true); void player.play(said.take!.blob); } };
  return <>
    <header class="item-head"><h1 ref={top} tabIndex={-1}>{said.take ? 'Listen to yourself' : said.secs ? 'Compare' : 'Nothing was recorded'}</h1><p><b>{asSentence(item.title)}</b> {said.secs > 0 && `You spoke for ${inWords(Math.max(1, said.secs))}.`}{again && ' Not counted this time.'}</p></header>
    {said.cut && <Says>{said.cut}</Says>}
    {(onRedo || said.secs > 0 || item.kind === 'short-answer') && <section class="card" aria-label="Your turn">{item.kind === 'short-answer' && <Answers item={item} />}{!said.take && said.secs > 0 && <p>There is no recording. Compare from memory.</p>}
      <div class="row">{said.take && <button type="button" class="btn" data-now={yours} onClick={listen}><Icon name={yours ? 'close' : 'play'} size={20} /> {yours ? 'Stop' : 'Your recording'}</button>}{item.kind !== 'intro' && onRedo && <button type="button" class="btn quiet" onClick={onRedo}>Do it again</button>}</div>{sound === 'blocked' && <p role="alert">Your browser did not play it. Tap again.</p>}{said.take && onRedo && <p class="soft">It is deleted when you go on or leave.</p>}</section>}
    {item.kind === 'repeat' && <section class="card"><h2>The sentence</h2><p class="heard-sentence">{item.recording.turns[0]!.text}</p></section>}
    {said.take && <HeardIt item={item} wav={said.take.blob} />}
    {hasSound(item) && <div onClickCapture={() => setMine(false)}><Replay of={item.recording} hearing={yours ? { ...hearing, sound: 'idle' } : hearing} words={item.kind === 'retell' || item.kind === 'discussion'} /></div>}
    {points.length > 0 && <section class="card"><h2>{item.kind === 'figure' ? 'The main points' : `The main points of the ${item.kind === 'discussion' ? 'discussion' : 'talk'}`}</h2><p>Tick each one that you said. Your words can be different.</p><Checks list={[...points]} ticks={ticks} disabled={false} onChange={ts => { setTicks(ts); onTick?.(ts); }} /></section>}
    {open && 'model' in item && <section class="card"><h2 ref={model} tabIndex={-1}>An example</h2><p class="soft">There are many other good answers.</p><Paragraphs text={item.model} /></section>}
    {!onRedo && 'model' in item && <section class="card flat"><details><summary>Show an example</summary><p class="soft">There are many other good answers.</p><Paragraphs text={item.model} /></details></section>}
    <Matter item={item} />{!hasSound(item) || item.kind !== 'short-answer' ? <p class="soft">{JUDGE} Only you, or a person who listens, can say how good it was.</p> : null}
  </>;
}
/** “An apple” is as right as “apple”, and the page says so once. */
const Answers = ({ item }: { item: Extract<Spoken, { kind: 'short-answer' }> }) => { const [first, ...more] = answersOf(item); return <><p>{item.recording.turns[0]!.text}</p><p class="heard-sentence"><b>{first}</b></p>{more.length > 0 && <p>Also right: {more.join(', ')}.</p>}<p class="soft">“A”, “an” or “the” before it does not matter.</p></>; };

function Ending({ turns, told, counted, title, onAgain, onExit }: { turns: readonly Turn[]; told: Readonly<Record<string, Told>>; counted: boolean; title: string; onAgain: () => void; onExit: () => void }) {
  const all = turns.flatMap(t => (t.again ? [] : [t.item])), secs = all.reduce((n, i) => n + (told[i.id]?.secs ?? 0), 0), did = all.filter(i => told[i.id]?.secs).length;
  return <Session title={title} back="Practise" onLeave={onExit} scrollKey="end" actions={<><button type="button" class="btn main" onClick={onAgain}>Another round</button><BackButton to="Practise" onClick={onExit} /></>}>
    <Title sub={secs ? `You spoke for ${inWords(Math.max(1, secs))} in ${plural(did, 'exercise')}.${counted ? '' : ' That is too little to count.'}` : 'You did not speak this time, so this is not counted.'}>End of the round</Title>
    <section class="card flat"><h2 class="sr">One by one</h2><ol class="results">{all.map(i => { const t = told[i.id]; return <li key={i.id}><p><b>{i.title}</b></p><p class="soft">{t?.secs ? inWords(Math.max(1, t.secs)) : 'Not counted'}{t && t.ticked.length + t.missed.length > 0 && (t.ticked.length ? '. You had it.' : '. Not yet.')}</p></li>; })}</ol></section>
  </Session>;
}
