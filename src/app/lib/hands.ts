import { Ends, MORE, SLOWER, SLOWEST, type Ear, type Kind } from './ends.ts';
import { recordTurn, type Recording } from './recorder.ts';

/** In ms. The microphone opens so long after the examiner's last sound, and the examiner speaks so long after it has closed. So nothing of the examiner is in a recording. */
export const OPENS = 200, SPEAKS = 250;
/** For so long, in ms, the learner can say “I had not finished”. */
export const BACK = 5000;
/** So long may a browser take to give the microphone, in ms. If it takes longer twice in a row, it may ask for permission each time. Once can be a headset. */
const ASKS = 2500;
/** A microphone that is on for so long, in ms, without giving any sound, is not one. */
const DEAD = 4000;

export interface Turned extends Recording { /** The app has found the end by itself. */ guessed(): boolean; /** Whether there was a voice in it. */ spoke(): boolean; /** How long the learner spoke, in seconds, without the silence before and after it. */ length(): number }
/**
 * The microphone of one part, when the app finds the end of each turn. There is one sound context for the whole part: an iPhone starts one only
 * from a tap. The microphone itself is opened for each turn, and closed again before the examiner speaks.
 */
export class Hands {
  /** Off after “Tap instead”, or when the microphone did not open by itself. The rest of the part then goes on with taps. */
  on = true;
  private failed = false;
  /** How often in a row it did not open by itself. */
  private fails = 0;
  /** The end of a turn cannot be found in this room. The microphone still opens by itself. */
  noisy = false;
  private slow = 0;
  private audio: AudioContext | null = null;
  private turns = 0;
  /** What the wrong guesses of this part have added to each pause, in ms. */
  slower = 0;
  private readonly extra: number;
  /** From a tap. `more`: the learner wants more time. */
  constructor(more: boolean) { this.extra = more ? MORE : 0; this.wake(); }
  /** From a tap: gets the sound ready again after a break. */
  wake(): void {
    if (!this.on || this.audio?.state === 'running') return;
    if (!this.audio || this.audio.state === 'closed') this.audio = new AudioContext();
    this.audio.resume().catch(() => { /* the next turn sees that */ });
  }
  /** Lets go of the sound context: the part is over, or something has stopped it. The microphone is off by then, and the processor of the last turn gets a moment to end (see recorder.ts). */
  sleep(): void { const a = this.audio; this.audio = null; if (a) setTimeout(() => { if (a.state !== 'closed') void a.close(); }, 500); }
  /** The microphone does not open by itself here: the learner taps until the end. */
  fail(): void { this.on = false; this.failed = true; this.fails++; }
  /** Only where nobody talks to an examiner. From a tap, after a lock or a call: a new sound context, for when the tap has opened the microphone (`back`). */
  renews(): boolean { if (this.on || !this.failed || this.asks || this.fails > 1) return false; this.sleep(); this.audio = new AudioContext(); this.audio.resume().catch(() => { /* the next turn sees that */ }); return true; }
  /** The tap has worked, so the next one may open by itself again. If that fails too, it goes on with taps. */
  back(): void { this.on = true; this.failed = false; }
  /** It has opened by itself, so what failed before is forgotten. */
  opened(): void { this.fails = 0; }
  /** The browser may ask for permission each time: then the rest of this part goes on with taps. */
  get asks(): boolean { return this.slow > 1; }
  /** A new part of an exam begins. */
  renew(): void { this.on = !this.failed; this.noisy = false; this.slower = 0; this.slow = Math.min(1, this.slow); }
  /** The end was guessed wrongly. `before`: what had been added in the part of that turn, if another one has begun since. */
  wait(before = this.slower): void { this.slower = Math.min(SLOWEST, before + SLOWER); }

  /** Records one turn, and stops when it seems to be over. `tell` hears of each change. What it gets last is `nobody` or `dead` when there is nothing to keep: then the caller ends the turn. */
  async turn({ kind, begun, most }: { kind: Kind; begun: boolean; most: number }, signal: AbortSignal, onLevel: (level: number) => void, tell: (ear: Ear) => void): Promise<Turned | null> {
    this.wake();
    const ends = new Ends(kind, this.extra + this.slower, begun), first = this.turns++ === 0;
    let last: Ear = 'waiting', r: Recording | null = null, guessed = false, heard = false, over = false;
    const change = (ear: Ear) => { if (ear !== last && !over) { last = ear; tell(ear); } };
    const onSound = (power: number) => {
      heard = true;
      if (!r || over || guessed || !this.on || last === 'nobody' || last === 'dead' || last === 'noisy') return;
      const ear = this.noisy ? 'noisy' : ends.hear(power);
      if (ear === 'noisy' && ends.steady) this.noisy = true;
      if (ear === 'ended') { guessed = true; r.stop(); } else change(ear);
    };
    r = await recordTurn(most, signal, onLevel, { audio: () => { this.wake(); return this.audio!; }, onSound, onMic: ms => { this.slow = !first && ms > ASKS ? this.slow + 1 : 0; } });
    if (!r) return null;
    const dead = setTimeout(() => { if (!heard && this.on) change('dead'); }, DEAD), { stop, done } = r;
    const end = () => { over = true; clearTimeout(dead); };
    void done.then(end);
    return { stop, done, guessed: () => guessed, spoke: () => ends.spoke, length: () => ends.length };
  }
}
