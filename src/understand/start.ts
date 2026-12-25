import workerUrl from './worker.ts?worker&url';
import { RATE } from '../audio.ts';
import { ModelWorker } from '../running.ts';
import type { Models } from './engine.ts';
import type { Role, Speech } from './models.ts';
import type { Answer, Work } from './worker.ts';

/** A worker with one of the two models, or both. Used by the page; tests put a pretend one in its place. */
class RealModel extends ModelWorker<{ roles: Role[]; speech: Speech }, Work, Answer> {
  constructor(roles: Role[], speech: Speech, onProgress: (done: number | 'starting') => void, threads: number) { super(workerUrl, { roles, speech }, onProgress, threads); }
  // The limits are for a slow phone: a second of speech may take a second or two there.
  async hear(audio: Int16Array<ArrayBuffer>) { return (await this.send({ audio }, 30_000 + (audio.length / RATE) * 2000)).answer as string; }
  async vectors(texts: string[]) { return (await this.send({ texts }, 60_000)).answer as Float32Array[]; }
}
export const startModel: Models = (...all) => new RealModel(...all);
