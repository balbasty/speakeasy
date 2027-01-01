import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MicError, type MicProblem } from '../../recorder.ts';
import { ASKS, FINISHED, Help, Listening, NOBODY, NotFinished, NotThat, ON, OPENING, TAPS, THINKS, TapInstead, UNSURE, WHY_NOT, isWaiting } from '../examiner/Listening.tsx';
import type { Mind } from '../examiner/mind.ts';
import { useTurns } from '../examiner/turns.ts';
import { GRACE, elapsed, inWords, minutes, newClock, notice, pause, run } from '../lib/clock.ts';
import type { Ear, Kind } from '../lib/ends.ts';
import { OPENS, SPEAKS, type Hands, type Turned } from '../lib/hands.ts';
import type { Player, Sound } from '../lib/player.ts';
import { recordTurn, type Recording, type Take } from '../lib/recorder.ts';
import { answerSecs, spokeSecs } from '../lib/talk.ts';
import { lastAsked } from '../lib/fill.ts';
import { WHO, type Fill, type Line } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { Dialog, Icon } from '../ui/bits.tsx';
import { Table, type Turn as Seat } from '../ui/Scenes.tsx';
import { Session } from '../ui/Session.tsx';

/** What was said, in order. A recording exists only here, in memory, and goes when the practice is left. */
export type Turn = { who: 'examiner'; line: Line; about?: string } | { who: 'you'; secs: number; take: Take | null; /** What the app understood, if it listened to the words. Only for the review of a practice, never saved. */ heard?: string; /** Without the silence that ended it, in seconds, where the app found the end by itself. */ spoke?: number; /** What was tapped, in place of speaking: see `isTapped`. */ tapped?: { name: string; right: boolean } };
type Step = 'ready' | 'opening' | 'speaking' | 'thinking' | 'help' | 'choose' | 'over';
/** What the part of the exam can do from outside: make the examiner speak, or end the practice. */
export interface Said { line: Line; about?: string }
export interface Hand { say: (...what: Said[]) => void; share: () => number; said: () => string[]; secs: () => number; /** The same without the silence that ended it: see spokeSecs. */ spoke: () => number; finish: () => void; carryOn: () => void; /** The app has ended the turn by itself, so “carry on” means that this was wrong. */ guessed: () => boolean; /** The last question again, not what the examiner said only to hear more: `fill`. */ repeat: (fill?: Fill) => void; /** Why the learner has to tap, although the app listens to the words. */ unsure: () => string }
/** What came of the words of a turn. `go`: null when the part goes on as if nobody had listened. `doubt`: the learner may say that it was something else. */
export interface Answered { heard: string; help?: 'distress' | 'threat'; why?: keyof typeof WHY_NOT; go: ((h: Hand) => void) | null; doubt?: boolean }

/** Where the end of a turn brings the next question. `other` ends it too: with its own `next`, or with `choose`. */
export interface Ending { label: string; then: (h: Hand) => void; other?: { label: string; then: () => void; next?: (h: Hand) => void } }
interface Doubt { turns: Turn[]; lines: readonly Line[]; restore?: () => void }
interface Undo { turns: Turn[]; lines: readonly Line[]; used: number; restore?: () => void }

export const MIC: Record<MicProblem, string> = {
  denied: 'The microphone is blocked. You can allow it for this page in your browser settings.',
  unsupported: 'This browser cannot record sound here.',
  missing: 'No microphone was found.',
  busy: 'The microphone could not start. Another app may be using it.',
};
export const CUT: Partial<Record<NonNullable<Take['cut']>, string>> = { hidden: 'Recording stopped because you left the page.', mic: 'Recording stopped because the microphone was switched off.' };

/** `partner`: whether the other candidate is speaking, in an exam for two. */
export const Seats = ({ turn, examiner, who = 'examiner', partner, you }: { turn: Seat | 'partner'; who?: 'examiner' | 'computer'; examiner: boolean; partner?: boolean | undefined; you: boolean }) => <div class="seats" data-turn={turn}><p>{WHO[who]}{examiner && <span> is speaking</span>}</p>{partner !== undefined && <p>Partner{partner && <span> is speaking</span>}</p>}<p>You{you && <span> are speaking</span>}</p></div>;
export const Problem = ({ text }: { text: string }) => (text ? <p class="msg bad" role="alert"><Icon name="info" size={20} /> <span>{text}</span></p> : null);

export const SILENT = 'We could not hear anything. Check that your microphone is on.';

export function Talk({ title, limit, player, sound, first, record, notes, point, ready, speaking, choose, hands = null, kind = 'answer', hear, keep, mind = null, think, onTurns, onDone, onExit }: {
  title: string; limit: number; player: Player; sound: Sound; first: readonly Line[]; record: boolean; notes?: ComponentChildren; point?: ComponentChildren; // `point`: what the turn is about, while it lasts
  /** What to do when it is the learner's turn. */
  ready: string;
  /** Where one tap ends the turn and brings the next question. Without it, `choose` comes after each turn. */
  speaking?: Ending;
  choose: { title: string; /** One of its actions carries on with the turn. */ carries?: boolean; body?: (h: Hand) => ComponentChildren; actions: (h: Hand) => ComponentChildren };
  /** The microphone of this part, if the examiner hears the end of a turn. Then `hear` takes the place of `speaking`, `kind` says what to listen for, and `keep` returns a way to put back what the end of a turn has changed. */
  hands?: Hands | null; kind?: Kind; hear?: Ending; keep?: () => () => void;
  /** Where the app also listens to the words: its models, and what the examiner does after a turn. `onTurns` hears of each turn. */
  mind?: Mind | null; think?: (wavs: Blob[], h: Hand) => Promise<Answered>; onTurns?: (turns: Turn[]) => void;
  onDone: (turns: Turn[]) => void; onExit: () => void;
}) {
  const [step, setStep] = useState<Step>('ready'), [turns, setTurns] = useState<Turn[]>(() => first.map(line => ({ who: 'examiner', line }))), [lines, setLines] = useState(first); // `lines`: what the examiner said last
  const [mic, setMic] = useState(record), [problem, setProblem] = useState(''), [shown, setShown] = useState(false), [leaving, setLeaving] = useState(false);
  const [left, setLeft] = useState(limit), clock = useRef(newClock()), all = useRef(turns), begun = useRef(0);
  const recording = useRef<Recording | null>(null), stop = useRef<AbortController | null>(null), then = useRef<(() => void) | 'finish' | null>(null);
  const meter = useRef<HTMLMeterElement>(null), heading = useRef<HTMLHeadingElement>(null), now = useRef(step);
  now.current = step;
  const ways = useTurns<Undo>(() => {}), [rests, setRests] = useState(false), [saying, setSaying] = useState(false), [, redraw] = useState({}); // `rests`: this turn waits for a tap. `saying`: the examiner speaks in a moment
  const own = mic && hands?.on ? hands : null, ending = own && hear ? hear : speaking, busy = useRef<object | null>(null), alone = useRef(false), latest = useRef({ ending, keep, lines, think }); // `alone`: the next step comes without a tap
  latest.current = { ending, keep, lines, think };
  // `thought`: the turn that the app is thinking about. `after`: how the part goes on without it, or after help. `plain`: the learner has tapped what the turn was, so nobody has to think.
  const thought = useRef<object | null>(null), after = useRef<(() => void) | null>(null), plain = useRef(false), [doubt, setDoubt] = useState<Doubt | null>(null), [help, setHelp] = useState<'distress' | 'threat'>('distress'), why = useRef<keyof typeof WHY_NOT | null>(null), told = useRef(false);
  const add = (t: Turn) => { all.current = [...all.current, t]; setTurns(all.current); onTurns?.(all.current); };
  const tick = () => { const l = limit - elapsed(clock.current, Date.now()); setLeft(l); return l; };

  useEffect(() => {
    const awake = stayAwake(), timer = setInterval(() => {
      const l = tick();
      if (l > 0) return;
      if (now.current === 'speaking' && isWaiting(ways.hears())) { unsay(); setStep('over'); return; } // the microphone is on, but nobody has begun to speak
      if (now.current === 'ready' || now.current === 'choose') setStep('over');
      if (now.current === 'speaking' && !recording.current && l < -GRACE * 1000) endAloud(); // a recording ends by itself
    }, 250);
    // The time stands still while the page is hidden. A recording has already been stopped by then.
    const seen = () => { if (document.hidden && now.current === 'thinking') { thought.current = null; setStep('choose'); } if (document.hidden && hands) { if (isWaiting(ways.hears())) { unsay(); setProblem(CUT.hidden!); } setRests(true); ways.lapse(); hands.sleep(); } if (document.hidden) { clock.current = pause(clock.current, Date.now()); if (now.current === 'speaking' && !recording.current) endAloud(); } else { mind?.begin(); if (now.current !== 'opening' && now.current !== 'help') clock.current = run(clock.current, Date.now()); } };
    clock.current = run(clock.current, Date.now());
    document.addEventListener('visibilitychange', seen);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', seen); awake(); stop.current?.abort(); hands?.sleep(); };
  }, []);
  const opened = useRef(true);
  useLayoutEffect(() => { if (opened.current) opened.current = false; else heading.current?.focus({ preventScroll: true }); }, [step]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  async function start(goesOn = false) {
    if (busy.current) return;
    if (hands && document.hidden) { setRests(true); setStep('ready'); return; }
    const mine = busy.current = {};
    try { await speak(goesOn); } finally { if (busy.current === mine) busy.current = null; }
  }
  async function speak(goesOn: boolean) {
    ways.quiet(); setSaying(false); setRests(false);
    player.stop(); setProblem(''); then.current = null;
    if (!mic) { begun.current = Date.now(); setStep('speaking'); return; }
    const h = hands?.on ? hands : null;
    h?.wake(); setStep('opening');
    clock.current = pause(clock.current, Date.now()); // the browser may be asking for permission
    const mine = stop.current = new AbortController(), level = (l: number) => { if (meter.current) meter.current.value = l; };
    const again = () => { if (!document.hidden) clock.current = run(clock.current, Date.now()); };
    try {
      const most = Math.max(1, tick() / 1000) + GRACE;
      const r = h ? await h.turn({ kind, begun: goesOn, most }, mine.signal, level, hears) : await recordTurn(most, mine.signal, level);
      if (mine.signal.aborted) return;
      again();
      if (!r) { setProblem(CUT.hidden!); setStep('ready'); return; }
      recording.current = r; if (h) ways.setEar(h.noisy ? 'noisy' : goesOn ? 'speaking' : 'waiting'); setStep('speaking');
      const take = await r.done;
      if (recording.current === r) recording.current = null;
      if (mine.signal.aborted || !take) { if (!mine.signal.aborted) { setProblem(CUT.hidden!); setStep('ready'); } return; }
      ways.setEar(null);
      const guessed = 'guessed' in r && (r as Turned).guessed() && !take.cut, unsaid = guessed && !(r as Turned).spoke();
      if (take.secs > 0 && !unsaid) add({ who: 'you', secs: take.secs, take, ...(guessed && { spoke: (r as Turned).length() }) });
      if (h && take.cut === 'mic') h.sleep(); // a call, for example, has taken the sound away. The next tap gets it back
      if (guessed) {
        const { ending: e, keep: k, lines: l } = latest.current;
        then.current = e ? () => e.then(hand) : null;
        if (tick() > 0) { ways.offer({ turns: all.current, lines: l, used: elapsed(clock.current, Date.now()), restore: k?.() }); if (e) ways.lapseIn(); }
      } else ways.lapse();
      const asks = h?.asks && h.on;
      if (asks) h.on = false;
      ended(asks ? ASKS : (take.cut && CUT[take.cut]) || (take.silent && !guessed ? SILENT : ''));
    } catch (e) {
      if (mine.signal.aborted) return;
      ways.setEar(null); again();
      if (h) { h.fail(); setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} ${TAPS}`); setStep('ready'); return; } // a tap may still open it
      setMic(false); setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} You can carry on without recording: speak aloud, and tap when you finish.`); setStep('ready');
    }
  }
  /** The microphone hears something else than before. */
  function hears(ear: Ear) {
    ways.setEar(ear);
    if (ear === 'speaking') { ways.lapse(); setDoubt(null); } // the next answer has begun
    if (ear !== 'nobody' && ear !== 'dead') return;
    if (ear === 'dead') hands?.fail();
    unsay(); setRests(true); setProblem(ear === 'dead' ? `${SILENT} ${TAPS}` : NOBODY);
  }
  /** Closes the microphone and keeps nothing: nobody has said anything in this turn. */
  function unsay() { stop.current?.abort(); recording.current = null; ways.setEar(null); now.current = 'ready'; setStep('ready'); }
  /** The app thought that the turn was over. What was said is kept, and the learner goes on. */
  function notFinished() {
    const b = ways.take();
    if (!b) return;
    thought.current = null; setDoubt(null);
    stop.current?.abort(); busy.current = null; recording.current = null; ways.setEar(null); setProblem(''); setSaying(false);
    all.current = b.turns; setTurns(b.turns); setLines(b.lines); b.restore?.(); clock.current = { used: b.used, since: null };
    setStep('opening'); player.stop(); hands?.wake(); hands?.wait(); ways.later(() => void start(true), OPENS);
  }
  /** The rest of this part goes on with taps. What is being recorded goes on too. A browser that never answers when the microphone is to open does not keep the learner waiting. */
  function tapInstead() { if (hands) hands.on = false; mind?.rest(); if (now.current === 'thinking') { thought.current = null; setStep('choose'); } else if (now.current === 'opening') { ways.quiet(); busy.current = null; clock.current = run(clock.current, Date.now()); unsay(); } else if (isWaiting(ways.hears())) unsay(); else ways.setEar(null); setProblem(''); redraw({}); }
  function endAloud() { add({ who: 'you', secs: Math.min(3600, Math.max(0, (Date.now() - begun.current) / 1000)), take: null }); ended(''); }
  /** A turn is over, whoever ended it. */
  function ended(what: string) {
    const next = then.current;
    then.current = null; setProblem(what);
    const last = all.current.at(-1), hears = !!mind && !!think && !!hands?.on && !plain.current && last?.who === 'you' && !!last.take && !last.take.silent && last.take.cut !== 'hidden' && last.take.cut !== 'mic';
    plain.current = false; why.current = null;
    if (next === 'finish') finish(); else if (tick() <= 0) setStep('over'); else if (hears) void ponder(next); else usual(next);
  }
  function usual(next: (() => void) | null) { if (next) { alone.current = true; next(); alone.current = false; } else setStep('choose'); }
  /** The app listens to the words of this turn, all that was said since the examiner's last words. Nothing waits for it longer than its limits allow. */
  async function ponder(next: (() => void) | null) {
    const mine = thought.current = {}, from = all.current.findLastIndex(t => t.who === 'examiner') + 1, back = latest.current.keep?.();
    setStep('thinking');
    const a = await latest.current.think!(all.current.slice(from).flatMap(t => (t.who === 'you' && t.take ? [t.take.blob] : [])), hand);
    if (thought.current !== mine) return; // the learner did not wait for it
    thought.current = null;
    if (a.heard) { const at = all.current.length - 1; all.current = all.current.map((t, i) => (i === at && t.who === 'you' ? { ...t, heard: a.heard } : t)); setTurns(all.current); }
    why.current = a.why ?? null;
    if (a.help) { after.current = next; clock.current = pause(clock.current, Date.now()); ways.lapse(); hands?.sleep(); mind?.rest(); setHelp(a.help); setStep('help'); return; }
    if (tick() <= 0) return setStep('over');
    if (a.why && next && !told.current) { told.current = true; setProblem(WHY_NOT[a.why]); }
    if (!a.go) return usual(next);
    const was: Doubt = { turns: all.current, lines: latest.current.lines, restore: back };
    usual(() => a.go!(hand));
    if (a.doubt) setDoubt(was);
  }
  /** From a tap. Nothing is lost: the part goes on as if nobody had listened to this turn. */
  function goOn() { clock.current = run(clock.current, Date.now()); hands?.wake(); mind?.begin(); const next = after.current; after.current = null; if (next) next(); else setStep('choose'); }
  /** The examiner answered something else. What was said last goes, and the learner says by a tap what it was. */
  function notThat() {
    if (!doubt) return;
    stop.current?.abort(); busy.current = null; recording.current = null; ways.quiet(); ways.lapse(); ways.setEar(null); setSaying(false); setProblem(''); setDoubt(null); player.stop();
    all.current = doubt.turns; setTurns(doubt.turns); setLines(doubt.lines); doubt.restore?.(); onTurns?.(doubt.turns); clock.current = run(clock.current, Date.now()); setStep('choose');
  }
  function endTurn(next: (() => void) | 'finish' | null) { then.current = next; if (recording.current) recording.current.stop(); else endAloud(); }
  function finish() { if (alone.current && own) return setStep('over'); player.stop(); // nobody has tapped, so the learner decides when to go on
    stop.current?.abort(); onDone(all.current); }
  const hand: Hand = {
    say: (...what) => { const soon = alone.current && !!own; if (!soon) { ways.lapse(); hands?.wake(); } setRests(false); setShown(false); setDoubt(null); for (const { line, about } of what) add({ who: 'examiner', line, ...(about && { about }) }); setLines(what.map(w => w.line)); setStep('ready'); const play = () => { setSaying(false); void player.play(...what.map(w => w.line.id)); }; if (soon) { setSaying(true); ways.later(play, SPEAKS); } else play(); },
    share: () => 1 - tick() / limit, said: () => all.current.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])), secs: () => answerSecs(all.current), spoke: () => spokeSecs(all.current), finish, carryOn: () => void (ways.holds() ? notFinished() : start()), guessed: () => !!own && ways.can,
    repeat: fill => { const last = lastAsked(all.current, fill), { lines } = latest.current; hand.say(...[...(fill?.repeat ? [fill.repeat] : []), ...(last && !lines.includes(last) ? [last] : lines).filter(l => l.id !== fill?.repeat?.id)].map(line => ({ line }))); }, unsure: () => (!mind || !hands?.on ? '' : why.current ? WHY_NOT[why.current] : UNSURE),
  };
  const listening = saying || sound === 'loading' || sound === 'playing', opens = !!own && !rests && ((step === 'ready' && !listening && sound !== 'blocked') || step === 'opening'), hearing = !!own && step === 'speaking', waiting = hearing && isWaiting(ways.ear);
  // The microphone opens by itself, a moment after the examiner's last sound.
  useEffect(() => { if (!opens || step !== 'ready') return; const t = setTimeout(() => void start(), OPENS); return () => clearTimeout(t); }, [opens, step]);
  useEffect(() => { if (step === 'over' && !ways.can) { hands?.sleep(); mind?.rest(); } }, [step, ways.can]);
  const spoke = turns.some(t => t.who === 'you'), words = shown || sound === 'missing', late = left <= 0;

  const wrong = own && ways.can && <NotFinished main={step !== 'choose' && step !== 'over'} onClick={notFinished} />, other = ending?.other;
  const actions = step === 'help' ? <><button type="button" class="btn main" onClick={goOn}>Go on with the practice</button><button type="button" class="btn" onClick={finish}>Finish here</button></>
    : step === 'thinking' ? <>{wrong || <button type="button" class="btn main" disabled>{FINISHED}</button>}<TapInstead onClick={tapInstead} /></>
    : own && (opens || step === 'ready') ? <>{wrong || <button type="button" class="btn main" disabled={opens} onClick={() => void start()}>{opens ? FINISHED : 'Start speaking'}</button>}<TapInstead onClick={tapInstead} /></>
    : hearing ? <>{(waiting && wrong) || <button type="button" class="btn main" onClick={() => endTurn(late ? null : ending ? () => ending.then(hand) : null)}>{FINISHED}</button>}{other && !late && <button type="button" class="btn" onClick={() => { plain.current = true; other.then(); endTurn(other.next ? () => other.next!(hand) : null); }}>{other.label}</button>}<TapInstead onClick={tapInstead} /></>
    : step === 'ready' ? <><button type="button" class="btn main" onClick={() => void start()}>Start speaking</button>{spoke && <button type="button" class="btn quiet" onClick={finish}>Finish</button>}</>
    : step === 'opening' ? <button type="button" class="btn main" disabled>Starting…</button>
    : step === 'speaking' ? <>{speaking && !late ? <><button type="button" class="btn main" onClick={() => endTurn(() => speaking.then(hand))}>{speaking.label}</button>{speaking.other ? <button type="button" class="btn" onClick={() => { speaking.other!.then(); endTurn(null); }}>{speaking.other.label}</button> : <button type="button" class="btn" onClick={() => endTurn('finish')}>Finish</button>}</>
      : <button type="button" class="btn main" onClick={() => endTurn(late ? 'finish' : null)}>I have finished speaking</button>}</>
    : step === 'over' ? <button type="button" class="btn main" onClick={finish}>See how it went</button> : choose.actions(hand);
  const extra = (step === 'over' || (step === 'choose' && !choose.carries)) && wrong;
  const turn = step === 'choose' || step === 'over' || step === 'help' ? 'wait' : step === 'thinking' ? 'examiner' : step === 'ready' && listening ? 'examiner' : 'you', yours = step === 'speaking' && !waiting && !(own && ways.ear === 'soon'), talking = yours || (step === 'ready' && sound === 'playing');
  const says = opens ? 'Your turn' : step === 'ready' ? (listening ? 'Listen' : ready) : step === 'opening' ? 'Starting the microphone' : step === 'speaking' ? (own ? ON : mic ? 'Speak now. We are recording.' : 'Speak aloud now') : step === 'over' ? (late ? 'Time is up' : 'That was the last question') : step === 'thinking' ? THINKS : step === 'help' ? 'The practice is paused' : choose.title;

  return (
    <Session title={title} onLeave={() => (spoke || step === 'speaking' ? setLeaving(true) : onExit())} actions={extra ? <>{actions}{extra}</> : actions} scrollKey={step}
      aside={<p class={`timer ${left <= 60_000 ? 'low' : ''}`} role="timer" aria-label={`Time left: ${inWords(left / 1000)}`}><span>{minutes(left)}</span> left</p>}>
      <div class="scene"><Table turn={turn} talking={talking} /></div>
      <div class="side">
        <Seats turn={turn} examiner={sound === 'playing'} you={yours} />
        <section class="turn" data-step={step}>
          <h1 ref={heading} tabIndex={-1}>{says}</h1>
          <Problem text={problem} />
          {(step === 'ready' || step === 'opening' || step === 'speaking') && point}
          {opens ? <p>{OPENING}</p> : step === 'opening' && <p>Your browser may ask to use the microphone.</p>}
          {hearing ? <Listening ear={ways.ear} task={ready} meter={meter} /> : step === 'speaking' && mic && <meter ref={meter} min={0} max={0.6} value={0} aria-label="Sound level" />}
          {step === 'over' && <p>{late ? 'In the exam, the examiner would stop you here.' : 'The examiner has no more questions about this.'}</p>}
          {step === 'choose' && choose.body?.(hand)}
          {step === 'help' && <Help why={help} />}
        </section>
        {lines.length > 0 && step !== 'help' && (
          <section class="examiner" aria-label="Examiner">
            {words && lines.map(l => <p key={l.id} class="says">{l.text}</p>)}
            {sound === 'missing' && <p class="soft">The sound is not available, so here are the words.</p>}
            {sound === 'blocked' && <p class="soft">Your browser did not start the sound. Tap Listen.</p>}
            {((step !== 'speaking' && step !== 'opening' && step !== 'thinking') || hearing) && <p class="row">{(!hearing || waiting) && <button type="button" class="btn quiet" disabled={sound === 'loading' || opens} onClick={() => { if (waiting) unsay(); hands?.wake(); setRests(false); void player.play(...lines.map(l => l.id)); }}>{sound === 'blocked' ? 'Listen' : 'Listen again'}</button>}
              {sound !== 'missing' && <button type="button" class="btn quiet" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide the words' : 'Show the words'}</button>}{hearing && spoke && <button type="button" class="btn quiet" onClick={() => (waiting ? finish() : endTurn('finish'))}>Finish the practice</button>}{doubt && (!hearing || waiting) && step === (hearing ? 'speaking' : 'ready') && <NotThat onClick={notThat} />}</p>}
          </section>
        )}
        {notes}
        <p class={left <= 60_000 && step !== 'over' ? 'late' : 'sr'} role="status">{step === 'over' || (late && step !== 'speaking') ? '' : notice(left) || (step === 'ready' && lines.length > 0 && !listening && !opens ? ready : '')}</p>
      </div>
      {leaving && <Dialog title="Leave this practice?" onClose={() => setLeaving(false)}><p>{turns.some(t => t.who === 'you' && t.take) || recording.current ? 'Your recordings will be deleted, and this practice will not be counted.' : 'This practice will not be counted.'}</p>
        <p class="row"><button type="button" class="btn main" onClick={() => setLeaving(false)}>Stay</button><button type="button" class="btn" onClick={onExit}>Leave</button></p></Dialog>}
    </Session>
  );
}
