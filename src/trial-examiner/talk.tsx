import { useEffect, useRef, useState } from 'preact/hooks';
import { Player } from '../app/lib/player.ts';
import type { Sound } from '../app/lib/player.ts';
import { recordTurn } from '../app/lib/recorder.ts';
import type { Recording } from '../app/lib/recorder.ts';
import { freshLine, reply } from '../app/lib/talk.ts';
import type { Exam, Line, Question, Task } from '../app/lib/types.ts';
import { seconds } from '../page.tsx';
import { MIC, MicError } from '../recorder.ts';
import type { Step } from '../understand/engine.ts';
import type { SafeExaminer } from '../understand/examiner.ts';
import { sentences } from '../understand/text.ts';
import { current, onState, setRecording, timed } from './live.ts';
import type { State } from './live.ts';
import { STEPS } from './results.ts';
import type { Attempt, Choice } from './results.ts';

const MOST = 60; // seconds in one turn
export const AGAIN = 'Starting again in a simpler mode. This takes a moment. What you said is not lost.';
export const DOING: Record<Step, string> = { load: 'getting a model ready', learn: 'reading the examples', hear: 'writing down your words', match: 'choosing the reply' };
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** What is going on. `task` or `question` is set, never both. */
interface Course { task?: Task; question?: Question; said: string[]; /** The follow-ups not asked yet. */ left: readonly Line[]; /** Not said yet: the answer to a question asked back. */ back: Line | null; last: Line; /** Nothing is left to ask. */ ended?: boolean }
type Stage = 'choose' | 'ready' | 'opening' | 'recording' | 'working' | 'tap' | 'judge' | 'fix' | 'over';
interface Props { exam: Exam; examiner: SafeExaminer; choice: Choice; onAttempt(a: Attempt): void; onChange(old: Attempt, now: Attempt): void }

export function Talk({ exam, examiner, choice, onAttempt, onChange }: Props) {
  const { tasks } = exam.interactive!, { areas } = exam.conversation!, questions = areas.flatMap(a => a.questions);
  const [part, setPart] = useState<'interactive' | 'conversation'>('interactive');
  const [picked, setPicked] = useState({ interactive: tasks[0]!.id, conversation: questions[0]!.id });
  const [stage, setStage] = useState<Stage>('choose');
  const [problem, setProblem] = useState('');
  const [log, setLog] = useState<{ you: boolean; text: string }[]>([]);
  const [level, setLevel] = useState(0);
  const [doing, setDoing] = useState<State>({ step: null, recovering: false });
  const [sound, setSound] = useState<Sound>('idle');
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const course = useRef<Course | null>(null), recording = useRef<Recording | null>(null), abort = useRef(new AbortController());
  const player = useRef<Player | null>(null), queue = useRef<Line[]>([]), lines = useRef<Line[]>([]);

  useEffect(() => {
    const p = player.current = new Player('./audio/gese-7/', s => { setSound(s); if (s === 'idle' || s === 'missing') { const next = queue.current.shift(); if (next) void p.play(next.id); } });
    const deaf = onState(setDoing);
    return () => { deaf(); abort.current.abort(); setRecording(false); queue.current = []; p.close(); };
  }, []);
  const quiet = () => { queue.current = []; player.current?.stop(); };
  const play = (ls: Line[]) => { quiet(); queue.current = ls.slice(1); if (ls[0]) void player.current?.play(ls[0].id); };
  /** The examiner says these lines, one after the other. */
  function say(ls: Line[]) {
    course.current!.said.push(...ls.map(l => l.id));
    lines.current = ls;
    setLog(all => [...all, ...ls.map(l => ({ you: false, text: l.text }))]);
    play(ls);
  }

  function start() { // from a tap, so that iPhones let the examiner speak
    abort.current.abort(); abort.current = new AbortController();
    const task = part === 'interactive' ? tasks.find(t => t.id === picked.interactive) : undefined, question = part === 'conversation' ? questions.find(q => q.id === picked.conversation) : undefined;
    const last = task?.prompt ?? question!.ask;
    course.current = { ...(task && { task }), ...(question && { question }), said: [], left: question?.followUps ?? [], back: question?.back ?? null, last };
    setLog([]); setAttempt(null); setProblem(''); setStage('ready');
    say([last]);
    player.current?.prepare(task ? [...task.replies.map(r => r.line.id), ...task.other.map(l => l.id)] : [...question!.followUps.map(l => l.id), question!.back!.id]);
    examiner.warm(task);
  }

  async function record() {
    const { signal } = abort.current, c = course.current!, stopped = () => signal.aborted;
    quiet(); setProblem(''); setAttempt(null); setLevel(0); setStage('opening');
    const again = (why: string) => { setProblem(why); setStage('ready'); };
    let pcm: Int16Array<ArrayBuffer>, secs: number;
    try {
      setRecording(true);
      const r = await recordTurn(MOST, signal, setLevel);
      if (stopped()) return;
      if (!r) return again('Recording stopped because you left the page.');
      recording.current = r; setStage('recording');
      const take = await r.done;
      if (stopped()) return;
      if (!take || take.silent) return again('We could not hear anything. Move closer to the microphone and try again.');
      if (take.cut === 'hidden' || take.cut === 'mic') return again('Recording stopped because you left the page, or the microphone was needed elsewhere.');
      secs = take.secs;
      pcm = new Int16Array(await take.blob.arrayBuffer(), 44); // after the header of the WAV file
    } catch (e) { if (!stopped()) again(e instanceof MicError ? MIC[e.problem] : 'Recording did not work in this browser.'); return; } finally { recording.current = null; setRecording(false); }
    if (stopped()) return;
    setStage('working');
    const { task, question } = c, base = () => ({ ...current(choice), where: (task ?? question!).id, secs }); // once it is known which models did it
    const heardIt = (heard: string) => { if (heard) setLog(all => [...all, { you: true, text: heard }]); };
    const done = (a: Attempt) => { setAttempt(a); onAttempt(a); if (a.kind === 'nothing') again('No words were heard. Please try again.'); };

    if (task) {
      const { done: t, ms, times } = await timed(() => examiner.turn(task, [pcm], { said: c.said })), u = t.understood, line = t.say && 'line' in t.say ? t.say.line : null;
      if (stopped()) return;
      heardIt(t.heard);
      done({ ...base(), ms, times, heard: t.heard, kind: t.problem ? 'problem' : u.kind, chose: u.kind === 'reply' ? [u.about] : u.kind === 'unsure' ? u.guesses : [], ...(t.shares && { share: t.shares[0]!.share }), ...(t.problem && { problem: t.problem }) });
      if (line) { say([line]); setStage('judge'); } else if (u.kind !== 'nothing') setStage('tap');
    } else {
      const { done: r, ms, times } = await timed(() => examiner.answer(question!, [pcm], c.left, { said: c.said })), next = r.next[0], back = r.askedBack ? c.back : null;
      if (stopped()) return;
      heardIt(r.heard);
      const kind = r.problem ? 'problem' : r.again ? 'again' : !sentences(r.heard).length ? 'nothing' : next ? 'question' : 'end';
      done({ ...base(), ms, times, heard: r.heard, kind, chose: kind === 'question' ? r.next.map(l => l.id) : [], askedBack: r.askedBack, ...(r.problem && { problem: r.problem }) });
      if (kind !== 'nothing') {
        const ls = kind === 'again' ? [c.last] : [...(back ? [back] : []), ...(next ? [next] : [])];
        if (kind !== 'again') { c.left = r.next.slice(1); c.ended = !next; if (next) c.last = next; if (back) c.back = null; }
        if (ls.length) { say(ls); setStage('judge'); } else setStage('over');
      }
    }
    examiner.warm(task); // if only one model fits, the speech model comes back while the examiner speaks
  }

  function change(more: Partial<Attempt>) { const now = { ...attempt!, ...more }; onChange(attempt!, now); setAttempt(now); }
  function tap(about: string | null) {
    const { task, said } = course.current!, line = about === null ? freshLine(task!.other, said) : reply(task!, about, said);
    change({ tapped: about });
    if (line) say([line]);
    setStage('judge');
  }
  const goOn = () => setStage(course.current!.ended ? 'over' : 'ready');
  function judge(good: boolean) { change({ good }); if (good) goOn(); else setStage('fix'); }
  function fix(right: string | null) { change({ right }); goOn(); }

  const { task, question } = course.current ?? {}, busy = stage === 'opening' || stage === 'recording' || stage === 'working';
  const used = attempt?.tapped !== undefined ? attempt.tapped : attempt?.chose[0];
  const others: [string, string][] = task ? task.replies.filter(r => r.about !== used).map(r => [r.about, r.about])
    : (question?.followUps ?? []).filter(l => l.id !== used && attempt?.chose.includes(l.id)).map(l => [l.id, l.text] as [string, string]).concat(attempt && !attempt.askedBack && question ? [['back', 'An answer to the question I asked']] : []);
  const guesses = attempt?.kind === 'problem' || !attempt?.chose.length ? task?.replies.map(r => r.about) ?? [] : attempt.chose;

  return (
    <>
      <fieldset disabled={busy}>
        <legend>Part of the exam</legend>
        {(['interactive', 'conversation'] as const).map(p => <label key={p}><input type="radio" name="part" checked={part === p} onChange={() => { setPart(p); quiet(); abort.current.abort(); setStage('choose'); }} /> {p === 'interactive' ? 'Interactive: you ask and advise' : 'Conversation: you answer questions'}</label>)}
        <p><select aria-label={part === 'interactive' ? 'Situation' : 'Question'} value={picked[part]} onChange={e => setPicked({ ...picked, [part]: e.currentTarget.value })}>
          {part === 'interactive' ? tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)
            : areas.map(a => <optgroup key={a.id} label={a.title}>{a.questions.map(q => <option key={q.id} value={q.id}>{q.ask.text}</option>)}</optgroup>)}
        </select></p>
      </fieldset>
      <button type="button" class={stage === 'choose' || stage === 'over' ? 'btn main' : 'btn quiet'} disabled={busy} onClick={start}>{stage === 'choose' ? 'Start' : 'Start this one'}</button>
      {stage !== 'choose' && (
        <>
          <ul class="talk" aria-live="polite">{log.map((l, i) => <li key={i} data-who={l.you ? 'you' : 'examiner'}><strong>{l.you ? 'You, as it heard you' : 'Examiner'}:</strong> {l.text}</li>)}</ul>
          {!busy && lines.current.length > 0 && <p>{sound === 'blocked' && 'Your browser stopped the sound. '}{sound === 'missing' && 'The sound could not be played. '}<button type="button" class="btn quiet" onClick={() => play(lines.current)}>{sound === 'blocked' ? 'Play' : 'Play again'}</button></p>}
          {attempt && stage !== 'working' && <Details attempt={attempt} label={id => question?.followUps.find(l => l.id === id)?.text ?? id} />}
          {problem && <p class="problem" role="alert">{problem}</p>}
          {stage === 'ready' && <><button type="button" class="btn main" onClick={() => void record()}>Record</button><p class="small">Recording stops after {MOST} seconds. Your browser may ask to use the microphone.</p></>}
          {stage === 'opening' && <p role="status">Starting the microphone. Please wait…</p>}
          {stage === 'recording' && (
            <>
              <p role="status"><strong>Speak now.</strong> Then press Stop.</p>
              <meter min={0} max={0.5} value={level} aria-label="Sound level" />
              <button type="button" class="btn main stop" onClick={() => recording.current?.stop()}>Stop</button>
            </>
          )}
          {stage === 'working' && <p role="status">{doing.recovering ? AGAIN : `${doing.step ? capital(DOING[doing.step]) : 'Working'}…`}</p>}
          {stage === 'tap' && <Options title={attempt?.kind === 'problem' ? 'What did you ask or talk about?' : 'It is not sure. What did you ask or talk about?'} options={guesses.map(g => [g, g])} other="Something else" onPick={tap} />}
          {stage === 'judge' && (
            <>
              <p id="good"><strong>Was that a good answer?</strong></p>
              <div class="row" role="group" aria-labelledby="good"><button type="button" class="btn main" onClick={() => judge(true)}>Yes</button><button type="button" class="btn" onClick={() => judge(false)}>No</button></div>
            </>
          )}
          {stage === 'fix' && <Options title="Which one was right?" options={others} other="None of these" onPick={fix} />}
          {stage === 'over' && <p role="status">That was the last question. Choose another one above.</p>}
        </>
      )}
    </>
  );
}

function Options({ title, options, other, onPick }: { title: string; options: [id: string, label: string][]; other: string; onPick(id: string | null): void }) {
  return (
    <>
      <p id="options"><strong>{title}</strong></p>
      <div class="options" role="group" aria-labelledby="options">
        {options.map(([id, label]) => <button key={id} type="button" class="btn" onClick={() => onPick(id)}>{capital(label)}</button>)}
        <button type="button" class="btn quiet" onClick={() => onPick(null)}>{other}</button>
      </div>
    </>
  );
}

function Details({ attempt: a, label }: { attempt: Attempt; label(id: string): string }) {
  const chose = {
    reply: `the reply about ${a.chose[0]}`, general: 'a general reply', unsure: `nothing yet. Its guesses: ${a.chose.join(', ')}`, again: 'to say it again, because you asked for that', nothing: 'nothing, because it heard no words',
    question: `${a.askedBack ? 'to answer your question, then to ask' : 'to ask'} “${label(a.chose[0] ?? '')}”`, end: a.askedBack ? 'to answer your question' : 'nothing. All the questions have been asked', problem: 'nothing, because it failed',
  }[a.kind];
  return (
    <div class="small" data-kind={a.kind}>
      {a.problem && <p class="problem" role="alert">The model did not work: {a.problem}</p>}
      <p><strong>It chose</strong> {chose}.</p>
      <p><strong>How sure:</strong> {a.share === undefined ? 'no number here. It follows rules for this.' : `${Math.round(a.share * 100)}%`}</p>
      <p><strong>Time:</strong> {seconds(a.ms)} for {Math.round(a.secs)} s of speech. {STEPS.flatMap(s => (a.times[s] === undefined ? [] : [`${capital(DOING[s])}: ${seconds(a.times[s]!)}`])).join('. ')}</p>
    </div>
  );
}
