import { elapsed, newClock, pause, run as goOn, type Clock } from '../lib/clock.ts';
import { leastUsed, type Chance } from '../lib/talk.ts';
import { KINDS, kindsIn } from './kinds.ts';
import { FEWEST, MOST } from './run.ts';
import { SAY_KINDS, type Item, type ItemOf, type Kind } from './types.ts';

/** The kinds where somebody speaks. Nobody marks it: the learner listens to it, and compares. */
export const SPOKEN = ['intro', 'read-aloud', 'repeat', 'figure', 'retell', 'short-answer', 'discussion', 'situation'] as const satisfies readonly Kind[];
export type Spoken = ItemOf<(typeof SPOKEN)[number]>;
/** Those with something to hear first. */
export type SpokenTo = Extract<Spoken, { recording: unknown }>;
export const isSpoken = (i: Item): i is Spoken => (SPOKEN as readonly string[]).includes(i.kind);
export const hasSound = (i: Spoken): i is SpokenTo => 'recording' in i;
/** Short ones come in rounds. A long one, with its points and its model, takes minutes and comes alone, as a text to write does. */
export const BRIEF = ['read-aloud', 'repeat', 'short-answer'] as const satisfies readonly Spoken['kind'][];
export const isBrief = (k: Spoken['kind']): boolean => (BRIEF as readonly string[]).includes(k);
export const spokenIn = (bank: readonly Item[]): Spoken['kind'][] => SPOKEN.filter(k => kindsIn(bank).includes(k));

/** The time that the test gives, in seconds. */
export const timesOf = (k: Spoken['kind']): { prepare: number; speak: number } => { const { clock } = KINDS[k]; return clock.is === 'spoken' ? clock : { prepare: 0, speak: 0 }; };
/** The longest recording in one's own time, in seconds, so that a forgotten microphone does not go on for ever. */
export const ownMost = (k: Spoken['kind']): number => (isBrief(k) ? 120 : 300);

/** `again`: the learner wanted it back. It comes once more at the end, and is not counted twice. */
export interface Turn { item: Spoken; again?: true }
/** Short ones: `n` of one kind, or of all three in the order of the test. A long one: the one with this id, or one that was used least. */
export function turnsOf(bank: readonly Item[], of: Spoken['kind'] | 'speaking', n: number, uses: (id: string) => number, id?: string, random: Chance = Math.random): Turn[] {
  const kinds = spokenIn(bank).filter(k => (of === 'speaking' ? isBrief(k) : k === of)), all = bank.filter(isSpoken).filter(i => kinds.includes(i.kind)), long = of !== 'speaking' && !isBrief(of), one = all.find(i => i.id === id);
  const items = one ? [one] : leastUsed(all, i => uses(i.id), long ? 1 : Math.min(MOST, Math.max(FEWEST, n)), random);
  return items.sort((a, b) => (of === 'speaking' ? SAY_KINDS.indexOf(a.kind) - SAY_KINDS.indexOf(b.kind) : 0)).map(item => ({ item }));
}
/** The points to tick, or none. */
export const pointsOf = (i: Spoken): readonly string[] => ('points' in i ? i.points : []);
/** The answers in plain words. The page says that “a” or “the” does not matter, and nobody hears if “three” was a figure. */
export const answersOf = (i: Extract<Spoken, { kind: 'short-answer' }>): string[] => { const all = i.accept.filter(a => !/\d/.test(a)).map(a => a.replace(/^(?:an?|the) /i, '')); return [...new Set(all.length ? all : i.accept)]; };

/**
 * One item without its sound: time to get ready, then to speak. It is plain data, and Speaking.tsx lets the microphone follow it.
 * `prepare`: the time runs, or `ms` is null in one's own time. `wait`: it needs a tap. `opening`: the microphone was asked. `speaking`: the time runs again.
 * `turn` counts how often the microphone was asked, so that a late answer changes nothing.
 */
export interface Speech { is: 'prepare' | 'wait' | 'opening' | 'speaking' | 'over'; ms: number | null; clock: Clock; turn: number }
export const ready = (secs: number | null, now: number): Speech => ({ is: 'prepare', ms: secs === null ? null : secs * 1000, clock: goOn(newClock(), now), turn: 0 });
export const leftOf = (s: Speech, now: number): number | null => (s.ms === null || (s.is !== 'prepare' && s.is !== 'speaking') ? null : Math.max(0, s.ms - elapsed(s.clock, now)));
export const isDue = (s: Speech, now: number): boolean => s.clock.since !== null && leftOf(s, now) === 0;
/** The time to get ready is over, but only a tap can go on. */
export const holdOn = (s: Speech): Speech => (s.is === 'prepare' || s.is === 'opening' ? { ...s, is: 'wait' } : s);
export const open = (s: Speech): Speech => (s.is === 'prepare' || s.is === 'wait' ? { ...s, is: 'opening', turn: s.turn + 1 } : s);
/** Now the learner speaks, for `secs`, or for as long as it takes. */
export const speaks = (s: Speech, turn: number, secs: number | null, now: number): Speech => (s.is === 'opening' && s.turn === turn ? { ...s, is: 'speaking', ms: secs === null ? null : secs * 1000, clock: goOn(newClock(), now) } : s);
export const over = (s: Speech): Speech => (s.is === 'speaking' ? { ...s, is: 'over' } : s);
/** In the test the time runs out while the page is hidden too. Nobody can speak then, so this one is over. */
export const lapse = (s: Speech): Speech => (s.is === 'prepare' ? { ...s, is: 'over' } : s);
/** While the page is hidden, the time to get ready stands still. Speaking ends: the recorder has let go of the microphone by then. */
export const away = (s: Speech, now: number): Speech => (s.is === 'prepare' ? { ...s, clock: pause(s.clock, now) } : s), back = (s: Speech, now: number): Speech => (s.is === 'prepare' ? { ...s, clock: goOn(s.clock, now) } : s);
