import { PREFIX } from './config.ts';
import { describe, ModelFailed, UPDATED } from './errors.ts';
import type { Stage } from './errors.ts';
import type { Loadable } from './pool.ts';
import { threads as usual } from './threads.ts';

export interface Ready { loadMs: number; startMs: number; downloaded: number }
type FromWorker<Answer> =
  | { type: 'progress'; done: number } | { type: 'starting' } | { type: 'stage'; stage: Stage; model?: string } | ({ type: 'ready' } & Ready)
  | { type: 'some'; id: number; text: string } | { type: 'answer'; id: number; ms: number; answer: Answer } | { type: 'error'; id?: number; message: string; stage?: Stage; model?: string };

/** An engine that hangs says nothing. This is how long one model may take to start, once its files are there. */
const START_LIMIT = 60_000;

/** One model in its own worker. The worker answers `load` with progress and then `ready`, and each `run` with an answer. It fails with a ModelFailed. */
export class ModelWorker<Load extends object, Work extends object, Answer> implements Loadable {
  /** Held by the worker as long as it lives. The browser frees it when the worker has ended, which nothing else tells us. */
  private readonly lock = `${PREFIX}model-${crypto.randomUUID()}`;
  private ended: Promise<void> | undefined;
  private readonly worker: Worker;
  private readonly waiting = new Map<number, { resolve: (a: { ms: number; answer: Answer }) => void; reject: (e: Error) => void; onSome?: (text: string) => void }>();
  private id = 0;
  readonly ready: Promise<Ready>;
  private dead: Error | null = null;
  private fail: (e: Error) => void = () => {};
  private stage: Stage = 'page';
  private model: string | undefined;

  constructor(workerUrl: string, load: Load, onProgress: (done: number | 'starting') => void, private readonly threads = usual(), /** An engine that comes as an old-style script needs a classic worker. */ type: WorkerType = 'module') {
    const file = new URL(workerUrl, document.baseURI).href;
    // A worker started from its own file would not follow this page's security policy. One started from a blob does.
    const blob = URL.createObjectURL(new Blob([`navigator.locks?.request(${JSON.stringify(this.lock)}, () => new Promise(() => {}));\nimport(${JSON.stringify(file)}).then(() => postMessage('open'), e => postMessage({ type: 'error', message: String(e) }));`], { type: 'text/javascript' }));
    this.worker = new Worker(blob, { type });
    this.ready = new Promise((resolve, reject) => {
      let clock: ReturnType<typeof setTimeout> | undefined;
      const stop = (e: Error) => { if (this.dead) return; this.dead = e; clearTimeout(clock); URL.revokeObjectURL(blob); reject(e); this.waiting.forEach(w => w.reject(e)); this.waiting.clear(); this.worker.terminate(); };
      const why = (message: string, stage = this.stage, model = this.model) => new ModelFailed(message, stage, this.threads, model);
      /** After a new version of the site, the files that this page still asks for are gone. */
      const stopWith = async (e: ModelFailed) => { if (e.final) { const gone = await fetch(file, { method: 'HEAD', cache: 'no-store' }).then(r => r.status === 404, () => false); if (gone) e = why(UPDATED, 'page'); } stop(e); };
      this.fail = stop;
      this.worker.onerror = e => { e.preventDefault(); void stopWith(why(describe(e))); };
      this.worker.onmessage = ({ data }: MessageEvent<FromWorker<Answer> | 'open'>) => {
        if (data === 'open') {
          URL.revokeObjectURL(blob);
          this.stage = 'download';
          this.worker.postMessage({ type: 'load', ...load, threads: this.threads, site: new URL('./', document.baseURI).href });
        } else if (data.type === 'progress') onProgress(data.done);
        else if (data.type === 'starting') onProgress('starting');
        else if (data.type === 'stage') {
          this.stage = data.stage; this.model = data.model;
          clearTimeout(clock);
          if (data.stage === 'model' || data.stage === 'first') clock = setTimeout(() => stop(why('It did not start in time.')), START_LIMIT);
        } else if (data.type === 'ready') { clearTimeout(clock); this.stage = 'run'; resolve(data); }
        else if (data.type === 'some') this.waiting.get(data.id)?.onSome?.(data.text);
        else if (data.type === 'answer') { this.waiting.get(data.id)?.resolve(data); this.waiting.delete(data.id); }
        else if (data.id === undefined) void stopWith(why(data.message, data.stage, data.model));
        else { this.waiting.get(data.id)?.reject(why(data.message, 'run', data.model)); this.waiting.delete(data.id); }
      };
    });
    this.ready.catch(() => {}); // whoever needs it hears of it
  }
  /** `limit`: an answer that takes longer never comes, for example because a helper thread died while the engine waits for it. */
  protected send(work: Work, limit: number, transfer: Transferable[] = [], /** Gets an answer that comes bit by bit. */ onSome?: (text: string) => void) {
    const id = ++this.id;
    return new Promise<{ ms: number; answer: Answer }>((resolve, reject) => {
      if (this.dead) return reject(this.dead); // it died while it had nothing to do
      const clock = setTimeout(() => this.fail(new ModelFailed('It did not answer in time.', 'run', this.threads, this.model)), limit), end = <T,>(f: (x: T) => void) => (x: T) => { clearTimeout(clock); f(x); };
      this.waiting.set(id, { resolve: end(resolve), reject: end(reject), ...(onSome && { onSome }) });
      this.worker.postMessage({ type: 'run', id, ...work }, transfer);
    });
  }
  stop(): Promise<void> {
    this.fail(new Error('stopped'));
    const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
    return this.ended ??= (async () => {
      if (navigator.locks) await navigator.locks.request(this.lock, { signal: AbortSignal.timeout(5000) }, () => {}).catch(() => {});
      else await wait(500);
      // With several cores, Chrome frees the lock at once but keeps the memory for exactly two more seconds, until it ends the engine's helpers.
      if (this.threads > 1) await wait(2200);
    })();
  }
}
