import type { Chance } from '../app/lib/talk.ts';
import type { Line, Question, Task } from '../app/lib/types.ts';
import { RATE } from '../audio.ts';
import { ModelFailed } from '../errors.ts';
import { ModelPool, Stopped } from '../pool.ts';
import type { Loadable } from '../pool.ts';
import { threads as usual } from '../threads.ts';
import { followUpOrder } from './answer.ts';
import { Chooser, lineFor, parts, textsOf } from './choose.ts';
import type { Examples, Vectors } from './choose.ts';
import type { Examiner, Recording, Reply, SoFar, Turn } from './examiner.ts';
import { sizeOf } from './models.ts';
import type { Role, Speech } from './models.ts';
import { asksAgain, asksBack, sentences } from './text.ts';

export interface Model extends Loadable { readonly ready: Promise<void | { /** Bytes that were not on the device yet. */ downloaded: number }>; hear(audio: Int16Array<ArrayBuffer>): Promise<string>; vectors(texts: string[]): Promise<Float32Array[]> }
export type Models = (roles: Role[], speech: Speech, onProgress: (done: number | 'starting') => void, threads: number) => Model;
/** What the content file holds: the examples of each task, by its id. */
export interface ExampleFile { exam: string; tasks: Record<string, Examples> }

/** What the models are doing: getting ready, learning the examples of a task, writing down the words, or comparing sentences. */
export type Step = 'load' | 'learn' | 'hear' | 'match';
/** How the engine is started. */
export interface Mode { threads: number; together: boolean }
/** What happened to the engine: it starts, it has done some work, or it failed. `next` is the simpler mode that is tried by itself, if there is one. */
export type News = { is: 'start'; mode: Mode; roles: readonly Role[] } | { is: 'works'; mode: Mode } | { is: 'failed'; error: ModelFailed; seconds?: number; next: Mode | null };
/** After a failure: first without helper threads, then also with one model at a time. */
export const simpler = ({ threads, together }: Mode): Mode | null => (threads > 1 ? { threads: 1, together } : together ? { threads: 1, together: false } : null);
export interface Setup {
  speech?: Speech;
  /** Keeps both models in one worker on one engine, which takes hardly more memory than the speech model alone. Otherwise only one is in memory at a time, and each turn has to swap them, which is slow. */
  together: boolean;
  /** Processor cores to use. */
  threads?: number;
  random?: Chance;
  /** Told when a step begins, and with null when it has ended. Steps never overlap. `roles` are the models in memory. */
  onStep?: (step: Step | null, roles: readonly Role[], downloaded?: number) => void;
  onNews?: (news: News) => void;
}

/**
 * Understands spoken turns on the device, with two small models.
 * If the engine fails, it is started again in a simpler mode and the work is done again, so nothing the learner said is lost.
 * Every method rejects if a model cannot run. The app uses it through SafeExaminer, which then lets the learner tap.
 */
export class Understanding implements Examiner {
  private readonly pool = new ModelPool<string, Model>(() => 1);
  private work: Promise<unknown> = Promise.resolve();
  private readonly choosers = new Map<string, Chooser>();
  private progress: (share: number) => void = () => {};

  private round = 0; // goes up with every stop
  private mode: Mode;

  constructor(private readonly start: Models, private readonly examples: ExampleFile, private readonly setup: Setup) { this.mode = { threads: setup.threads ?? usual(), together: setup.together }; }

  /** Downloads both models if they are not on the device yet, tries them, and leaves the speech model ready. `onProgress` gets a share from 0 to 1. `only`: with one of them. */
  prepare(onProgress: (share: number) => void = () => {}, only?: Role): Promise<void> {
    return this.inTurn(async () => {
      this.progress = onProgress;
      try { for (const r of only ? [only] : ['match', 'hear'] as const) await this.use(r, async () => {}); onProgress(1); } finally { this.progress = () => {}; }
    });
  }
  /** Gets ready early, for example while the examiner speaks: learns the task's examples once, then loads the speech model. It waits for a turn that is being understood. */
  warm(task?: Task): void { this.inTurn(async () => { if (task && !this.choosers.has(task.id)) await this.learn(task, []); await this.use('hear', async () => {}); }).catch(() => {}); }
  /** Only writes down what was said. */
  write(recording: Recording): Promise<string> { return this.inTurn(() => this.hear(recording)); }
  /** Frees all memory, and ends what is going on and what is waiting. Later calls load the models again from the device. */
  stop(): Promise<void> { this.round++; return this.pool.stopAll(); }

  /** Always a prepared line, or guesses to tap. */
  turn(task: Task, recording: Recording, { said }: SoFar): Promise<Turn> {
    return this.inTurn(async () => {
      const heard = await this.hear(recording);
      if (!sentences(heard).length) return { heard, understood: { kind: 'nothing' }, say: null };
      if (asksAgain(heard)) return { heard, understood: { kind: 'again' }, say: { line: task.prompt } };
      const [chooser, vectors] = await this.learn(task, parts(heard).map(p => p.text)), understood = chooser.understand(heard, vectors, said);
      const line = lineFor(task, understood, said, this.setup.random);
      return { heard, understood, shares: chooser.shares(heard, vectors), say: line && { line } };
    });
  }

  /** Puts the follow-ups in order, and notices a question asked back. */
  answer(_question: Question, recording: Recording, left: readonly Line[]): Promise<Reply> {
    return this.inTurn(async () => {
      const heard = await this.hear(recording), said = sentences(heard);
      if (!said.length || asksAgain(heard)) return { heard, again: said.length > 0, askedBack: false, next: [...left], say: null };
      const next = left.length < 2 ? [...left] : followUpOrder(said, left, await this.read([...said, ...left.map(l => l.text)]));
      return { heard, again: false, askedBack: asksBack(heard), next, say: null };
    });
  }

  private async hear(recording: Recording): Promise<string> {
    if (typeof recording === 'string') return recording;
    const all = new Int16Array(recording.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of recording) { all.set(p, at); at += p.length; }
    return this.use('hear', m => m.hear(all.slice()), 'hear', all.length / RATE); // a copy: the model's worker takes what it gets, and a second try needs it again
  }
  /** The task's chooser, made from its examples the first time, and the vectors of some more texts. */
  private async learn(task: Task, texts: string[]): Promise<[Chooser, Vectors]> {
    const examples = this.examples.tasks[task.id], old = this.choosers.get(task.id);
    if (!examples) throw new Error(`There are no examples for “${task.id}”.`);
    const vectors = await this.read([...texts, ...(old ? [] : textsOf(examples))], old ? 'match' : 'learn'), chooser = old ?? new Chooser(task, examples, vectors);
    this.choosers.set(task.id, chooser);
    return [chooser, vectors];
  }
  /** Works with a model, after loading it if it is not in memory. When the engine fails, the same work is tried again in the next simpler mode. */
  private async use<T>(role: Role, work: (model: Model) => Promise<T>, step?: Step, seconds?: number): Promise<T> {
    const { round } = this, { onNews = () => {} } = this.setup;
    for (;;) {
      const { mode } = this;
      try {
        const done = await this.attempt(role, work, step);
        onNews({ is: 'works', mode });
        return done;
      } catch (e) {
        if (!(e instanceof ModelFailed) || round !== this.round) throw e;
        const next = e.final ? null : simpler(mode);
        onNews({ is: 'failed', error: e, ...(seconds && { seconds }), next });
        await this.pool.stopAll(); // also when there is no next one: a broken engine must not be used again
        if (!next || round !== this.round) throw e;
        this.mode = next;
      }
    }
  }
  private async attempt<T>(role: Role, work: (model: Model) => Promise<T>, step?: Step): Promise<T> {
    const { speech = 'moonshine-base', onStep = () => {}, onNews = () => {} } = this.setup, { together, threads } = this.mode, roles: Role[] = together ? ['hear', 'match'] : [role], id = roles.join(), { round } = this;
    const total = sizeOf('match', speech) + sizeOf('hear', speech), before = id === 'hear' ? sizeOf('match', speech) : 0;
    let loading = false;
    try {
      const model = await this.pool.request(id, [() => { loading = true; onStep('load', roles); onNews({ is: 'start', mode: this.mode, roles }); return this.start(roles, speech, done => { if (done !== 'starting') this.progress((before + done) / total); }, threads); }]);
      if (loading) { loading = false; onStep(null, roles, (await model.ready)?.downloaded); }
    } finally { if (loading) onStep(null, []); }
    if (!step) return this.pool.use(id, work);
    onStep(step, roles);
    try { return await this.pool.use(id, work); } finally { onStep(null, round === this.round ? roles : []); }
  }
  private async read(texts: string[], step: Step = 'match'): Promise<Vectors> {
    const wanted = [...new Set(texts)];
    const found = await this.use('match', m => m.vectors(wanted), step), known = new Map(wanted.map((t, i) => [t, found[i]!]));
    return text => known.get(text)!;
  }
  /** One piece of work at a time, so that getting one model ready never stops the other while it is needed. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const { round } = this, p = this.work.then(() => { if (round !== this.round) throw new Stopped(); return work(); });
    this.work = p.catch(() => {});
    return p;
  }
}
