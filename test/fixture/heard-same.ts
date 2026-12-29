import { createHash } from 'node:crypto';
import { courseOf, exerciseOf, inSet, mixOf, soundsIn, type Course } from '../../src/app/lib/listen.ts';
import { HEARD, heardLinesOf, type Exam } from '../../src/app/lib/types.ts';

export const print = (x: string | Uint8Array): string => createHash('sha256').update(x).digest('hex').slice(0, 16);
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
/** A course in short: what it holds, and each cue on a line of its own. Nothing of a cue is left out. */
const plain = (c: Course) => [String(c.solo), ...c.things.map(t => `${t.phase} ${t.item.id}`), ...c.cues.map(x => JSON.stringify(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))))].join('\n');
/** Prints of a listening that is heard twice: its mock exams, the exercise of each part, the mixes, and what there is to hear. */
export function printsOf(e: Exam): Record<string, string> {
  const sets = e.heard!.sets.map(s => s.id), mix = (seed: number, long: boolean) => { const r = chance(seed); return mixOf(e, id => id.length % 3, r, long); };
  return Object.fromEntries([
    ...sets.map(s => [`exam ${s}`, plain(courseOf(e, s))]), ...sets.map(s => [`sounds ${s}`, soundsIn(courseOf(e, s)).join('\n')]),
    ...sets.flatMap(s => HEARD.map(p => [`${p} of ${s}`, plain(exerciseOf(e, inSet(e, s, [p])))])),
    ...[false, true].map(long => [long ? 'longer mixes' : 'mixes', [1, 2, 3, 4, 5].map(n => plain(exerciseOf(e, mix(n, long)))).join('\n\n')]),
    ['lines', heardLinesOf(e).map(l => JSON.stringify(l)).join('\n')],
  ].map(([k, v]) => [k!, print(v!)]));
}
