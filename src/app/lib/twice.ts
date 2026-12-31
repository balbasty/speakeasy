import type { Course, Cue, Thing } from './listen.ts';
import { inSet } from './listen.ts';
import { TWICE, type Exam, type StretchPlan, type TwicePart } from './types.ts';

/** The course of a listening made of stretches where everything is heard twice, with a tone before each time: docs/CONTENT.md. listen.ts runs it like the others. */

const say = (part: TwicePart, of: number, ...ids: string[]): Cue => ({ part, of, is: 'say', ids });
const wait = (part: TwicePart, of: number, secs: number, why: 'pause' | 'read' | 'between' | 'check'): Cue => ({ part, of, is: 'wait', ms: secs * 1000, why });
/** The tone and the recording, a pause, and both again. */
const both = (exam: Exam, plan: StretchPlan, { phase, item }: Thing, of: number): Cue[] => {
  const part = phase as TwicePart, once = (time: 1 | 2): Cue[] => [say(part, of, exam.beep!.id), { part, of, is: 'hear', id: item.recording.id, time }];
  return [...once(1), wait(part, of, plan.pauses.between[TWICE.indexOf(part)]!, 'between'), ...once(2)];
};
/** What is said about a stretch, and its time to read. */
const intro = (part: TwicePart, of: number, { context, look }: { context?: { id: string }; look?: number }): Cue[] => [...(context ? [say(part, of, context.id)] : []), ...(look ? [wait(part, of, look, 'read')] : [])];
/** The exam: the three parts of one set. All ten questions of the short recordings are read before the first of them. */
export function twiceOf(exam: Exam, plan: StretchPlan, set: string): Course {
  const { pauses: p, lines } = plan, things = inSet(exam, set), cues: Cue[] = [say(TWICE[0], -1, ...lines.opening.map(l => l.id)), wait(TWICE[0], -1, p.start, 'pause')];
  TWICE.forEach((part, k) => {
    if (part === 'clips') cues.push(say(part, -1, lines.clips.id), wait(part, -1, p.read, 'read'));
    const own = things.flatMap((t, of) => (t.phase === part ? [{ t, of }] : []));
    own.forEach(({ t, of }, i) => cues.push(...intro(part, of, t.item), ...both(exam, plan, t, of), i < own.length - 1 ? wait(part, of, p.after[k]!, 'pause') : wait(part, -1, p.check[k]!, 'check')));
    cues.push(say(part, -1, lines.ends[k]!.id));
  });
  return { solo: false, plays: 2, things, cues: [...cues, say(TWICE[2], -1, lines.over.id)] };
}
/** An exercise: one thing after the other, each marked before the next one. The first short recording comes after the words that lead to all of them: a phone lets a page make sounds only after one that a tap has started. */
export function practiceTwice(exam: Exam, plan: StretchPlan, things: readonly Thing[]): Course {
  return { solo: true, plays: 2, things, cues: things.flatMap((t, of): Cue[] => {
    const part = t.phase as TwicePart, first: Cue[] = part !== 'clips' ? intro(part, of, t.item) : [...(things[of - 1]?.phase === part ? [] : [{ ...say(part, of, plan.lines.clips.id), title: true } as Cue]), wait(part, of, plan.pauses.own, 'read')];
    return [...first, ...both(exam, plan, t, of), { part, of, is: 'answer' }];
  }) };
}
