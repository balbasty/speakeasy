import { elapsed, newClock, pause, run as goOn, type Clock } from '../lib/clock.ts';
import type { Practice } from '../lib/state.ts';
import { leastUsed, type Chance } from '../lib/talk.ts';
import { KINDS, kindsIn, type Banked } from './kinds.ts';
import { PLAYED, isPlayed, markOf, type Answers, type Mark, type Played } from './mark.ts';
import { KIND_IDS, MIXED, type Item, type Kind } from './types.ts';

/** A round: some items, one after the other, and only forwards. `again`: a mistake of this round, shown once more and not counted. */
export interface Step { item: Played; again?: true }
export interface Run { phase: Kind | typeof MIXED; steps: readonly Step[] }
/** Where a round has got to. In memory only. `ms`: how long each item took, until it was checked. */
export interface Going { run: Run; at: number; stage: 'do' | 'why' | 'end'; answers: Answers; marks: Readonly<Record<string, Mark>>; ms: Readonly<Record<string, number>>; clock: Clock }
/** `sound`: only what is heard, without speaking. */
export type Filter = 'all' | 'no-sound' | 'no-speaking' | 'sound';
export const FEWEST = 3, MOST = 10;

/** The kinds that somebody can practise. */
export const offeredIn = (e: Banked): Played['kind'][] => { const here = kindsIn(e); return PLAYED.filter(k => here.includes(k)); };
/** What a round can take from: one kind, or all kinds that a filter leaves. Only kinds that the bank holds enough of. */
export function poolOf(e: Banked, of: Kind | Filter): Played[] {
  const kinds = offeredIn(e).filter(k => k === of || of === 'all' || (of === 'no-sound' && !KINDS[k].needs.sound && !KINDS[k].needs.mic) || (of === 'no-speaking' && !KINDS[k].needs.mic) || (of === 'sound' && !!KINDS[k].needs.sound && !KINDS[k].needs.mic));
  return (e.bank ?? []).filter(isPlayed).filter(i => kinds.includes(i.kind));
}
/** The items used least. A mix goes in the order of the test. */
export function roundOf(e: Banked, of: Kind | Filter, n: number, uses: (id: string) => number, random: Chance = Math.random): Run {
  const items = leastUsed(poolOf(e, of), i => uses(i.id), Math.min(MOST, Math.max(FEWEST, n)), random), one = (KIND_IDS as readonly string[]).includes(of);
  return { phase: one ? of as Kind : MIXED, steps: (one ? items : items.sort((a, b) => KIND_IDS.indexOf(a.kind) - KIND_IDS.indexOf(b.kind))).map(item => ({ item })) };
}

export const begin = (run: Run, now: number): Going => ({ run, at: 0, stage: run.steps.length ? 'do' : 'end', answers: {}, marks: {}, ms: {}, clock: goOn(newClock(), now) });
export const stepOf = (g: Going): Step | null => (g.stage === 'end' ? null : g.run.steps[g.at] ?? null);
export const answer = (g: Going, more: Answers): Going => (g.stage === 'do' ? { ...g, answers: { ...g.answers, ...more } } : g);
/** Marks the item. The first time counts, and a mistake comes back at the end of the round, once. */
export function check(g: Going, now: number): Going {
  const step = stepOf(g); if (!step || g.stage !== 'do') return g;
  const { item, again } = step, mark = markOf(item, g.answers); if (again) return { ...g, stage: 'why' };
  return { ...g, stage: 'why', marks: { ...g.marks, [item.id]: mark }, ms: { ...g.ms, [item.id]: elapsed(g.clock, now) }, run: mark.points < mark.of ? { ...g.run, steps: [...g.run.steps, { item, again: true }] } : g.run };
}
/** The only way to move: there is no way back. */
export const next = (g: Going, now: number): Going => (g.stage === 'why' ? onward(g, now) : g);
/** Leaves an item without a check, because its sound is not here. It is not counted, and it does not come back. */
export const pass = (g: Going, now: number): Going => (g.stage === 'do' ? onward(g, now) : g);
/** From the beginning, because something came between. The time goes on. */
export const anew = (g: Going): Going => { const step = stepOf(g); return step && g.stage === 'do' ? { ...g, answers: without(g.answers, step.item) } : g; };
const without = (a: Answers, { id }: Item): Answers => Object.fromEntries(Object.entries(a).filter(([k]) => k !== id && !k.startsWith(`${id}.`)));
function onward(g: Going, now: number): Going {
  const at = g.at + 1, step = g.run.steps[at]; if (!step) return { ...g, stage: 'end' };
  const answers = step.again ? without(g.answers, step.item) : g.answers; // it begins empty
  return { ...g, at, stage: 'do', answers, clock: goOn(newClock(), now) };
}
/** The mistakes that would still come back are left. */
export const finish = (g: Going): Going => ({ ...g, stage: 'end' });
/** The time that somebody looks at something else is not counted. */
export const away = (g: Going, now: number): Going => ({ ...g, clock: pause(g.clock, now) }), back = (g: Going, now: number): Going => ({ ...g, clock: goOn(g.clock, now) });
/** The items that count so far, in their order. */
export const checkedIn = (g: Going): Played[] => g.run.steps.flatMap(s => (!s.again && g.marks[s.item.id] ? [s.item] : []));
export const pointsIn = (marks: readonly Mark[]): [number, number] => marks.reduce<[number, number]>(([a, b], m) => [a + m.points, b + m.of], [0, 0]);

/**
 * What is stored of a round, or null for one that is too short: every exam shares the room for practices, so many tiny rounds must not push out the others.
 * It is saved again after each item under the same id, with at least one more second, so that leaving early loses nothing and two devices agree.
 */
export function practiceOfRun(g: Going, before: Practice | null = null, now = Date.now()): Practice | null {
  const done = checkedIn(g); if (done.length < FEWEST) return null;
  const score = pointsIn(done.map(i => g.marks[i.id]!)), ms = done.reduce((n, i) => n + (g.ms[i.id] ?? 0), 0);
  return { id: before?.id ?? crypto.randomUUID(), at: before?.at ?? now, phase: g.run.phase, about: done.map(i => i.id), secs: Math.min(4 * 3600, Math.max((before?.secs ?? 0) + 1, Math.round(ms / 1000))), turns: 0, ticked: [], missed: [], markedAt: 0, ...(score[1] > 0 && { score }) };
}
const KNOWN = new Set<string>([...KIND_IDS, MIXED]);
/** How often each item was practised. What an app of a newer version has stored is passed over. */
export function usesIn(practices: readonly Practice[]): (id: string) => number {
  const n = new Map<string, number>(); for (const p of practices) if (KNOWN.has(p.phase)) for (const id of p.about) n.set(id, (n.get(id) ?? 0) + 1);
  return id => n.get(id) ?? 0;
}
