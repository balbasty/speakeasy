import workerUrl from './checker.ts?worker&url';
import { describe } from '../errors.ts';
import { readMessage } from './protocol.ts';
import type { Answer, FromWorker, Load, Spoken, Tested, ToWorker } from './protocol.ts';

/** Changes with the worker's policy. A browser may keep the old policy of a stored file whose content is the same. */
declare const __CHECK_POLICY__: string;

export interface Test extends Tested { /** The page itself cannot run the engine. */ page: boolean }
export const passed = (t: Test) => t.page && t.network && t.text && !t.left.length;

/** A tiny program that gives 42. The page's own policy must refuse to run it. Safari lets a page prepare it, so it has to be run. */
const TINY = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 127, 3, 2, 1, 0, 7, 5, 1, 1, 102, 0, 0, 10, 6, 1, 4, 0, 65, 42, 11]);
const pageRefuses = () => WebAssembly.instantiate(TINY).then(() => false, () => true);

/** The page's side of one worker. Everything that goes wrong ends the worker, and then nothing more is sent to it. */
export class Checker {
  private readonly worker: Worker;
  private waiting: { resolve(m: FromWorker): void; reject(e: Error): void; clock: ReturnType<typeof setTimeout>; /** It gave a sign, so it gets more time. */ alive(): void } | null = null;
  private dead: Error | null = null;
  private vocab: Record<string, number> = {};
  private onStage: (stage: 'files' | 'start') => void = () => {};

  private constructor() {
    this.worker = new Worker(`${new URL(workerUrl, document.baseURI).href}?${__CHECK_POLICY__}`, { type: 'module' });
    this.worker.onerror = e => { e.preventDefault(); this.end(new Error(describe(e))); };
    this.worker.onmessageerror = () => this.end(new Error('The worker sent something that cannot be read.'));
    this.worker.onmessage = ({ data }: MessageEvent<unknown>) => {
      const m = readMessage(data, this.vocab);
      if (m?.type === 'stage') { this.waiting?.alive(); return this.onStage(m.stage); }
      if (m?.type === 'error') return this.end(new Error(m.message));
      const w = this.waiting;
      if (!w) return this.end(new Error('The worker spoke without being asked.'));
      this.waiting = null; clearTimeout(w.clock);
      if (m) w.resolve(m); else w.reject(new Refused());
    };
  }

  /** Starts a worker and tests it. It comes back only if it is as closed as it should be. Otherwise it is ended and the test says why. */
  static async open(): Promise<{ checker: Checker | null; test: Test }> {
    const c = new Checker(), [page, m] = await Promise.all([pageRefuses(), c.wait('tested', 30_000)]).catch(e => { c.end(e as Error); throw e; }), test = { page, network: m.network, text: m.text, left: m.left };
    if (!passed(test)) c.end(new Error('The safety test failed.'));
    return { checker: passed(test) ? c : null, test };
  }
  /** Without a sign of life for `limit` ms, or without an answer after `most`, the worker is ended. */
  private wait<T extends FromWorker['type']>(type: T, limit: number, most = limit) {
    return new Promise<Extract<FromWorker, { type: T }>>((resolve, reject) => {
      if (this.dead) return reject(this.dead);
      const end = performance.now() + most, clock = () => { const left = end - performance.now(); return setTimeout(() => this.end(left < limit ? new Slow() : new Silent()), Math.min(limit, left)); };
      this.waiting = { reject, clock: clock(), alive() { clearTimeout(this.clock); this.clock = clock(); }, resolve: m => { if (m.type === type) resolve(m as Extract<FromWorker, { type: T }>); else { const e = new Refused(); this.end(e); reject(e); } } };
    });
  }
  private send(m: ToWorker, transfer: Transferable[]) { if (!this.dead) this.worker.postMessage(m, transfer); }

  load(files: Omit<Load, 'type'>, onStage: (stage: 'files' | 'start') => void, limit = 180_000, most = limit) {
    this.vocab = files.vocab; this.onStage = onStage;
    const ready = this.wait('ready', limit, most);
    this.send({ type: 'load', ...files }, [files.wasm.buffer as ArrayBuffer]);
    return ready;
  }
  /** Gives a Refused if the answer makes no sense. The worker goes on. */
  async run(audio: Float32Array, sounds: Spoken, limit = 90_000): Promise<Answer> {
    const answer = this.wait('answer', limit);
    this.send({ type: 'run', audio, sounds }, []);
    const { heard, margin, fit, symbols, heapMB, way } = await answer;
    return { heard, margin, fit, symbols, heapMB, way };
  }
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
