import workerUrl from './worker.ts?worker&url';
import { ModelWorker } from '../running.ts';
import type { Models } from './engine.ts';
import type { Role } from './models.ts';
import type { Answer, Work } from './worker.ts';

/** One of the two models in its own worker. Used by the page; tests put a pretend one in its place. */
class RealModel extends ModelWorker<{ role: Role }, Work, Answer> {
  constructor(role: Role, onProgress: (done: number | 'starting') => void) { super(workerUrl, { role }, onProgress); }
  async hear(audio: Int16Array<ArrayBuffer>) { return (await this.send({ audio }, [audio.buffer])).answer as string; }
  async vectors(texts: string[]) { return (await this.send({ texts })).answer as Float32Array[]; }
}
export const startModel: Models = (role, onProgress) => new RealModel(role, onProgress);
