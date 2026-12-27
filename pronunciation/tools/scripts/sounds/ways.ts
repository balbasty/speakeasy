/** Reads the word lists for the benchmark: the pairs of the trial, the candidate pairs of pairs.json, and the words by sound of src/sounds/words.json. */
import { readFileSync } from 'node:fs';
import { PAIRS } from '../../src/pairs.ts';
import type { Word } from '../../src/pairs.ts';
import { waysOf } from '../../src/sounds/notation.ts';

export interface Tested {
  id: string; group: string; from: 'trial' | 'candidate' | 'list';
  /** With the symbols chosen by the measurements. */
  words: [Word, Word];
  /** With the symbols the trial uses today. */
  today?: [Word, Word];
}
interface PairFile { words: Record<string, string>; candidates: [group: string, a: string, b: string][] }
export interface WordFile { sounds: { id: string; right: string; wrong: string; words: Record<string, string> }[]; sentences: unknown[]; pairs: Record<string, string> }

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as unknown;
export const wordFile = () => read('../../src/sounds/words.json') as WordFile;

/** Finds the one place where two words differ, and marks it. */
export function difference(a: string, b: string): [spelling: string, right: string, wrong: string] {
  const [x, y] = [a, b].map(s => s.replaceAll("'", '').split(' ')) as [string[], string[]];
  let from = 0, end = 0;
  while (from < x.length && from < y.length && x[from] === y[from]) from++;
  while (end < x.length - from && end < y.length - from && x.at(-1 - end) === y.at(-1 - end)) end++;
  const right = x.slice(from, x.length - end).join(' '), wrong = y.slice(from, y.length - end).join(' ');
  if (right) return [[...x.slice(0, from), `_${right.replaceAll(' ', '')}`, ...x.slice(x.length - end)].filter(Boolean).slice(0, x.length).join(' '), right, wrong];
  return from < x.length ? [x.map((s, i) => (i === from ? `_${s}` : s)).join(' '), '', wrong] : [[...x, '_'].join(' '), '', wrong];
}

let made: Tested[] | undefined;
export function tested(): Tested[] {
  const { words, candidates } = read('./pairs.json') as PairFile;
  const pair = (a: string, b: string): [Word, Word] => {
    const [spelling, right, wrong] = difference(words[a]!, words[b]!), [x, y] = waysOf(spelling, right, wrong);
    return [{ text: a, sounds: x }, { text: b, sounds: y }];
  };
  return made ??= [
    ...PAIRS.map(p => ({ id: p.id, group: p.group, words: pair(p.words[0].text, p.words[1].text), today: p.words, from: 'trial' as const })),
    ...candidates.map(([group, a, b]) => ({ id: `${a}-${b}`, group, words: pair(a, b), from: 'candidate' as const })),
    ...wordFile().sounds.flatMap(s => Object.entries(s.words).map(([w, spelling]) => {
      const [x, y] = waysOf(spelling, s.right, s.wrong);
      return { id: `${w}~${s.id}`, group: s.id, words: [{ text: w, sounds: x }, { text: `${w}~${s.id}`, sounds: y }] as [Word, Word], from: 'list' as const };
    })),
  ];
}
