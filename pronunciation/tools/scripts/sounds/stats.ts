/** The statistics of the benchmark. */
import { readFileSync } from 'node:fs';
import { MIN_FIT } from '../../src/ctc.ts';
import type { Ear } from '../../src/sounds/difficulty.ts';
import { tested } from './ways.ts';

export interface Row { pair: string; said: 0 | 1; change: string; set: string; voice: string; speed: number; heard: 0 | 1 | null; margin: number; fit: number; text: string; /** With the trial's own symbols. */ today?: 0 | 1 | null; todayMargin?: number }
export interface Real { file: string; source: string; speaker: string; text: string; sound: string; other: string; at: number; length: number; margin: number; fit: number; accuracy?: number; said?: string | boolean; heard?: string }

export const lines = <T>(file: string) => readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as T);
/** Synthetic words, without those where the voice itself was at fault. */
export function rows(file: string, checks: string): Row[] {
  const bad = new Set((JSON.parse(readFileSync(checks, 'utf8')) as { faults: { voice: string; pair: string; word: string }[] }).faults.map(f => `${f.voice}/${f.pair}/${f.word}`));
  const words = new Map(tested().map(t => [t.id, t.words]));
  return lines<Row>(file).filter(r => !bad.has(`${r.voice}/${r.pair}/${words.get(r.pair)![r.said].text}`));
}
export const clear = (r: { fit: number }) => r.fit >= MIN_FIT;
export const family = (voice: string) => (/^[abef][fm]_/.test(voice) ? (voice.startsWith('b') ? 'Kokoro British' : 'Kokoro American') : 'Piper British');

/** Wilson 95% interval. */
export function interval(k: number, n: number): [number, number] {
  if (!n) return [0, 1];
  const z = 1.96, p = k / n, d = 1 + (z * z) / n, m = p + (z * z) / (2 * n), s = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (m - s) / d), Math.min(1, (m + s) / d)];
}
export const percent = (k: number, n: number) => (n ? `${Math.round((100 * k) / n)}% (${interval(k, n).map(x => Math.round(100 * x)).join('–')})` : '–');

/** The chance that a margin when the right sound was said is above one when the other sound was said: 1 is perfect, 0.5 is guessing. */
export function separation(right: number[], wrong: number[]): number {
  let wins = 0;
  for (const a of right) for (const b of wrong) wins += a > b ? 1 : a === b ? 0.5 : 0;
  return wins / (right.length * wrong.length || 1);
}

/** Fits ln(chance of this margin if wrong ÷ if right) = shift − slope × margin. Both sides count the same, so no belief about the learner gets in. */
export function fitEar(right: number[], wrong: number[]): Ear {
  let a = 0, b = 0.2;
  const points = [...right.map(m => [m, 0, 0.5 / right.length] as const), ...wrong.map(m => [m, 1, 0.5 / wrong.length] as const)];
  const hold = 0.002; // keeps the slope sensible when the two sides never overlap
  for (let step = 0; step < 60; step++) {
    let ga = -hold * a, gb = -hold * b, haa = hold, hab = 0, hbb = hold;
    for (const [margin, y, w] of points) {
      const m = Math.max(-15, Math.min(15, margin)), p = 1 / (1 + Math.exp(-(a - b * m))), v = w * p * (1 - p);
      ga += w * (y - p); gb -= w * (y - p) * m; haa += v; hab -= v * m; hbb += v * m * m;
    }
    const det = haa * hbb - hab * hab;
    a += (hbb * ga - hab * gb) / det; b += (haa * gb - hab * ga) / det;
  }
  return { shift: Math.round(a * 100) / 100, slope: Math.round(b * 1000) / 1000 };
}

/** Which sound each side of a pair is about. Null: French speakers rarely miss it, so nothing is said about it. */
const BY_PAIR: [pairs: string, first: string | null, second: string | null][] = [
  ['ship-sheep sit-seat fill-feel live-leave bit-beat fit-feet rich-reach chip-cheap slip-sleep list-least will-wheel', 'short-i', 'long-ee'],
  ['full-fool pull-pool look-Luke', 'short-u', 'long-u'],
  ['hat-hut cat-cut', 'a-hat', 'u-cup'], ['cup-cap much-match fun-fan', 'u-cup', 'a-hat'],
  ['bad-bed man-men had-head', 'a-bad', 'e-bed'],
  ['walk-work', 'aw-walk', 'er-work'], ['first-forced bird-bored shirt-short', 'er-work', 'aw-walk'],
  ['boat-bought coat-caught', 'o-boat', null],
  ['think-sink three-tree mouth-mouse thick-sick thank-sank path-pass worth-worse three-free', 'th-think', null],
  ['then-zen they-day there-dare breathe-breeze', 'th-this', null],
  ['hear-ear hold-old heat-eat hill-ill hand-and heart-art hair-air high-eye', 'h-start', 'no-h'],
  ['chip-ship cheap-sheep watch-wash catch-cash', 'ch-chair', null],
  ['thin-thing', null, 'ng-thing'], ['sing-sin wing-win', 'ng-thing', null],
  ['work-worked like-liked look-looked', null, 'ed-t'], ['play-played stay-stayed live-lived', null, 'ed-d'], ['need-needed want-wanted start-started', null, 'ed-id'],
  ['ask-asks book-books week-weeks', null, 's-end'], ['bag-back eyes-ice plays-place', 'voiced-end', null],
  ['looked-looked~ed worked-worked~ed liked-liked~ed stayed-stayed~ed lived-lived~ed', 'ed-extra', null],
];
const sounds = new Map(BY_PAIR.flatMap(([ids, a, b]) => ids.split(' ').map(id => [id, [a, b]] as const)));
const LISTED = new Set(tested().filter(t => t.from === 'list').map(t => t.id));
export function soundOf(pair: string, side: 0 | 1): string | null {
  const known = sounds.get(pair);
  if (known) return known[side];
  if (!LISTED.has(pair)) return null;
  const id = pair.split('~')[1]!;
  return side === 0 ? id : TURNED[id] ?? null;
}
/** A long “ee” said as a short “i” is measured with the same words as a short “i” said as a long “ee”. */
const TURNED: Record<string, string> = { 'short-i': 'long-ee', 'long-ee': 'short-i', 'short-u': 'long-u', 'a-hat': 'u-cup', 'u-cup': 'a-hat', 'er-work': 'aw-walk', 'h-start': 'no-h', 'no-h': 'h-start' };

export interface Said { sound: string; word: string; voice: string; wrong: boolean; margin: number; clear: boolean; change: string; speed: number }
/** Every measurement as a try at a sound: margins point towards the right sound, whichever was said. */
export const inPhrase = (r: Row) => r.set === 'carrier' || r.set === 'lists';
export const asTries = (rs: Row[], phrase = false): Said[] => rs.filter(r => r.set !== 'french' && inPhrase(r) === phrase).flatMap(r => ([0, 1] as const).flatMap(side => {
  const sound = soundOf(r.pair, side);
  return sound ? [{ sound, word: `${r.pair}/${side}`, voice: r.voice, wrong: r.said !== side, margin: r.said === side ? r.margin : -r.margin, clear: clear(r), change: r.change, speed: r.speed }] : [];
}));

/** The sounds of real recordings, by the symbols of real.py. */
export const REAL_NAMES: Record<string, string> = { 'ɪ>iː': 'short-i', 'iː>ɪ': 'long-ee', 'ʊ>uː': 'short-u', 'uː>ʊ': 'long-u', 'æ>ʌ': 'a-hat', 'ʌ>æ': 'u-cup', 'ɜː>ɔː': 'er-work', 'ɔː>ɜː': 'aw-walk', 'oʊ>ɔː': 'o-boat', 'θ>s': 'th-think', 'ð>z': 'th-this', 'h>': 'h-start', 'tʃ>ʃ': 'ch-chair', 'ŋ>n': 'ng-thing', 's>': 's-end', 't>': 'ed-t', 'd>': 'ed-d', 'æ>ɛ': 'a-bad', 'ɛ>æ': 'e-bed' };

/** Real people speak less clearly than synthetic voices, so a try never counts against the learner while the right sound fits better (margin above 0). */
export const fair = (ear: Ear): Ear => ({ ...ear, shift: Math.min(0, ear.shift) });
