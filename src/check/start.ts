import workerUrl from './checker.ts?worker&url';
import { Closed, passed } from './closed.ts';
import type { Stage, Test } from './closed.ts';
import { readMessage } from './protocol.ts';
import type { Answer, FromWorker, Load, Spoken, ToWorker } from './protocol.ts';

export { passed, Refused, Silent, Slow } from './closed.ts';
export type { Test } from './closed.ts';

/** The worker of the check. */
export class Checker extends Closed<FromWorker> {
  private vocab: Record<string, number> = {};
  protected read(x: unknown) { return readMessage(x, this.vocab); }
  private constructor() { super(workerUrl); }

  /** Starts a worker and tests it. It comes back only if it is as closed as it should be. Otherwise it is ended and the test says why. */
  static async open(): Promise<{ checker: Checker | null; test: Test }> { const c = new Checker(), test = await c.test(); return { checker: passed(test) ? c : null, test }; }

  load(files: Omit<Load, 'type'>, onStage: (stage: Stage) => void, limit = 180_000, most = limit) {
    this.vocab = files.vocab; this.onStage = onStage;
    const ready = this.wait('ready', limit, most);
    this.send({ type: 'load', ...files } satisfies ToWorker, [files.wasm.buffer as ArrayBuffer]);
    return ready;
  }
  /** Gives a Refused if the answer makes no sense. The worker goes on. */
  async run(audio: Float32Array, sounds: Spoken, limit = 90_000): Promise<Answer> {
    const answer = this.wait('answer', limit);
    this.send({ type: 'run', audio, sounds } satisfies ToWorker);
    const { heard, margin, fit, symbols, heapMB, way } = await answer;
    return { heard, margin, fit, symbols, heapMB, way };
  }
}
