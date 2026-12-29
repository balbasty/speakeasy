import { useEffect, useRef, useState } from 'preact/hooks';
import { recordTurn } from '../app/lib/recorder.ts';
import type { Recording } from '../app/lib/recorder.ts';
import type { Exam } from '../app/lib/types.ts';
import { seconds } from '../page.tsx';
import { MIC, MicError } from '../recorder.ts';
import { LONGEST_TURN } from '../safety/clean.ts';
import { describe } from '../errors.ts';
import type { Course, Outcome } from './course.ts';
import type { Small } from './live.ts';
import { firstLine, idOf } from './prompts.ts';
import type { Subject } from './prompts.ts';
import { RATINGS, turnOf } from './results.ts';
import type { Arm, Rating, Turn } from './results.ts';
import { HELP } from '../safety/safety.ts';
import { hush, speak } from './voice.ts';
import type { Voice } from './voice.ts';

const MOST = 60; // seconds of speech in one turn
export const RATED: Record<Rating, string> = { good: 'Good', off: 'Slightly off', wrong: 'Wrong' };

/** The situations and questions offered here. The examples in the instructions come from other ones. */
const TASKS = ['dog', 'loan', 'holiday'], QUESTIONS = ['customs-1', 'pollution-1'];
export function subjects(exam: Exam): Subject[] {
  const some = <T extends { id: string }>(xs: T[], ids: string[]) => { const mine = xs.filter(x => ids.includes(x.id)); return mine.length ? mine : xs.slice(0, 1); };
  const questions = exam.conversation!.areas.flatMap(a => a.questions.map(q => ({ id: q.id, question: q, area: a.id })));
  return [...some(exam.interactive!.tasks, TASKS).map(task => ({ task })), ...some(questions, QUESTIONS).map(({ question, area }) => ({ question, area }))];
}
export function Choose({ all, value, disabled, onPick }: { all: Subject[]; value: Subject; disabled: boolean; onPick(s: Subject): void }) {
  return (
    <p><select aria-label="Situation or question" disabled={disabled} value={idOf(value)} onChange={e => { const s = all.find(x => idOf(x) === e.currentTarget.value); if (s) onPick(s); }}>
      <optgroup label="Interactive: you ask and advise">{all.map(s => s.task && <option key={s.task.id} value={s.task.id}>{s.task.title}</option>)}</optgroup>
      <optgroup label="Conversation: you answer questions">{all.map(s => s.question && <option key={s.question.id} value={s.question.id}>{s.question.ask.text}</option>)}</optgroup>
    </select></p>
  );
}

type Stage = 'ready' | 'opening' | 'recording' | 'writing' | 'thinking' | 'rate' | 'over';
export interface Blind { /** A reply is never shown sooner than this, in milliseconds. */ hold: number; /** How many replies to rate. */ most: number; /** What the reader said to an earlier examiner. */ before: string[]; onEnd(turns: Turn[]): void }
interface Props { course: Course; arm: Arm; hear: Small['hear'] | null; voice: Voice; /** Drawn once for the talk, from 0 to 1. It says who reads, if that is to be someone new each time. */ lot: number; blind?: Blind; onTurn?(t: Turn): void; onBusy?(busy: boolean): void; onBroken?(problem: string): void }

/** One talk with one examiner. Everything said is shown as plain text. Give it a new `key` for each talk. */
export function Session({ course, arm, hear, voice, lot, blind, onTurn, onBusy, onBroken }: Props) {
  const [stage, setStage] = useState<Stage>('ready');
  const [log, setLog] = useState([{ you: false, text: firstLine(course.subject).text }]);
  const [words, setWords] = useState('');
  const [problem, setProblem] = useState('');
  const [help, setHelp] = useState<keyof typeof HELP | null>(null);
  const [level, setLevel] = useState(0);
  const [last, setLast] = useState<Outcome | null>(null);
  const [rated, setRated] = useState<Turn[]>([]);
  const spoken = useRef(voice); // a turn may begin before the voice is ready and end after
  spoken.current = voice;
  const waiting = useRef<Turn | null>(null), recording = useRef<Recording | null>(null), abort = useRef(new AbortController());
  const busy = stage !== 'ready' && stage !== 'rate' && stage !== 'over';
  useEffect(() => { speak(firstLine(course.subject).text, voice, lot); return () => { abort.current.abort(); hush(); }; }, []);
  useEffect(() => { onBusy?.(busy); }, [busy]);

  async function send(raw: string, hearMs?: number) {
    const { signal } = abort.current, from = performance.now();
    hush(); setStage('thinking'); setProblem(''); setHelp(null); setLast(null);
    let o: Outcome;
    try { o = await course.turn(raw); } catch (e) { if (!signal.aborted) { setProblem(`This turn did not work. ${describe(e)}`); setStage('ready'); } return; }
    if (blind) await new Promise(r => setTimeout(r, Math.max(0, blind.hold - (performance.now() - from))));
    if (signal.aborted) return;
    setWords('');
    if (o.help) { setHelp(o.help); setStage('ready'); return; } // these words are kept nowhere, not even in the talk above
    setLog(all => [...all, { you: true, text: o.you || '…' }, { you: false, text: o.text }]);
    speak(o.text, spoken.current, lot);
    const t = turnOf(o, { arm, where: idOf(course.subject), spoken: hearMs !== undefined, ...(hearMs !== undefined && { hearMs }) })!;
    if (blind && o.by !== 'unkind') { waiting.current = t; setStage('rate'); } else { setLast(o); if (!blind) onTurn?.(t); setStage('ready'); }
    if (course.broken && !blind) onBroken?.(course.problem);
  }
  async function record() {
    const { signal } = abort.current, again = (why: string) => { setProblem(why); setStage('ready'); };
    hush(); setProblem(''); setHelp(null); setLevel(0); setStage('opening');
    let pcm: Int16Array<ArrayBuffer>;
    try {
      const r = await recordTurn(MOST, signal, setLevel);
      if (signal.aborted) return;
      if (!r) return again('Recording stopped because you left the page.');
      recording.current = r; setStage('recording');
      const take = await r.done;
      if (signal.aborted) return;
      if (!take || take.silent) return again('We could not hear anything. Move closer to the microphone and try again.');
      if (take.cut === 'hidden' || take.cut === 'mic') return again('Recording stopped because you left the page, or the microphone was needed elsewhere.');
      pcm = new Int16Array(await take.blob.arrayBuffer(), 44); // after the header of the WAV file
    } catch (e) { if (!signal.aborted) again(e instanceof MicError ? MIC[e.problem] : 'Recording did not work in this browser.'); return; } finally { recording.current = null; }
    setStage('writing');
    try {
      const from = performance.now(), heard = await hear!(pcm);
      if (signal.aborted) return;
      if (!/[a-z]/i.test(heard)) return again('No words were heard. Please try again.');
      await send(heard, performance.now() - from);
    } catch (e) { if (!signal.aborted) again(`Your words could not be written down. ${describe(e)}`); }
  }
  function rate(rating: Rating) {
    const all = [...rated, { ...waiting.current!, rating }];
    waiting.current = null; setRated(all);
    if (all.length < blind!.most) return setStage('ready');
    setStage('over'); hush(); blind!.onEnd(all);
  }

  const text = words.trim(), left = blind?.before.filter(b => !rated.some(t => t.you === b)) ?? [];
  return (
    <>
      <ul class="talk" aria-live="polite">{log.map((l, i) => <li key={i} data-who={l.you ? 'you' : 'examiner'}><strong>{l.you ? 'You' : 'Examiner'}:</strong> {l.text}</li>)}</ul>
      {help && <div class="note" role="alert" data-help={help}>{HELP[help].map(l => <p key={l}>{l}</p>)}</div>}
      {last && <Details o={last} arm={arm} />}
      {problem && <p class="problem" role="alert">{problem}</p>}
      {(stage === 'ready' || busy) && stage !== 'recording' && (
        <form onSubmit={e => { e.preventDefault(); if (text && !busy) void send(text); }}>
          <label for="words">Your turn</label>
          <textarea id="words" rows={3} maxLength={LONGEST_TURN} autocomplete="off" disabled={busy} value={words} onInput={e => setWords(e.currentTarget.value)} />
          <div class="row"><button class="btn main" disabled={busy || !text}>Send</button>{hear && <button type="button" class="btn" disabled={busy} onClick={() => void record()}>Speak</button>}</div>
        </form>
      )}
      {stage === 'ready' && left.length > 0 && <div class="options" role="group" aria-label="Say the same as before">{left.map(b => <button key={b} type="button" class="btn quiet" onClick={() => void send(b)}>{b}</button>)}</div>}
      {stage === 'opening' && <p role="status">Starting the microphone. Please wait…</p>}
      {stage === 'recording' && (
        <>
          <p role="status"><strong>Speak now.</strong> Then press Stop.</p>
          <meter min={0} max={0.5} value={level} aria-label="Sound level" />
          <button type="button" class="btn main stop" onClick={() => recording.current?.stop()}>Stop</button>
        </>
      )}
      {stage === 'writing' && <p role="status">Writing down your words…</p>}
      {stage === 'thinking' && <p role="status">The examiner is thinking…</p>}
      {stage === 'rate' && (
        <>
          <p id="rate"><strong>How was that reply?</strong> Rate what it said, not how fast it came.</p>
          <div class="row" role="group" aria-labelledby="rate">{RATINGS.map(r => <button key={r} type="button" class="btn" onClick={() => rate(r)}>{RATED[r]}</button>)}</div>
        </>
      )}
    </>
  );
}

const WHY: Record<NonNullable<Outcome['why']>, string> = {
  empty: 'it said nothing', long: 'it was too long', markup: 'it was not plain speech', contact: 'it held an address or a number', role: 'it stepped out of its role', claims: 'it spoke about results, or said it was someone it is not',
  serious: 'it was about law, health or money', unkind: 'it was not fit to show', corrects: 'it corrected your English', copies: 'it repeated your words', advice: 'it gave you advice, which is your part here',
  trick: 'your words looked like orders to the model, so it did not get them', slow: 'it did not keep to its limits', failed: 'it did not work',
};
function Details({ o, arm }: { o: Outcome; arm: Arm }) {
  const { speed: s } = o;
  return (
    <div class="small" data-by={o.by} data-why={o.why}>
      {o.by === 'unkind' ? <p>This was a fixed answer. No model has seen your words.</p>
        : o.by === 'model' ? <p>The model made this reply itself.</p>
        : arm === 'prepared' ? <p>This was a prepared line.</p> : <p>This was a prepared line. The model’s own reply was not used: {WHY[o.why ?? 'failed']}.</p>}
      <p><strong>Time:</strong> {[...(s ? [`first words after ${seconds(s.firstMs)}`, `whole reply after ${seconds(s.allMs)}`, ...(s.perSecond ? [`${s.perSecond.toFixed(1)} tokens a second`] : [])] : []), `shown after ${seconds(o.ms)}`].join(', ')}</p>
    </div>
  );
}
