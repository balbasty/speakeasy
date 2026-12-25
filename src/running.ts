import { PREFIX } from './config.ts';
import type { Loadable } from './pool.ts';
import { threads } from './threads.ts';

export interface Ready { loadMs: number; startMs: number; downloaded: number }
type FromWorker<Answer> =
  | { type: 'progress'; done: number } | { type: 'starting' } | ({ type: 'ready' } & Ready)
  | { type: 'some'; id: number; text: string } | { type: 'answer'; id: number; ms: number; answer: Answer } | { type: 'error'; id?: number; message: string };

/** One model in its own worker. The worker answers `load` with progress and then `ready`, and each `run` with an answer. */
export class ModelWorker<Load extends object, Work extends object, Answer> implements Loadable {
  /** Held by the worker as long as it lives. The browser frees it when the worker has ended, which nothing else tells us. */
  private readonly lock = `${PREFIX}model-${crypto.randomUUID()}`;
  private ended: Promise<void> | undefined;
  private readonly worker: Worker;
  private readonly waiting = new Map<number, { resolve: (a: { ms: number; answer: Answer }) => void; reject: (e: Error) => void; onSome?: (text: string) => void }>();
  private id = 0;
  readonly ready: Promise<Ready>;
  private fail: (e: Error) => void = () => {};

  constructor(workerUrl: string, load: Load, onProgress: (done: number | 'starting') => void, /** An engine that comes as an old-style script needs a classic worker. */ type: WorkerType = 'module') {
    // A worker started from its own file would not follow this page's security policy. One started from a blob does.
    const blob = URL.createObjectURL(new Blob([`navigator.locks?.request(${JSON.stringify(this.lock)}, () => new Promise(() => {}));\nimport(${JSON.stringify(new URL(workerUrl, document.baseURI).href)}).then(() => postMessage('open'), e => postMessage({ type: 'error', message: String(e) }));`], { type: 'text/javascript' }));
    this.worker = new Worker(blob, { type });
    this.ready = new Promise((resolve, reject) => {
      const stop = (e: Error) => { URL.revokeObjectURL(blob); reject(e); this.waiting.forEach(w => w.reject(e)); this.waiting.clear(); this.worker.terminate(); };
      this.fail = stop;
      this.worker.onerror = e => { e.preventDefault(); stop(new Error(e.message || 'The model could not start in this browser.')); };
      this.worker.onmessage = ({ data }: MessageEvent<FromWorker<Answer> | 'open'>) => {
        if (data === 'open') {
          URL.revokeObjectURL(blob);
          this.worker.postMessage({ type: 'load', ...load, site: new URL('./', document.baseURI).href });
        } else if (data.type === 'progress') onProgress(data.done);
        else if (data.type === 'starting') onProgress('starting');
        else if (data.type === 'ready') resolve(data);
        else if (data.type === 'some') this.waiting.get(data.id)?.onSome?.(data.text);
        else if (data.type === 'answer') { this.waiting.get(data.id)?.resolve(data); this.waiting.delete(data.id); }
        else if (data.id === undefined) stop(new Error(data.message));
        else { this.waiting.get(data.id)?.reject(new Error(data.message)); this.waiting.delete(data.id); }
      };
    });
  }
  protected send(work: Work, transfer: Transferable[] = [], /** Gets an answer that comes bit by bit. */ onSome?: (text: string) => void) {
    const id = ++this.id;
    return new Promise<{ ms: number; answer: Answer }>((resolve, reject) => { this.waiting.set(id, { resolve, reject, ...(onSome && { onSome }) }); this.worker.postMessage({ type: 'run', id, ...work }, transfer); });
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
