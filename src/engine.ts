import workerUrl from './worker.ts?worker&url';
import type { Engine, ModelId } from './models.ts';
import type { Word } from './pairs.ts';
import { ModelWorker } from './running.ts';
import type { Answer } from './worker.ts';

/** One model of the trial in its own worker. */
export class Running extends ModelWorker<{ model: ModelId; engine: Engine }, { audio: Float32Array; words: [Word, Word] }, Answer> {
  constructor(model: ModelId, readonly engine: Engine, onProgress: (done: number | 'starting') => void, threads?: number) { super(workerUrl, { model, engine }, onProgress, threads); }
  run(audio: Float32Array, words: [Word, Word]) { return this.send({ audio, words }, 60_000); }
}
