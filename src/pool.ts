/** Decides which models are in memory. It knows nothing about speech: a model is anything that gets ready and can be stopped. */
export interface Loadable { readonly ready: Promise<unknown>; /** Settles when its memory has been given back. */ stop(): Promise<void> }
export class Stopped extends Error { constructor() { super('The model was stopped.'); } }

interface Entry<M> { model?: M; promise?: Promise<M> }

/**
 * Holds at most `limit()` models. Asking for one more stops the oldest first, and waits until it has really ended.
 * Loading and running happen one at a time, so two models never hold their files at once and measured times are fair.
 */
export class ModelPool<Id, M extends Loadable> {
  private readonly entries = new Map<Id, Entry<M>>(); // oldest first; includes models that are waiting or loading
  private readonly ending = new Set<Promise<void>>();
  private turn: Promise<unknown> = Promise.resolve();

  constructor(private readonly limit: () => number, private readonly onReplaced: (id: Id) => void = () => {}) {}

  /** How many models are in memory, including one that is loading (but not yet one that is just being started). */
  get size() { return [...this.entries.values()].filter(e => e.model).length; }

  /** Gets a model ready. Each way to start it is tried in order until one works, unless an error says it is `final`. Rejects with Stopped if it was stopped meanwhile. */
  request(id: Id, ways: (() => M)[]): Promise<M> {
    const held = this.entries.get(id);
    if (held) return held.promise!;
    this.shrink(this.limit() - 1);
    const entry: Entry<M> = {};
    this.entries.set(id, entry);
    return entry.promise = this.inTurn(async () => {
      let problem: unknown = new Error('No way to start the model.');
      for (const start of ways) {
        await Promise.all(this.ending);
        if (this.entries.get(id) !== entry) throw new Stopped();
        const model = entry.model = start();
        try { await model.ready; } catch (e) { problem = e; await this.end(model); if ((e as { final?: boolean } | undefined)?.final) break; continue; }
        if (this.entries.get(id) !== entry) throw new Stopped();
        return model;
      }
      if (this.entries.get(id) !== entry) throw new Stopped();
      this.entries.delete(id);
      throw problem;
    });
  }

  /** Runs work with a loaded model when nothing else is loading or running. */
  use<T>(id: Id, work: (model: M) => Promise<T>): Promise<T> {
    return this.inTurn(async () => {
      const model = this.entries.get(id)?.model;
      if (!model) throw new Stopped();
      return work(model);
    });
  }

  async stop(id: Id): Promise<void> {
    const model = this.entries.get(id)?.model;
    this.entries.delete(id);
    if (model) await this.end(model);
  }
  async stopAll(): Promise<void> { await Promise.all([...this.entries.keys()].map(id => this.stop(id))); }

  /** Stops the oldest models until `most` are left. */
  shrink(most = this.limit()) {
    for (const id of [...this.entries.keys()].slice(0, Math.max(0, this.entries.size - most))) { void this.stop(id); this.onReplaced(id); }
  }

  private end(model: M): Promise<void> {
    const p = model.stop().finally(() => this.ending.delete(p));
    this.ending.add(p);
    return p;
  }
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const p = this.turn.then(work);
    this.turn = p.catch(() => {});
    return p;
  }
}

type Browser = { userAgent: string; maxTouchPoints?: number; deviceMemory?: number };
export const isPhoneOrTablet = (n: Browser) => /Android|iPhone|iPad|iPod|Mobile/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && (n.maxTouchPoints ?? 0) > 1); // an iPad says it is a Mac

/** Only true when the browser says there is plenty of memory and this is not a phone or tablet. Safari says nothing, so it gets one model at a time. */
export const canHoldSeveral = (n: Browser) => !isPhoneOrTablet(n) && (n.deviceMemory ?? 0) >= 8;
