import type { Chance } from '../app/lib/talk.ts';
import type { Line, Task } from '../app/lib/types.ts';
import { ModelPool } from '../pool.ts';
import type { Loadable } from '../pool.ts';
import { followUpOrder } from './answer.ts';
import { Chooser, lineFor, parts, textsOf } from './choose.ts';
import type { Examples, Understood, Vectors } from './choose.ts';
import { sizeOf } from './models.ts';
import type { Role } from './models.ts';
import { asksAgain, asksBack, sentences } from './text.ts';

export interface Model extends Loadable { hear(audio: Int16Array<ArrayBuffer>): Promise<string>; vectors(texts: string[]): Promise<Float32Array[]> }
export type Models = (role: Role, onProgress: (done: number | 'starting') => void) => Model;
/** What the content file holds: the examples of each task, by its id. */
export interface ExampleFile { exam: string; tasks: Record<string, Examples> }

/** A recording as 16 kHz samples, in the parts the recorder gives. It is not kept. Text works too, for tests. */
export type Recording = readonly Int16Array<ArrayBuffer>[] | string;
/** What was said in one Interactive turn, what it asks for, and the line to play (null when the learner should tap a guess). */
export interface Turn { heard: string; understood: Understood; line: Line | null }
/** What was said in one Conversation answer. `next` holds the follow-ups, the most suitable first. */
export interface Reply { heard: string; again: boolean; askedBack: boolean; next: Line[] }

/**
 * Understands spoken turns on the device. On a phone there is one model in memory at a time, so each turn swaps them.
 * Every method rejects if a model cannot run; the app then simply lets the learner tap, as it does without this.
 */
export class Understanding {
  private readonly pool: ModelPool<Role, Model>;
  private work: Promise<unknown> = Promise.resolve();
  private readonly choosers = new Map<string, Chooser>();
  private progress: (share: number) => void = () => {};

  constructor(private readonly start: Models, private readonly examples: ExampleFile, atOnce: () => 1 | 2, private readonly random: Chance = Math.random) { this.pool = new ModelPool(atOnce); }

  /** Downloads both models if they are not on the device yet, tries them, and leaves the speech model ready. `onProgress` gets a share from 0 to 1. */
  prepare(onProgress: (share: number) => void = () => {}): Promise<void> {
    return this.inTurn(async () => {
      this.progress = onProgress;
      try { await this.model('match'); await this.model('hear'); onProgress(1); } finally { this.progress = () => {}; }
    });
  }
  /** Gets the speech model ready early, for example while the examiner speaks. It waits for a turn that is being understood. */
  warm(): void { this.inTurn(() => this.model('hear')).catch(() => {}); }
  /** Frees all memory and ends what is going on. Later calls load the models again from the device. */
  stop(): Promise<void> { return this.pool.stopAll(); }

  /** One Interactive turn. `said` holds the ids of the examiner's lines so far. */
  turn(task: Task, recording: Recording, said: readonly string[]): Promise<Turn> {
    return this.inTurn(async () => {
      const heard = await this.hear(recording);
      const understood: Understood = !sentences(heard).length ? { kind: 'nothing' } : asksAgain(heard) ? { kind: 'again' } : await this.choose(task, heard, said);
      return { heard, understood, line: lineFor(task, understood, said, this.random) };
    });
  }

  /** One Conversation answer. `left` holds the follow-ups that have not been asked. */
  answer(recording: Recording, left: readonly Line[]): Promise<Reply> {
    return this.inTurn(async () => {
      const heard = await this.hear(recording), said = sentences(heard);
      if (!said.length || asksAgain(heard)) return { heard, again: said.length > 0, askedBack: false, next: [...left] };
      const next = left.length < 2 ? [...left] : followUpOrder(said, left, await this.read([...said, ...left.map(l => l.text)]));
      return { heard, again: false, askedBack: asksBack(heard), next };
    });
  }

  private async hear(recording: Recording): Promise<string> {
    if (typeof recording === 'string') return recording;
    const all = new Int16Array(recording.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of recording) { all.set(p, at); at += p.length; }
    await this.model('hear');
    return this.pool.use('hear', m => m.hear(all));
  }
  private async choose(task: Task, heard: string, said: readonly string[]): Promise<Understood> {
    const examples = this.examples.tasks[task.id];
    if (!examples) throw new Error(`There are no examples for “${task.id}”.`);
    let chooser = this.choosers.get(task.id);
    const vectors = await this.read([...parts(heard).map(p => p.text), ...(chooser ? [] : textsOf(examples))]);
    if (!chooser) this.choosers.set(task.id, chooser = new Chooser(task, examples, vectors));
    return chooser.understand(heard, vectors, said);
  }
  private model(role: Role): Promise<Model> {
    const total = sizeOf('match') + sizeOf('hear'), before = role === 'hear' ? sizeOf('match') : 0;
    return this.pool.request(role, [() => this.start(role, done => { if (done !== 'starting') this.progress((before + done) / total); })]);
  }
  private async read(texts: string[]): Promise<Vectors> {
    const wanted = [...new Set(texts)];
    await this.model('match');
    const found = await this.pool.use('match', m => m.vectors(wanted)), known = new Map(wanted.map((t, i) => [t, found[i]!]));
    return text => known.get(text)!;
  }
  /** One piece of work at a time, so that getting one model ready never stops the other while it is needed. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const p = this.work.then(work);
    this.work = p.catch(() => {});
    return p;
  }
}
