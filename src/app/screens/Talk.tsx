import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MicError, type MicProblem } from '../../recorder.ts';
import { GRACE, elapsed, inWords, minutes, newClock, notice, pause, run } from '../lib/clock.ts';
import type { Player, Sound } from '../lib/player.ts';
import { recordTurn, type Recording, type Take } from '../lib/recorder.ts';
import { answerSecs } from '../lib/talk.ts';
import type { Line } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { Dialog, Icon } from '../ui/bits.tsx';
import { Table, type Turn as Seat } from '../ui/Scenes.tsx';
import { Session } from '../ui/Session.tsx';

/** What was said, in order. A recording exists only here, in memory, and goes when the practice is left. */
export type Turn = { who: 'examiner'; line: Line; about?: string } | { who: 'you'; secs: number; take: Take | null };
type Step = 'ready' | 'opening' | 'speaking' | 'choose' | 'over';
/** What the part of the exam can do from outside: make the examiner speak, or end the practice. */
export interface Said { line: Line; about?: string }
export interface Hand { say: (...what: Said[]) => void; share: () => number; said: () => string[]; secs: () => number; finish: () => void; carryOn: () => void }

export const MIC: Record<MicProblem, string> = {
  denied: 'The microphone is blocked. You can allow it for this page in your browser settings.',
  unsupported: 'This browser cannot record sound here.',
  missing: 'No microphone was found.',
  busy: 'The microphone could not start. Another app may be using it.',
};
export const CUT: Partial<Record<NonNullable<Take['cut']>, string>> = { hidden: 'Recording stopped because you left the page.', mic: 'Recording stopped because the microphone was switched off.' };

export const Seats = ({ turn, examiner, you }: { turn: Seat; examiner: boolean; you: boolean }) => <div class="seats" data-turn={turn}><p>Examiner{examiner && <span> is speaking</span>}</p><p>You{you && <span> are speaking</span>}</p></div>;
export const Problem = ({ text }: { text: string }) => (text ? <p class="msg bad" role="alert"><Icon name="info" size={20} /> <span>{text}</span></p> : null);

export const SILENT = 'We could not hear anything. Check that your microphone is on.';

export function Talk({ title, limit, player, sound, first, record, notes, point, ready, speaking, choose, onDone, onExit }: {
  title: string; limit: number; player: Player; sound: Sound; first: readonly Line[]; record: boolean; notes?: ComponentChildren; point?: ComponentChildren; // `point`: what the turn is about, while it lasts
  /** What to do when it is the learner's turn. */
  ready: string;
  /** Where one tap ends the turn and brings the next question. Without it, `choose` comes after each turn. */
  speaking?: { label: string; then: (h: Hand) => void; other?: { label: string; then: () => void } }; // `other`: ends the turn and brings `choose`
  choose: { title: string; body?: (h: Hand) => ComponentChildren; actions: (h: Hand) => ComponentChildren };
  onDone: (turns: Turn[]) => void; onExit: () => void;
}) {
  const [step, setStep] = useState<Step>('ready'), [turns, setTurns] = useState<Turn[]>(() => first.map(line => ({ who: 'examiner', line }))), [lines, setLines] = useState(first); // `lines`: what the examiner said last
  const [mic, setMic] = useState(record), [problem, setProblem] = useState(''), [shown, setShown] = useState(false), [leaving, setLeaving] = useState(false);
  const [left, setLeft] = useState(limit), clock = useRef(newClock()), all = useRef(turns), begun = useRef(0);
  const recording = useRef<Recording | null>(null), stop = useRef<AbortController | null>(null), then = useRef<(() => void) | 'finish' | null>(null);
  const meter = useRef<HTMLMeterElement>(null), heading = useRef<HTMLHeadingElement>(null), now = useRef(step);
  now.current = step;
  const add = (t: Turn) => { all.current = [...all.current, t]; setTurns(all.current); };
  const tick = () => { const l = limit - elapsed(clock.current, Date.now()); setLeft(l); return l; };

  useEffect(() => {
    const awake = stayAwake(), timer = setInterval(() => {
      const l = tick();
      if (l > 0) return;
      if (now.current === 'ready' || now.current === 'choose') setStep('over');
      if (now.current === 'speaking' && !recording.current && l < -GRACE * 1000) endAloud(); // a recording ends by itself
    }, 250);
    // The time stands still while the page is hidden. A recording has already been stopped by then.
    const seen = () => { if (document.hidden) { clock.current = pause(clock.current, Date.now()); if (now.current === 'speaking' && !recording.current) endAloud(); } else if (now.current !== 'opening') clock.current = run(clock.current, Date.now()); };
    clock.current = run(clock.current, Date.now());
    document.addEventListener('visibilitychange', seen);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', seen); awake(); stop.current?.abort(); };
  }, []);
  const opened = useRef(true);
  useLayoutEffect(() => { if (opened.current) opened.current = false; else heading.current?.focus({ preventScroll: true }); }, [step]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  async function start() {
    player.stop(); setProblem(''); then.current = null;
    if (!mic) { begun.current = Date.now(); setStep('speaking'); return; }
    setStep('opening');
    clock.current = pause(clock.current, Date.now()); // the browser may be asking for permission
    const mine = stop.current = new AbortController();
    const again = () => { if (!document.hidden) clock.current = run(clock.current, Date.now()); };
    try {
      const most = Math.max(1, tick() / 1000) + GRACE;
      const r = await recordTurn(most, mine.signal, l => { if (meter.current) meter.current.value = l; });
      if (mine.signal.aborted) return;
      again();
      if (!r) { setProblem(CUT.hidden!); setStep('ready'); return; }
      recording.current = r; setStep('speaking');
      const take = await r.done;
      recording.current = null;
      if (mine.signal.aborted || !take) { if (!mine.signal.aborted) { setProblem(CUT.hidden!); setStep('ready'); } return; }
      if (take.secs > 0) add({ who: 'you', secs: take.secs, take });
      ended((take.cut && CUT[take.cut]) || (take.silent ? SILENT : ''));
    } catch (e) {
      if (mine.signal.aborted) return;
      again(); setMic(false); setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} You can carry on without recording: speak aloud, and tap when you finish.`); setStep('ready');
    }
  }
  function endAloud() { add({ who: 'you', secs: Math.min(3600, Math.max(0, (Date.now() - begun.current) / 1000)), take: null }); ended(''); }
  /** A turn is over, whoever ended it. */
  function ended(what: string) {
    const next = then.current;
    then.current = null; setProblem(what);
    if (next === 'finish') finish(); else if (tick() <= 0) setStep('over'); else if (next) next(); else setStep('choose');
  }
  function endTurn(next: (() => void) | 'finish' | null) { then.current = next; if (recording.current) recording.current.stop(); else endAloud(); }
  function finish() { player.stop(); stop.current?.abort(); onDone(all.current); }
  const hand: Hand = {
    say: (...what) => { setShown(false); for (const { line, about } of what) add({ who: 'examiner', line, ...(about && { about }) }); setLines(what.map(w => w.line)); setStep('ready'); void player.play(...what.map(w => w.line.id)); },
    share: () => 1 - tick() / limit, said: () => all.current.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])), secs: () => answerSecs(all.current), finish, carryOn: () => void start(),
  };
  const spoke = turns.some(t => t.who === 'you'), words = shown || sound === 'missing', late = left <= 0;

  const actions = step === 'ready' ? <><button type="button" class="btn main" onClick={() => void start()}>Start speaking</button>{spoke && <button type="button" class="btn quiet" onClick={finish}>Finish</button>}</>
    : step === 'opening' ? <button type="button" class="btn main" disabled>Starting…</button>
    : step === 'speaking' ? <>{speaking && !late ? <><button type="button" class="btn main" onClick={() => endTurn(() => speaking.then(hand))}>{speaking.label}</button>{speaking.other ? <button type="button" class="btn" onClick={() => { speaking.other!.then(); endTurn(null); }}>{speaking.other.label}</button> : <button type="button" class="btn" onClick={() => endTurn('finish')}>Finish</button>}</>
      : <button type="button" class="btn main" onClick={() => endTurn(late ? 'finish' : null)}>I have finished speaking</button>}</>
    : step === 'over' ? <button type="button" class="btn main" onClick={finish}>See how it went</button> : choose.actions(hand);
  const listening = sound === 'loading' || sound === 'playing';
  const turn = step === 'choose' || step === 'over' ? 'wait' : step === 'ready' && listening ? 'examiner' : 'you', talking = step === 'speaking' || (step === 'ready' && sound === 'playing');
  const says = step === 'ready' ? (listening ? 'Listen' : ready) : step === 'opening' ? 'Starting the microphone' : step === 'speaking' ? (mic ? 'Speak now. We are recording.' : 'Speak aloud now') : step === 'over' ? 'Time is up' : choose.title;

  return (
    <Session title={title} onLeave={() => (spoke || step === 'speaking' ? setLeaving(true) : onExit())} actions={actions} scrollKey={step}
      aside={<p class={`timer ${left <= 60_000 ? 'low' : ''}`} role="timer" aria-label={`Time left: ${inWords(left / 1000)}`}><span>{minutes(left)}</span> left</p>}>
      <div class="scene"><Table turn={turn} talking={talking} /></div>
      <div class="side">
        <Seats turn={turn} examiner={sound === 'playing'} you={step === 'speaking'} />
        <section class="turn" data-step={step}>
          <h1 ref={heading} tabIndex={-1}>{says}</h1>
          <Problem text={problem} />
          {(step === 'ready' || step === 'opening' || step === 'speaking') && point}
          {step === 'opening' && <p>Your browser may ask to use the microphone.</p>}
          {step === 'speaking' && mic && <meter ref={meter} min={0} max={0.6} value={0} aria-label="Sound level" />}
          {step === 'over' && <p>In the exam, the examiner would stop you here.</p>}
          {step === 'choose' && choose.body?.(hand)}
        </section>
        {lines.length > 0 && (
          <section class="examiner" aria-label="Examiner">
            {words && lines.map(l => <p key={l.id} class="says">{l.text}</p>)}
            {sound === 'missing' && <p class="soft">The sound is not available, so here are the words.</p>}
            {sound === 'blocked' && <p class="soft">Your browser did not start the sound. Tap Listen.</p>}
            {step !== 'speaking' && step !== 'opening' && <p class="row"><button type="button" class="btn quiet" disabled={sound === 'loading'} onClick={() => void player.play(...lines.map(l => l.id))}>{sound === 'blocked' ? 'Listen' : 'Listen again'}</button>
              {sound !== 'missing' && <button type="button" class="btn quiet" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide the words' : 'Show the words'}</button>}</p>}
          </section>
        )}
        {notes}
        <p class={left <= 60_000 && step !== 'over' ? 'late' : 'sr'} role="status">{step === 'over' || (late && step !== 'speaking') ? '' : notice(left) || (step === 'ready' && lines.length > 0 && !listening ? ready : '')}</p>
      </div>
      {leaving && <Dialog title="Leave this practice?" onClose={() => setLeaving(false)}><p>{turns.some(t => t.who === 'you' && t.take) || recording.current ? 'Your recordings will be deleted, and this practice will not be counted.' : 'This practice will not be counted.'}</p>
        <p class="row"><button type="button" class="btn main" onClick={() => setLeaving(false)}>Stay</button><button type="button" class="btn" onClick={onExit}>Leave</button></p></Dialog>}
    </Session>
  );
}
