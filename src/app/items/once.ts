import { elapsed, newClock, pause, run, type Clock } from '../lib/clock.ts';
import type { Sound } from '../lib/player.ts';

/**
 * Something that is heard once: time to look, then the sound, by itself. It is plain data, and Round.tsx lets the player follow it.
 * `look`: the time runs. `start`: the player was asked, and nothing is to be heard yet. `over`: heard to its end.
 * `blocked`: the browser wants a tap. `missing`: there is no sound. `cut`: something came between, and it can only begin again.
 * `turn` counts how often the player was asked. What it says about an older turn is passed over, so a late answer changes nothing.
 */
export interface Once { is: 'look' | 'start' | 'playing' | 'over' | 'blocked' | 'missing' | 'cut'; turn: number; ms: number; clock: Clock }

export const look = (ms: number, now: number, turn = 0): Once => ({ is: 'look', turn, ms, clock: run(newClock(), now) });
/** How long there is still to look, or null. */
export const lookLeft = (o: Once, now: number): number | null => (o.is === 'look' ? Math.max(0, o.ms - elapsed(o.clock, now)) : null);
/** Whether the sound must begin by itself now. */
export const isDue = (o: Once, now: number): boolean => o.clock.since !== null && lookLeft(o, now) === 0;
/** The player is asked: after the time to look, or by a tap. Not while something is heard, and not after it. */
export const ask = (o: Once): Once => (['look', 'blocked', 'missing'].includes(o.is) ? { ...o, is: 'start', turn: o.turn + 1 } : o);
/** What the player says of itself. That it is quiet says nothing: it is so after an end, a stop and a refusal alike. */
export function said(o: Once, s: Sound): Once {
  if (o.is === 'start' && (s === 'playing' || s === 'blocked' || s === 'missing')) return { ...o, is: s };
  return o.is === 'playing' && s === 'missing' ? { ...o, is: 'cut' } : o;
}
/** The player is done with a turn. */
export const ended = (o: Once, turn: number): Once => (o.is === 'playing' && o.turn === turn ? { ...o, is: 'over' } : o);
/** Something came between, such as a call or another app. Nobody has missed anything yet while there is time to look. */
export const cut = (o: Once): Once => (o.is === 'start' || o.is === 'playing' ? { ...o, is: 'cut' } : o);
/** From the beginning, with the time to look. */
export const again = (o: Once, now: number): Once => (o.is === 'cut' ? look(o.ms, now, o.turn) : o);
export const away = (o: Once, now: number): Once => (o.is === 'look' ? { ...o, clock: pause(o.clock, now) } : cut(o));
export const back = (o: Once, now: number): Once => (o.is === 'look' ? { ...o, clock: run(o.clock, now) } : o);

/* In the test nothing is heard a second time, and its clocks go on while the page is hidden. */
/** What was cut counts as heard. If nothing had been heard yet, a tap can start it. */
export const lost = (o: Once): Once => (o.is === 'playing' || o.is === 'cut' ? { ...o, is: 'over' } : o.is === 'start' ? { ...o, is: 'blocked' } : o);
export const saidOnce = (o: Once, s: Sound): Once => { const x = said(o, s); return x.is === 'cut' ? lost(x) : x; };
