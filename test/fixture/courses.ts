import { createHash } from 'node:crypto';
import { answer, aloud, begin, heard, opening, planOf, planOne, partOf, sounds, speaking, spoken, tick, type Mock, type Plan } from '../../src/app/lib/mock.ts';
import { AGREED, isScripted, scriptOf } from '../../src/app/lib/script.ts';
import { phasesOf, type Exam } from '../../src/app/lib/types.ts';

const none = () => 0, print = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const plain = (p: Plan) => [p.start.map(l => l.id), p.end.map(l => l.id), p.parts.map(x => [x.phase, x.limit, x.number, x.opening.map(l => l.id), x.script?.ids, x.script?.moves.map(m => [m.lines.map(l => l.id), m.about, m.then, m.secs, m.most, m.must])])];
/** What the examiner says, when, and how long each part takes, with a learner who always does the same. */
function played(plan: Plan, seed: number) {
  const r = chance(seed), seen: unknown[] = []; let t = 1_000_000, n = 0, m: Mock = begin(plan, t, r);
  const wait = (ms: number) => { for (const till = t + ms; t < till;) { t = Math.min(till, t + 250); m = tick(m, t, r); } };
  while (m.step !== 'over' && n++ < 400) {
    if (m.step === 'examiner') { seen.push([m.at, m.says.lines.map(l => l.id)]); const { says } = m; says.lines.forEach((l, i) => { m = sounds(m, i, t); wait(1000 + l.text.length * 65); }); if (m.says === says) m = heard(m, t, r); }
    else if (m.step === 'wait') wait(1000);
    else if (m.step === 'ready') { m = opening(m, t); m = speaking(m, t += 1000); wait(4000 + (n * 3700) % 22_000); m = spoken(m, aloud(m, t), t, r); }
    else { const p = partOf(m)!, options = p.script?.plan?.options; m = answer(m, options ? { about: [options[n % options.length]!.name, null, AGREED][n % 3]! } : n % 2 ? 'next' : 'back', t, r); }
  }
  return [seen, m.runs.map(x => x.used)];
}
/** Prints of an exam's course: the scripts of its full mock exam, those of each exercise, and both played. They change with the content, and with nothing else. */
export function courseOf(e: Exam): string[] {
  const seeds = Array.from({ length: 15 }, (_, i) => i), whole = seeds.map(i => planOf(e, none, chance(i), ['a', 'b', 'c', 'd', 'e'])), single = phasesOf(e).filter(isScripted).flatMap(p => seeds.map(i => planOne(e, scriptOf(e, p, none, chance(i))!)));
  return [whole.map(plain), single.map(plain), whole.map(played), single.map(played)].map(print);
}
