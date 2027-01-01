import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MicError } from '../../recorder.ts';
import { inWords, minutes, notice } from '../lib/clock.ts';
import { again, aloud, answer, asking, begin, blocked, end, enough, goOn, heard, isLeading, kindOf, left, leftOfAll, mayAsk, mostSecs, noMic, opening, partOf, sounds, speaking, spoken, stop, takeBack, tapped, tick, toHear, tooLate, turnLeft, unsaid, type Cue, type Mock, type Plan, type Step, type Why } from '../lib/mock.ts';
import { invites, pointNow } from '../lib/lead.ts';
import { hereOf, nameOf, partCalled, wholeOf } from '../lib/phases.ts';
import type { Player, Sound } from '../lib/player.ts';
import { recordTurn, type Recording } from '../lib/recorder.ts';
import type { Ear } from '../lib/ends.ts';
import { Hands, OPENS, SPEAKS, type Turned } from '../lib/hands.ts';
import { inMock } from '../examiner/answers.ts';
import { device, opensAlone } from '../examiner/choice.ts';
import { mayDoubt } from '../examiner/decide.ts';
import { Mind, listensIn } from '../examiner/mind.ts';
import { ASKS, FINISHED, Help, Listening, NOBODY, NotFinished, NotThat, ON, OPENING, TAPS, THINKS, TapInstead, UNSURE, WHY_NOT, isWaiting } from '../examiner/Listening.tsx';
import { useTurns } from '../examiner/turns.ts';
import type { useGuard } from '../lib/router.ts';
import { AGREED } from '../lib/script.ts';
import { WHO, asksIn, type Exam, type Phase } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { Dialog } from '../ui/bits.tsx';
import { Table } from '../ui/Scenes.tsx';
import { Session } from '../ui/Session.tsx';
import { setOf } from './Board.tsx';
import { OnTable, chooseOf, turnOf, waitOf } from './Kinds.tsx';
import { ASKED, Abouts, Form, NOTHING, Notes, Point, Questions } from './Practice.tsx';
import { MIC, Problem, SILENT, Seats, type Turn } from './Talk.tsx';

const chance = Math.random, now = () => Date.now();
type Run = ReturnType<typeof useExam>;
export type Way = ReturnType<typeof useGuard>;

interface Undo { was: Mock; turn: Turn | null; at: number; slower: number }
/** Joins the course of the exam to the player, the microphone and the clock. `onPart` hears of each part that is finished. */
export function useExam(exam: Exam, player: Player, onPart: (m: Mock, at: number) => void) {
  const [mock, setMock] = useState<Mock | null>(null), [mic, showMic] = useState(true), [recorded, setRecorded] = useState(true), [problem, setProblem] = useState('');
  const ref = useRef<Mock | null>(null), recording = useRef<Recording | null>(null), hold = useRef<AbortController | null>(null), meter = useRef<HTMLMeterElement>(null), ending = useRef(false);
  const live = useRef(true), setMic = (on: boolean) => { live.current = on; showMic(on); }; // the timer needs the latest
  // Only where the examiner hears the end of a turn. `due`: finished parts that are saved once the learner can no longer say “I had not finished”.
  const own = useRef<Hands | null>(null), due = useRef<[Mock, number][]>([]), back = useRef(false), [rests, setRests] = useState(false), [, redraw] = useState({}), [line, setLine] = useState(0); // `line`: which of the lines is heard now. `rests`: this turn waits for a tap, because nobody spoke
  const turns = useTurns<Undo>(() => { save(); if (ref.current?.step === 'over') own.current?.sleep(); });
  // Only where the app listens to the words: its models for this part, the turn that it is thinking about, and what the learner may take back.
  const mind = useRef<Mind | null>(null), listensNow = useRef(false), thought = useRef<object | null>(null), [thinks, setThinks] = useState(false), [help, setHelp] = useState<'distress' | 'threat' | null>(null), [why, setWhy] = useState<keyof typeof WHY_NOT | null>(null), doubt = useRef<Mock | null>(null), alone = useRef(false), [doubts, setDoubts] = useState(false);
  const forget = () => { thought.current = null; setThinks(false); }, sure = () => { doubt.current = null; setDoubts(false); };
  const save = () => { for (const [m, at] of due.current.splice(0)) onPart(m, at); };
  const listens = () => live.current && !!own.current?.on;
  const going = !!mock && mock.step !== 'over';

  /** The one way from one moment of the exam to the next. The state comes first, so that what it starts or stops finds it up to date. */
  function to(next: Mock) {
    const was = ref.current;
    if (next === was) return;
    // The way back goes with the next thing that the learner does. After the tiles, the examiner answers something else.
    if (turns.holds() && (next.step === 'stopped' || (was?.step === 'tap' && next.step !== 'tap') || (was?.step === 'choose' && next.step !== 'choose' && !alone.current) || (next.step === 'over' && next.early))) turns.lapse();
    ref.current = next; setMock(next);
    if (thought.current && (next.step !== 'choose' || next.at !== was?.at)) forget();
    if (doubt.current && !mayDoubt(was, next)) sure();
    if (listensNow.current && (next.at !== was?.at || next.step === 'over')) { mind.current?.end(); const p = next.step === 'over' ? undefined : partOf(next)?.phase; mind.current = listensIn(exam, p) ? new Mind(exam, p!, player, p === 'interactive' ? next.plan.task ?? undefined : undefined) : null; }
    if (next.step === 'stopped') mind.current?.rest();
    if (next.step === 'stopped' && was?.step === 'opening') hold.current?.abort();
    next.runs.forEach((r, i) => { if (i && r.finished && was && !was.runs[i]!.finished) due.current.push([next, i]); });
    if (!turns.holds()) save();
    if (next.step === 'examiner') {
      if (next.says !== was?.says) {
        setLine(0); const play = () => void player.play(...toHear(next));
        if ((was?.step === 'speaking' || alone.current) && listens()) turns.later(() => { if (ref.current?.step === 'examiner' && ref.current.says === next.says) play(); }, SPEAKS); else play();
      }
    } else if (was?.step === 'examiner') player.stop();
    if (own.current && was && next.at !== was.at && next.at > 1) own.current.renew();
    if (next.step === 'stopped' || (next.step === 'over' && !turns.holds())) { turns.quiet(); own.current?.sleep(); }
    else if (next.step === 'ready' && (was?.step === 'examiner' || was?.step === 'stopped') && listens()) { setRests(false); turns.later(() => { if (listens()) void start(); }, OPENS); }
    if (next.step === 'stopped' && was?.step === 'speaking') { if (recording.current) recording.current.stop(); else to(spoken(next, aloud(next, now()), now(), chance)); }
  }
  const stepNow = (): Step | undefined => ref.current?.step;
  const act = (f: (m: Mock) => Mock) => { if (ref.current) to(f(ref.current)); };

  useEffect(() => {
    if (!going) return;
    const awake = stayAwake(), timer = setInterval(() => {
      if (ref.current && tooLate(ref.current, now()) && !recording.current) finish(); else act(m => tick(m, now(), chance));
      if (ref.current?.step === 'speaking' && left(ref.current, now()) <= 0 && unspoken()) { unsay(); act(m => tick(m, now(), chance)); } // nobody has begun to speak, so nobody is interrupted
    }, 250);
    const hide = () => { if (document.hidden) act(m => stop(m, 'hidden', now())); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', hide); awake(); hold.current?.abort(); };
  }, [going]);
  useEffect(() => () => { turns.lapse(); own.current?.sleep(); thought.current = null; mind.current?.end(); }, []);

  /** Whether the microphone has opened by itself and has heard nobody yet. */
  const unspoken = () => isWaiting(turns.hears());
  /** Closes the microphone and keeps nothing: nobody has said anything in this turn. */
  function unsay() { hold.current?.abort(); recording.current = null; turns.setEar(null); act(m => unsaid(m, now())); }
  async function start(goesOn = false) {
    if (ref.current?.step !== (goesOn ? 'opening' : 'ready') || document.hidden) return;
    turns.quiet(); setProblem(''); setRests(false); act(m => opening(m, now()));
    if (!live.current) return act(m => speaking(m, now()));
    const mine = hold.current = new AbortController(), h = own.current?.on ? own.current : null, level = (l: number) => { if (meter.current) meter.current.value = l; };
    try {
      const most = mostSecs(ref.current, now()), r = h ? await h.turn({ kind: kindOf(ref.current), begun: goesOn, most }, mine.signal, level, hear) : await recordTurn(most, mine.signal, level);
      if (mine.signal.aborted) return;
      if (!r) return act(m => stop(m, 'hidden', now()));
      recording.current = r; back.current = false; if (h) turns.setEar(h.noisy ? 'noisy' : goesOn ? 'speaking' : 'waiting');
      act(m => speaking(m, now()));
      const take = await r.done;
      if (recording.current === r) recording.current = null;
      if (mine.signal.aborted) return;
      turns.setEar(null);
      if (h?.asks && h.on) { h.on = false; setProblem(ASKS); }
      if (!take) return;
      const guessed = 'guessed' in r && (r as Turned).guessed(), turn = take.secs > 0 && !(guessed && !(r as Turned).spoke()) ? { who: 'you' as const, secs: take.secs, take, ...(guessed && { spoke: (r as Turned).length() }) } : null, { cut } = take;
      if (ending.current) return act(m => end(m, now(), turn));
      if (cut === 'hidden' || cut === 'mic') act(m => stop(m, cut, now()));
      if (take.silent && !cut && !guessed) setProblem(SILENT);
      if (guessed && stepNow() === 'speaking') turns.offer({ was: ref.current, turn, at: now(), slower: h?.slower ?? 0 }); else turns.lapse();
      const hears = !!turn && !take.silent && !cut?.match(/hidden|mic/) && listens() && !!mind.current && !back.current;
      act(m => { const n = spoken(m, turn, now(), chance); return hears && n.step === 'choose' ? n : goesOnAlone(n); });
      if (hears && stepNow() === 'choose') void ponder();
      if (guessed && stepNow() !== 'choose') turns.lapseIn();
    } catch (e) {
      if (mine.signal.aborted) return;
      turns.setEar(null);
      if (h) { h.fail(); setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} ${TAPS}`); return act(m => noMic(m, now())); } // a tap may still open it
      setMic(false); setRecorded(false); setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} The exam goes on without recording: speak aloud, and tap when you finish.`); act(m => noMic(m, now()));
    }
  }
  /** The microphone hears something else than before. */
  function hear(ear: Ear) {
    turns.setEar(ear);
    if (ear === 'speaking' && ref.current?.step === 'speaking') { turns.lapse(); sure(); } // the next answer has begun
    if (ear !== 'nobody' && ear !== 'dead') return;
    if (ear === 'dead') own.current?.fail();
    unsay(); setRests(true); setProblem(ear === 'dead' ? `${SILENT} ${TAPS}` : NOBODY);
  }
  /** The app listens to the words of the turn that is over, in place of the learner's tap. Nothing waits for it longer than its limits allow, and the clock goes on. */
  async function ponder() {
    const m = ref.current!, mine = thought.current = {}, { task } = m.plan, course = m.course, all = m.runs[m.at]!.turns, from = all.findLastIndex(t => t.who === 'examiner') + 1;
    const wavs = all.slice(from).flatMap(t => (t.who === 'you' && t.take ? [t.take.blob] : [])), said = m.runs.flatMap(r => r.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])));
    setThinks(true); setWhy(null);
    const interactive = partOf(m)?.phase === 'interactive', t = interactive ? await mind.current!.turn(task!, wavs, said) : await mind.current!.answer(course.now!, wavs, course.left, said), d = t.does;
    if (thought.current !== mine) return; // the learner did not wait for it, or the time is up
    forget(); setWhy(t.why ?? null);
    if (d.is === 'help') { setHelp(d.why); return act(x => stop(x, 'help', now())); }
    const cue: Cue | null = d.is === 'say' ? { line: d.line, ...(d.about && { about: d.about }) } : d.is === 'repeat' ? 'repeat' : d.is === 'on' ? d : null, was = ref.current!;
    alone.current = true; act(x => (cue ? answer(x, cue, now(), chance) : goesOnAlone(x))); alone.current = false;
    if (turns.holds() && stepNow() !== 'choose') turns.lapseIn();
    if (cue && !(d.is === 'say' && d.more) && (d.is !== 'on' || (d.back && course.back)) && stepNow() === 'examiner') { doubt.current = was; setDoubts(true); }
  }
  /** In a conversation the next question needs no tap, unless the learner may have asked something and has to say so. */
  const goesOnAlone = (m: Mock) => ((listens() || m.plan.neutral) && m.step === 'choose' && partOf(m)?.phase === 'conversation' ? answer(m, back.current ? 'back' : 'next', now(), chance) : m);
  function finish() { if (recording.current) recording.current.stop(); else if (!live.current) act(m => (m.step === 'speaking' ? goesOnAlone(spoken(m, aloud(m, now()), now(), chance)) : m)); }
  const hands = mic && !!own.current?.on;
  return {
    mock, mic, recorded, problem, meter, line, start: () => start(), finish,
    /** Whether the microphone opens by itself in this part, what it hears, and whether “I had not finished” is offered. */
    hands, opens: hands && !rests, ear: turns.ear, can: turns.can, lapse: turns.lapse,
    /** Whether the app is thinking about a turn, what help the exam has stopped for, why the learner has to tap (null where the app does not listen to words), and whether “That is not what I asked” is offered. */
    thinks, help: mock?.step === 'stopped' && mock.stops.at(-1)?.why === 'help' ? help : null, unsure: hands && mind.current ? (why ? WHY_NOT[why] : UNSURE) : null, doubts,
    /** The examiner answered something else. What was said last goes, and the learner says by a tap what it was. */
    notThat() {
      const was = doubt.current, m = ref.current;
      if (!was || !m) return;
      sure(); turns.quiet(); turns.lapse(); hold.current?.abort(); recording.current = null; turns.setEar(null); setProblem(''); player.stop();
      to({ ...was, clock: m.clock.since === null ? { ...m.clock, since: now() } : m.clock, seen: now() });
    },
    /** From a tap, so that the browser lets the examiner speak. */
    begin(plan: Plan, record: boolean) { ending.current = false; ref.current = null; own.current?.sleep(); mind.current?.end(); mind.current = null; listensNow.current = record && inMock(); setHelp(null); own.current = record && opensAlone() ? new Hands(device().more) : null; setMic(record); setRecorded(record); setProblem(''); to(begin(plan, now())); },
    /** The app thought that the turn was over. What was said is kept, and the learner goes on. */
    notFinished() {
      const b = turns.take();
      if (!b) return;
      forget(); sure();
      due.current = []; hold.current?.abort(); recording.current = null; turns.setEar(null);
      to(takeBack(b.was, b.turn, b.at, now())); own.current?.wake(); own.current?.wait(b.slower); turns.later(() => void start(true), OPENS);
    },
    /** The rest of this part goes on with taps. What is being recorded goes on too. A browser that never answers when the microphone is to open does not keep the learner waiting. */
    tapInstead() { if (!own.current) return; own.current.on = false; mind.current?.rest(); forget(); if (stepNow() === 'opening') { turns.quiet(); hold.current?.abort(); act(m => noMic(m, now())); } else if (unspoken()) unsay(); else turns.setEar(null); setProblem(''); redraw({}); },
    /** The turn ends here, and it had a question for the examiner. */
    asked() { act(asking); back.current = true; finish(); },
    tell(cue: Cue) { act(m => answer(m, cue, now(), chance)); },
    /** Something in a picture or on a card was tapped. */
    tap(name: string) { act(m => tapped(m, name, now(), chance)); },
    enough() { act(m => enough(m, now(), chance)); },
    again() { if (unspoken()) unsay(); own.current?.wake(); act(m => again(m, now())); },
    replay() { if (ref.current?.blocked) void player.play(...toHear(ref.current)); },
    /** After help the exam goes on as if nobody had listened to the turn: nothing is lost. */
    goOn() { setProblem(''); own.current?.wake(); mind.current?.begin(); const helped = ref.current?.stops.at(-1)?.why === 'help'; act(m => goOn(m, now())); if (helped) act(goesOnAlone); },
    end() {
      turns.lapse(); if (unspoken()) unsay();
      if (recording.current) { ending.current = true; recording.current.stop(); return; }
      hold.current?.abort();
      act(m => (m.step === 'speaking' ? end(m, now(), aloud(m, now())) : end(m, now())));
    },
    sound(s: Sound, line: number) {
      if (s === 'playing') { setLine(line); act(m => sounds(m, line, now())); }
      if (s === 'blocked') act(blocked);
      if (s === 'idle' || s === 'missing') act(m => heard(m, now(), chance, s === 'missing'));
    },
    cut() { act(m => (m.step === 'examiner' ? stop(m, 'sound', now()) : m)); },
  };
}

export const WHY: Record<Why, string> = {
  hidden: 'the page was hidden or the screen was locked', mic: 'the microphone was switched off, perhaps by a call', sound: 'the sound was stopped, perhaps by a call', gap: 'the device was asleep', help: 'it was paused',
};
const READY: Partial<Record<Phase, string>> = { topic: 'Talk about your topic', interactive: 'Your turn: ask or comment', conversation: 'Your turn: answer' };

/** The exam itself, one screen for all of it. `solo`: an exercise for one part, which can show the words and be finished early. */
export function MockTalk({ exam, run, mock: m, sound, words, way, form, solo = false, onDone }: { exam: Exam; run: Run; way: Way; mock: Mock; sound: Sound; words: boolean; form: { title: string; points: string[] } | null; solo?: boolean; onDone: (m: Mock) => void }) {
  const [leaving, setLeaving] = useState(false), heading = useRef<HTMLHeadingElement>(null), { step, plan: { parts } } = m, part = partOf(m), time = left(m, now()), over = m.at > parts.length, who = asksIn(exam), once = !!exam.computer && !solo; // `once`: a real computer says nothing twice
  const script = part?.script ?? null, { move } = m.says, [jots, setJots] = useState<Record<number, string>>({}), [shown, setShown] = useState(false), typing = () => document.activeElement instanceof HTMLTextAreaElement, [quiet, setQuiet] = useState('');
  // Somebody who is writing notes goes on writing. The new step is then only announced.
  useLayoutEffect(() => { if (typing()) setQuiet(says); else { setQuiet(''); heading.current?.focus({ preventScroll: true }); } }, [step, m.says]);
  const stay = () => { setLeaving(false); way.stay(); };
  useEffect(() => { if (over) stay(); }, [over]); // the question was about an exam that went on
  useEffect(() => { if (step === 'over' && (m.early || solo) && !run.can) onDone(m); }, [step, run.can]);
  const close = () => { run.lapse(); onDone(m); };
  const { hands, ear, help, thinks } = run, opens = run.opens && (step === 'ready' || step === 'opening'), hearing = hands && step === 'speaking', yours = step === 'speaking' && !(hands && (isWaiting(ear) || ear === 'soon')); // `opens`: the microphone is about to open by itself
  const late = !!part && time <= 0, topic = part?.phase === 'topic', led = isLeading(m), asks = mayAsk(m), invited = led && invites(m.plan.topic!, m.says.lines.at(-1)), done = parts.filter((_, i) => m.runs[i + 1]!.finished).map(p => nameOf(exam, p.phase));
  const all = !!m.plan.one, free = solo && !!exam.mock.one, turned = turnLeft(m, now()), own = turned ?? (all ? leftOfAll(m, now()) : time), /* `all`: one clock for the whole conversation. `free`: an exercise from it, which has none */ spoke = m.runs[m.at]?.turns.some(t => t.who === 'you');
  const show = (words || m.words || shown) && (step === 'examiner' || step === 'ready' || step === 'tap' || step === 'wait' || step === 'over' || hearing);
  const task = led && m.lead!.at < 0 ? 'Your turn: say what your topic is' : invited ? 'Your turn: ask the examiner something' : script ? turnOf(script, move) : (part && !led && READY[part.phase]) || 'Your turn: answer';
  const says = step === 'examiner' ? (m.blocked ? (script && exam.partner ? 'Tap to go on' : `The ${who} is waiting`) : 'Listen') : opens ? 'Your turn' : step === 'ready' || step === 'tap' ? task : step === 'wait' ? waitOf(script!, m.words).says : step === 'opening' ? 'Starting the microphone' : step === 'speaking' ? (hands ? ON : run.mic ? 'Speak now. We are recording.' : 'Speak aloud now')
    : thinks ? THINKS : step === 'choose' ? (script ? chooseOf(script) : part?.phase === 'interactive' ? 'What did you ask about?' : topic ? 'What did you ask?' : 'What next?') : help ? 'The exam is paused' : step === 'stopped' ? (solo ? 'The practice has stopped' : 'The exam has stopped') : solo ? 'That was the last turn' : hereOf(exam) ? `That was ${wholeOf(exam).toLowerCase()}` : 'That was the whole exam';
  const finish = solo && <button type="button" class="btn quiet" onClick={run.end}>Finish</button>;
  const wrong = run.can && hands && <NotFinished main={step === 'examiner' || hearing} onClick={run.notFinished} />, back = part?.phase === 'conversation' && !!m.course.back;
  const actions = thinks ? <>{wrong || <button type="button" class="btn main" disabled>{FINISHED}</button>}<TapInstead onClick={run.tapInstead} /></>
    : step === 'examiner' && m.blocked ? <button type="button" class="btn main" onClick={run.replay}>Listen</button>
    : script?.sets && (step === 'tap' || step === 'examiner') ? <><button type="button" class="btn main" disabled={step !== 'tap'} onClick={run.again}>{solo ? 'Listen again' : 'Ask to hear it again'}</button>{spoke && finish}{wrong}</>
    : hands && (step === 'examiner' || opens) ? <>{wrong || <button type="button" class="btn main" disabled>{FINISHED}</button>}<TapInstead onClick={run.tapInstead} /></>
    : hearing ? <>{(isWaiting(ear) && wrong) || <button type="button" class="btn main" onClick={run.finish}>{FINISHED}</button>}{(asks || back) && !invited && !late && <button type="button" class="btn" onClick={run.asked}>{ASKED}</button>}<TapInstead onClick={run.tapInstead} /></>
    : step === 'examiner' ? <button type="button" class="btn main" disabled>Start speaking</button>
    : step === 'ready' ? <><button type="button" class="btn main" onClick={() => void run.start()}>Start speaking</button>{hands && <TapInstead onClick={run.tapInstead} />}{spoke && finish}</>
    : step === 'wait' ? (solo ? <button type="button" class="btn main" onClick={run.enough}>I am ready</button> : <button type="button" class="btn main" disabled>Start speaking</button>)
    : step === 'opening' ? <button type="button" class="btn main" disabled>Starting…</button>
    : step === 'speaking' ? <><button type="button" class="btn main" onClick={run.finish}>{topic && !led && !late ? 'Stop for a question' : 'I have finished speaking'}</button>{asks && !invited && !late && <button type="button" class="btn" onClick={run.asked}>{ASKED}</button>}</>
    : step === 'choose' ? <>{script ? <>{script.plan ? <button type="button" class="btn main" onClick={() => run.tell({ about: AGREED })}>We have agreed</button> : null}{finish}</> : part?.phase === 'interactive' ? <p class="soft">Tap what fits best. The examiner then answers.</p> : topic ? <button type="button" class="btn" onClick={() => run.tell('next')}>{NOTHING}</button> : <><button type="button" class="btn main" onClick={() => run.tell('next')}>Next question</button>{m.course.back && <button type="button" class="btn" onClick={() => run.tell('back')}>I asked a question back</button>}</>}{wrong}</>
    : step === 'stopped' ? <><button type="button" class="btn main" onClick={run.goOn}>{solo ? 'Go on' : 'Go on with the exam'}</button><button type="button" class="btn" onClick={run.end}>{solo ? 'Finish here' : 'End the exam here'}</button></>
    : <><button type="button" class="btn main" onClick={close}>{solo ? 'See how it went' : 'Look back at it'}</button>{wrong}</>;
  const turn = step === 'examiner' || thinks ? 'examiner' : step === 'ready' || step === 'tap' || step === 'opening' || step === 'speaking' ? 'you' : 'wait', playing = step === 'examiner' && sound === 'playing', by = step === 'examiner' ? m.says.lines[run.line]?.by : undefined;
  const said = m.runs[m.at]?.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])) ?? [], stopped = m.stops.at(-1);
  // What was tapped last stays marked until the next request, if that is about the same picture.
  const here = m.runs[m.at]?.turns ?? [], tap = here.findLastIndex(t => t.who === 'you' && t.tapped), ask = here.slice(0, Math.max(0, tap)).findLast(t => t.who === 'examiner'), last = here[tap], picked = script?.sets && step === 'examiner' && last?.who === 'you' && ask?.who === 'examiner' && setOf(script, ask.line.id) === setOf(script, m.says.lines.at(-1)?.id) ? last.tapped?.name : undefined;
  return (
    <Session title={part && all ? 'Conversation' : part ? `${part.number && `${part.number}. `}${nameOf(exam, part.phase)}` : over ? 'Goodbye' : 'Greeting'} onLeave={() => (over ? close() : setLeaving(true))} actions={actions} scrollKey={(script?.sets || script?.scene) && step !== 'stopped' && step !== 'over' ? `${m.at} board` : script?.surprise?.figures && step !== 'stopped' && step !== 'over' ? `${m.at} figure` : script && (step === 'examiner' || step === 'wait') ? `${m.at} listen` : `${m.at} ${step}`}
      aside={part && !free && <p class={`timer ${own <= 60_000 ? 'low' : ''}`} role="timer" aria-label={`Time left: ${inWords(own / 1000)}`}><span>{minutes(own)}</span> {step === 'wait' ? waitOf(script!, m.words).left : turned !== null ? (move?.reads ? 'left to read' : 'left to talk') : 'left'}</p>}>
      <div class="scene"><Table turn={by ? 'wait' : turn} talking={!by && (playing || yours)} /></div>
      <div class="side">
        <Seats turn={by === 'recording' ? 'wait' : by ?? turn} examiner={playing && !by} who={who} partner={exam.partner && playing && by === 'partner'} you={yours} />
        <section class="turn" data-step={thinks ? 'thinking' : step}>
          <p class="who part" role="status">{part && !solo && !all ? `${partCalled(part.number)}${parts.every((p, i) => p.number === String(i + 1)) ? ` of ${parts.length}` : ''}: ${nameOf(exam, part.phase)}` : ''}</p>
          <h1 ref={heading} tabIndex={-1}>{says}</h1>
          {step !== 'stopped' && step !== 'over' && step !== 'tap' && <Problem text={run.problem} />}
          {led && (step === 'examiner' || step === 'ready' || step === 'opening' || step === 'speaking') && <Point lead={m.lead} />}
          {opens ? <p>{OPENING}</p> : step === 'opening' && <p>Your browser may ask to use the microphone.</p>}
          {hearing ? <Listening ear={ear} task={task} meter={run.meter} /> : step === 'speaking' && run.mic && <meter ref={run.meter} min={0} max={0.6} value={0} aria-label="Sound level" />}
          {step === 'choose' && script && <p>The app cannot understand you, so tap what fits best. {exam.partner ? 'Your partner' : 'The examiner'} then answers.</p>}
          {step === 'choose' && !thinks && part?.phase === 'interactive' && run.unsure && <p>{run.unsure}</p>}
          {step === 'choose' && !thinks && part?.phase === 'interactive' && m.plan.task && <Abouts task={m.plan.task} said={said} onTell={about => run.tell({ about })} />}
          {step === 'choose' && topic && <Questions exam={m.plan} onTell={about => run.tell({ about })} />}
          {step === 'choose' && !thinks && part?.phase === 'conversation' && m.course.back && <p>Did you ask the examiner a question too? Then tap “I asked a question back”.</p>}
          {help && <Help why={help} />}
          {step === 'stopped' && stopped && !help && <><p role="alert">It stopped because {WHY[stopped.why]}. The microphone is off, and the clock stands still.</p>
            <p>{m.before === 'speaking' || m.before === 'opening' ? 'If you go on, you begin this turn again. What you said in it is not kept.' : 'If you go on, you begin again at the start of this turn.'}</p>
            <p class="soft">Your recordings are only on this page. If you close it, they are deleted.</p></>}
          {step === 'over' && <p>Now you can listen to yourself and look back{!solo && ', one part at a time'}.</p>}
        </section>
        {script && step !== 'stopped' && step !== 'over' && <OnTable s={script} move={move} said={said} notes={jots[m.at] ?? ''} onNotes={text => setJots(x => ({ ...x, [m.at]: text }))} subject={solo && step === 'wait' && !show} soon={step === 'examiner' && move?.then === 'wait'} onTell={step === 'choose' ? about => run.tell({ about }) : null} picked={picked} onTap={step === 'tap' ? run.tap : null} />}
        {(show || (step === 'ready' && !once) || (run.doubts && step === 'examiner') || (solo && !script?.sets && (step === 'examiner' || step === 'wait' || hearing)) || (hearing && isWaiting(ear) && !once)) && <section class="examiner" aria-label={exam.partner ? 'What was said' : WHO[who]}>
          {show && m.says.lines.map((l, i) => <p key={`${l.id} ${i}`} class="says">{l.by && <b>{WHO[l.by]}: </b>}{l.text}</p>)}
          {m.words && show && <p class="soft">The sound is not available, so here are the words.</p>}
          {!once && !script?.sets && (step === 'ready' || solo || (run.doubts && step === 'examiner') || (hearing && isWaiting(ear))) && <p class="row">{((step === 'ready' && !opens) || (hearing && isWaiting(ear))) && <button type="button" class="btn quiet" onClick={run.again}>{solo ? 'Listen again' : 'Ask to hear it again'}</button>}{run.doubts && <NotThat onClick={run.notThat} />}{solo && !m.words && <button type="button" class="btn quiet" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide the words' : 'Show the words'}</button>}{hearing && spoke && solo && <button type="button" class="btn quiet" onClick={run.end}>Finish the practice</button>}</p>}
        </section>}
        {topic && form && step !== 'stopped' && (m.lead ? <Form of={{ title: form.title, points: m.lead.points }} now={pointNow(m.lead)} /> : <Notes of={form} />)}
        <p class={part && !free && own <= 60_000 && step !== 'stopped' && step !== 'wait' ? 'late' : 'sr'} role="status">{!part || free || step === 'stopped' || step === 'wait' || (late && step !== 'speaking') ? '' : notice(own)}</p>
        <p class="sr" role="status">{quiet}</p>
      </div>
      {over && way.asked && <LeaveQuestion title="Leave without looking back?" way={way}>The exam is over. If you leave now, you cannot look back at it, and any recordings are deleted.</LeaveQuestion>}
      {solo && leaving && !over && <Dialog title="Leave this practice?" onClose={stay}><p>{spoke || step === 'speaking' ? 'What you said will be deleted, and this practice will not be counted.' : 'This practice will not be counted.'}</p>
        <p class="row"><button type="button" class="btn main" onClick={stay}>Stay</button><button type="button" class="btn" onClick={way.leave}>Leave</button></p></Dialog>}
      {!solo && !over && (leaving || way.asked) && <Dialog title="End the exam?" onClose={stay}>{way.asked ? <p>{part && !all && 'The part you are in is not counted. '}If you end the exam, you can look back at it. If you leave the page, any recordings are deleted. The clock goes on.</p>
        : <p>{all ? '' : done.length ? `Finished, and counted in your progress: ${done.join(', ')}. The part you are in is not counted. ` : 'No part is finished yet, so nothing is counted. '}You can still look back at what you did. The clock goes on while you decide.</p>}
        <p class="row"><button type="button" class="btn main" onClick={stay}>Go on</button><button type="button" class="btn" onClick={() => { stay(); run.end(); }}>End the exam</button>{way.asked && <button type="button" class="btn" onClick={way.leave}>Leave the page</button>}</p></Dialog>}
    </Session>
  );
}
/** When the exam is over, but its recordings are still here. */
export const LeaveQuestion = ({ title, way, children }: { title: string; way: Way; children: ComponentChildren }) => <Dialog title={title} onClose={way.stay}><p>{children}</p>
  <p class="row"><button type="button" class="btn main" onClick={way.stay}>Stay</button><button type="button" class="btn" onClick={way.leave}>Leave</button></p></Dialog>;
