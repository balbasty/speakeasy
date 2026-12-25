import workerUrl from './worker.ts?worker&url';
import { PREFIX } from './config.ts';
import type { Engine, ModelId } from './models.ts';
import type { Loadable } from './pool.ts';
import { threads } from './threads.ts';
import type { Word } from './pairs.ts';
import type { Answer, FromWorker, ToWorker } from './worker.ts';

export interface Ready { loadMs: number; startMs: number; downloaded: number }

/** One model in its own worker. */
export class Running implements Loadable {
  /** Held by the worker as long as it lives. The browser frees it when the worker has ended, which nothing else tells us. */
  private readonly lock = `${PREFIX}model-${crypto.randomUUID()}`;
  private ended: Promise<void> | undefined;
  private readonly worker: Worker;
  private readonly waiting = new Map<number, { resolve: (a: { ms: number; answer: Answer }) => void; reject: (e: Error) => void }>();
  private id = 0;
  readonly ready: Promise<Ready>;
  private fail: (e: Error) => void = () => {};

  constructor(model: ModelId, readonly engine: Engine, onProgress: (done: number | 'starting') => void) {
    // A worker started from its own file would not follow this page's security policy. One started from a blob does.
    const blob = URL.createObjectURL(new Blob([`navigator.locks?.request(${JSON.stringify(this.lock)}, () => new Promise(() => {}));\nimport(${JSON.stringify(new URL(workerUrl, document.baseURI).href)}).then(() => postMessage('open'), e => postMessage({ type: 'error', message: String(e) }));`], { type: 'text/javascript' }));
    this.worker = new Worker(blob, { type: 'module' });
    this.ready = new Promise((resolve, reject) => {
      const stop = (e: Error) => { URL.revokeObjectURL(blob); reject(e); this.waiting.forEach(w => w.reject(e)); this.waiting.clear(); this.worker.terminate(); };
      this.fail = stop;
      this.worker.onerror = e => { e.preventDefault(); stop(new Error(e.message || 'The model could not start in this browser.')); };
      this.worker.onmessage = ({ data }: MessageEvent<FromWorker | 'open'>) => {
        if (data === 'open') {
          URL.revokeObjectURL(blob);
          this.send({ type: 'load', model, engine, site: new URL('./', document.baseURI).href });
        } else if (data.type === 'progress') onProgress(data.done);
        else if (data.type === 'starting') onProgress('starting');
        else if (data.type === 'ready') resolve(data);
        else if (data.type === 'answer') { this.waiting.get(data.id)?.resolve(data); this.waiting.delete(data.id); }
        else if (data.id === undefined) stop(new Error(data.message));
        else { this.waiting.get(data.id)?.reject(new Error(data.message)); this.waiting.delete(data.id); }
      };
    });
  }
  private send(m: ToWorker) { this.worker.postMessage(m); }
  run(audio: Float32Array, words: [Word, Word]) {
    const id = ++this.id;
    return new Promise<{ ms: number; answer: Answer }>((resolve, reject) => { this.waiting.set(id, { resolve, reject }); this.send({ type: 'run', id, audio, words }); });
  }
  stop(): Promise<void> {
    this.fail(new Error('stopped'));
    const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
    return this.ended ??= (async () => {
      if (navigator.locks) await navigator.locks.request(this.lock, { signal: AbortSignal.timeout(5000) }, () => {}).catch(() => {});
      else await wait(500);
      // With several cores, Chrome frees the lock at once but keeps the memory for exactly two more seconds, until it ends the engine's helpers.
      if (threads() > 1) await wait(2200);
    })();
  }
}
