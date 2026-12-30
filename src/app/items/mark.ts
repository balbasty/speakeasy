import type { Item, ItemOf, Kind } from './types.ts';

/** What one item earned, as the test counts it. */
export interface Mark { points: number; of: number; right: number; wrong: number }
/** Only in memory, never stored: by item id, or `<id>.<n>` for gap n. A gap: the word. The order of a text: the places as digits, “2031”. Choices: the letters in order, “AC”. */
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
export const PLAYED = ['gap-list', 'all-right', 'order', 'gap-bank', 'one-right'] as const satisfies readonly Kind[];
export type Played = ItemOf<(typeof PLAYED)[number]>;
export const isPlayed = (i: Item): i is Played => (PLAYED as readonly string[]).includes(i.kind);

export const letterOf = (i: number): string => 'ABCDEFG'[i]!;
export const gapId = (i: Item, n: number): string => `${i.id}.${n}`;
export const givenIn = (i: ItemOf<'gap-list' | 'gap-bank'>, a: Answers): string[] => i.gaps.map((_, k) => a[gapId(i, k + 1)] ?? '');
/** The order that the learner made, or that of the beginning. */
export const orderIn = (i: ItemOf<'order'>, a: Answers): number[] => (a[i.id] ? [...a[i.id]!].map(Number) : i.start);
export const chosenIn = (i: ItemOf<'all-right' | 'one-right'>, a: Answers): boolean[] => i.options.map((_, k) => (a[i.id] ?? '').includes(letterOf(k)));
export function markOf(i: Played, a: Answers): Mark {
  if (i.kind === 'gap-list' || i.kind === 'gap-bank') return gapsMark(i.gaps.map(g => g.answer), givenIn(i, a));
  if (i.kind === 'order') { const { points, of, right, wrong } = pairsOf(orderIn(i, a)); return { points, of, right, wrong }; }
  const m = minusOf(chosenIn(i, a), i.options.map(o => !!o.correct)); return i.kind === 'one-right' ? { points: m.right, of: 1, right: m.right, wrong: 1 - m.right } : m;
}
/** How many gaps are empty, or 1 for a question without an answer. A text always has an order. */
export const emptyIn = (i: Played, a: Answers): number => (i.kind === 'order' ? 0 : i.kind === 'gap-list' || i.kind === 'gap-bank' ? givenIn(i, a).filter(w => !w).length : a[i.id] ? 0 : 1);
