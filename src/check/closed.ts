/** A worker without powers, as seen from the page: it gets the files and the work, and it can only give answers of a known form. Two parts of the app have one: the check of sounds, and the examiner that listens. */
import { clean, describe } from '../errors.ts';
import { is, isObject } from '../untrusted.ts';
import type { Tested } from './protocol.ts';

/** Changes with the worker's policy. A browser may keep the old policy of a stored file whose content is the same. */
declare const __CHECK_POLICY__: string;

export interface Test extends Tested { /** The page itself cannot run the engine. */ page: boolean }
export const passed = (t: Test) => t.page && t.network && t.text && !t.left.length;

/** A tiny program that gives 42. The page's own policy must refuse to run it. Safari lets a page prepare it, so it has to be run. */
const TINY = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 127, 3, 2, 1, 0, 7, 5, 1, 1, 102, 0, 0, 10, 6, 1, 4, 0, 65, 42, 11]);
const pageRefuses = () => WebAssembly.instantiate(TINY).then(() => false, () => true);

export type Stage = 'files' | 'start';
/** What every such worker may say, whatever its work is. */
export type Common = ({ type: 'tested' } & Tested) | { type: 'stage'; stage: Stage } | { type: 'error'; message: string };
const isStage = is(['files', 'start'] as const);
/** Copies out what every such worker may say, and drops everything else. */
export function readCommon(x: unknown): Common | null {
  if (!isObject(x)) return null;
  const { type, network, text, left, stage, message } = x;
  if (type === 'tested') return typeof network === 'boolean' && typeof text === 'boolean' && Array.isArray(left) && left.length <= 30 && left.every(l => typeof l === 'string' && /^\w{1,30}$/.test(l)) ? { type, network, text, left: [...left] as string[] } : null;
  if (type === 'stage') return isStage(stage) ? { type, stage } : null;
  if (type === 'error') return typeof message === 'string' ? { type, message: clean(message.slice(0, 2000)) || 'no reason was given' } : null;
  return null;
}
/** More signs of life than any start gives. */
const MOST_SIGNS = 1000;

/** The page's side of one worker. Everything that goes wrong ends the worker, and then nothing more is sent to it. */
export abstract class Closed<M extends { type: string }> {
  private readonly worker: Worker;
  private waiting: { resolve(m: M): void; reject(e: Error): void; clock: ReturnType<typeof setTimeout>; /** It gave a sign, so it gets more time. */ alive(): void } | null = null;
  private dead: Error | null = null;
  private signs = 0;
  protected onStage: (stage: Stage) => void = () => {};
  /** Copies out what this worker may say besides, or gives null. */
  protected abstract read(x: unknown): M | null;

  constructor(workerUrl: string) {
    this.worker = new Worker(`${new URL(workerUrl, document.baseURI).href}?${__CHECK_POLICY__}`, { type: 'module' });
    this.worker.onerror = e => { e.preventDefault(); this.end(new Error(describe(e))); };
    this.worker.onmessageerror = () => this.end(new Error('The worker sent something that cannot be read.'));
    this.worker.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (this.dead) return;
      const w = this.waiting, m = w && (this.read(data) ?? readCommon(data));
      if (!w) return this.end(new Error('The worker spoke without being asked.'));
      if (m?.type === 'stage') { if (++this.signs > MOST_SIGNS) return this.end(new Refused()); w.alive(); return this.onStage((m as { stage: Stage }).stage); }
      if (m?.type === 'error') return this.end(new Error((m as { message: string }).message));
      this.waiting = null; clearTimeout(w.clock);
      if (m) w.resolve(m as M); else w.reject(new Refused());
    };
  }

  /** The first thing to ask. A worker that is not as closed as it should be is ended, and the test says why. */
  async test(): Promise<Test> {
    const [page, m] = await Promise.all([pageRefuses(), this.wait('tested', 30_000)]).catch(e => { this.end(e as Error); throw e; }), { network, text, left } = m as unknown as Tested, test = { page, network, text, left };
    if (!passed(test)) this.end(new Error('The safety test failed.'));
    return test;
  }
  /** Without a sign of life for `limit` ms, or without an answer after `most`, the worker is ended. */
  protected wait<T extends M['type']>(type: T, limit: number, most = limit) {
    return new Promise<Extract<M, { type: T }>>((resolve, reject) => {
      if (this.dead) return reject(this.dead);
      if (this.waiting) return reject(new Error('The worker is still busy.'));
      const end = performance.now() + most, clock = () => { const left = end - performance.now(); return setTimeout(() => this.end(left < limit ? new Slow() : new Silent()), Math.min(limit, left)); };
      this.waiting = { reject, clock: clock(), alive() { clearTimeout(this.clock); this.clock = clock(); }, resolve: m => { if (m.type === type) resolve(m as Extract<M, { type: T }>); else { const e = new Refused(); this.end(e); reject(e); } } };
    });
  }
  protected send(m: object, transfer: Transferable[] = []) { if (!this.dead) this.worker.postMessage(m, transfer); }
  end(why = new Error('stopped')) {
    if (this.dead) return;
    this.dead = why; this.worker.terminate();
    if (this.waiting) { clearTimeout(this.waiting.clock); this.waiting.reject(why); this.waiting = null; }
  }
}
/** It gave signs, but it did not get ready in the time that it had. A second one would be as slow. */
export class Slow extends Error { constructor() { super('It took too long.'); } }
/** It said nothing for too long. */
export class Silent extends Error { constructor() { super('It did not answer in time.'); } }
/** The worker said something that is not allowed. */
export class Refused extends Error { constructor() { super('The worker gave an answer that makes no sense, so it was not used.'); } }
