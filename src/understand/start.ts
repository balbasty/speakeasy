import workerUrl from './worker.ts?worker&url';
import { ModelWorker } from '../running.ts';
import type { Models } from './engine.ts';
import type { Role, Speech } from './models.ts';
import type { Answer, Work } from './worker.ts';

/** A worker with one of the two models, or both. Used by the page; tests put a pretend one in its place. */
class RealModel extends ModelWorker<{ roles: Role[]; speech: Speech }, Work, Answer> {
  constructor(roles: Role[], speech: Speech, onProgress: (done: number | 'starting') => void) { super(workerUrl, { roles, speech }, onProgress); }
  async hear(audio: Int16Array<ArrayBuffer>) { return (await this.send({ audio }, [audio.buffer])).answer as string; }
  async vectors(texts: string[]) { return (await this.send({ texts })).answer as Float32Array[]; }
}
export const startModel: Models = (roles, speech, onProgress) => new RealModel(roles, speech, onProgress);
