import workerUrl from './listener.ts?worker&url';
import { alone } from '../check/alone.ts';
import { Closed, passed, Refused } from '../check/closed.ts';
import type { Stage } from '../check/closed.ts';
import { Stopped } from '../pool.ts';
import { clean } from '../safety/clean.ts';
import type { Model, Models } from '../understand/engine.ts';
import type { Role, Speech } from '../understand/models.ts';
import { MOST_LETTERS, MOST_SAMPLES, MOST_TEXTS, NUMBERS, START, START_MOST, WORK } from './limits.ts';
import { readMessage } from './protocol.ts';
import type { Files, FromWorker, ToWorker } from './protocol.ts';

/** The page's side of the examiner's worker. An answer that makes no sense gives a Refused, and then the worker is ended too: it has nothing to gain from a second chance. */
export class Listener extends Closed<FromWorker> {
  private asked = 0;
  /** What the engine has asked for, in MB, for the measurements. */
  heapMB = 0;
  constructor() { super(workerUrl); }
  protected read(x: unknown) { return readMessage(x, this.asked); }
  private async ask<T extends 'ready' | 'heard' | 'vectors'>(type: T, m: ToWorker, transfer: Transferable[], limit: number, most = limit) {
    const answer = this.wait(type, limit, most);
    this.send(m, transfer);
    try { return await answer; } catch (e) { this.end(e as Error); throw e; }
  }

  async load(roles: Role[], speech: Speech, files: Files, onStage: (stage: Stage) => void = () => {}): Promise<void> {
    this.onStage = onStage;
    ({ heapMB: this.heapMB } = await this.ask('ready', { type: 'load', roles, speech, ...files }, [files.wasm.buffer], START, START_MOST));
  }
  /** The words of a recording, cleaned. Only its end is heard. */
  async hear(audio: Int16Array<ArrayBuffer>): Promise<string> {
    const end = audio.slice(-MOST_SAMPLES), { text, heapMB } = await this.ask('heard', { type: 'hear', audio: end }, [end.buffer], WORK);
    this.heapMB = heapMB;
    return clean(text, MOST_LETTERS);
  }
  async vectors(texts: string[]): Promise<Float32Array[]> {
    const out: Float32Array[] = [];
    for (let n = 0; n < texts.length; n += MOST_TEXTS) {
      const some = texts.slice(n, n + MOST_TEXTS).map(t => t.slice(0, MOST_LETTERS));
      this.asked = some.length;
      const { vectors } = await this.ask('vectors', { type: 'compare', texts: some }, [], WORK);
      some.forEach((_, i) => out.push(vectors.subarray(i * NUMBERS, (i + 1) * NUMBERS)));
    }
    return out;
  }
}

/** Hears of each worker. `set`: under the lock, before the worker starts. `clear`: at once when it is stopped, whatever the reason. If the browser closes the page meanwhile, there is no `clear`. A `clear` too many does nothing. */
export interface Mark { set(): void; clear(): void }
/** One worker with the models, for as long as it lives. It holds the lock that “Check it” takes too, so that never two models are in memory, in one tab or in two. */
class OnlyModel implements Model {
  readonly ready: Promise<void>;
  private listener: Listener | null = null;
  private over: () => void = () => {};
  private readonly stopped = new Promise<void>(r => { this.over = r; });
  private readonly gone: Promise<void>;
  private left = false;
  constructor(roles: Role[], speech: Speech, files: () => Promise<Files>, private readonly mark?: Mark) {
    let done!: () => void, fail!: (e: unknown) => void;
    this.ready = new Promise((yes, no) => { done = yes; fail = no; });
    void this.stopped.then(() => { fail(new Stopped()); });
    this.gone = alone(async () => {
      if (this.left) return;
      mark?.set();
      this.listener = new Listener();
      this.start(roles, speech, files).then(done, fail);
      await this.stopped;
    }, () => this.left).catch(fail);
  }
  private async start(roles: Role[], speech: Speech, files: () => Promise<Files>) {
    if (!passed(await this.listener!.test())) throw new Refused();
    await this.listener!.load(roles, speech, await files());
  }
  hear(audio: Int16Array<ArrayBuffer>) { return this.listener!.hear(audio); }
  vectors(texts: string[]) { return this.listener!.vectors(texts); }
  /** Ends the worker at once. The promise is settled when another one may start. */
  stop(): Promise<void> { this.left = true; this.listener?.end(new Stopped()); this.mark?.clear(); this.over(); return this.gone; }
}
/** For `Understanding`. `files`: gets them from this device, only after the worker has passed its test. */
export const closedModels = (files: () => Promise<Files>, mark?: Mark): Models => (roles, speech) => new OnlyModel(roles, speech, files, mark);
