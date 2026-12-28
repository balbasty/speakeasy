import type { FixedAnswer, QuestionAnswer, TurnAnswer } from '../../examiner/turns.ts';
import { unfinished } from '../../understand/text.ts';
import type { Mock } from '../lib/mock.ts';
import { freshLine, type Chance } from '../lib/talk.ts';
import { linesFor } from '../lib/fill.ts';
import type { Fill, Line, Phase, Task } from '../lib/types.ts';

/**
 * What the examiner does after a turn that the app has listened to. `say`: one line, and then it is the learner's turn. With `more`, only to let the learner finish the sentence. `repeat`: the last question again. `on`: the conversation
 * goes on, with these follow-ups in this order, after `first` if there is one; with `back`, the learner's own question is answered. `tap`: as if nothing had been
 * heard: tiles in the Interactive part, the next question in a conversation. `help`: the exam stops, and help is shown.
 */
export type Does =
  | { is: 'say'; line: Line; about?: string; again?: boolean; more?: boolean }
  | { is: 'repeat' } | { is: 'on'; order: readonly string[]; back: boolean; first?: Line } | { is: 'tap' } | { is: 'help'; why: 'distress' | 'threat' };
/** So often in one part does the examiner ask to hear something again. */
export const MOST_AGAIN = 2;
/** `again`: how often that has happened. `here`: whether the sound of a line is here. */
export interface Now { again: number; fill: Fill | null; here: (id: string) => boolean; said: readonly string[]; random?: Chance }

const kindly = (fill: Fill | null, kind: 'sexual' | 'insult', here: Now['here']): Line | null => { const l = fill?.[kind]; return l && here(l.id) ? l : null; };
const sorry = (lines: readonly Line[], { again, here }: Now): Line | null => { const l = again < MOST_AGAIN ? lines[again] : undefined; return l && here(l.id) ? l : null; };

/** A turn of the Interactive part. Whatever the models chose, only a line of this task can come out. */
export function afterTurn(task: Task, a: TurnAnswer | FixedAnswer, now: Now): Does {
  if (a.kind === 'fixed') { if (a.fixed === 'distress' || a.fixed === 'threat') return { is: 'help', why: a.fixed }; const line = kindly(now.fill, a.fixed, now.here); return line ? { is: 'say', line } : { is: 'tap' }; }
  if (a.without) return { is: 'tap' };
  if (a.kind === 'again') return now.again < MOST_AGAIN ? { is: 'say', line: task.prompt, again: true } : { is: 'tap' };
  const reply = task.replies.find(r => r.line.id === a.say), line = reply?.line ?? task.other.find(l => l.id === a.say);
  if (line) return { is: 'say', line, ...(reply && { about: reply.about }) };
  const lines = linesFor(now.fill?.again, 'interactive'), ask = sorry(lines, now);
  if (ask) return { is: 'say', line: ask, again: true };
  // Where the examiner can say that something was not clear, it does not stop for tiles later either.
  const other = lines.some(l => now.here(l.id)) ? freshLine(task.other, now.said, now.random) : null;
  return other ? { is: 'say', line: other } : { is: 'tap' };
}
/** An answer in a conversation. */
export function afterAnswer(a: QuestionAnswer | FixedAnswer, now: Now): Does {
  if (a.kind === 'fixed') { if (a.fixed === 'distress' || a.fixed === 'threat') return { is: 'help', why: a.fixed }; const first = kindly(now.fill, a.fixed, now.here); return first ? { is: 'on', order: [], back: false, first } : { is: 'tap' }; }
  if (a.without) return { is: 'tap' };
  if (a.again) return now.again < MOST_AGAIN ? { is: 'repeat' } : { is: 'tap' };
  const ask = a.heard ? null : sorry(linesFor(now.fill?.again, 'conversation'), now);
  return ask ? { is: 'say', line: ask, again: true } : { is: 'on', order: a.next, back: a.back };
}
/** The learner stopped in the middle of a sentence. At most once in a turn, which then goes on. */
export function goesOn(a: TurnAnswer | QuestionAnswer | FixedAnswer, phase: Phase, now: Now): Does | null {
  if (a.kind === 'fixed' || a.without || a.kind === 'again' || (a.kind === 'answer' && a.again) || !unfinished(a.heard)) return null;
  const lines = linesFor(now.fill?.goOn, phase).filter(l => now.here(l.id)), line = lines[Math.floor((now.random ?? Math.random)() * lines.length)];
  return line ? { is: 'say', line, more: true } : null;
}
/** Whether “That is not what I asked” still makes sense: from the examiner's answer until the learner has said the next thing, and never beyond the end of the part. */
export const mayDoubt = (was: Mock | null, next: Mock): boolean => next.at === was?.at && ['examiner', 'ready', 'opening', 'speaking'].includes(next.step);
/** The same lines, the named ones first. A name that is not among them is nothing. */
export const inOrder = (lines: readonly Line[], order: readonly string[]): Line[] => { const at = (l: Line) => { const i = order.indexOf(l.id); return i < 0 ? order.length : i; }; return [...lines].sort((a, b) => at(a) - at(b)); };
