/** Words said alone: what a learner may say in place of each, and how the model writes both. Every close pair and every sound of the general practice is here. How far each comparison can be trusted was measured: see docs/PRONUNCIATION.md. */
import type { Apart } from './notation.ts';
import { AW, EXTRA, join, usual } from './notation.ts';
import data from './single.json';

/** How far an answer can be trusted. `weak`: the app is often wrong. */
export type Level = 'reliable' | 'experimental' | 'weak';
/** One sound in place of another, in British symbols, such as “ɪ>iː”. Nothing before or after the > means no sound at all. */
export interface Limits { /** At this margin or below, the other sound is named. */ strong: number; /** Above this one, the word itself. In between, the app is not sure. */ sure: number; level: Level }
export const LIMITS = data.swaps as Record<string, Limits>;

const H = ['h', 'x', 'ç'], CH = ['tʃ', 't ʃ', 'tɕ', 'tʃʰ'], J = ['dʒ', 'd ʒ'], OW = ['oʊ', 'əʊ', 'ɐ ʊ', 'ə ʊ', 'ʌ ʊ', 'ɛ ʊ', 'əɨ'], OO = ['uː', 'u', 'ʉ', 'y', 'yː'], ER = ['ɜː', 'ɜ', 'ɚ', 'əː1', 'ə', 'ɛ'], ED = ['ᵻ d', 'ɪ d', 'ə d', 'ɛ d'], IZ = ['ᵻ z', 'ɪ z', 'ə z', 'ɛ z', 'ᵻ s', 'ɪ s', 'ə s'];
/** What the model writes for the sound itself, for the other one, and for both. The last says nothing. */
const WRITES: Record<string, [right: string[], wrong: string[], neither?: string[]]> = {
  'ɪ>iː': [['ɪ', 'e', 'ɛ'], ['iː', 'i']], 'iː>ɪ': [['iː', 'i'], ['ɪ', 'e', 'ɛ']],
  // The model writes “a” for most British people, both in “hat” and in “cup”.
  'æ>ʌ': [['æ', 'a', 'aː'], ['ʌ', 'ɐ', 'ɑː', 'ɑ', 'ɔ']], 'ʌ>æ': [['ʌ', 'ɐ', 'a', 'aː', 'ɑ', 'ɑː', 'ɔ'], ['æ']], 'æ>e': [['æ', 'a', 'aː'], ['ɛ', 'e']], 'e>æ': [['ɛ', 'e'], ['æ', 'a']],
  'ʊ>uː': [['ʊ', 'ə', 'ɔ', 'o', 'ʌ'], OO], 'uː>ʊ': [OO, ['ʊ', 'ə', 'ɔ', 'o', 'ʌ']], 'ɔː>ɜː': [AW, ER], 'ɜː>ɔː': [ER, AW], 'əʊ>ɔː': [[...OW, 'aʊ', 'ʌ', 'a', 'ə', 'ɛ'], [...AW, 'o']], 'ɔː>əʊ': [[...AW, 'o'], OW],
  'θ>s': [['θ'], ['s', 'z'], ['f', 'v']], 'θ>t': [['θ'], ['t', 'tʃ', 'd'], ['f', 'v']], 'θ>f': [['θ'], ['f', 'v']], 's>θ': [['s', 'z'], ['θ']], 't>θ': [['t', 'd'], ['θ']], 'f>θ': [['f', 'v'], ['θ']],
  'ð>d': [['ð', 'θ'], ['d', 't'], ['v', 'f']], 'ð>z': [['ð', 'θ'], ['z', 's'], ['v', 'f']], 'd>ð': [['d', 't'], ['ð']], 'z>ð': [['z', 's'], ['ð', 'θ']],
  'h>': [H, ['']], '>h': [[''], H], 'tʃ>ʃ': [CH, ['ʃ', 's'], ['t', 'ts', 't s']], 'ʃ>tʃ': [['ʃ'], CH], 'dʒ>tʃ': [J, CH], 'dʒ>ʒ': [J, ['ʒ', 'ʃ']], 'tʃ>dʒ': [CH, J], 'n>ŋ': [['n'], ['ŋ']], 'ŋ>n': [['ŋ'], ['n']],
  'ɡ>k': [['ɡ'], ['k']], 'k>ɡ': [['k'], ['ɡ']], 'z>s': [['z'], ['s']], 's>z': [['s'], ['z']], 'd>t': [['d'], ['t']], 't>d': [['t'], ['d']], 'b>p': [['b'], ['p']], 'v>f': [['v'], ['f']],
  't>': [['t', 'd'], ['', ...EXTRA]], 'd>': [['d', 't'], ['', ...EXTRA]], 'ɪ d>': [ED, ['']], 's>': [['s', 'z'], ['']], 'z>': [['z', 's'], ['']], 'ɪ z>': [IZ, ['']],
  '>t': [[''], ['t', 'd', ...ED]], '>d': [[''], ['d', 't', ...ED]], '>ɪ d': [[''], ED], '>s': [[''], ['s', 'z']], '>z': [[''], ['z', 's']], '>ɪ z': [[''], IZ],
};

/** What may go wrong in one word: `swap` names it, `at` and `long` say which of its sounds it takes the place of. */
export interface Swap { swap: string; at: number; long: number; /** The topic that is about it. */ topic?: string }
const split = (sounds: string) => sounds.replace(/ˈ/g, '').split(' ');
/** What makes two close words different, from the first to the second: one sound, or an ending, or a sound at the start. */
export function between(a: string, b: string): Swap {
  const x = split(a), y = split(b); let at = 0, end = 0;
  while (at < Math.min(x.length, y.length) && x[at] === y[at]) at++;
  while (end < Math.min(x.length, y.length) - at && x.at(-1 - end) === y.at(-1 - end)) end++;
  return { swap: `${x.slice(at, x.length - end).join(' ')}>${y.slice(at, y.length - end).join(' ')}`, at, long: x.length - end - at };
}
/** The first place where one of these swaps fits a word: for an ending the last sounds, for a missing h the start. */
export function swapsIn(sounds: string, swaps: readonly string[]): Swap[] {
  const x = split(sounds);
  const found = swaps.flatMap(swap => {
    const from = swap.split('>')[0]!.split(' ').filter(Boolean), at = ends(swap) ? x.length - from.length : x.findIndex((_, i) => from.every((s, k) => x[i + k] === s));
    return at >= 0 && from.every((s, k) => x[at + k] === s) ? [{ swap, at, long: from.length }] : [];
  });
  // What ends in a syllable of its own, as in “decided”, does not lose only half of it.
  return found.filter(s => !found.some(o => o.long > s.long && s.long > 0 && s.at > o.at && s.at < o.at + o.long));
}
const ENDS = new Set(['t>', 'd>', 'ɪ d>', 's>', 'z>', 'ɪ z>', 'ɡ>k', 'k>ɡ', 'z>s', 's>z', 'd>t', 't>d', 'b>p', 'v>f', 'ŋ>n', 'n>ŋ']);
const ends = (swap: string) => ENDS.has(swap);
/** The sounds of a word with a swap in it, in British symbols. */
export const swapped = (sounds: string, { swap, at, long }: Swap): string => { const x = split(sounds); return [...x.slice(0, at), ...swap.split('>')[1]!.split(' ').filter(Boolean), ...x.slice(at + long)].join(' '); };

/** How the model may write the word with these sounds in the marked place. */
export function written(sounds: string, { at, long }: Swap, ways: readonly string[]): string[] {
  const x = split(sounds), near = (part: string[]) => part.map(usual);
  return join([...near(x.slice(0, at)), [...ways], ...near(x.slice(at + long))]);
}
/** What to compare: the word itself, one mistake, and what says nothing about it. */
export function apartIn(sounds: string, s: Swap): Apart {
  const [right, wrong, neither = []] = WRITES[s.swap]!;
  return { right: written(sounds, s, right), wrong: written(sounds, s, wrong), neither: neither.length ? written(sounds, s, neither) : [] };
}
