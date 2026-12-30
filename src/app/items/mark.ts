import { GAP_MAX, oneOff, typedAs, type Typed } from '../lib/paper.ts';
import type { Item, ItemOf, Kind } from './types.ts';

/** What one item earned, as the test counts it. */
export interface Mark { points: number; of: number; right: number; wrong: number }
/** Only in memory, never stored: by item id, or `<id>.<n>` for gap n. A gap: the word. The order of a text: the places as digits, “2031”. Choices: the letters in order, “AC”. Words of a text: their places, “3,17”. Anything typed: as it was typed. */
export type Answers = Readonly<Record<string, string>>;

/** One point for each gap that has its word. */
export function gapsMark(answers: readonly string[], given: readonly string[]): Mark {
  const right = answers.filter((a, i) => a === given[i]).length; return { points: right, of: answers.length, right, wrong: answers.length - right };
}
/** One point for each neighbouring pair that is right. `shown[i]`: which part stands at place i. */
export function pairsOf(shown: readonly number[]): Mark & { pairs: boolean[] } {
  const pairs = shown.slice(1).map((p, i) => p === shown[i]! + 1), right = pairs.filter(Boolean).length;
  return { points: right, of: pairs.length, right, wrong: pairs.length - right, pairs };
}
/** One point for each right choice, and one less for each wrong one. An item never has less than none. */
export function minusOf(chosen: readonly boolean[], correct: readonly boolean[]): Mark {
  const right = correct.filter((c, i) => c && chosen[i]).length, wrong = correct.filter((c, i) => !c && chosen[i]).length;
  return { points: Math.max(0, right - wrong), of: correct.filter(Boolean).length, right, wrong };
}
/** “2 right, 1 wrong: 1 of 3”, or only “2 of 3” */
export const sumIn = (m: Mark, minus: boolean): string => (minus && m.wrong ? `${m.right} right, ${m.wrong} wrong: ${m.points} of ${m.of}` : `${m.points} of ${m.of}`);

/** The kinds that can be played and marked. */
export const PLAYED = ['gap-list', 'all-right', 'order', 'gap-bank', 'one-right', 'hear-all', 'hear-gaps', 'hear-summary', 'hear-one', 'hear-end', 'spot', 'dictation'] as const satisfies readonly Kind[];
export type Played = ItemOf<(typeof PLAYED)[number]>;
/** Those with options to choose from. */
export type Asked = Extract<Played, { options: unknown }>;
/** Whether more than one option is right. */
export const isMany = (i: Asked): boolean => i.kind === 'all-right' || i.kind === 'hear-all';
export const askOf = (i: Asked): string => ('ask' in i ? i.ask : i.kind === 'hear-summary' ? 'Which summary fits the recording?' : 'What comes at the end?');
/** Those with something to hear. */
export type Heard = Extract<Played, { recording: unknown }>;
export const isHeard = (i: Played): i is Heard => 'recording' in i;
export const isPlayed = (i: Item): i is Played => (PLAYED as readonly string[]).includes(i.kind);

export const letterOf = (i: number): string => 'ABCDEFG'[i]!;
export const gapId = (i: Item, n: number): string => `${i.id}.${n}`;
export const givenIn = (i: ItemOf<'gap-list' | 'gap-bank' | 'hear-gaps'>, a: Answers): string[] => i.gaps.map((_, k) => a[gapId(i, k + 1)] ?? '');
/** The order that the learner made, or that of the beginning. */
export const orderIn = (i: ItemOf<'order'>, a: Answers): number[] => (a[i.id] ? [...a[i.id]!].map(Number) : i.start);
export const chosenIn = (i: Asked, a: Answers): boolean[] => i.options.map((_, k) => (a[i.id] ?? '').includes(letterOf(k)));
/** What each typed word is worth. A nearly right one counts nothing: see `typedAs`. */
export const typedIn = (i: ItemOf<'hear-gaps'>, a: Answers): Typed[] => givenIn(i, a).map((t, k) => typedAs(t.slice(0, GAP_MAX), [i.gaps[k]!.answer, ...(i.gaps[k]!.accept ?? [])]));
/** The words of a text as somebody taps them: what stands between two spaces. */
export const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);
/** Without the signs around it: “light,” is “light”. */
export const bareWord = (w: string): string => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
/** Which words of a text were chosen, by their places. */
export const tapped = (i: ItemOf<'spot'>, a: Answers): number[] => (a[i.id] ? a[i.id]!.split(',').map(Number) : []);
export const tap = (now: readonly number[], at: number): string => (now.includes(at) ? now.filter(x => x !== at) : [...now, at].sort((x, y) => x - y)).join(',');

/* ---------- A sentence that was heard and written ---------- */
/** `moved`: right, but in another place. `spelling`: one letter away from a long word. Both count nothing. */
export type WordState = 'right' | 'spelling' | 'moved' | 'missing';
export interface Dictation extends Mark { words: { word: string; state: WordState; typed?: string }[]; extra: string[] }
/** More than this is not read. */
export const SENTENCE_MAX = 300, WORDS_MAX = 40;
const LONG = 5; // letters: from so many on, a word that is one letter away is a mistake in spelling, and not another word
/** Capitals, full stops and the kind of apostrophe do not count, because phones change them. An apostrophe inside a word does. */
const plainWords = (s: string): { is: string; as: string }[] => wordsOf(s.slice(0, SENTENCE_MAX).normalize('NFKC').replace(/[’‘`´]/g, "'")).map(bareWord).filter(Boolean).map(as => ({ is: as.toLowerCase(), as }));
/**
 * One point for each word of the sentence that stands in the right order. An extra word costs nothing. `accept`: other spellings, by the word of the sentence.
 * We do not know if the test counts a word in the wrong place, so that is a state of its own: the rule can change here, in one line.
 */
export function dictationOf(key: string, typed: string, accept: Readonly<Record<string, readonly string[]>> = {}): Dictation {
  const keys = plainWords(key), mine = plainWords(typed).slice(0, WORDS_MAX), same = (k: number, m: number) => keys[k]!.is === mine[m]!.is || (Object.hasOwn(accept, keys[k]!.is) && accept[keys[k]!.is]!.includes(mine[m]!.is));
  // best[k][m]: how many words can be right from word k of the sentence and typed word m on.
  const best = Array.from({ length: keys.length + 1 }, () => new Array<number>(mine.length + 1).fill(0));
  for (let k = keys.length - 1; k >= 0; k--) for (let m = mine.length - 1; m >= 0; m--) best[k]![m] = same(k, m) ? best[k + 1]![m + 1]! + 1 : Math.max(best[k + 1]![m]!, best[k]![m + 1]!);
  // Of several ways to the same number, each word takes the first typed word that it can.
  const free = new Set(mine.keys()), right = new Set<number>(); let from = 0;
  for (let k = 0; k < keys.length; k++) for (let m = from; m < mine.length; m++) if (same(k, m) && best[k + 1]![m + 1]! + 1 === best[k]![from]!) { right.add(k); free.delete(m); from = m + 1; break; }
  const words = keys.map(({ as: word, is }, k): Dictation['words'][number] => {
    if (right.has(k)) return { word, state: 'right' };
    const take = (good: (m: number) => boolean) => { const m = [...free].find(good); if (m !== undefined) free.delete(m); return m; };
    if (take(m => same(k, m)) !== undefined) return { word, state: 'moved' };
    const near = is.length >= LONG ? take(m => oneOff(mine[m]!.is, is)) : undefined; return near === undefined ? { word, state: 'missing' } : { word, state: 'spelling', typed: mine[near]!.as };
  });
  return { points: right.size, of: keys.length, right: right.size, wrong: keys.length - right.size, words, extra: [...free].map(m => mine[m]!.as) };
}

export function markOf(i: Played, a: Answers): Mark {
  if (i.kind === 'dictation') { const { points, of, right, wrong } = dictationOf(i.text, a[i.id] ?? '', i.accept); return { points, of, right, wrong }; }
  if (i.kind === 'hear-gaps') { const all = typedIn(i, a), right = all.filter(t => t === 'right').length; return { points: right, of: all.length, right, wrong: all.length - right }; }
  if (i.kind === 'spot') { const mine = tapped(i, a), wrong = i.wrong.map(w => w.at); return minusOf(wordsOf(i.text).map((_, k) => mine.includes(k)), wordsOf(i.text).map((_, k) => wrong.includes(k))); }
  if (i.kind === 'gap-list' || i.kind === 'gap-bank') return gapsMark(i.gaps.map(g => g.answer), givenIn(i, a));
  if (i.kind === 'order') { const { points, of, right, wrong } = pairsOf(orderIn(i, a)); return { points, of, right, wrong }; }
  const m = minusOf(chosenIn(i, a), i.options.map(o => !!o.correct)); return !isMany(i) ? { points: m.right, of: 1, right: m.right, wrong: 1 - m.right } : m;
}
/** How many gaps are empty, or 1 for anything else without an answer and for a text that is as it was. */
export const emptyIn = (i: Played, a: Answers): number => ('gaps' in i ? givenIn(i, a).filter(w => !w.trim()).length : a[i.id]?.trim() ? 0 : 1);
