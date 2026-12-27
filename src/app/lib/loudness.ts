import { RATE } from '../../audio.ts';

/**
 * How loud the examiner’s clips are, by the measure below, in dB from full scale. The middle clip of each folder in
 * public/audio lies between -16.8 and -15.2.
 */
export const TARGET = -16.5;
/** The most a recording is made louder or quieter. More would mostly bring up the noise of the microphone. */
export const MOST = 30, LEAST = -10;
export const FRAME = RATE / 50; // 20 ms
export const RUN = 5; // a syllable goes on for 0.1 s or more, a click does not
export const ABOVE = 6; // speech is 8 dB louder than the room
export const FAINT = 3e-7; // -65 dB: what is below this is never speech
const KEEP = 1 - (2 * Math.PI * 60) / RATE; // takes away what lies below about 60 Hz: handling, wind and a constant offset
const KNEE = 0.85, TOP = 0.98;
const db = (power: number) => 10 * Math.log10(power);

/** The power of each 20 ms of a recording, while it comes in. */
export class Powers {
  private in_ = 0; private sum = 0; private before = 0; private y = 0;
  private readonly tell: (power: number) => void;
  constructor(tell: (power: number) => void) { this.tell = tell; }
  push(p: Int16Array): void {
    for (let i = 0; i < p.length; i++) {
      const x = p[i]! / 32768;
      this.y = KEEP * (this.y + x - this.before); this.before = x; this.sum += this.y * this.y;
      if (++this.in_ === FRAME) { const power = this.sum / FRAME; this.in_ = this.sum = 0; this.tell(power); }
    }
  }
}

/** The level of the speech in dB, without its pauses. Null if there is only silence, an even noise or clicks. */
export function speechLevel(parts: readonly Int16Array[]): number | null {
  const powers = new Float32Array(Math.floor(parts.reduce((n, p) => n + p.length, 0) / FRAME));
  let at = 0;
  const each = new Powers(p => { powers[at++] = p; });
  for (const p of parts) each.push(p);
  const room = powers.slice().sort()[Math.floor(at / 10)] ?? 0, limit = Math.max(room * ABOVE, FAINT), voice: number[] = [];
  for (let i = 0, from = 0; i <= at; i++) if (i === at || !(powers[i]! > limit)) { if (i - from >= RUN) for (let j = from; j < i; j++) voice.push(powers[j]!); from = i + 1; }
  // Its louder syllables, as weak ones count for little in how loud a voice seems. The very loudest may be a knock.
  const loud = (of: number[]) => Float32Array.from(of).sort()[Math.floor(of.length * 0.75)]!, first = loud(voice);
  // Again without what is 15 dB weaker: how much of that there is depends on the room, and on how faint the recording is.
  return voice.length ? db(loud(voice.filter(v => v > first * 0.03))) : null;
}

/**
 * Brings a turn to the loudness of the examiner's clips, with one gain for all of it, so the noise does not swell in the pauses.
 * iPhones give the bare sound of the microphone, which is faint. Changes the samples where they are: a long turn is never in memory twice.
 */
export function even(parts: readonly Int16Array[], level = speechLevel(parts)): void {
  if (level === null) return;
  const gain = 10 ** (Math.max(LEAST, Math.min(MOST, TARGET - level)) / 20) / 32768;
  let before = 0, y = 0;
  for (const p of parts) for (let i = 0; i < p.length; i++) {
    const x = p[i]!;
    y = KEEP * (y + x - before); before = x;
    let v = y * gain;
    const over = Math.abs(v) - KNEE;
    if (over > 0) v = Math.sign(v) * (KNEE + (TOP - KNEE) * Math.tanh(over / (TOP - KNEE))); // bends the peaks, so that none is cut off
    p[i] = Math.round(v * 32767);
  }
}
