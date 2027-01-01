import type { Practice } from './state.ts';
import { isTapped, type Exam, type Phase } from './types.ts';

const SHORTEST = 5; // seconds of speaking. Anything less is a slip of the finger
/** Except for beginners: “Yes, I do.” is a whole answer, and “Where do you live?” a whole question. */
export const leastOf = (e: Pick<Exam, 'mock'>): number => (e.mock.one ? 1 : SHORTEST);
/** What is saved of a talk, from the length of each turn, or null when it is too short to count. */
export function practiceOf(phase: Phase, about: string[], turns: readonly number[], now = Date.now(), least = SHORTEST): Practice | null {
  const secs = Math.round(turns.reduce((t, x) => t + x, 0) * 10) / 10;
  return secs >= least ? { id: crypto.randomUUID(), at: now, phase, about, secs: Math.min(3600, secs), turns: Math.min(500, turns.length), ticked: [], missed: [], markedAt: 0 } : null;
}
/** The same for a part where things are tapped: how many were right, and how long it took. Nothing tapped is nothing done. */
export const tappedOf = (phase: Phase, about: string[], rights: readonly boolean[], secs: number, now = Date.now()): Practice | null => (!rights.length || !isTapped(phase) ? null
  : { id: crypto.randomUUID(), at: now, phase, about, secs: Math.min(3600, Math.round(secs * 10) / 10), turns: rights.length, ticked: [], missed: [], markedAt: 0, score: [rights.filter(Boolean).length, rights.length] });
