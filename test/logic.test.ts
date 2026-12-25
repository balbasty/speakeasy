import { describe, expect, it } from 'vitest';
import { resample, trim, wav } from '../src/audio.ts';
import { chooseBySound, ctcDecode, ctcScore, logSoftmax } from '../src/ctc.ts';
import type { Frames } from '../src/ctc.ts';
import { matches } from '../src/files.ts';
import { chooseByText, normalise } from '../src/match.ts';
import { MODELS } from '../src/models.ts';
import { PAIRS, TARGETS } from '../src/pairs.ts';
import { median, nextTarget, readMarker, readSaved, report, summarise } from '../src/results.ts';
import type { Saved } from '../src/results.ts';

/** Frames in which each listed symbol has the given probability and the rest share what is left. */
const frames = (path: number[], size: number, p = 0.9): Frames => {
  const data = new Float32Array(path.length * size).fill(Math.log((1 - p) / (size - 1)));
  path.forEach((s, t) => { data[t * size + s] = Math.log(p); });
  return { data, count: path.length, size };
};
const words = (id: string) => PAIRS.find(p => p.id === id)!.words;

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
    expect(chooseBySound(spoken('ʃ', 'ɪ', 'p'), words('ship-sheep'), vocab)).toMatchObject({ heard: 0, text: 'ʃ ɪ p' });
    expect(chooseBySound(spoken('ʃ', 'iː', 'p'), words('ship-sheep'), vocab).heard).toBe(1);
    expect(chooseBySound(spoken('ʃ', 'i', 'p'), words('ship-sheep'), vocab).heard).toBe(1);
  });
  it('says neither for another word or for silence', () => {
    expect(chooseBySound(spoken('m', 'aʊ', 'ɡ', 'm', 'aʊ', 'ɡ'), words('ship-sheep'), vocab).heard).toBeNull();
    expect(chooseBySound(frames([0, 0, 0, 0, 0], 9), words('ship-sheep'), vocab).heard).toBeNull();
  });
});

describe('text matching', () => {
  it('ignores case and punctuation', () => expect(normalise(' The SHIP’s, ship. ')).toEqual(['the', 'ships', 'ship']));
  it.each([
    ['Ship.', 'ship-sheep', 0], ['a sheep', 'ship-sheep', 1], ['ship or sheep', 'ship-sheep', null], ['', 'ship-sheep', null], ['shipping', 'ship-sheep', null],
    ['Here!', 'hear-ear', 0], ['3.', 'three-tree', 0], ['Sync', 'think-sink', 1], ['Worked.', 'work-worked', 1], ['Asks', 'ask-asks', 1],
  ] as const)('%s in %s', (text, id, heard) => expect(chooseByText(text, words(id))).toBe(heard));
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
  it('writes a WAV header', () => {
    const v = new DataView(wav(new Float32Array(10)));
    expect([v.byteLength, v.getUint32(24, true), v.getUint32(40, true)]).toEqual([64, 16000, 20]);
  });
});

describe('results', () => {
  const result = (outcome: 'right' | 'other' | 'neither', ms: number) => ({ model: 'ipa' as const, engine: 'wasm' as const, outcome, text: 'x', ms });
  const saved: Saved = {
    attempts: [
      { pair: 'ship-sheep', index: 0, sure: true, results: [result('right', 100)] },
      { pair: 'hat-hut', index: 1, sure: true, results: [result('other', 300)] },
      { pair: 'hat-hut', index: 1, sure: false, results: [result('neither', 900)] },
    ],
    loads: [{ model: 'ipa', engine: 'wasm', loadMs: 5000, startMs: 1000, downloaded: true }], crashes: [],
  };
  it('counts by model and sound, with or without unsure recordings', () => {
    expect(summarise(saved, true)).toMatchObject([{ model: 'ipa', right: 1, other: 1, neither: 0, medianMs: 200, groups: { vowels: { right: 0, other: 1, neither: 0 } } }]);
    expect(summarise(saved, false)[0]).toMatchObject({ neither: 1, medianMs: 300 });
    expect(median([])).toBe(0);
  });
  it('drops stored data that is not what this page writes', () => {
    expect(readSaved(JSON.stringify(saved))).toEqual(saved);
    for (const bad of [null, 'nonsense', '[]', '7', '{"attempts":{"length":3}}']) expect(readSaved(bad)).toEqual({ attempts: [], loads: [], crashes: [] });
    const mixed = { attempts: [{ ...saved.attempts[0], extra: '<img>', results: [result('right', 1), { model: 'evil' }, null] }, { pair: '__proto__', index: 0, sure: true }], loads: [{ model: 'ipa' }], crashes: [{ model: 'x' }] };
    expect(readSaved(JSON.stringify(mixed))).toEqual({ attempts: [{ pair: 'ship-sheep', index: 0, sure: true, results: [result('right', 1)] }], loads: [], crashes: [] });
    expect(readMarker({ model: 'ipa', engine: 'wasm', step: 'other' })).toBeUndefined();
  });
  it('shares only the device details we promise', () => {
    const shared = JSON.parse(report(saved, { userAgent: 'test', webgpu: false, threads: 1 }));
    expect(shared.device).toEqual({ userAgent: 'test', webgpu: false, threads: 1 });
    expect(shared.attempts[1]).toMatchObject({ pair: 'hat-hut', word: 'hut', said: 'right' });
  });
  it('asks for the least tried words first and does not repeat a word at once', () => {
    const attempts = TARGETS.slice(1).map(t => ({ pair: t.pair.id, index: t.index, sure: true, results: [] }));
    expect(nextTarget(TARGETS, attempts)).toBe(TARGETS[0]);
    expect(nextTarget(TARGETS, attempts, TARGETS[0])).not.toBe(TARGETS[0]);
  });
});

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
      for (const [size, hash] of [...Object.values(m.files), ...Object.values(m.varies ?? {})]) { expect(size).toBeGreaterThan(0); expect(hash).toMatch(/^[0-9a-f]{64}$/); }
    }
  });
});
