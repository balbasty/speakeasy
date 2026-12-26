import type { Gap } from './types.ts';

/** Typed answers are cut here, and are only ever compared and shown as text. */
export const ANSWER_MAX = 40;
/** Capitals, apostrophes, full stops and spaces do not count, because phones change them. */
export const plainly = (x: string) => x.slice(0, ANSWER_MAX * 2).normalize('NFKC').toLowerCase().replace(/['’‘`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Whether a typed answer is right for each gap. */
export const marks = (gap: Pick<Gap, 'also'>, right: readonly string[], typed: readonly string[]): boolean[] => right.map((r, i) => { const t = plainly(typed[i] ?? ''); return t !== '' && [r, ...(gap.also?.[i] ?? [])].some(a => plainly(a) === t); });
/** Whether the parts have been put in the right order. Two parts with the same words may change places. */
export const inOrder = (parts: readonly string[], chosen: readonly number[]) => chosen.length === parts.length && chosen.every((c, i) => parts[c] === parts[i]);
