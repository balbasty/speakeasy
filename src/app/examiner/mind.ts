import type { FixedAnswer, Listening, QuestionAnswer, TurnAnswer, Without } from '../../examiner/turns.ts';
import { EXAMINER_ANSWERS } from '../../config.ts';
import { fillLines } from '../lib/fill.ts';
import type { Exam, ExamId, Line, Phase, Question, Task } from '../lib/types.ts';
import { Mark, setAnswers } from './answers.ts';
import { afterAnswer, afterTurn, goesOn, type Does } from './decide.ts';

/** The exams whose Interactive part has examples of what learners ask. In the others the learner taps what a turn was about. */
const COMPARED: readonly ExamId[] = ['gese-7'];
/** The parts in which the app listens to the words. */
export const listensIn = (exam: Exam, phase: Phase | undefined): boolean => phase === 'conversation' || (phase === 'interactive' && COMPARED.includes(exam.id));
/** `heard`: the words as the app understood them, for the review of a practice, and only there. `why`: what to tell the learner if the app could not listen now. */
export interface Thought { does: Does; heard: string; why?: 'busy' | 'gone' }
/** What it needs of the player. */
interface Sounds { have(ids: readonly string[]): Promise<readonly string[]> }

/**
 * The examiner that answers, for one part of the exam. It is there at once, and gets its models ready while the examiner speaks. It never fails and nobody waits
 * for it longer than the limits say: without an answer, the part goes on as if the learner had chosen “hears when you stop”.
 */
export class Mind {
  private own: Listening | null = null;
  private gone = false;
  private over = false;
  private away = false;
  private again = 0;
  private worked = false;
  /** The first half of a turn that goes on after “Mm-hm”. */
  private held: readonly Blob[] = [];
  private readonly mark = new Mark();
  private here: ReadonlySet<string> = new Set();
  private task: Task | undefined;
  constructor(private readonly exam: Exam, private readonly phase: Phase, sounds: Sounds, task?: Task) {
    this.task = task;
    const lines = fillLines(exam.fill).map(l => l.id);
    if (lines.length) void sounds.have(lines).then(ids => { this.here = new Set(ids); });
    this.note([], []);
    if (EXAMINER_ANSWERS) void import('./brain.ts').then(b => { this.soundOf = b.soundOf; return b.start(exam.id, phase === 'interactive', this.mark); }).then(l => { if (this.over) return l?.end(); this.own = l; this.gone = !l; if (!this.away) l?.begin(this.task); }, () => { this.gone = true; /* no connection, after an update */ });
  }
  private soundOf: ((wavs: readonly Blob[]) => Promise<readonly Int16Array<ArrayBuffer>[] | string>) | null = null;
  /** After a break. */
  begin(): void { this.away = false; this.own?.begin(this.task); }
  /** Gives the memory back during a break. */
  rest(): void { this.away = true; this.own?.rest(); }
  /** The part is over. `finished`: it was a practice, and the learner came to its end. */
  end(finished = false): void {
    if (this.over) return;
    this.over = true; this.own?.end(); this.mark.clear(); this.own = null;
    if (finished && this.worked) setAnswers({ tried: true, stops: 0 });
  }
  /** What is counted if the browser closes the page: what the part was about, and how long each turn was. */
  note(about: readonly string[], secs: readonly number[]): void { this.mark.note({ exam: this.exam.id, phase: this.phase, about: about.slice(0, 40), secs: secs.slice(0, 500), at: Date.now() }); }

  turn(task: Task, wavs: readonly Blob[], said: readonly string[]): Promise<Thought> { this.task = task; return this.think(wavs, (l, sound) => l.turn(task, sound, said), a => afterTurn(task, a as TurnAnswer | FixedAnswer, this.now(said))); }
  answer(question: Question, wavs: readonly Blob[], left: readonly Line[], said: readonly string[]): Promise<Thought> { return this.think(wavs, (l, sound) => l.answer(question, sound, left), a => afterAnswer(a as QuestionAnswer | FixedAnswer, this.now(said))); }
  private now(said: readonly string[]) { return { again: this.again, fill: this.exam.fill ?? null, here: (id: string) => this.here.has(id), said }; }
  private async think(wavs: readonly Blob[], ask: (l: Listening, sound: readonly Int16Array<ArrayBuffer>[] | string) => Promise<TurnAnswer | QuestionAnswer | FixedAnswer>, then: (a: TurnAnswer | QuestionAnswer | FixedAnswer) => Does): Promise<Thought> {
    const { own, held } = this, all = [...held, ...wavs]; this.held = [];
    if (!own || !this.soundOf || !wavs.length) return { does: { is: 'tap' }, heard: '', ...(this.gone && { why: 'gone' }) };
    try {
      const a = await ask(own, await this.soundOf(all)), more = held.length ? null : goesOn(a, this.phase, this.now([])), does = more ?? then(a), without: Without | undefined = a.kind === 'fixed' ? undefined : a.without;
      if (!without) this.worked = true;
      if (more) this.held = wavs;
      if (does.is === 'repeat' || (does.is === 'say' && does.again)) this.again++;
      return { does, heard: a.kind === 'fixed' ? '' : a.heard, ...(without === 'busy' && { why: 'busy' }) };
    } catch { return { does: { is: 'tap' }, heard: '' }; }
  }
}
