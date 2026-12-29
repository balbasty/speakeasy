/** Notices a sound that should be heard, but whose place does not move. Phones do this now and then, and say nothing. It must rather come late than wrongly: a false alarm costs the learner a tap in the middle of an exam. */
export const EVERY = 500, STILL = 8000, END = 3000;
/** So near its end, in seconds, a sound has nothing more to say. If it were only stopped there, the device might play all of it again. */
const TAIL = 0.3;
/** `at`: the place where it stood at the last look. `for`: how long it has stood there. */
export interface Watch { now: number; at: number; for: number }
/** What is seen of a sound: its place and its length in seconds, and whether it is meant to be heard now. */
export interface Seen { at: number; length: number; meant: boolean }
export const watch = (now: number): Watch => ({ now, at: -1, for: 0 });
/** A look that comes much too late says nothing: the phone was asleep or busy, and the sound perhaps too. So only looks that came in time are added up. */
export function look(w: Watch, now: number, { at, meant }: Seen): Watch {
  const since = now - w.now; return { now, at, for: meant && at === w.at && since > 0 && since < 3 * EVERY ? w.for + since : 0 };
}
/** `over`: it has reached its end, but nobody was told. `stuck`: it stands still before that, or never began. */
export const verdict = (w: Watch, { length }: Seen): 'over' | 'stuck' | null => (w.at > 0 && w.at >= length - TAIL ? (w.for >= END ? 'over' : null) : w.for >= STILL ? 'stuck' : null);
