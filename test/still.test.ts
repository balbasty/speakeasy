import { describe, expect, it } from 'vitest';
import { END, EVERY, STILL, look, verdict, watch, type Seen } from '../src/app/lib/still.ts';

/** Looks at a sound of 60 seconds again and again. `at`: its place after so many milliseconds. Says when it was found, and what. */
function after(ms: number, at: (t: number) => number, { every = EVERY, length = 60, meant = () => true }: { every?: number; length?: number; meant?: (t: number) => boolean } = {}) {
  let w = watch(0); for (let t = every; t <= ms; t += every) { const seen: Seen = { at: at(t), length, meant: meant(t) }; w = look(w, t, seen); const is = verdict(w, seen); if (is) return { is, t }; } return null;
}

describe('a sound that stands still', () => {
  it('is left alone while it moves, however slowly', () => { for (const rate of [0.01, 0.5, 1, 16]) expect(after(50_000, t => t / 1000 * rate, { length: 1e4 })).toBeNull(); });
  it('is found in the middle, and not before its time', () => { const x = after(60_000, t => Math.min(t / 1000, 20))!; expect(x.is).toBe('stuck'); expect(x.t - 20_000).toBeGreaterThanOrEqual(STILL); expect(x.t - 20_000).toBeLessThanOrEqual(STILL + 2 * EVERY); });
  it('is found if it never begins, or its length is not known', () => { expect(after(20_000, () => 0, { length: NaN })?.is).toBe('stuck'); expect(after(60_000, t => Math.min(t / 1000, 20), { length: Infinity })?.is).toBe('stuck'); });
  it('is over at its end, sooner than it would be stuck', () => { const x = after(90_000, t => Math.min(t / 1000, 60))!; expect(x.is).toBe('over'); expect(x.t - 60_000).toBeGreaterThanOrEqual(END); expect(x.t - 60_000).toBeLessThan(STILL); expect(after(90_000, t => Math.min(t / 1000, 59.75))?.is).toBe('over'); expect(after(90_000, t => Math.min(t / 1000, 59))?.is).toBe('stuck'); });
  it('may hang for a while and go on', () => { expect(after(50_000, t => (t < 10_000 ? t : Math.max(10_000, t - STILL + 2 * EVERY)) / 1000)).toBeNull(); });
  it('may stand still while it is held or the page is hidden, and the time begins again after that', () => { const x = after(60_000, () => 5, { meant: t => t > 5000 && t < 10_000 || t > 40_000 })!; expect(x.t).toBeGreaterThanOrEqual(40_000 + STILL); });
  it('is not found by looks that come too late, as on a phone that sleeps', () => { expect(after(600_000, () => 5, { every: 60_000 })).toBeNull(); expect(after(60_000, () => 5, { every: 3 * EVERY })).toBeNull(); });
  it('is found on a busy phone too, whose looks are a little late', () => { expect(after(60_000, () => 5, { every: 1000 })?.is).toBe('stuck'); });
});
