/** A word as the sound model may write it. */
export interface Word {
  text: string;
  /** Symbols separated by spaces, in the espeak symbols of the model's vocab.json. British first, then close alternatives. */
  sounds: string[];
}

/** Log-probabilities, one row of `size` symbols per moment of sound. */
export interface Frames { data: Float32Array; count: number; size: number }

export function logSoftmax(logits: ArrayLike<number>, count: number, size: number): Frames {
  const data = new Float32Array(count * size);
  for (let t = 0; t < count; t++) {
    const row = t * size;
    let max = -Infinity;
    for (let k = 0; k < size; k++) max = Math.max(max, logits[row + k]!);
    let sum = 0;
    for (let k = 0; k < size; k++) sum += Math.exp(logits[row + k]! - max);
    const log = max + Math.log(sum);
    for (let k = 0; k < size; k++) data[row + k] = logits[row + k]! - log;
  }
  return { data, count, size };
}

const add = (a: number, b: number) => (a === -Infinity ? b : b === -Infinity ? a : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b))));

/** Log-probability that the frames spell exactly these symbols (CTC forward algorithm). */
export function ctcScore({ data, count, size }: Frames, symbols: number[], blank: number): number {
  const path = [blank, ...symbols.flatMap(s => [s, blank])];
  let now = path.map((s, i) => (i < 2 && count > 0 ? data[s]! : -Infinity));
  for (let t = 1; t < count; t++) {
    const before = now;
    now = path.map((s, i) => {
      let total = add(before[i]!, before[i - 1] ?? -Infinity);
      if (s !== blank && i >= 2 && path[i - 2] !== s) total = add(total, before[i - 2]!);
      return total + data[t * size + s]!;
    });
  }
  return add(now.at(-1)!, now.at(-2) ?? -Infinity);
}

/** The most likely symbol at each moment, with repeats and blanks removed. */
export function ctcDecode({ data, count, size }: Frames, blank: number): number[] {
  const out: number[] = [];
  let last = blank;
  for (let t = 0; t < count; t++) {
    let best = 0;
    for (let k = 1; k < size; k++) if (data[t * size + k]! > data[t * size + best]!) best = k;
    if (best !== last && best !== blank) out.push(best);
    last = best;
  }
  return out;
}

export type Heard = 0 | 1 | null;
export interface SoundResult { heard: Heard; text: string; /** Score of the first word minus the second. */ margin: number; /** How far the better word is from what the model would write freely, per symbol (0 is a perfect fit). */ fit: number; /** The spelling of the better word that fits best. */ way: string }

/** Below this fit the sound is neither word. Set by scoring synthetic speech against words that were not said: about 5% of those pass. */
export const MIN_FIT = -4;

/** `elsewhere`: other ways to say it that count for neither word, although they may sound like one of them. If one of these fits best, nothing was heard. */
export function chooseBySound(frames: Frames, words: [Word, Word], vocab: Record<string, number>, blank = 0, elsewhere: string[] = []): SoundResult {
  const names = new Map(Object.entries(vocab).map(([s, i]) => [i, s]));
  const free = ctcDecode(frames, blank);
  const freeScore = ctcScore(frames, free, blank);
  const best = (sounds: string[]) => sounds.map(s => {
    const symbols = s.split(' ').map(x => {
      const id = vocab[x];
      if (id === undefined) throw new Error(`Unknown sound symbol: ${x}`);
      return id;
    });
    return { way: s, score: ctcScore(frames, symbols, blank), length: symbols.length };
  }).reduce((a, b) => (b.score > a.score ? b : a));
  const [a, b] = [best(words[0].sounds), best(words[1].sounds)];
  const winner = a.score >= b.score ? a : b;
  const fit = Math.min(0, (winner.score - freeScore) / winner.length);
  const heard: Heard = !free.length || !(fit >= MIN_FIT) || (elsewhere.length && best(elsewhere).score > winner.score) ? null : winner === a ? 0 : 1;
  return { heard, text: free.map(i => names.get(i) ?? '?').join(' '), margin: a.score - b.score, fit, way: winner.way };
}
