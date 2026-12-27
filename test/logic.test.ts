import { describe, expect, it } from 'vitest';
import { resample, trim } from '../src/audio.ts';
import { chooseBySound, ctcDecode, ctcScore, logSoftmax } from '../src/ctc.ts';
import type { Frames, Word } from '../src/ctc.ts';
import { matches } from '../src/files.ts';
import { median } from '../src/median.ts';
import { MODELS } from '../src/models.ts';
import { normalise } from '../scripts/normalise.ts';

/** Frames in which each listed symbol has the given probability and the rest share what is left. */
const frames = (path: number[], size: number, p = 0.9): Frames => {
  const data = new Float32Array(path.length * size).fill(Math.log((1 - p) / (size - 1)));
  path.forEach((s, t) => { data[t * size + s] = Math.log(p); });
  return { data, count: path.length, size };
};
const SHIP_SHEEP: [Word, Word] = [{ text: 'ship', sounds: ['ʃ ɪ p'] }, { text: 'sheep', sounds: ['ʃ iː p', 'ʃ i p'] }];

describe('sound scoring', () => {
  it('turns scores into log-probabilities that add up to one', () => {
    const f = logSoftmax([1, 2, 3, 1000, 0, 0], 2, 3);
    for (const t of [0, 1]) expect([0, 1, 2].reduce((a, k) => a + Math.exp(f.data[t * 3 + k]!), 0)).toBeCloseTo(1);
  });
  it('gives the same score as adding up every path by hand', () => {
    const f = logSoftmax(Array.from({ length: 15 }, (_, i) => Math.sin(i * 7)), 5, 3);
    for (const target of [[], [1], [1, 2], [1, 1], [2, 1, 2]]) {
      let sum = 0;
      for (let n = 0; n < 3 ** 5; n++) {
        const path = Array.from({ length: 5 }, (_, t) => Math.floor(n / 3 ** t) % 3);
        const spelled = path.filter((s, t) => s !== path[t - 1]).filter(s => s !== 0);
        if (spelled.join() === target.join()) sum += Math.exp(path.reduce((a, s, t) => a + f.data[t * 3 + s]!, 0));
      }
      expect(ctcScore(f, target, 0)).toBeCloseTo(Math.log(sum), 4);
    }
  });
  it('cannot fit more symbols than moments', () => expect(ctcScore(frames([1], 3), [1, 2], 0)).toBe(-Infinity));
  it('joins repeats unless a blank is between them', () => expect(ctcDecode(frames([0, 1, 1, 0, 1, 2, 2, 0], 3), 0)).toEqual([1, 1, 2]));

  const vocab = Object.fromEntries(['<pad>', 'ʃ', 'ɪ', 'iː', 'i', 'p', 'm', 'aʊ', 'ɡ'].map((s, i) => [s, i]));
  const spoken = (...s: string[]) => frames(s.flatMap(x => [0, vocab[x]!, vocab[x]!]).concat(0), 9);
  it('chooses between the two words, including close alternatives', () => {
    expect(chooseBySound(spoken('ʃ', 'ɪ', 'p'), SHIP_SHEEP, vocab)).toMatchObject({ heard: 0, text: 'ʃ ɪ p' });
    expect(chooseBySound(spoken('ʃ', 'iː', 'p'), SHIP_SHEEP, vocab).heard).toBe(1);
    expect(chooseBySound(spoken('ʃ', 'i', 'p'), SHIP_SHEEP, vocab).heard).toBe(1);
  });
  it('says neither for another word or for silence', () => {
    expect(chooseBySound(spoken('m', 'aʊ', 'ɡ', 'm', 'aʊ', 'ɡ'), SHIP_SHEEP, vocab).heard).toBeNull();
    expect(chooseBySound(frames([0, 0, 0, 0, 0], 9), SHIP_SHEEP, vocab).heard).toBeNull();
  });
});

describe('text matching', () => {
  it('ignores case and punctuation', () => expect(normalise(' The SHIP’s, ship. ')).toEqual(['the', 'ships', 'ship']));
});

describe('sound files', () => {
  const tone = (hz: number, rate: number, n = rate) => Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));
  const power = (a: Float32Array) => Math.sqrt(a.slice(500, -500).reduce((s, x) => s + x * x, 0) / (a.length - 1000));
  it.each([48000, 44100, 24000, 8000])('keeps speech sounds when changing from %i Hz', rate => {
    const out = resample(tone(1000, rate), rate), wanted = tone(1000, 16000);
    expect(out.length).toBe(16000);
    expect(Math.max(...out.slice(500, -500).map((x, i) => Math.abs(x - wanted[i + 500]!)))).toBeLessThan(0.02);
  });
  it('removes sounds that are too high instead of folding them back', () => expect(power(resample(tone(11000, 48000), 48000))).toBeLessThan(0.01));
  it('cuts silence but keeps quiet sounds next to loud ones', () => {
    const audio = new Float32Array(48000);
    audio.set(tone(3000, 16000, 1600).map(x => x * 0.03), 16000); // a quiet “s”
    audio.set(tone(300, 16000, 4800).map(x => x * 0.5), 17600);
    expect(trim(audio)!.length).toBeCloseTo(6400 + 2 * 3200, -3);
    expect(trim(new Float32Array(16000))).toBeNull();
    expect(trim(new Float32Array(0))).toBeNull();
  });
});

it('the middle of a list of times', () => expect([[], [3, 1, 2], [4, 1]].map(median)).toEqual([0, 2, 2.5]));

describe('model files', () => {
  it('accepts only the exact file', async () => {
    const abc = new TextEncoder().encode('abc'), hash = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(await matches(abc, [3, hash])).toBe(true);
    expect(await matches(new TextEncoder().encode('abd'), [3, hash])).toBe(false);
    expect(await matches(abc, [4, hash])).toBe(false);
  });
  it('pins every revision and hash', () => {
    for (const m of MODELS) {
      expect(m.revision).toMatch(/^[0-9a-f]{40}$/);
      for (const [size, hash] of [...Object.values(m.files)]) { expect(size).toBeGreaterThan(0); expect(hash).toMatch(/^[0-9a-f]{64}$/); }
    }
  });
});
