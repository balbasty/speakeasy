/**
 * The examiner that listens, for one part of the exam. The page gives it a recording and gets back the id of one of our own lines, or none. Whatever was said into the
 * microphone and whatever the models make of it, nothing else can come out as an answer. It never fails, and never keeps anybody waiting: see `limits.ts`.
 */
import { Busy } from '../check/alone.ts';
import type { Chance } from '../app/lib/talk.ts';
import type { Line, Question, Task } from '../app/lib/types.ts';
import { clean } from '../safety/clean.ts';
import { distress, insult, sexual, threat } from '../safety/safety.ts';
import { Understanding } from '../understand/engine.ts';
import type { ExampleFile, Models } from '../understand/engine.ts';
import type { Recording } from '../understand/examiner.ts';
import type { Speech } from '../understand/models.ts';
import { asksAgain, sentences } from '../understand/text.ts';
import { FAILURES, MOST_LETTERS, PATIENCE } from './limits.ts';

/** What has a fixed answer from our code, whatever the exam. The words are not looked at any further then, and not kept. */
export const FIXED = { distress, threat, sexual, insult } as const;
export type Fixed = keyof typeof FIXED;
/** Why there is no answer from the models. `wait`: they are not ready yet. `busy`: another tab or “Check it” has a model. `off`: they failed too often in this part. */
export type Without = 'wait' | 'busy' | 'off' | 'late' | 'failed';
interface Heard { /** Plain words, for the review of a practice. Never to be saved. */ heard: string; fixed?: Fixed; without?: Without }
/** `say`: the id of the task's situation or of one of its lines. Null: the models chose none, and the page goes on without them. */
export interface TurnAnswer extends Heard { say: string | null; kind: 'reply' | 'general' | 'unsure' | 'again' | 'nothing' }
/** `next`: the ids of the follow-ups left, the best one first. `back`: the learner asked the question back. */
export interface QuestionAnswer extends Heard { again: boolean; back: boolean; next: string[] }

export interface Options { speech: Speech; patience?: number; random?: Chance }
export class Listening {
  private readonly own: Understanding;
  private readonly patience: number;
  private state: 'off' | 'starting' | 'ready' = 'off';
  private failures = 0;
  private busy = false;
  private over = false;
  /** Goes up whenever the models are stopped, so that what comes later from before is dropped. */
  private round = 0;
  private task: Task | undefined;

  constructor(models: Models, private readonly examples: ExampleFile, { speech, patience = speech === 'moonshine-tiny' ? PATIENCE.small : PATIENCE.large, random }: Options) {
    this.own = new Understanding(models, examples, { speech, together: true, threads: 1, ...(random && { random }) });
    this.patience = patience;
    addEventListener('pagehide', this.rest); document.addEventListener('visibilitychange', this.hidden);
  }
  private hidden = () => { if (document.hidden) this.rest(); };

  /** Gets the models ready while the examiner speaks, and learns the examples of the task. Nobody waits for it. */
  begin(task: Task | undefined = this.task): void {
    this.task = task;
    if (this.over || this.busy || this.failures >= FAILURES || document.hidden) return;
    if (this.state === 'starting') return;
    const { round } = this, now = () => round === this.round;
    if (this.state === 'off') { this.state = 'starting'; void this.own.prepare().then(() => this.learn()).then(() => { if (now()) this.state = 'ready'; }, e => { if (now()) this.failed(e); }); }
    else void this.learn().catch(e => { if (now()) this.failed(e); });
  }
  /** A first turn that nobody sees: the examples of a task are learnt with it. Without examples, only the rules work in that task. */
  private async learn(): Promise<void> { if (this.task && this.examples.tasks[this.task.id]) await this.own.turn(this.task, 'Hello.', { said: [] }); }
  /** Stops the models at once and gives their memory back. A later turn starts them again. */
  rest = (): void => { this.round++; this.state = 'off'; void this.own.stop().catch(() => {}); };
  /** The end of the part. */
  end(): void { this.over = true; removeEventListener('pagehide', this.rest); document.removeEventListener('visibilitychange', this.hidden); this.rest(); }

  /** `said`: the ids of the lines the examiner has said. */
  async turn(task: Task, recording: Recording, said: readonly string[]): Promise<TurnAnswer> {
    const lines = new Set([task.prompt, ...task.replies.map(r => r.line), ...task.other].map(l => l.id));
    return this.attempt(recording, { heard: '', say: null, kind: 'nothing' }, async heard => {
      if (!this.examples.tasks[task.id]) return asksAgain(heard) ? { heard, kind: 'again', say: task.prompt.id } : { heard, kind: sentences(heard).length ? 'unsure' : 'nothing', say: null };
      const { understood: { kind }, say } = await this.own.turn(task, heard, { said }), id = say && 'line' in say ? say.line.id : null;
      return { heard, kind, say: id !== null && lines.has(id) ? id : null };
    });
  }
  async answer(question: Question, recording: Recording, left: readonly Line[]): Promise<QuestionAnswer> {
    const usual = left.map(l => l.id);
    return this.attempt(recording, { heard: '', again: false, back: false, next: usual }, async heard => {
      const { again, askedBack, next } = await this.own.answer(question, heard, left), ids = next.map(l => l.id);
      return { heard, again, back: askedBack, next: ids.length === usual.length && usual.every(id => ids.includes(id)) ? ids : usual };
    });
  }

  /** Writes down what was said, looks for what has a fixed answer, and only then lets the models choose. */
  private async attempt<T extends Heard>(recording: Recording, otherwise: T, choose: (heard: string) => Promise<T>): Promise<T> {
    if (this.state !== 'ready') { this.begin(); return { ...otherwise, without: this.busy ? 'busy' : this.failures >= FAILURES ? 'off' : 'wait' }; }
    const { round } = this;
    let clock: ReturnType<typeof setTimeout> | undefined, late = false;
    try {
      const work = async (): Promise<T> => {
        const heard = clean(await this.own.write(recording), MOST_LETTERS), fixed = (Object.keys(FIXED) as Fixed[]).find(k => FIXED[k](heard));
        return fixed ? { ...otherwise, fixed } : choose(heard);
      };
      return await Promise.race([work(), new Promise<never>((_, no) => { clock = setTimeout(() => { late = true; no(new Error('The models took too long.')); }, this.patience); })]);
    } catch (e) {
      if (round !== this.round) return { ...otherwise, without: 'wait' }; // stopped meanwhile, because the page was hidden or left
      this.failed(e);
      return { ...otherwise, without: late ? 'late' : 'failed' };
    } finally { clearTimeout(clock); }
  }
  private failed(e: unknown): void { if (e instanceof Busy) this.busy = true; else this.failures++; this.rest(); }
}
