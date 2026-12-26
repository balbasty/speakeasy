/** The model needs most of what a phone gives to a page, so only one tab at a time may hold it, here or on the trial page. */
const LOCK = 'speakeasy:sound-check';
export class Busy extends Error { constructor() { super('Another tab is using the model. Finish there, or close that tab.'); } }
/** A browser without locks cannot promise that, so it cannot run the check. */
export const canLock = () => !!navigator.locks;
export async function alone<T>(work: () => Promise<T>): Promise<T> {
  if (!canLock()) throw new Error('This browser is too old for this: it has no Web Locks.');
  return navigator.locks.request(LOCK, { ifAvailable: true }, lock => { if (!lock) throw new Busy(); return work(); }) as Promise<T>;
}
