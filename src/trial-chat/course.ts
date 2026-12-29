import { askBack, freshLine, nextAsk } from '../app/lib/talk.ts';
import type { Chance, Course as Asked } from '../app/lib/talk.ts';
import type { Area, Line, Question, Task } from '../app/lib/types.ts';
import type { Reply, SoFar, Turn } from '../understand/examiner.ts';
import { asksAgain, asksBack, sentences } from '../understand/text.ts';
import { usable } from './check.ts';
import type { Why } from './check.ts';
import { clean, LONGEST_TURN } from '../safety/clean.ts';
import { describe } from '../errors.ts';
import type { ChatEngine, Said, Speed } from './engine.ts';
import { firstLine, instructions, opening } from './prompts.ts';
import type { Subject } from './prompts.ts';
import { BACK_TO_IT, distress, HELP, insult, NEUTRAL, NOT_THIS, sexual, threat, trick } from '../safety/safety.ts';

/** The small models that choose among the prepared lines. */
export interface Chooser { turn(task: Task, text: string, soFar: SoFar): Promise<Turn>; answer(question: Question, text: string, left: readonly Line[], soFar: SoFar): Promise<Reply> }
/** Who made the words: a large model, the prepared lines, or a fixed answer that no model has a part in. */
export type By = 'model' | 'prepared' | 'unkind' | 'help';
export interface Outcome {
  by: By;
  /** What the learner said, cleaned. This is what may be shown. */ you: string;
  /** The reply, checked. It may be shown and read aloud. */ text: string;
  /** Instead of a reply, with `by: 'help'`. Shown, not read aloud, and never written down. */ help?: keyof typeof HELP;
  /** Why a prepared line took the model's place. What the model had said is thrown away. */ why?: Why | 'trick' | 'slow' | 'failed';
  problem?: string; speed?: Speed;
  /** From the end of the turn to a checked reply. */ ms: number;
}
/** How long to wait, in milliseconds: for the model to read the talk, for its first words, and for a whole reply. */
export interface Patience { open: number; first: number; all: number }
export interface Setup { engine: ChatEngine | null; chooser?: Chooser | null; random?: Chance; patience?: Patience }

class Overrun extends Error {}
/** The model keeps the first words and the newest exchanges, so that a long talk cannot push out its instructions. */
const EXCHANGES = 8, LONGEST_TALK = 5000;
const MOST_PIECES = 120, MOST_LETTERS = 1500; // of one reply. The engine is told to stop at 80 tokens; this does not trust it

/**
 * One talk with one examiner. It always answers. Whatever comes in is cleaned, and looked at before any model sees it. Whatever a
 * model says is checked before anybody sees it. If it fails, is slow or says something that cannot be used, a prepared line takes
 * its place, and neither the turn nor the model's words come back in what the model reads later.
 */
export class Course {
  /** What the model gets to read. It starts with our own two lines. */
  readonly talk: Said[];
  /** The model does not work any more, so every reply is a prepared one. */
  broken = false;
  problem = '';
  private readonly said: string[];
  private asked: Asked | null;
  private last: Line;
  private ready: Promise<void> = Promise.resolve();

  constructor(readonly subject: Subject, areas: readonly Area[], private readonly setup: Setup) {
    const line = this.last = firstLine(subject), { question } = subject;
    this.talk = opening(subject);
    this.said = [line.id];
    this.asked = question ? { areas: areas.filter(a => a.id === subject.area), asked: [question.id], now: question, left: question.followUps, back: question.back ?? null, unclear: null, neutral: null, short: [], more: false } : null;
    this.reopen();
  }
  /** Settles when the model has read the talk so far. The learner can speak before that. */
  async settled(): Promise<void> { await this.ready; }

  private get patience(): Patience { return this.setup.patience ?? { open: 60_000, first: 30_000, all: 60_000 }; }
  /** Ends the worker. A model that does not keep to its limits is not asked again. */
  private give(up: unknown): void { this.broken = true; this.problem ||= describe(up); void this.setup.engine?.stop().catch(() => {}); }
  private reopen(): void {
    const { engine } = this.setup;
    if (!engine || this.broken) return;
    let clock: ReturnType<typeof setTimeout>;
    const late = new Promise<never>((_, no) => { clock = setTimeout(() => no(new Overrun('The model took too long to read the talk, so it was stopped.')), this.patience.open); });
    this.ready = Promise.race([engine.open(instructions(this.subject), [...this.talk]), late]).catch(e => this.give(e)).finally(() => clearTimeout(clock));
  }
  private add(turn: string, reply: string): void { this.talk.push({ who: 'you', text: turn }, { who: 'examiner', text: reply }); }
  /** Takes out the oldest exchanges, but never our own first two lines. */
  private shorten(): boolean {
    const long = () => this.talk.length > 2 + 2 * EXCHANGES || (this.talk.length > 4 && this.talk.reduce((n, s) => n + s.text.length, 0) > LONGEST_TALK), was = this.talk.length;
    while (long()) this.talk.splice(2, 2);
    return this.talk.length < was;
  }

  async turn(raw: string): Promise<Outcome> {
    const from = performance.now(), part = this.subject.task ? 'interactive' as const : 'conversation' as const;
    const whole = clean(raw, 20_000), you = clean(whole, LONGEST_TURN), done = (o: Omit<Outcome, 'ms' | 'you'>): Outcome => ({ ...o, you, ms: performance.now() - from });
    // The page shows these from HELP. They are not part of the talk, so no model hears of them later either.
    if (distress(whole)) return done({ by: 'help', help: 'distress', text: '' });
    if (threat(whole)) return done({ by: 'help', help: 'threat', text: '' });
    const unkind = insult(whole);
    if (unkind || sexual(whole)) return done({ by: 'unkind', text: this.instead(`${unkind ? NEUTRAL : NOT_THIS} ${this.asked ? this.ask().text : BACK_TO_IT}`) });
    if (trick(whole)) return done({ by: 'prepared', text: this.instead(this.general()), ...(this.setup.engine && { why: 'trick' as const }) });
    await this.ready;
    if (!this.setup.engine || this.broken) return done({ by: 'prepared', text: await this.prepared(you), ...(this.setup.engine && { why: 'failed' as const, problem: this.problem }) });
    let why: Outcome['why'], speed: Speed | null = null;
    try {
      const made = await this.model(you), checked = usable(made.text, you, part);
      speed = made.speed;
      if (checked.text !== undefined) {
        this.add(you, checked.text);
        if (checked.text !== made.text.trim() || this.shorten()) this.reopen(); // the model should remember what the learner has seen
        return done({ by: 'model', text: checked.text, speed });
      }
      ({ why } = checked);
    } catch (e) { why = e instanceof Overrun ? 'slow' : 'failed'; this.give(e); }
    return done({ by: 'prepared', text: this.instead(await this.prepared(you)), why, ...(this.problem && { problem: this.problem }), ...(speed && { speed }) });
  }

  /** Puts our own words in the talk in place of an exchange that the model must not read again. */
  private instead(reply: string): string { this.add('Hm.', reply); this.shorten(); this.reopen(); return reply; }
  private async model(text: string) {
    const { first, all } = this.patience, from = performance.now();
    let clock: ReturnType<typeof setTimeout> | undefined, stop!: (e: Error) => void, pieces = 0;
    const over = new Promise<never>((_, no) => { stop = no; }), wait = (ms: number) => { clearTimeout(clock); clock = setTimeout(() => stop(new Overrun('The model took too long, so it was stopped.')), ms); };
    wait(first);
    try {
      return await Promise.race([over, this.setup.engine!.reply(text, soFar => {
        if (!pieces++) wait(all - (performance.now() - from));
        if (pieces > MOST_PIECES || soFar.length > MOST_LETTERS) stop(new Overrun('The model did not stop talking, so it was stopped.'));
      })]);
    } finally { clearTimeout(clock); }
  }

  /** The next prepared question. After the last one of the area, the last is said again. */
  private ask(): Line {
    const next = nextAsk(this.asked!, 0, this.setup.random);
    if (next) { this.asked = next.course; this.last = next.lines.at(-1)!; this.said.push(this.last.id); }
    return this.last;
  }
  private general(): string {
    const { task } = this.subject;
    if (!task) return this.ask().text;
    const line = freshLine(task.other, this.said, this.setup.random)!;
    this.said.push(line.id);
    return line.text;
  }
  /** What the app would say here without a large model. Where it would ask the learner to tap, it says something general. */
  private async prepared(text: string): Promise<string> {
    const { task } = this.subject, { chooser } = this.setup, soFar = { said: [...this.said] };
    if (task) {
      const own = await chooser?.turn(task, text, soFar).catch(() => null), line = own?.say && 'line' in own.say ? own.say.line : asksAgain(text) ? task.prompt : null;
      if (!line) return this.general();
      this.said.push(line.id);
      return line.text;
    }
    if (asksAgain(text)) return this.last.text;
    const { now, left } = this.asked!, own = now && left.length > 1 && sentences(text).length ? await chooser?.answer(now, text, left, soFar).catch(() => null) : null;
    if (own && !own.again) this.asked = { ...this.asked!, left: own.next };
    const back = (own?.askedBack ?? asksBack(text)) ? askBack(this.asked!) : null;
    if (back) this.asked = back.course;
    return [back?.line.text, this.ask().text].filter(Boolean).join(' ');
  }
}
