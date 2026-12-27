/** The model needs most of what a phone gives to a page, so only one tab at a time may hold it. */
const LOCK = 'speakeasy:sound-check';
export class Busy extends Error { constructor() { super('Another tab is using the model. Finish there, or close that tab.'); } }
/** A browser without locks cannot promise that, so it cannot run the check. */
export const canLock = () => !!navigator.locks;
/** Before another worker starts, in ms: the browser needs a moment to take back the memory of the one before. */
export const REST = 1_000;
/** Who has the lock in this page. `over`: its worker has ended, so the lock is free in a moment. */
let holder: { over: () => boolean; gone: Promise<unknown> } | null = null;
/** Runs `work` while nobody else has a model. With `over`, it has a worker, and the lock stays taken until the memory is back. Whoever asks next in this page waits for that. Everybody else is told at once that it is busy. */
export async function alone<T>(work: () => Promise<T>, over = () => false): Promise<T> {
  if (!canLock()) throw new Error('This browser is too old for this: it has no Web Locks.');
  while (holder?.over()) await holder.gone;
  return navigator.locks.request(LOCK, { ifAvailable: true }, async lock => {
    if (!lock) throw new Busy();
    let done!: () => void;
    const mine = holder = { over, gone: new Promise<void>(r => { done = r; }) };
    try { return await work(); } finally {
      if (over()) await new Promise(r => setTimeout(r, REST));
      if (holder === mine) holder = null;
      setTimeout(done); // the browser gives the lock back first
    }
  }) as Promise<T>;
}
