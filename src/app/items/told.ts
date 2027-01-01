import { keyOf, type Practice } from '../lib/state.ts';
import { FEWEST } from './run.ts';
import { isBrief, pointsOf, type Spoken, type Turn } from './say.ts';
import type { Story } from './story.ts';
import { MIXED } from './types.ts';

/** What came of one item: how long somebody spoke, and what was ticked or not, by keys. Never the recording. `score`: the points for answers that were typed, which the app marks itself. Never the answers. */
export interface Told { secs: number; ticked: readonly string[]; missed: readonly string[]; score?: readonly [right: number, of: number] }
/** As the other exams keep the ticks of a checklist: by keys that are made from the words. */
export const ticksOf = (i: Spoken, ticked: readonly string[]): Pick<Told, 'ticked' | 'missed'> => ({ ticked: pointsOf(i).filter(p => ticked.includes(p)).map(p => keyOf(i.kind, p)), missed: pointsOf(i).filter(p => !ticked.includes(p)).map(p => keyOf(i.kind, p)) });
/** The same for “I had it” and “Not yet”. */
export const hadIt = (i: Spoken, yes: boolean): Pick<Told, 'ticked' | 'missed'> => ({ ticked: yes ? [keyOf(i.kind, i.id)] : [], missed: yes ? [] : [keyOf(i.kind, i.id)] });
/** And for each question of a story. `null`: not said yet. */
export const hadEach = (i: Story, had: readonly (boolean | null)[]): Pick<Told, 'ticked' | 'missed'> => { const keys = (yes: boolean) => i.asks.flatMap((q, k) => (had[k] === yes ? [keyOf(i.kind, q.recording.id)] : [])); return { ticked: keys(true), missed: keys(false) }; };

const SHORTEST = 5; // seconds. The same as in the other exams, for one that comes alone
/** What is stored: how long somebody spoke, which items, and what was ticked. A round counts from the third item on, as every round does, and a long one alone. `told`: by item id. */
export function practiceOfTalk(phase: Spoken['kind'] | typeof MIXED, turns: readonly Turn[], told: Readonly<Record<string, Told>>, before: Practice | null = null, now = Date.now()): Practice | null {
  const done = turns.flatMap(({ item, again }) => (!again && told[item.id] && told[item.id]!.secs > 0 ? [item] : [])), all = done.map(i => told[i.id]!), secs = all.reduce((n, t) => n + t.secs, 0), alone = phase !== MIXED && !isBrief(phase);
  if (alone ? secs < SHORTEST : done.length < FEWEST) return null;
  const ticked = [...new Set(all.flatMap(t => t.ticked))], missed = [...new Set(all.flatMap(t => t.missed))].filter(k => !ticked.includes(k)), marked = ticked.length + missed.length > 0, scores = all.flatMap(t => (t.score ? [t.score] : [])), score: [number, number] = [scores.reduce((n, s) => n + s[0], 0), scores.reduce((n, s) => n + s[1], 0)];
  return { id: before?.id ?? crypto.randomUUID(), at: before?.at ?? now, phase, about: done.map(i => i.id), secs: Math.min(3600, Math.max((before?.secs ?? 0) + 1, Math.round(secs))), turns: done.length, ticked, missed, markedAt: marked ? Math.max(now, (before?.markedAt ?? 0) + 1) : before?.markedAt ?? 0, ...(score[1] > 0 && { score }) };
}
