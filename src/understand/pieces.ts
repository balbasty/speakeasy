import { RATE } from '../audio.ts';

/** The speech model works on short recordings, so a long turn is cut into pieces of at most this many seconds. */
export const LONGEST = 16;
const SHORTEST = 6; // a piece this long is never cut again
const MARGIN = 0.2; // quiet kept around the voice, so that soft first and last sounds stay

/**
 * Finds where to cut a recording: a list of [first sample, end], in order. Silence at both ends of a piece is left out, and so is
 * a piece with no voice. A long recording is cut where it is quietest, which is nearly always between two words.
 */
export function pieces(audio: Int16Array | Float32Array, rate = RATE): [number, number][] {
  const step = Math.round(rate / 50), scale = audio instanceof Int16Array ? 32768 : 1, levels: number[] = [];
  for (let i = 0; i + step <= audio.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) sum += (audio[j]! / scale) ** 2;
    levels.push(Math.sqrt(sum / step));
  }
  const sorted = levels.toSorted((a, b) => a - b), at = (share: number) => sorted[Math.floor((sorted.length - 1) * share)] ?? 0;
  const loudest = at(0.99), room = at(0.1); // not the very loudest: one knock on the table would hide a soft voice
  if (loudest < 0.004) return [];
  const limit = Math.min(loudest * 0.3, Math.max(loudest * 0.03, room * 3)), voice = (i: number) => levels[i]! > limit;
  const inSteps = (seconds: number) => Math.round((seconds * rate) / step), out: [number, number][] = [];
  const add = (from: number, to: number) => {
    let first = from, last = to - 1, voiced = 0;
    while (first < to && !voice(first)) first++;
    while (last > first && !voice(last)) last--;
    for (let i = first; i <= last; i++) if (voice(i)) voiced++;
    if (voiced < 5) return; // under a tenth of a second is a click, not a word
    out.push([Math.max(from, first - inSteps(MARGIN)) * step, Math.min(to, last + 1 + inSteps(MARGIN)) * step]);
  };
  let from = 0;
  while (from < levels.length && !voice(from)) from++;
  from = Math.max(0, from - inSteps(MARGIN));
  while (levels.length - from > inSteps(LONGEST)) {
    let best = from + inSteps(LONGEST), quietest = Infinity;
    for (let i = from + inSteps(SHORTEST); i < from + inSteps(LONGEST); i++) {
      let sum = 0;
      for (let j = i - 7; j <= i + 7; j++) sum += levels[j] ?? 0; // three tenths of a second
      if (sum <= quietest) { quietest = sum; best = i; }
    }
    add(from, best);
    from = best;
  }
  add(from, levels.length);
  return out;
}
