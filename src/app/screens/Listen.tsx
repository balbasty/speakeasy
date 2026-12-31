import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { inWords, minutes } from '../lib/clock.ts';
import { soundsOf } from '../lib/exams.ts';
import { canCheck, check, counts, cueOf, cut, ended, exerciseOf, goOn, halt, inSet, isChecked, isOver, isRunning, left, listen, mixOf, moreTime, noSound, onward, placeOf, soon, soundsIn, startAgain, thingOf, tick, timeIn, tryAgain, type Course, type Hearing, type Thing } from '../lib/listen.ts';
import { uses } from '../lib/next.ts';
import { GAP_MAX, gapsOf, heardScore, isBegun, practiceHeard, proofsOf, type Answers } from '../lib/paper.ts';
import { MIX, inLetters, nameOf, peopleIn, shortOf, takesOf } from '../lib/phases.ts';
import { Player, type Sound } from '../lib/player.ts';
import { go, useGuard, useUnload } from '../lib/router.ts';
import { addPractice, type Practice } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { asked, blocksOf, hereFor, isOnce, type Block, type Exam, type HeardPhase, type Recording, type Speaker, type ToHear } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { asSentence, Dialog, Icon, Title, plain, plural, upper, type IconName } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { scoresOf, unknown } from './abouts.tsx';
import type { Way } from './MockTalk.tsx';
import { Choice } from './Practice.tsx';
import { Blocks, Choices, Chosen, Lines, Typed, onEnter } from './Sheets.tsx';

/** The listening with marked answers: no examiner and no microphone. What the learner chooses and types stays in the memory of this page. Only how many answers were right is saved: see practiceHeard. */

const PATIENCE = 45_000; // so long may nothing of a recording arrive, on a slow connection
/** Who hears what the player does. */
export type Ears = { current: { sound: (s: Sound) => void; cut: () => void } | null };
/** The player of a page. `sound`: what it does now. */
export function useListener(exam: Exam): { player: Player; on: Ears; sound: Sound } {
  const [sound, setSound] = useState<Sound>('idle'), on: Ears = useRef<Ears['current']>(null), ref = useRef<Player | null>(null);
  const player = ref.current ??= new Player(soundsOf(exam), x => { setSound(x); on.current?.sound(x); }, () => { on.current?.cut(); setSound(x => (x === 'playing' ? 'idle' : x)); }, PATIENCE, true);
  useEffect(() => () => { player.close(); ref.current = null; }, []);
  return { player, on, sound };
}
const FEW = 'One to three words.', NEXT = 'What comes next?';
/** What one recording is called on the page. */
export const THING: Record<HeardPhase, string> = { finish: 'Conversation', dialogues: 'Conversation', notes: 'Talk', debate: 'Discussion', enquiry: 'Recording', briefing: 'Recording', tutorial: 'Recording', lecture: 'Recording', clips: 'Recording', exchange: 'Section', account: 'Talk' };
export const TASK: Record<HeardPhase, string> = { finish: 'Choose the line that comes next.', dialogues: 'Choose the best answer for each question.', notes: `Write what you hear. ${FEW}`, debate: 'Choose the best answer for each question.', enquiry: '', briefing: '', tutorial: '', lecture: '', clips: 'Choose the best answer.', exchange: '', account: '' };

/** What the narrator says about a recording, without the number of the part and those of the questions: they stand on the page. */
export const aboutIt = (x: ToHear): string => (x.context?.text ?? '').split(/(?<=[.!?]) /).filter(s => !/^Part \d|\bquestions? \d/i.test(s)).join(' ');

/* ---------- The questions ---------- */
/** A notepad with gaps. Enter goes to the next one. */
function Notes({ of, answers, onAnswer }: { of: Extract<Block, { type: 'gaps' }>; answers: Answers; onAnswer: (id: string, value: string) => void }) {
  const box = useRef<HTMLDivElement>(null), next = onEnter(box);
  if (of.groups.some(g => g.text)) return <section class="card"><h2>Your notes</h2><p class="soft">{FEW}</p><Lines q={of} answers={answers} onAnswer={onAnswer} /></section>; // with lines that have no gap
  return <div class="card notepad" ref={box}>{of.groups.map((g, k) => <div key={k}><h2>{g.heading}</h2><p id="few" class="soft">{FEW}</p>{g.items.map(i => { const [before = '', after = ''] = i.sentence.split('___'); return <p key={i.id}><span aria-hidden="true">{i.n}. {before}</span>
    <input type="text" value={answers[i.id] ?? ''} maxLength={GAP_MAX} aria-label={`Question ${i.n}: ${before.replace(/:\s*$/, '')}, gap${after.trim() && ` ${after}`}`} aria-describedby="few" autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="next" ref={plain} onKeyDown={next} onInput={e => onAnswer(i.id, e.currentTarget.value)} />{after && <span aria-hidden="true">{after}</span>}</p>; })}</div>)}</div>;
}
export const Questions = ({ of: { questions: q }, ...rest }: { of: ToHear; answers: Answers; onAnswer: (id: string, value: string) => void }) => (Array.isArray(q) ? <Blocks of={q} {...rest} /> : q.type === 'gaps' ? <Notes of={q} {...rest} />
  : <>{q.items.map(i => <section key={i.id} class="card"><Choices of={i} ask={NEXT} now={rest.answers[i.id] ?? ''} onAnswer={rest.onAnswer} /></section>)}</>);

/* ---------- Afterwards ---------- */
const nameFor = (s: Speaker) => (s.as ? upper(s.as) : s.sex === 'f' ? 'Woman' : 'Man');
/** What was said, with the words that show the answers. They are bold and coloured, and the number of the question stands beside them. */
function Transcript({ of: { speakers, turns }, proofs }: { of: Recording; proofs: ReturnType<typeof proofsOf> }) {
  const marked = (text: string): ComponentChildren => {
    const at = proofs.flatMap(p => { const from = text.indexOf(p.proof); return from < 0 ? [] : [{ from, to: from + p.proof.length, n: [p.n] }]; }).sort((a, b) => a.from - b.from), parts: typeof at = [];
    for (const x of at) { const was = parts.at(-1); if (was && x.from < was.to) { was.to = Math.max(was.to, x.to); was.n.push(...x.n); } else parts.push(x); }
    let done = 0; return <>{parts.map(x => { const before = text.slice(done, x.from); done = x.to; return <>{before}<mark>{text.slice(x.from, x.to)} <small>({x.n.join(', ')})</small></mark></>; })}{text.slice(done)}</>;
  };
  return <div class="transcript">{turns.map((t, i) => <p key={i}>{speakers.length > 1 && <b>{nameFor(speakers[t.by]!)}: </b>}{marked(t.text)}</p>)}</div>;
}
/** One recording, marked: each question, what was said, and the sound as often as somebody likes. `replay`: what the player does with it. */
export function Marked({ of: x, answers, replay, onReplay }: { of: ToHear; answers: Answers; replay: Sound; onReplay: () => void }) {
  const { questions: q, recording } = x, playing = replay === 'playing' || replay === 'loading';
  return <>
    {Array.isArray(q) ? <Blocks of={q} answers={answers} /> : <section class="card"><h2>{q.type === 'gaps' ? 'Your notes' : 'Your answers'}</h2>{q.type === 'gaps' ? <Typed of={gapsOf(q)} answers={answers} /> : <ol class="results">{q.items.map(i => <Chosen key={i.id} of={i} ask={i.ask ?? NEXT} now={answers[i.id] ?? ''} />)}</ol>}</section>}
    <section class="card"><h2>Listen again</h2><p>Listen again and read along. You can do this as often as you like.</p><p class="row"><button type="button" class="btn" onClick={onReplay}><Icon name={playing ? 'close' : 'play'} size={20} /> {playing ? 'Stop' : 'Listen again'}</button></p>{replay === 'missing' && <p role="alert">This sound is not here. Check your connection, and try again.</p>}
      <details><summary>Read what was said</summary><Transcript of={recording} proofs={proofsOf(x)} /></details></section></>;
}
export const Honest = ({ exam }: { exam: Exam }) => (isOnce(exam.heard!) ? <><p>This is not a score. The app cannot tell you your result in the real test.</p><p class="soft">All questions are written for this app. No teacher has checked them. The voices are made by a computer, and they are only British and American. In the real test you hear people, also from Australia and New Zealand.</p></> : <><p>{scoresOf(exam)} So this app cannot tell you {unknown(exam)}.</p><p class="soft">All questions are written for this app. No teacher has checked them. The voices are made by a computer; in the real test you hear people.</p></>);
/** Has any of its questions an answer? */
export const isTried = (x: ToHear, answers: Answers) => blocksOf(x).some(q => isBegun(q, answers));
export const inWordsOf = ([right, of]: readonly [number, number], tried: boolean) => (of > 1 ? `${right} of ${of} right` : right ? 'Right' : tried ? 'Not right' : 'No answer');
const uncounted = (m: Hearing, x: ToHear, answers: Answers): string | null => (m.silent.includes(x.id) ? 'There was no sound, so this is not counted.' : m.again.includes(x.id) ? 'You started this one again, so it is not counted.' : !isTried(x, answers) ? 'You gave no answer, so this is not counted.' : null);

/* ---------- While it plays ---------- */
/** What happens now, in a few words, and a sign for it. */
function nowOf(m: Hearing): [IconName, string] {
  const c = cueOf(m), place = placeOf(m);
  if (m.held) return ['pause', m.held === 'cut' ? 'Interrupted' : 'Paused'];
  if (c?.is === 'answer') return m.silent.length && m.silent.includes(thingOf(m)!.item.id) ? ['info', 'No sound'] : ['tick', m.course.plays > 1 ? 'Both times are over' : 'The recording is over'];
  if (c?.is === 'wait') return ['clock', c.why === 'read' ? 'Time to read' : c.why === 'between' ? 'Second time in' : 'Next'];
  return c?.is === 'hear' ? ['play', m.course.plays < 2 ? 'You hear this once' : c.time === 1 ? 'First time' : 'Second time'] : ['play', place?.time ? 'Second time' : 'Listen'];
}
/** What a screen reader says. It changes only while nothing is to be heard, so that two voices never speak at once. */
function saysOf(m: Hearing, was: string): string {
  const c = cueOf(m), t = thingOf(m), place = placeOf(m); if (!c || !t || isChecked(m)) return '';
  if (m.held) return m.held === 'cut' ? 'The sound was interrupted. Choose Go on.' : 'Paused.';
  const which = place && place.of > 1 ? `${THING[c.part]} ${place.n}. ` : '';
  return c.is === 'wait' ? (m.free ? `${which}Take your time to read.` : c.why === 'read' ? `${which}Time to read: ${inWords(c.ms / 1000)}.` : `The second time comes in ${inWords(c.ms / 1000)}.`) : c.is === 'answer' ? (m.silent.includes(t.item.id) ? 'There is no sound.' : 'Now check your answers.') : was;
}
/** Runs a course on the player: starts what must be heard, counts the pauses down, and notices when something from outside comes between. */
export function useHearing(player: Player, on: Ears, course: Course) {
  const [m, set] = useState(() => listen(course, Date.now())), ref = useRef(m), [now, setNow] = useState(Date.now), last = useRef<Sound>('idle'), begun = useRef(false);
  const act = (f: (m: Hearing, now: number) => Hearing) => { const t = Date.now(), next = f(ref.current, t); if (next !== ref.current) { ref.current = next; set(next); setNow(t); } return next; };
  /** Held already, so the sound has to follow. One that had not begun yet begins later, from its beginning. */
  const quiet = () => { if (ref.current.held && !player.hold()) player.stop(); };
  on.current = { sound: s => { last.current = s; if (s === 'playing') begun.current = true; }, cut: () => act(cut) };
  useLayoutEffect(() => {
    const c = cueOf(m), turn = m.go; begun.current = false;
    if (!c || (c.is !== 'say' && c.is !== 'hear')) return player.stop();
    void player.play(...(c.is === 'say' ? c.ids : [c.id])).then(() => act((x, t) => (last.current === 'missing' ? noSound(x, turn, t) : last.current === 'blocked' && x.go === turn ? cut(x, t) : ended(x, turn, t))));
  }, [m.go]);
  const counting = left(m, now) !== null && !m.held;
  useEffect(() => { if (!counting) return; const timer = setInterval(() => { act(tick); setNow(Date.now()); }, 200); return () => clearInterval(timer); }, [counting, m.go]);
  useEffect(() => { const hidden = () => { if (document.hidden && isRunning(ref.current)) { act(cut); quiet(); } }; document.addEventListener('visibilitychange', hidden); return () => document.removeEventListener('visibilitychange', hidden); }, []);
  return {
    m, act, now,
    pause() { act(halt); quiet(); },
    async goOn() {
      const c = cueOf(ref.current), sound = c?.is === 'say' || c?.is === 'hear'; if (!ref.current.held) return;
      const kept = !sound || await player.goOn(); if (document.hidden) return quiet(); // away again already
      act((x, t) => goOn(x, !kept, t, begun.current));
    },
  };
}

interface Done { m: Hearing; answers: Answers }
/** An exercise as it goes: questions while the recording plays, and after each one what was right. */
function Exercise({ exam, title, course, player, on, replay, way, onSave, onRisk, onDone, onAgain, onExit }: { exam: Exam; title: string; course: Course; player: Player; on: Ears; replay: Sound; way: Way; onSave: (p: Practice) => void; onRisk: (on: boolean) => void; onDone: (d: Done) => void; onAgain: () => void; onExit: () => void }) {
  const { m, act, now, pause, goOn: on_ } = useHearing(player, on, course), [answers, setAnswers] = useState<Answers>({}), [leaving, setLeaving] = useState(false), [late, setLate] = useState(false), says = useRef(''), bar = useRef<HTMLButtonElement>(null), saved = useRef<Partial<Record<HeardPhase, Practice>>>({});
  const c = cueOf(m), t = thingOf(m) ?? course.things[0]!, { item, phase } = t, at = course.things.indexOf(t), own = course.things.filter(x => x.phase === phase), checked = isChecked(m), many = course.things.length > 1, final = at === course.things.length - 1, name = own.length > 1 ? `${THING[phase]} ${own.indexOf(t) + 1} of ${own.length}` : nameOf(exam, phase), silent = m.silent.includes(item.id), time = left(m, now), asks = leaving || way.asked;
  says.current = saysOf(m, says.current);
  useEffect(() => stayAwake(), []);
  // On a slow connection the page must not say that something plays.
  useEffect(() => { if (replay !== 'loading') return setLate(false); const t = setTimeout(() => setLate(true), 500); return () => clearTimeout(t); }, [replay]);
  // Before the page is painted: somebody who sees the marks and goes back at once must not be asked.
  useLayoutEffect(() => { onRisk(!checked && !isOver(m)); }, [checked, isOver(m)]);
  useEffect(() => { if (asks) pause(); }, [asks]);
  useEffect(() => { if (isOver(m)) onDone({ m, answers }); }, [m.at]);
  useEffect(() => { player.prepare(course.things.slice(at, at + 2).map(x => x.item.recording.id)); }, [at]); // the next one is there before it is needed
  /** What counts so far is saved at once, each time under the same id. Each part has a practice of its own. */
  const mark = () => {
    const x = act(check), done = own.map(y => y.item).filter(y => counts(x, y.id) && isTried(y, answers)), p = done.includes(item) ? practiceHeard(phase, done, answers, timeIn(x, phase, Date.now()), saved.current[phase]) : null;
    if (p) { saved.current[phase] = p; store.update(s => addPractice(s, exam.id, p)); onSave(p); }
  };
  const then = (f: (m: Hearing, now: number) => Hearing) => { bar.current?.focus({ preventScroll: true }); act(f); }, stay = () => { setLeaving(false); way.stay(); };
  if (!c) return null;
  const between = c.is === 'wait' && c.why === 'between', reading = c.is === 'wait' && c.why === 'read', [icon, what] = late && c.is !== 'wait' && !m.held ? ['clock', 'Getting the sound'] as const : nowOf(m);
  const next = () => { player.stop(); act(onward); }, single = final && !many;
  if (checked) return (
    <Session title={title} {...(single && { back: 'Practise' })} onLeave={onExit} scrollKey={`marked ${at}`} actions={single ? <><button type="button" class="btn main" onClick={onAgain}>Practise again</button><BackButton to="Practise" onClick={onExit} /></> : <button type="button" class="btn main" onClick={next}>{final ? 'See how it went' : `Next ${THING[course.things[at + 1]!.phase].toLowerCase()}`}</button>}>
      <Title key={`marked ${at}`} sub={<>{many ? `${name}: ${asSentence(item.title)} ` : `${asSentence(item.title)} `}{uncounted(m, item, answers)}</>} {...(single && { art: <Spot part={phase} /> })}>{inWordsOf(heardScore(item, answers), isTried(item, answers))}</Title>
      <Marked of={item} answers={answers} replay={replay} onReplay={() => { if (replay === 'playing' || replay === 'loading') player.stop(); else void player.play(item.recording.id); }} />
      {single && <section class="card"><Honest exam={exam} /></section>}
    </Session>
  );
  return (
    <Session title={title} onLeave={() => setLeaving(true)} scrollKey={`ask ${at}`}
      actions={m.held ? <button type="button" class="btn main" onClick={() => void on_()}>Go on</button>
        : silent && c.is === 'answer' ? <><button type="button" class="btn main" onClick={() => then(tryAgain)}>Try again</button><button type="button" class="btn quiet" onClick={() => { act(check); next(); }}>Go on without it</button></>
        : reading ? <><button type="button" class="btn main" onClick={() => then(soon)}>{m.free ? 'I am ready: play it' : 'Play it now'}</button>{!m.free && <button type="button" class="btn quiet" onClick={() => act(moreTime)}>More time to read</button>}</>
        : <>{between && <button type="button" class="btn" onClick={() => then(soon)}>Play the second time now</button>}
          {canCheck(m) ? <button type="button" class={c.is === 'answer' ? 'btn main' : 'btn'} onClick={mark}>{c.is === 'answer' ? 'Check' : 'Check now'}</button> : <button type="button" class="btn" onClick={pause}>Pause</button>}
          {!!m.plays[item.recording.id] && !between && <button type="button" class="btn quiet" onClick={() => then(startAgain)}>Start this one again</button>}</>}>
      <div class="soundbar"><Icon name={icon} size={22} /><p><b>{m.free ? 'Time to read' : what}</b>{time !== null && !m.held && c.is === 'wait' && c.why !== 'pause' && <span class="count"> {minutes(time)}</span>}</p>
        <button ref={bar} type="button" class="iconbtn" aria-label={m.held ? 'Go on' : 'Pause'} aria-disabled={!m.held && !isRunning(m)} onClick={() => { if (m.held) void on_(); else pause(); }}><Icon name={m.held ? 'play' : 'pause'} /></button></div>
      <Title key={`ask ${at}`} sub={[aboutIt(item), TASK[phase], course.plays < 2 && !final && !course.things[at + 1]!.item.context && 'The narrator names all ten questions. The last ones come with the second recording.'].filter(Boolean).join(' ')}>{name}</Title>
      {silent && c.is === 'answer' && <section class="card" role="alert"><p>This recording is not here. Check your connection and try again, or go on without it. It is then not counted.</p></section>}
      {m.held === 'cut' && <p class="msg"><Icon name="info" size={20} /> <span>The sound was interrupted. It goes on from where it stopped.</span></p>}
      <Questions of={item} answers={answers} onAnswer={(id, v) => setAnswers(a => ({ ...a, [id]: v }))} />
      <p class="soft">{m.again.includes(item.id) ? `You started this one again. You hear it more than ${course.plays > 1 ? 'twice' : 'once'}, so it is not counted.` : 'You can change your answers until you check them. If you start one again, it is not counted.'}</p>
      <p class="sr" role="status">{says.current}</p>
      {asks && <Dialog title="Leave this practice?" onClose={stay}><p>{Object.keys(saved.current).length ? 'What you have checked is counted. The recording that you are in is not.' : 'This practice is not counted, and your answers are gone.'}</p>
        <p class="row"><button type="button" class="btn main" onClick={stay}>Stay</button><button type="button" class="btn" onClick={way.leave}>Leave</button></p></Dialog>}
    </Session>
  );
}

const ONE = ['You get time to read the questions.', 'You hear a recording once. Answer while it plays.', 'After each of the two recordings, the app shows what is right, and why.'];
const STEPS: Record<HeardPhase, string[]> = {
  finish: ['You see three lines. Read them first.', 'You hear a short conversation without its end, two times. Choose the line that comes next.', 'After each conversation, the app shows what is right, and why.'],
  dialogues: ['You read what the conversation is about, and two questions.', 'You hear the conversation two times. Choose the best answers.', 'After each conversation, the app shows what is right, and why.'],
  notes: ['You have half a minute to read the notes. They are in the order of the talk.', 'You hear one person talking, two times. Write one to three words in each gap, or a number.', 'Then the app shows what is right, and why. A wrong letter makes an answer wrong.'],
  debate: ['You have one minute to read six questions.', 'You hear a woman and a man who do not fully agree, two times. Choose the best answers.', 'Then the app shows what is right, and why.'],
  enquiry: ONE, briefing: ONE, tutorial: ONE, lecture: ONE,
  clips: ['You see one question with three choices. Read it first.', 'You hear a short recording two times. Choose the best answer.', 'After each recording, the app shows what is right, and why.'],
  exchange: ['Section 1 has three sentences to complete, and section 2 has seven questions. You get time to read before each.', 'You hear a section two times. Answer while it plays.', 'After each section, the app shows what is right, and why.'],
  account: ['You have one minute to read the notes. They are in the order of the talk.', 'You hear one person talking, two times. Write one or two words in each gap, or a number.', 'Then the app shows what is right, and why. A wrong letter makes an answer wrong.'],
};
/** Where the conversation is one stretch, and where a talk has words to choose from. */
const WHOLE_TALK = ['You have one minute to read ten questions. They are in the order of the conversation.', 'You hear a woman and a man, two times. Answer while it plays.', 'Then the app shows what is right, and why.'], FROM_LISTS = ['You have one minute to read ten sentences. They are in the order of the talk.', 'You hear one person talking, two times. Choose a word for each gap. There are two lists of ten words, and you need five of each.', 'Then the app shows what is right, and why.'];
const stepsOf = (exam: Exam, phase: HeardPhase): string[] => (phase === 'exchange' && !asked(exam, phase, 'gaps') ? WHOLE_TALK : phase === 'account' && asked(exam, phase, 'match') ? FROM_LISTS : phase === 'debate' && peopleIn(exam) > 2 ? STEPS.debate.with(1, `You hear ${inLetters(peopleIn(exam))} people who do not fully agree, two times. Choose the best answers.`) : STEPS[phase]);

/** The exercises of a page, from the start to the look back. `children`: the page before the start. It gets what to do when somebody starts. */
function Rounds({ exam, title, art, fresh, first, children }: { exam: Exam; title: string; art: HeardPhase | 'mix'; /** Things to hear again, after the end. */ fresh: () => void; /** What is likely to come, so that the first sound comes at once. */ first: readonly Thing[]; children: (begin: (things: readonly Thing[]) => void) => ComponentChildren }) {
  const [stage, setStage] = useState<{ course: Course; n: number } | Done | 'setup'>('setup'), [risk, setRisk] = useState(false), [look, setLook] = useState<number | null>(null), [kept, setKept] = useState<Practice[]>([]), way = useGuard(risk, 'practise'), { player, on, sound } = useListener(exam), exit = () => go('practise');
  useUnload(risk);
  useEffect(() => { if (stage === 'setup') player.prepare(soundsIn(exerciseOf(exam, first)).slice(0, 2)); }, [first[0]?.item.id, stage]);
  const again = () => { player.stop(); fresh(); setLook(null); setKept([]); setStage('setup'); scrollTo(0, 0); };
  if (stage === 'setup') return <>{children(things => setStage({ course: exerciseOf(exam, things), n: Date.now() }))}</>;
  if ('course' in stage) return <Exercise key={stage.n} exam={exam} title={title} course={stage.course} player={player} on={on} replay={sound} way={way} onRisk={setRisk} onSave={p => setKept(ps => [...ps.filter(x => x.id !== p.id), p])} onAgain={again} onExit={way.exit} onDone={d => { on.current = null; player.stop(); setStage(d); }} />;
  const { m, answers } = stage, { things } = m.course, counted = kept.reduce((n, p) => n + p.about.length, 0), sum = (f: (p: Practice) => number) => kept.reduce((n, p) => n + f(p), 0);
  if (look !== null) return <OneThing of={things[look]!} answers={answers} note={uncounted(m, things[look]!.item, answers)} player={player} sound={sound} scrollKey={`look ${look}`} onBack={() => setLook(null)} />;
  return <Session title={title} back="Practise" onLeave={exit} scrollKey="all" actions={<><button type="button" class="btn main" onClick={again}>Practise again</button><BackButton to="Practise" onClick={exit} /></>}>
    <Title sub={<>{counted ? `It took ${inWords(sum(p => p.secs))}. ` : 'Nothing was counted. '}{counted > 0 && counted < things.length && `${plural(things.length - counted, 'recording')} not counted.`}</>} art={<Spot part={art} />}>{counted ? inWordsOf([sum(p => p.score![0]), sum(p => p.score![1])], true) : 'How it went'}</Title>
    <section class="card"><Honest exam={exam} /></section>
    <section class="card"><h2>One by one</h2><Each of={things} from={0} answers={answers} note={x => uncounted(m, x, answers)} onOpen={i => { player.stop(); setLook(i); }} /></section>
    <p class="soft">Your answers are only on this page. When you leave it, they are gone.</p></Session>;
}
/** A list of recordings, each with how it went. `from`: the place of the first one among all. */
export const Each = ({ of, from, answers, note, onOpen }: { of: readonly Thing[]; from: number; answers: Answers; note: (x: ToHear) => string | null; onOpen: (at: number) => void }) => <ul class="topics">{of.map(({ item: x }, i) => <li key={x.id}><button type="button" onClick={() => onOpen(from + i)}><span><b>{of.length > 1 ? `${i + 1}. ` : ''}{x.title}</b><span>{inWordsOf(heardScore(x, answers), isTried(x, answers))}</span><small>{note(x) ?? ''}</small></span><Icon name="next" /></button></li>)}</ul>;
/** One recording afterwards, on a page of its own. */
export function OneThing({ of: { item }, answers, note, player, sound, scrollKey, onBack }: { of: Thing; answers: Answers; note: string | null; player: Player; sound: Sound; scrollKey: string; onBack: () => void }) {
  const back = () => { player.stop(); onBack(); }, YOURS = 'Your answers';
  return <Session title={YOURS} back={YOURS} onLeave={back} scrollKey={scrollKey} actions={<BackButton to="your answers" main onClick={back} />}>
    <Title key={scrollKey} sub={<>{asSentence(item.title)} {note}</>}>{inWordsOf(heardScore(item, answers), isTried(item, answers))}</Title>
    <Marked of={item} answers={answers} replay={sound} onReplay={() => { if (sound === 'playing' || sound === 'loading') player.stop(); else void player.play(item.recording.id); }} /></Session>;
}

const SOUND = 'This part needs sound. Use headphones if there is noise around you, and set the volume with the buttons on your phone.';
const KEPT = 'The microphone is never used. Your answers are only on this page. The app saves how many were right, which recordings you heard, and how long it took.';
const PAUSE = 'You can stop the sound at any time, and take more time to read. In the real test you cannot.';
const often = (exam: Exam) => (id: string) => uses(store.state, exam, id);
/** One part on its own, in the amount of the exam. */
export function ListenPractice({ exam, phase }: { exam: Exam; phase: HeardPhase }) {
  const s = useStore(), { sets } = exam.heard!, all = (set: string) => inSet(exam, set, [phase]), heard = (set: string) => all(set).reduce((n, t) => n + often(exam)(t.item.id), 0);
  /** What was heard least. Between equals the first set, so that the last one stays new for longest. */
  const draw = () => sets.toSorted((a, b) => heard(a.id) - heard(b.id))[0]!.id, [pick, setPick] = useState('any'), [any, setAny] = useState(draw), things = all(pick === 'any' ? any : pick), many = things.length > 1, name = nameOf(exam, phase);
  const label = (id: string, i: number) => { const own = all(id).map(t => t.item), n = own.filter(x => uses(s, exam, x.id)).length; return { value: id, name: many ? `Set ${i + 1}` : own[0]!.title, more: [!many && `${upper(own[0]!.subject)}.`, n > 0 && (n < own.length ? `Heard before: ${n} of ${own.length}.` : 'Heard before.')].filter(Boolean).join(' ') }; };
  return <Rounds exam={exam} title={name} art={phase} first={things} fresh={() => { setAny(draw()); setPick('any'); }}>{begin =>
    <Frame page="practise">
      <Title sub={<>{shortOf(exam, phase)} {upper(takesOf(exam, phase))} minutes.</>} art={<Spot part={phase} />}>{name}</Title>
      <section class="card"><h2>How it works</h2><ol class="how">{stepsOf(exam, phase).map(x => <li key={x}>{x}</li>)}</ol><p>{things.some(t => blocksOf(t.item).some(q => q.type === 'match')) ? `${PAUSE.slice(0, -1)}, and there you drag an answer to its place. Here you tap its letter.` : PAUSE}</p></section>
      {sets.length > 1 && <section class="card"><h2>What to hear</h2><Choice label="Practise with" value={pick} folded="Choose what to hear" onChange={setPick} options={[{ value: 'any', name: 'Choose for me', more: 'What you have heard least' }, ...sets.map((x, i) => label(x.id, i))]} /></section>}
      <section class="card start"><h2>Ready?</h2><p>{SOUND}</p><p class="row"><button type="button" class="btn main" onClick={() => begin(things)}>Start</button></p><p class="soft">{KEPT}</p></section>
    </Frame>}</Rounds>;
}
/** About how many minutes these take, by the time that the exam has for them. */
const about = (exam: Exam, things: readonly Thing[]) => Math.round(things.reduce((n, { phase }) => n + hereFor(exam, phase) / inSet(exam, exam.heard!.sets[0]!.id, [phase]).length, 0));
/** A few of the shorter ones, for a few minutes. */
export function ListenMix({ exam }: { exam: Exam }) {
  const draw = () => [false, true].map(long => mixOf(exam, often(exam), Math.random, long)) as [Thing[], Thing[]], [[short, long], setDrawn] = useState(draw), last = long.at(-1)!.phase;
  return <Rounds exam={exam} title={MIX.name} art="mix" first={short} fresh={() => setDrawn(draw())}>{begin =>
    <Frame page="practise">
      <Title sub={MIX.short} art={<Spot part="mix" />}>{MIX.name}</Title>
      <section class="card"><h2>How it works</h2><ol class="how"><li>You hear four short conversations without their end. Choose what comes next.</li><li>Then you hear one longer conversation, and answer two questions.</li><li>You hear everything two times. After each one, the app shows what is right, and why.</li></ol><p>{PAUSE}</p><p>It starts with what you have heard least. Stop when you like: what you have checked is counted.</p></section>
      <section class="card start"><h2>Ready?</h2><p>{SOUND}</p><p>In a loud place you hear less than in the test room. So a low result there says little.</p>
        <p class="row"><button type="button" class="btn main" onClick={() => begin(short)}>Start: about {about(exam, short)} minutes</button></p><p class="row"><button type="button" class="btn" onClick={() => begin(long)}>Longer: about {about(exam, long)} minutes</button></p><p class="soft">The longer mix also has {last === 'notes' ? 'a talk with notes to complete' : 'a discussion with six questions'}.</p><p class="soft">{KEPT}</p></section>
    </Frame>}</Rounds>;
}
