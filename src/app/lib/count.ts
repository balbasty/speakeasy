import type { Practice } from './state.ts';
import type { Phase } from './types.ts';

const SHORTEST = 5; // seconds of speaking. Anything less is a slip of the finger
/** What is saved of a talk, from the length of each turn, or null when it is too short to count. */
export function practiceOf(phase: Phase, about: string[], turns: readonly number[], now = Date.now()): Practice | null {
  const secs = Math.round(turns.reduce((t, x) => t + x, 0) * 10) / 10;
  return secs >= SHORTEST ? { id: crypto.randomUUID(), at: now, phase, about, secs: Math.min(3600, secs), turns: Math.min(500, turns.length), ticked: [], missed: [], markedAt: 0 } : null;
}
