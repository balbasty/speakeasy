import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MicError } from '../../recorder.ts';
import { inWords, minutes, notice } from '../lib/clock.ts';
import { again, aloud, answer, asking, begin, blocked, end, enough, goOn, heard, isLeading, left, mayAsk, mostSecs, noMic, opening, partOf, sounds, speaking, spoken, stop, tick, tooLate, turnLeft, type Cue, type Mock, type Plan, type Why } from '../lib/mock.ts';
import { invites, pointNow } from '../lib/lead.ts';
import { nameOf } from '../lib/phases.ts';
import type { Player, Sound } from '../lib/player.ts';
import { recordTurn, type Recording } from '../lib/recorder.ts';
import type { useGuard } from '../lib/router.ts';
import { AGREED } from '../lib/script.ts';
import type { Exam, Phase } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { Dialog } from '../ui/bits.tsx';
import { Table } from '../ui/Scenes.tsx';
import { Session } from '../ui/Session.tsx';
import { OnTable, turnOf, waitOf } from './Kinds.tsx';
import { ASKED, Abouts, Form, NOTHING, Notes, Point, Questions } from './Practice.tsx';
import { MIC, Problem, SILENT, Seats } from './Talk.tsx';

const chance = Math.random, now = () => Date.now();
type Run = ReturnType<typeof useExam>;
export type Way = ReturnType<typeof useGuard>;

/** Joins the course of the exam to the player, the microphone and the clock. `onPart` hears of each part that is finished. */
export function useExam(player: Player, onPart: (m: Mock, at: number) => void) {
  const [mock, setMock] = useState<Mock | null>(null), [mic, showMic] = useState(true), [recorded, setRecorded] = useState(true), [problem, setProblem] = useState('');
  const ref = useRef<Mock | null>(null), recording = useRef<Recording | null>(null), hold = useRef<AbortController | null>(null), meter = useRef<HTMLMeterElement>(null), ending = useRef(false);
  const live = useRef(true), setMic = (on: boolean) => { live.current = on; showMic(on); }; // the timer needs the latest
  const going = !!mock && mock.step !== 'over';

  /** The one way from one moment of the exam to the next. The state comes first, so that what it starts or stops finds it up to date. */
  function to(next: Mock) {
    const was = ref.current;
    if (next === was) return;
    ref.current = next; setMock(next);
    if (next.step === 'stopped' && was?.step === 'opening') hold.current?.abort();
    next.runs.forEach((r, i) => { if (i && r.finished && was && !was.runs[i]!.finished) onPart(next, i); });
    if (next.step === 'examiner') { if (next.says !== was?.says) void player.play(...next.says.lines.map(l => l.id)); } else if (was?.step === 'examiner') player.stop();
    if (next.step === 'stopped' && was?.step === 'speaking') { if (recording.current) recording.current.stop(); else to(spoken(next, aloud(next, now()), now(), chance)); }
  }
  const act = (f: (m: Mock) => Mock) => { if (ref.current) to(f(ref.current)); };

  useEffect(() => {
    if (!going) return;
    const awake = stayAwake(), timer = setInterval(() => { if (ref.current && tooLate(ref.current, now()) && !recording.current) finish(); else act(m => tick(m, now(), chance)); }, 250);
    const hide = () => { if (document.hidden) act(m => stop(m, 'hidden', now())); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', hide); awake(); hold.current?.abort(); };
  }, [going]);

  async function start() {
    if (ref.current?.step !== 'ready') return;
    setProblem(''); act(m => opening(m, now()));
    if (!live.current) return act(m => speaking(m, now()));
    const mine = hold.current = new AbortController();
    try {
      const r = await recordTurn(mostSecs(ref.current, now()), mine.signal, l => { if (meter.current) meter.current.value = l; });
      if (mine.signal.aborted) return;
      if (!r) return act(m => stop(m, 'hidden', now()));
      recording.current = r; act(m => speaking(m, now()));
      const take = await r.done;
      recording.current = null;
      if (mine.signal.aborted || !take) return;
      const turn = take.secs > 0 ? { who: 'you' as const, secs: take.secs, take } : null, { cut } = take;
      if (ending.current) return act(m => end(m, now(), turn));
      if (cut === 'hidden' || cut === 'mic') act(m => stop(m, cut, now()));
      if (take.silent && !cut) setProblem(SILENT);
      act(m => spoken(m, turn, now(), chance));
    } catch (e) {
      if (mine.signal.aborted) return;
      setMic(false); setRecorded(false); setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} The exam goes on without recording: speak aloud, and tap when you finish.`); act(m => noMic(m, now()));
    }
  }
  function finish() { if (recording.current) recording.current.stop(); else if (!live.current) act(m => (m.step === 'speaking' ? spoken(m, aloud(m, now()), now(), chance) : m)); }
  return {
    mock, mic, recorded, problem, meter, start, finish,
    /** From a tap, so that the browser lets the examiner speak. */
    begin(plan: Plan, record: boolean) { ending.current = false; ref.current = null; setMic(record); setRecorded(record); setProblem(''); to(begin(plan, now())); },
    /** The turn ends here, and it had a question for the examiner. */
    asked() { act(asking); finish(); },
    tell(cue: Cue) { act(m => answer(m, cue, now(), chance)); },
    enough() { act(m => enough(m, now(), chance)); },
    again() { act(m => again(m, now())); },
    replay() { if (ref.current?.blocked) void player.play(...ref.current.says.lines.map(l => l.id)); },
    goOn() { setProblem(''); act(m => goOn(m, now())); },
    end() {
      if (recording.current) { ending.current = true; recording.current.stop(); return; }
      hold.current?.abort();
      act(m => (m.step === 'speaking' ? end(m, now(), aloud(m, now())) : end(m, now())));
    },
    sound(s: Sound, line: number) {
      if (s === 'playing') act(m => sounds(m, line, now()));
      if (s === 'blocked') act(blocked);
      if (s === 'idle' || s === 'missing') act(m => heard(m, now(), chance, s === 'missing'));
    },
    cut() { act(m => (m.step === 'examiner' ? stop(m, 'sound', now()) : m)); },
  };
}

export const WHY: Record<Why, string> = {
  hidden: 'the page was hidden or the screen was locked', mic: 'the microphone was switched off, perhaps by a call', sound: 'the sound was stopped, perhaps by a call', gap: 'the device was asleep',
};
const READY: Partial<Record<Phase, string>> = { topic: 'Talk about your topic', interactive: 'Your turn: ask or comment', conversation: 'Your turn: answer' };

/** The exam itself, one screen for all of it. `solo`: an exercise for one part, which can show the words and be finished early. */
export function MockTalk({ exam, run, mock: m, sound, words, way, form, solo = false, onDone }: { exam: Exam; run: Run; way: Way; mock: Mock; sound: Sound; words: boolean; form: { title: string; points: string[] } | null; solo?: boolean; onDone: (m: Mock) => void }) {
  const [leaving, setLeaving] = useState(false), heading = useRef<HTMLHeadingElement>(null), { step, plan: { parts } } = m, part = partOf(m), time = left(m, now()), over = m.at > parts.length;
  const script = part?.script ?? null, { move } = m.says, [jots, setJots] = useState<Record<number, string>>({}), [shown, setShown] = useState(false), typing = () => document.activeElement instanceof HTMLTextAreaElement, [quiet, setQuiet] = useState('');
  // Somebody who is writing notes goes on writing. The new step is then only announced.
  useLayoutEffect(() => { if (typing()) setQuiet(says); else { setQuiet(''); heading.current?.focus({ preventScroll: true }); } }, [step, m.says]);
  const stay = () => { setLeaving(false); way.stay(); };
  useEffect(() => { if (over) stay(); }, [over]); // the question was about an exam that went on
  useEffect(() => { if (step === 'over' && (m.early || solo)) onDone(m); }, [step]);
  const late = !!part && time <= 0, topic = part?.phase === 'topic', led = isLeading(m), asks = mayAsk(m), invited = led && invites(m.plan.topic!, m.says.lines.at(-1)), done = parts.filter((_, i) => m.runs[i + 1]!.finished).map(p => nameOf(exam, p.phase));
  const turned = turnLeft(m, now()), own = turned ?? time, spoke = m.runs[m.at]?.turns.some(t => t.who === 'you');
  const show = (words || m.words || shown) && (step === 'examiner' || step === 'ready' || step === 'wait' || step === 'over');
  const says = step === 'examiner' ? (m.blocked ? 'The examiner is waiting' : 'Listen') : step === 'ready' ? (led && m.lead!.at < 0 ? 'Your turn: say what your topic is' : invited ? 'Your turn: ask the examiner something' : script ? turnOf(script, move) : (part && !led && READY[part.phase]) || 'Your turn: answer') : step === 'wait' ? waitOf(script!).says : step === 'opening' ? 'Starting the microphone' : step === 'speaking' ? (run.mic ? 'Speak now. We are recording.' : 'Speak aloud now')
    : step === 'choose' ? (script ? 'What did you talk about?' : part?.phase === 'interactive' ? 'What did you ask about?' : topic ? 'What did you ask?' : 'What next?') : step === 'stopped' ? (solo ? 'The practice has stopped' : 'The exam has stopped') : 'That was the whole exam';
  const finish = solo && <button type="button" class="btn quiet" onClick={run.end}>Finish</button>;
  const actions = step === 'examiner' ? (m.blocked ? <button type="button" class="btn main" onClick={run.replay}>Listen</button> : <button type="button" class="btn main" disabled>Start speaking</button>)
    : step === 'ready' ? <><button type="button" class="btn main" onClick={() => void run.start()}>Start speaking</button>{spoke && finish}</>
    : step === 'wait' ? (solo ? <button type="button" class="btn main" onClick={run.enough}>I am ready</button> : <button type="button" class="btn main" disabled>Start speaking</button>)
    : step === 'opening' ? <button type="button" class="btn main" disabled>Starting…</button>
    : step === 'speaking' ? <><button type="button" class="btn main" onClick={run.finish}>{topic && !led && !late ? 'Stop for a question' : 'I have finished speaking'}</button>{asks && !invited && !late && <button type="button" class="btn" onClick={run.asked}>{ASKED}</button>}</>
    : step === 'choose' ? (script ? <><button type="button" class="btn main" onClick={() => run.tell({ about: AGREED })}>We have agreed</button>{finish}</> : part?.phase === 'interactive' ? <p class="soft">Tap what fits best. The examiner then answers.</p> : topic ? <button type="button" class="btn" onClick={() => run.tell('next')}>{NOTHING}</button> : <><button type="button" class="btn main" onClick={() => run.tell('next')}>Next question</button>{m.course.back && <button type="button" class="btn" onClick={() => run.tell('back')}>I asked a question back</button>}</>)
    : step === 'stopped' ? <><button type="button" class="btn main" onClick={run.goOn}>{solo ? 'Go on' : 'Go on with the exam'}</button><button type="button" class="btn" onClick={run.end}>{solo ? 'Finish here' : 'End the exam here'}</button></>
    : <button type="button" class="btn main" onClick={() => onDone(m)}>Look back at it</button>;
  const turn = step === 'examiner' ? 'examiner' : step === 'ready' || step === 'opening' || step === 'speaking' ? 'you' : 'wait', playing = step === 'examiner' && sound === 'playing';
  const said = m.runs[m.at]?.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])) ?? [], stopped = m.stops.at(-1);
  return (
    <Session title={part ? `${part.number && `${part.number}. `}${nameOf(exam, part.phase)}` : over ? 'Goodbye' : 'Greeting'} onLeave={() => (over ? onDone(m) : setLeaving(true))} actions={actions} scrollKey={script && (step === 'examiner' || step === 'wait') ? `${m.at} listen` : `${m.at} ${step}`}
      aside={part && <p class={`timer ${own <= 60_000 ? 'low' : ''}`} role="timer" aria-label={`Time left: ${inWords(own / 1000)}`}><span>{minutes(own)}</span> {step === 'wait' ? waitOf(script!).left : turned !== null ? 'left to talk' : 'left'}</p>}>
      <div class="scene"><Table turn={turn} talking={playing || step === 'speaking'} /></div>
      <div class="side">
        <Seats turn={turn} examiner={playing} you={step === 'speaking'} />
        <section class="turn" data-step={step}>
          <p class="who part" role="status">{part && !solo ? `Part ${part.number}${parts.every((p, i) => p.number === String(i + 1)) ? ` of ${parts.length}` : ''}: ${nameOf(exam, part.phase)}` : ''}</p>
          <h1 ref={heading} tabIndex={-1}>{says}</h1>
          {step !== 'stopped' && step !== 'over' && <Problem text={run.problem} />}
          {led && (step === 'examiner' || step === 'ready' || step === 'opening' || step === 'speaking') && <Point lead={m.lead} />}
          {step === 'opening' && <p>Your browser may ask to use the microphone.</p>}
          {step === 'speaking' && run.mic && <meter ref={run.meter} min={0} max={0.6} value={0} aria-label="Sound level" />}
          {step === 'choose' && script && <p>The app cannot understand you, so tap what fits best. The examiner then answers.</p>}
          {step === 'choose' && part?.phase === 'interactive' && m.plan.task && <Abouts task={m.plan.task} said={said} onTell={about => run.tell({ about })} />}
          {step === 'choose' && topic && <Questions exam={m.plan} onTell={about => run.tell({ about })} />}
          {step === 'choose' && part?.phase === 'conversation' && m.course.back && <p>Did you ask the examiner a question too? Then tap “I asked a question back”.</p>}
          {step === 'stopped' && stopped && <><p role="alert">It stopped because {WHY[stopped.why]}. The microphone is off, and the clock stands still.</p>
            <p>{m.before === 'speaking' || m.before === 'opening' ? 'If you go on, you begin this turn again. What you said in it is not kept.' : 'If you go on, you begin again at the start of this turn.'}</p>
            <p class="soft">Your recordings are only on this page. If you close it, they are deleted.</p></>}
          {step === 'over' && <p>Now you can listen to yourself and look back, one part at a time.</p>}
        </section>
        {script && step !== 'stopped' && step !== 'over' && <OnTable s={script} move={move} said={said} notes={jots[m.at] ?? ''} onNotes={text => setJots(x => ({ ...x, [m.at]: text }))} onTell={step === 'choose' ? about => run.tell({ about }) : null} />}
        {(show || step === 'ready' || (solo && (step === 'examiner' || step === 'wait'))) && <section class="examiner" aria-label="Examiner">
          {show && m.says.lines.map(l => <p key={l.id} class="says">{l.text}</p>)}
          {m.words && show && <p class="soft">The sound is not available, so here are the words.</p>}
          {(step === 'ready' || solo) && <p class="row">{step === 'ready' && <button type="button" class="btn quiet" onClick={run.again}>{solo ? 'Listen again' : 'Ask to hear it again'}</button>}{solo && !m.words && <button type="button" class="btn quiet" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide the words' : 'Show the words'}</button>}</p>}
        </section>}
        {topic && form && step !== 'stopped' && (m.lead ? <Form of={{ title: form.title, points: m.lead.points }} now={pointNow(m.lead)} /> : <Notes of={form} />)}
        <p class={part && own <= 60_000 && step !== 'stopped' && step !== 'wait' ? 'late' : 'sr'} role="status">{!part || step === 'stopped' || step === 'wait' || (late && step !== 'speaking') ? '' : notice(own)}</p>
        <p class="sr" role="status">{quiet}</p>
      </div>
      {over && way.asked && <LeaveQuestion title="Leave without looking back?" way={way}>The exam is over. If you leave now, you cannot look back at it, and any recordings are deleted.</LeaveQuestion>}
      {solo && leaving && !over && <Dialog title="Leave this practice?" onClose={stay}><p>{spoke || step === 'speaking' ? 'What you said will be deleted, and this practice will not be counted.' : 'This practice will not be counted.'}</p>
        <p class="row"><button type="button" class="btn main" onClick={stay}>Stay</button><button type="button" class="btn" onClick={way.leave}>Leave</button></p></Dialog>}
      {!solo && !over && (leaving || way.asked) && <Dialog title="End the exam?" onClose={stay}>{way.asked ? <p>{part && 'The part you are in is not counted. '}If you end the exam, you can look back at it. If you leave the page, any recordings are deleted. The clock goes on.</p>
        : <p>{done.length ? `Finished, and counted in your progress: ${done.join(', ')}. The part you are in is not counted. ` : 'No part is finished yet, so nothing is counted. '}You can still look back at what you did. The clock goes on while you decide.</p>}
        <p class="row"><button type="button" class="btn main" onClick={stay}>Go on</button><button type="button" class="btn" onClick={() => { stay(); run.end(); }}>End the exam</button>{way.asked && <button type="button" class="btn" onClick={way.leave}>Leave the page</button>}</p></Dialog>}
    </Session>
  );
}
/** When the exam is over, but its recordings are still here. */
export const LeaveQuestion = ({ title, way, children }: { title: string; way: Way; children: ComponentChildren }) => <Dialog title={title} onClose={way.stay}><p>{children}</p>
  <p class="row"><button type="button" class="btn main" onClick={way.stay}>Stay</button><button type="button" class="btn" onClick={way.leave}>Leave</button></p></Dialog>;
