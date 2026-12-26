import { describe, expect, it } from 'vitest';
import { RATE } from '../src/audio.ts';
import { even, MOST, speechLevel, TARGET } from '../src/app/lib/loudness.ts';

const FULL = 32768, dB = (x: number) => 10 ** (x / 20), top = (s: Int16Array) => s.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / FULL;
const random = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
/** Like speech: syllables of 0.2 s with a deep tone and its overtones, 0.1 s apart, and a pause of 1 s after every 2 s. `level`: about the level in dB. */
const speech = (level: number, secs = 6, noise = -80) => { const r = random(); return Int16Array.from({ length: secs * RATE }, (_, i) => {
  const t = i / RATE, on = t % 3 < 2 && t % 0.3 < 0.2 ? Math.sin((Math.PI * (t % 0.3)) / 0.2) : 0;
  return (dB(level) * on * [1, 2, 3, 4, 5].reduce((s, k) => s + Math.sin(2 * Math.PI * 140 * k * t) / k, 0) + dB(noise) * r()) * FULL;
}); };
const hiss = (level: number, secs = 4) => { const r = random(3); return Int16Array.from({ length: secs * RATE }, () => dB(level) * r() * FULL); };
const cut = (s: Int16Array, n = 2731) => Array.from({ length: Math.ceil(s.length / n) }, (_, i) => s.slice(i * n, (i + 1) * n));
/** What comes out, joined again. */
const evened = (s: Int16Array) => { const parts = cut(s); even(parts); return Int16Array.from(parts.flatMap(p => [...p])); };

describe('the loudness of a recording', () => {
  it('brings quiet speech to the level of the examiner', () => {
    for (const level of [-25, -35, -43]) { const s = speech(level), out = evened(s); expect(speechLevel([s])!).toBeLessThan(TARGET - 5); expect(Math.abs(speechLevel([out])! - TARGET)).toBeLessThan(1); expect(top(out)).toBeLessThan(0.99); }
  });
  it('adds no more than the limit to very quiet speech', () => {
    const s = speech(-57), before = speechLevel([s])!; expect(before).toBeLessThan(TARGET - MOST); expect(Math.abs(speechLevel([evened(s)])! - before - MOST)).toBeLessThan(1);
  });
  it('makes loud speech a little quieter, and cuts nothing off', () => {
    const s = speech(-7), out = evened(s); expect(Math.abs(speechLevel([out])! - TARGET)).toBeLessThan(1); expect(top(out)).toBeLessThan(top(s));
  });
  it('leaves silence, an even noise and clicks as they are', () => {
    const clicks = hiss(-70); for (let k = 1; k < 8; k++) clicks.fill(20000, k * 8000, k * 8000 + 300);
    for (const s of [new Int16Array(4 * RATE), new Int16Array(0), new Int16Array(50), hiss(-70), hiss(-45), hiss(-25), clicks]) { expect(speechLevel([s])).toBeNull(); expect(evened(s)).toEqual(s); }
  });
  it('does not mind one loud click in quiet speech', () => {
    const plain = speech(-40), clicked = plain.slice(); for (let i = 0; i < 400; i++) clicked[40000 + i] = 30000 * (i % 2 ? 1 : -1);
    expect(Math.abs(speechLevel([clicked])! - speechLevel([plain])!)).toBeLessThan(0.5); const out = evened(clicked); expect(top(out)).toBeGreaterThan(0.9); expect(top(out)).toBeLessThan(0.99);
  });
  it('does not mind an offset or a slow rumble', () => {
    const plain = speech(-40), moved = plain.map((x, i) => x + 900 + 600 * Math.sin((2 * Math.PI * 5 * i) / RATE)); expect(Math.abs(speechLevel([moved])! - speechLevel([plain])!)).toBeLessThan(1.5);
  });
  it('uses one gain for the whole turn, however it is cut into parts', () => {
    const s = speech(-40), out = evened(s), whole = s.slice(); even([whole]); expect(out).toEqual(whole);
    const power = (a: Int16Array, from: number) => Math.sqrt(a.slice(from, from + 1600).reduce((n, x) => n + x * x, 0)), ratio = (secs: number) => power(out, secs * RATE) / power(s, secs * RATE);
    expect(Math.abs(20 * Math.log10(ratio(2.5) / ratio(0.03)))).toBeLessThan(1); // the pause against the speech
  });
  it('changes five minutes where they are, quickly', () => {
    const minute = speech(-40, 60), parts = Array.from({ length: 5 }, () => cut(minute)).flat(), same = [...parts], t = performance.now(); even(parts);
    expect(performance.now() - t).toBeLessThan(2000); expect(parts.every((p, i) => p === same[i])).toBe(true); expect(Math.abs(speechLevel(parts)! - TARGET)).toBeLessThan(1);
  });
});
