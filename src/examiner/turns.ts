/**
 * The examiner that listens, for one part of the exam. The page gives it a recording and gets back the id of one of our own lines, or none. Whatever was said into the
 * microphone and whatever the models make of it, nothing else can come out as an answer. It never fails, and never keeps anybody waiting: see `limits.ts`.
 */
import { Busy } from '../check/alone.ts';
import type { Chance } from '../app/lib/talk.ts';
import type { Line, Question, Task } from '../app/lib/types.ts';
import { clean } from '../safety/clean.ts';
import { FIXED } from '../safety/spoken.ts';
import type { Fixed } from '../safety/spoken.ts';
import { isPhoneOrTablet } from '../pool.ts';
import { Understanding } from '../understand/engine.ts';
import type { ExampleFile, Models } from '../understand/engine.ts';
import type { Recording } from '../understand/examiner.ts';
import { asksAgain, asksBack } from '../understand/text.ts';
import { FAILURES, LEARN, MOST_LETTERS, PATIENCE, SPEECH } from './limits.ts';

export type { Fixed } from '../safety/spoken.ts';
/** The words have a fixed answer from our code, whatever the exam. They are not looked at any further then, and not kept. A kind of its own, without the fields of the others, so that no page can overlook it. */
export interface FixedAnswer { kind: 'fixed'; fixed: Fixed }
/** Why there is no answer from the models. `wait`: they are not ready yet. `busy`: another tab or “Check it” has a model. `off`: they failed too often in this part, or they cannot choose anything in this task. */
export type Without = 'wait' | 'busy' | 'off' | 'late' | 'failed';
interface Heard { /** Plain words, for the review of a practice. Never to be saved. Empty if nobody knows them. */ heard: string; without?: Without }
/** `say`: the id of the task's situation or of one of its lines. Null: the models chose none, and the page goes on without them. */
export interface TurnAnswer extends Heard { say: string | null; kind: 'reply' | 'general' | 'unsure' | 'again' | 'nothing' }
/** `next`: the ids of the follow-ups left, the best one first. `back`: the learner asked the question back. */
export interface QuestionAnswer extends Heard { kind: 'answer'; again: boolean; back: boolean; next: string[] }

/** `careful`: only the model that writes down the words is in memory. Then our rules find a request to say something again and a question asked back, and nothing else is chosen. */
export interface Options { patience?: number; random?: Chance; careful?: boolean }
export class Listening {
  private readonly own: Understanding;
  private readonly patience: number;
  private readonly careful: boolean;
  private state: 'off' | 'starting' | 'ready' = 'off';
  private failures = 0;
  private busy = false;
  /** The start, or a task that is being learnt. */
  private going: Promise<void> | null = null;
  private readonly learnt = new Set<string>();
  private over = false;
  /** Goes up whenever the models are stopped, so that what comes later from before is dropped. */
  private round = 0;
  private task: Task | undefined;

  constructor(models: Models, private readonly examples: ExampleFile, { patience = isPhoneOrTablet(navigator) ? PATIENCE.phone : PATIENCE.computer, random, careful = false }: Options = {}) {
    this.own = new Understanding(models, examples, { speech: SPEECH, together: !careful, threads: 1, ...(random && { random }) });
    this.patience = patience; this.careful = careful;
    addEventListener('pagehide', this.rest); document.addEventListener('visibilitychange', this.hidden);
  }
  private hidden = () => { if (document.hidden) this.rest(); };

  /** Gets the models ready while the examiner speaks, and learns the examples of the task. Nobody waits for it. */
  begin(task: Task | undefined = this.task): void {
    this.task = task;
    if (this.over || this.failures >= FAILURES || document.hidden || this.going) return;
    if (this.state === 'ready' && !this.unknown()) return;
    this.busy = false;
    this.going = this.work(this.round);
  }
  private async work(round: number): Promise<void> {
    const now = () => round === this.round;
    try {
      if (this.state === 'off') { this.state = 'starting'; await this.own.prepare(undefined, this.careful ? 'hear' : undefined); }
      // A first turn that nobody sees: the examples of a task are learnt with it. The task may change meanwhile.
      for (let t; now() && (t = this.unknown());) { await this.own.turn(t, 'Hello.', { said: [] }); if (now()) this.learnt.add(t.id); }
      if (now()) { this.state = 'ready'; this.going = null; }
    } catch (e) { if (now()) this.failed(e); }
  }
  /** Whether the meaning of a turn can be compared in this task. Without examples, only the rules work in it. */
  private knows(t: Task): boolean { return !this.careful && !!this.examples.tasks[t.id]; }
  /** The task, if its examples are still to be learnt. */
  private unknown(): Task | null { const { task } = this; return task && this.knows(task) && !this.learnt.has(task.id) ? task : null; }
  /** Stops the models at once and gives their memory back. A later turn starts them again. */
  rest = (): void => { this.round++; this.state = 'off'; this.going = null; this.learnt.clear(); void this.own.stop().catch(() => {}); };
  /** The end of the part. */
  end(): void { this.over = true; removeEventListener('pagehide', this.rest); document.removeEventListener('visibilitychange', this.hidden); this.rest(); }

  /** `said`: the ids of the lines the examiner has said. */
  async turn(task: Task, recording: Recording, said: readonly string[]): Promise<TurnAnswer | FixedAnswer> {
    if (this.state === 'ready') this.begin(task);
    const lines = new Set([task.prompt, ...task.replies.map(r => r.line), ...task.other].map(l => l.id));
    return this.attempt<TurnAnswer>(recording, { heard: '', say: null, kind: 'nothing' }, async heard => {
      if (!this.knows(task)) return asksAgain(heard) ? { heard, kind: 'again', say: task.prompt.id } : { heard, kind: 'unsure', say: null, without: 'off' }; // nothing can be chosen here, so the learner taps
      const { understood: { kind }, say } = await this.own.turn(task, heard, { said }), id = say && 'line' in say ? say.line.id : null;
      return { heard, kind, say: id !== null && lines.has(id) ? id : null };
    });
  }
  async answer(question: Question, recording: Recording, left: readonly Line[]): Promise<QuestionAnswer | FixedAnswer> {
    const usual = left.map(l => l.id);
    return this.attempt<QuestionAnswer>(recording, { kind: 'answer', heard: '', again: false, back: false, next: usual }, async heard => {
      if (this.careful) { const again = asksAgain(heard); return { kind: 'answer', heard, again, back: !again && asksBack(heard), next: usual }; }
      const { again, askedBack, next } = await this.own.answer(question, heard, left), ids = next.map(l => l.id);
      return { kind: 'answer', heard, again, back: askedBack, next: ids.length === usual.length && usual.every(id => ids.includes(id)) ? ids : usual };
    });
  }

  /** Writes down what was said, looks for what has a fixed answer, and only then lets the models choose. */
  private async attempt<T extends Heard>(recording: Recording, otherwise: T, choose: (heard: string) => Promise<T>): Promise<T | FixedAnswer> {
    const { round } = this;
    let clock: ReturnType<typeof setTimeout> | undefined, late = false, known = '';
    // What is still being learnt goes first. That is no fault of the turn, so its own time starts afterwards.
    if (this.state === 'ready' && this.going) { await Promise.race([this.going, new Promise(r => { clock = setTimeout(r, LEARN); })]); clearTimeout(clock); }
    if (this.state !== 'ready' || this.going) { const without = this.busy ? 'busy' : this.failures >= FAILURES ? 'off' : 'wait'; this.begin(); return { ...otherwise, without }; }
    if (round !== this.round) return { ...otherwise, without: 'wait' };
    try {
      const work = async (): Promise<T | FixedAnswer> => {
        const heard = clean(await this.own.write(recording), MOST_LETTERS), fixed = (Object.keys(FIXED) as Fixed[]).find(k => FIXED[k](heard));
        if (fixed) return { kind: 'fixed', fixed }; // before anything can go wrong with the choice, or take too long
        known = heard;
        return choose(heard);
      };
      return await Promise.race([work(), new Promise<never>((_, no) => { clock = setTimeout(() => { late = true; no(new Error('The models took too long.')); }, this.patience); })]);
    } catch (e) {
      if (round !== this.round) return { ...otherwise, heard: known, without: 'wait' }; // stopped meanwhile, because the page was hidden or left
      this.failed(e);
      return { ...otherwise, heard: known, without: late ? 'late' : 'failed' };
    } finally { clearTimeout(clock); }
  }
  private failed(e: unknown): void { if (e instanceof Busy) this.busy = true; else this.failures++; this.rest(); }
}
