import type { Course, Cue, Thing } from './listen.ts';
import { heardScore } from './paper.ts';
import type { Exam, OncePlan, Stretch, ToHear } from './types.ts';

/** The course of a listening where everything is heard once, in the order of the official practice recording: docs/CONTENT.md. listen.ts runs it like the other one. */

/** How many answers a stretch wants. */
const asks = (x: ToHear) => heardScore(x, {})[1];
const isNarrated = (x: ToHear | undefined) => !!x?.context;
/** Seconds to look at the questions of the stretch `i` of a part, and of those that follow without a narrator. */
export function lookOf(plan: OncePlan, own: readonly Stretch[], i: number): number {
  const x = own[i]!, { each, least, whole } = plan.pauses, rest = own.slice(i + 1), end = rest.findIndex(isNarrated), n = [x, ...(end < 0 ? rest : rest.slice(0, end))].reduce((sum, y) => sum + asks(y), 0);
  return x.look ?? (n === own.reduce((sum, y) => sum + asks(y), 0) ? whole : Math.max(least, each * n));
}
/** The exam: the four parts of one set, and two minutes at the end. */
export function onceOf(exam: Exam, plan: OncePlan, set: string): Course {
  const { pauses: p, lines } = plan, chosen = plan.sets.find(s => s.id === set)!, things: Thing[] = [], cues: Cue[] = [];
  const first = plan.parts[0]!.phase, last = plan.parts.at(-1)!.phase, say = (part: typeof first, of: number, ...ids: string[]) => cues.push({ part, of, is: 'say', ids }), wait = (part: typeof first, of: number, secs: number, why: 'pause' | 'read' | 'check') => cues.push({ part, of, is: 'wait', ms: secs * 1000, why });
  say(first, -1, ...lines.opening.map(l => l.id)); wait(first, -1, p.start, 'pause');
  plan.parts.forEach(({ phase }, k) => {
    const own = chosen[phase].map(id => exam[phase]!.items.find(x => x.id === id)!);
    own.forEach((item, i) => {
      const of = things.push({ phase, item }) - 1;
      if (item.context) { say(phase, of, item.context.id); wait(phase, of, lookOf(plan, own, i), 'read'); if (item.go) { say(phase, of, item.go.id); wait(phase, of, p.gap, 'pause'); } } else wait(phase, of, p.rest, 'pause');
      cues.push({ part: phase, of, is: 'hear', id: item.recording.id, time: 1 });
    });
    say(phase, -1, lines.ends[k]!.id); wait(phase, -1, p.check[k]!, 'check');
  });
  say(last, -1, lines.final.id); wait(last, -1, p.final[0], 'check'); say(last, -1, lines.minute.id); wait(last, -1, p.final[1], 'check'); say(last, -1, lines.over.id);
  return { solo: false, plays: 1, things, cues };
}
/** An exercise: one stretch after the other, each marked before the next one. */
export function practiceOnce(plan: OncePlan, things: readonly Thing[]): Course {
  const { each, least } = plan.pauses;
  return { solo: true, plays: 1, things, cues: things.flatMap(({ phase: part, item }, of) => {
    const cues: Cue[] = [{ part, of, is: 'wait', ms: Math.max(least, each * asks(item)) * 1000, why: 'read' }, { part, of, is: 'hear', id: item.recording.id, time: 1 }, { part, of, is: 'answer' }];
    return item.context ? [{ part, of, is: 'say', ids: [item.context.id] }, ...cues] : cues;
  }) };
}
