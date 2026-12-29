import { ABOVE, FAINT, RUN } from './loudness.ts';

/**
 * Finds the end of a turn from the sound alone: how loud each 20 ms is (`Powers` in loudness.ts). Everything here is plain logic, and its only
 * clock is the sound that comes in, so it can be tested. It does not know words. So a guess can be wrong, and the screen offers a way back.
 */
export type Ear =
  | 'waiting' // nobody has spoken yet
  | 'still' // nobody has spoken for a while: the screen says again whose turn it is
  | 'speaking'
  | 'soon' // a pause: the turn ends in a moment, unless the learner goes on
  | 'ended' | 'nobody' // the last word: the turn is over, or there was none
  | 'dead' // the microphone is on but gives nothing at all
  | 'noisy'; // the end cannot be found here, so the learner taps
/** `answer`: question and answer. `topic`: the learner leads, and the examiner asks something now and then. `talk`: it has a limit of its own, and the examiner stays silent. */
export type Kind = 'answer' | 'topic' | 'talk';

/** In ms. How long a pause is that ends a turn. */
export const PAUSE = { answer: 2500, begun: 3500, hardly: 7000, topic: 3000, early: 6000, talk: 5000 } as const;
/** Less than this was said: perhaps only “Um…”, or a name. The pause is then `begun`. */
export const SHORT = 3000;
/** Less than this was said in all: a cough, or “Um…” before the learner has thought of anything. The pause is then `hardly`. */
export const HARDLY = 1000;
/** In a topic the examiner asks at a pause after this much talk. Before that, only a long silence (`early`) counts. */
export const TALKED = 20_000;
/** The screen shows the last part of the pause. */
export const SOON = 1500;
/** Without any voice: the screen says it again, and then the microphone goes off. */
export const STILL = 8000, NOBODY = 20_000;
/** What “Give me more time” adds to every pause, and what “I had not finished” adds, up to a limit. */
export const MORE = 1500, SLOWER = 1000, SLOWEST = 3000;
const MS = 20, WARM = 300, DEAD = 3000;
const ROOM = 3000 / MS, LEAST = 200 / MS; // the room is judged by the last 3 s, and by no less than 0.2 s
const LOUD = 3.2e-4, LONG = 4000; // a room above -35 dB for so long: pauses cannot be heard in it. In fluent speech there is always something quieter within 1.1 s
const ENDLESS = 90_000, UNBROKEN = 45_000, BREATH = 1000, WORDS = 400; // hardly anybody answers for so long without a second of silence, and nobody without 0.4 s: that is music, or a television
const WEAK = 0.063, OTHERS = 6000; // only sounds 12 dB below the voice for so long: the learner has stopped, and somebody else goes on
const APART = 900, BIT = 600, BITS = 5; // so many short sounds in a row, each on its own: that is not an answer
const GAP = 500; // between words
const FAR = 0.003; // 25 dB below the voice: a breath, or somebody in another room

export class Ends {
  now: Ear = 'waiting';
  private readonly kind: Kind; private readonly extra: number; private readonly begun: boolean;
  private at = 0; // ms of sound so far
  private warm = 0;
  private real = false; // whether any sound at all came
  private readonly last: number[] = []; // the powers of the last 3 s
  private run: number[] = [];
  private readonly voice: number[] = []; // the powers of the last syllables
  private said = 0; // ms of speech, with its short gaps
  private first = 0; private latest = 0; // when the first and the latest syllable ended
  private loudFor = 0; // ms
  private breath = 0; private word = 0; // when the latest pause of 1 s and of 0.4 s ended
  private strong = 0; // when the latest syllable ended that was about as loud as the voice
  private bit = 0; private bits = 0; // when the latest stretch of sound began, and how many short ones there were in a row
  /** Why it is noisy: a steady noise, which stays. Otherwise it was only this turn. */
  steady = false;

  /** `begun`: the turn goes on after “I had not finished”, so silence ends it too. `extra`: ms more for each pause. */
  constructor(kind: Kind, extra = 0, begun = false) { this.kind = kind; this.extra = extra; this.begun = begun; }

  /** Whether the learner has said something in this recording. */
  get spoke(): boolean { return this.said >= 200; }
  /** From the first to the last thing that the learner said, in seconds: a turn without the silence around it. */
  get length(): number { return (this.latest - this.first + RUN * MS) / 1000; }
  /** The pause that would end the turn now, in ms. */
  get pause(): number {
    const p = this.kind === 'talk' ? PAUSE.talk : this.kind === 'topic' ? (this.latest - this.first >= TALKED ? PAUSE.topic : PAUSE.early) : this.said < SHORT ? PAUSE.begun : PAUSE.answer;
    return (this.spoke && this.said < HARDLY && !this.begun ? PAUSE.hardly : p) + this.extra;
  }
  /** One more 20 ms of sound. */
  hear(power: number): Ear {
    if (this.now === 'ended' || this.now === 'nobody' || this.now === 'dead' || this.now === 'noisy') return this.now;
    this.at += MS;
    // Some microphones begin with silence and a click. A browser that gives the page no sound sends nothing but zeros.
    if (!this.real && power > 0) this.real = true;
    if (!this.real) return this.at >= DEAD ? this.now = 'dead' : this.now;
    if ((this.warm += MS) <= WARM) return this.now;
    this.last.push(power); if (this.last.length > ROOM) this.last.shift();
    if (this.last.length < LEAST) return this.now;
    const sorted = this.last.toSorted((a, b) => a - b), room = sorted[Math.floor(sorted.length / 10)]!;
    this.syllable(power, Math.max(room * ABOVE, FAINT));
    this.loudFor = this.last.length === ROOM && room > LOUD ? this.loudFor + MS : 0;
    if (this.loudFor >= LONG) { this.steady = true; return this.now = 'noisy'; }
    if (this.spoke && (this.latest - this.strong > OTHERS || this.bits >= BITS || (this.kind === 'answer' && (this.latest - this.breath > ENDLESS || this.latest - this.word > UNBROKEN)))) return this.now = 'noisy';
    const quiet = this.at - (this.spoke ? this.latest : 0);
    if (this.spoke || this.begun) return this.now = quiet >= this.pause ? 'ended' : quiet >= this.pause - SOON ? 'soon' : this.spoke ? 'speaking' : 'waiting';
    return this.now = this.at >= NOBODY ? 'nobody' : this.at >= STILL ? 'still' : 'waiting';
  }
  /** A syllable goes on for 0.1 s or more. Clicks do not count, and nor does what is far weaker than the voice so far. */
  private syllable(power: number, limit: number): void {
    if (!(power > limit)) { this.run = []; return; }
    this.run.push(power);
    if (this.run.length < RUN) return;
    const fresh = this.run.length === RUN ? this.run : [power];
    if (this.voice.length >= 50 && middle(this.run.slice(-RUN)) < this.loud() * FAR) return;
    for (const p of fresh) this.voice.push(p);
    if (this.voice.length > 500) this.voice.splice(0, this.voice.length - 500);
    const gap = this.at - this.latest;
    if (this.latest === 0 || (!this.spoke && gap > GAP)) { this.first = this.breath = this.word = this.at; this.said = RUN * MS; } else this.said += gap > GAP ? RUN * MS : gap;
    if (gap > BREATH) this.breath = this.at;
    if (gap > WORDS) this.word = this.at;
    if (gap > APART) { this.bits = this.bit && this.latest - this.bit < BIT ? this.bits + 1 : 0; this.bit = this.at; } else if (this.at - this.bit >= BIT) this.bits = 0;
    this.latest = this.at;
    if (this.voice.length < 50 || middle(this.run.slice(-RUN)) >= this.loud() * WEAK) this.strong = this.at;
  }
  private loud(): number { return this.voice.toSorted((a, b) => a - b)[Math.floor(this.voice.length * 0.75)]!; }
}
const middle = (xs: number[]) => xs.toSorted((a, b) => a - b)[Math.floor(xs.length / 2)]!;
