import type { Line, Question, Task } from '../app/lib/types.ts';
import { explain } from '../errors.ts';
import type { Share, Understood } from './choose.ts';

/** A recording as 16 kHz samples, in the parts the recorder gives. It is not kept. Text works too, for tests. */
export type Recording = readonly Int16Array<ArrayBuffer>[] | string;
/** What the examiner says next: a prepared line, which has a recording, or words a model has just made. Null: nothing was chosen. */
export type Say = { line: Line } | { text: string } | null;
/** The talk so far: the ids of the lines the examiner has said, and, for a model that makes its own replies, all the words. */
export interface SoFar { said: readonly string[]; talk?: readonly { who: 'you' | 'examiner'; text: string }[] }

/** One Interactive turn. When `say` is null the learner taps, and `understood` may hold guesses to show first. */
export interface Turn { heard: string; understood: Understood; say: Say; /** How well each prepared reply suits, best first, if the way measures it. */ shares?: Share[] }
/** One Conversation answer. When `say` is null the examiner goes on with `next`: the follow-ups left, the most suitable first. */
export interface Reply { heard: string; again: boolean; askedBack: boolean; next: Line[]; say: Say }

/** A way of choosing or making what the examiner says. The app only knows this, so another way can take the place of matching. */
export interface Examiner {
  /** Downloads what is missing and tries it. `onProgress` gets a share from 0 to 1. */
  prepare(onProgress?: (share: number) => void): Promise<void>;
  /** Gets ready early, for example while the examiner speaks. */
  warm(task?: Task): void;
  turn(task: Task, recording: Recording, soFar: SoFar): Promise<Turn>;
  answer(question: Question, recording: Recording, left: readonly Line[], soFar: SoFar): Promise<Reply>;
  /** Frees all memory. Later calls load again. */
  stop(): Promise<void>;
}

const LONGEST = 300;
/** Words from a model are plain text on one line and not long, or they are not used. */
const usable = (say: Say): Say => {
  if (!say || 'line' in say) return say;
  const text = say.text.replace(/\s+/g, ' ').trim();
  return /[a-z]/i.test(text) && text.length <= LONGEST && !/[<>{}[\]*_#|]/.test(text) ? { text } : null;
};
export type Safely<T> = T & { /** Something went wrong, so the app goes on as it does without a model. */ problem?: string };

/**
 * An examiner that never fails and never keeps the learner waiting for ever: with an error, a reply that cannot be used, or no
 * reply in time, the learner taps and the prepared lines go on in their usual order. Without a model it does this at once.
 */
export class SafeExaminer {
  private readonly own: Examiner | null;
  private readonly patience: number;
  constructor(own: Examiner | null, patience = 45_000) { this.own = own; this.patience = patience; }

  warm(task?: Task): void { try { this.own?.warm(task); } catch { /* the next turn will show it */ } }
  async stop(): Promise<void> { await this.own?.stop().catch(() => {}); }
  async turn(task: Task, recording: Recording, soFar: SoFar): Promise<Safely<Turn>> {
    const tap: Turn = { heard: '', understood: { kind: 'unsure', guesses: [] }, say: null };
    return this.attempt(tap, own => own.turn(task, recording, soFar));
  }
  async answer(question: Question, recording: Recording, left: readonly Line[], soFar: SoFar): Promise<Safely<Reply>> {
    const usual: Reply = { heard: '', again: false, askedBack: false, next: [...left], say: null };
    return this.attempt(usual, own => own.answer(question, recording, left, soFar));
  }
  private async attempt<T extends { say: Say }>(otherwise: T, work: (own: Examiner) => Promise<T>): Promise<Safely<T>> {
    const own = this.own;
    if (!own) return otherwise;
    let clock: ReturnType<typeof setTimeout> | undefined;
    try {
      const late = new Promise<never>((_, no) => { clock = setTimeout(() => { no(new Error('The model took too long.')); void this.stop(); }, this.patience); });
      const done = await Promise.race([work(own), late]);
      return { ...done, say: usable(done.say) };
    } catch (e) {
      return { ...otherwise, problem: explain(e) };
    } finally { clearTimeout(clock); }
  }
}

/** The ways offered in Settings. `tap` uses no model and always works. */
export const WAYS = ['tap', 'match'] as const;
export type Way = (typeof WAYS)[number];
/** Saved under its own key, not in the learner's progress: what suits a computer may be too much for a phone, so it is never exported or synced. */
export const WAY_KEY = 'speakeasy:examiner';
/** The way chosen on this device. Anything unknown, such as a way that a later version took out, means tapping. */
export function savedWay(disk: () => Pick<Storage, 'getItem'>): Way {
  try { const x = disk().getItem(WAY_KEY); return WAYS.find(w => w === x) ?? 'tap'; } catch { return 'tap'; }
}
/** Returns false when the device does not let the page save it. The choice then lasts until the page closes. */
export function saveWay(disk: () => Pick<Storage, 'setItem'>, way: Way): boolean {
  try { disk().setItem(WAY_KEY, way); return true; } catch { return false; }
}
