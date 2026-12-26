import { TRUSTED, trustedIn } from '../../check/sounds.ts';
import { MARGIN } from '../../check/protocol.ts';

/**
 * What the check of “Say … again.” remembers: numbers, never a recording. A try is one word that was checked. `margin` says how much better the
 * word said right fits than the mistake. `clear` is false when neither fits, and then the try says nothing.
 */
export interface Tried { word: string; at: number; margin: number; clear: boolean }
/** The last tries at one sound. `set` names the limits they were measured with: with others, the same numbers would mean something else. */
export interface TriedList { id: string; set: number; tries: Tried[] }
/** `forgotAt`: when these were last deleted on purpose, 0 for never. Nothing up to then comes back. */
export interface Tries { forgotAt: number; lists: TriedList[] }
/** After thirty bad tries, about ten good ones are enough for the notice to go. */
export const MOST_TRIES = 20;
export const noTries = (): Tries => ({ forgotAt: 0, lists: [] });

/** One order for all tries. The rule counts a repeated word less each time, so another order would give another answer. */
const order = (a: Tried, b: Tried) => a.at - b.at || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0) || a.margin - b.margin || Number(a.clear) - Number(b.clear);
/** Both together as a set, in order, without what was forgotten, and only the newest. Two tries are the same only if all four values are. */
const together = (tries: readonly Tried[], forgotAt: number): Tried[] => tries.filter(t => t.at > forgotAt).sort(order).filter((t, i, all) => !i || order(all[i - 1]!, t) !== 0).slice(-MOST_TRIES);

/** Takes a maximum and unions, so the order in which copies meet never matters. A list that was measured with other limits is left out. */
export function joinTries(a: Tries, b: Tries): Tries {
  const forgotAt = Math.max(a.forgotAt, b.forgotAt);
  return { forgotAt, lists: TRUSTED.flatMap(({ id, set }) => { const tries = together([...a.lists, ...b.lists].flatMap(l => (l.id === id && l.set === set ? l.tries : [])), forgotAt); return tries.length ? [{ id, set, tries }] : []; }) };
}
export const triesOf = (t: Tries, id: string): Tried[] => t.lists.find(l => l.id === id)?.tries ?? [];
/** `at` and the margin as they are stored: a margin has two places after the point, so that a file stays small. */
export const tried = (word: string, at: number, margin: number, clear: boolean): Tried => ({ word, at, margin: Math.round(Math.max(-MARGIN, Math.min(MARGIN, margin)) * 100) / 100 || 0, clear });
/** Notes down new tries. Those that an earlier, wrong clock dated far ahead go, because they would hold the list for ever. */
export function addTries(old: Tries, more: readonly Tried[], latest: number): Tries {
  const now: Tries = { forgotAt: old.forgotAt, lists: old.lists.map(l => ({ ...l, tries: l.tries.filter(t => t.at <= latest) })) };
  return joinTries(now, { forgotAt: 0, lists: TRUSTED.map(({ id, set }) => ({ id, set, tries: more.filter(t => trustedIn(t.word)?.id === id) })) });
}
/** Drops what is dated after `now`. */
export const triesUpTo = (t: Tries, now: number): Tries => ({ ...t, lists: t.lists.map(l => ({ ...l, tries: l.tries.filter(x => x.at <= now) })).filter(l => l.tries.length) });
