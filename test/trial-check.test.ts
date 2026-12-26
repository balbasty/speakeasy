import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-web/wasm';
import { describe, expect, it } from 'vitest';
import { APP_CSP, CHECK_CSP, checkPageCsp, headersFile, headersFor } from '../scripts/headers.ts';
import { apart, nearby } from '../src/check/apart.ts';
import { ENGINE_VERSION, lazyFile } from '../src/check/lazy.ts';
import { clipOf, isPhrase, MOST_ROUNDS, phraseOf, PHRASES, phrasesFor, sides, soundsFor, TEN } from '../src/trial-check/phrases.ts';
import { readMessage } from '../src/check/protocol.ts';
import { readMark, readRounds, report } from '../src/trial-check/results.ts';
import type { Round } from '../src/trial-check/results.ts';

/** A small model by hand: y = x + weights, and the plan of protobuf that an ONNX file follows. */
const varint = (x: number): number[] => (x > 127 ? [x % 128 + 128, ...varint(Math.floor(x / 128))] : [x]), bytes = (field: number, body: ArrayLike<number>) => [...varint(field * 8 + 2), ...varint(body.length), ...Array.from(body)], number = (field: number, x: number) => [...varint(field * 8), ...varint(x)], text = (field: number, s: string) => bytes(field, new TextEncoder().encode(s));
const COUNT = 2048, weights = Float32Array.from({ length: COUNT }, (_, i) => i / 7);
const value = (name: string) => [...text(1, name), ...bytes(2, bytes(1, [...number(1, 1), ...bytes(2, bytes(1, number(1, COUNT)))]))];
const tensor = [...number(1, COUNT), ...number(2, 1), ...text(8, 'w'), ...bytes(9, new Uint8Array(weights.buffer))];
const file = new Uint8Array([...number(1, 8), ...bytes(7, [...bytes(1, [...text(1, 'x'), ...text(1, 'w'), ...text(2, 'y'), ...text(4, 'Add')]), ...text(2, 'g'), ...bytes(5, tensor), ...bytes(11, value('x')), ...bytes(12, value('y'))]), ...bytes(8, number(2, 17))]);

describe('a model whose weights are read one by one', () => {
  const read = (from: number, to: number) => file.slice(from, to);
  it('is a plan without weights', () => {
    const plan = apart(read, file.length, 'weights');
    expect(file.length).toBeGreaterThan(8192); expect(plan.length).toBeLessThan(300); expect(new TextDecoder().decode(plan)).toContain('weights');
  });
  it('is found with few readings, because each takes time in Safari', () => {
    let n = 0; const many = new Uint8Array([...number(1, 8), ...bytes(7, Array.from({ length: 500 }, (_, i) => bytes(1, text(1, `node ${i}`))).flat())]), of = (x: Uint8Array) => (from: number, to: number) => { n++; return x.slice(from, to); };
    expect([...apart(of(many), many.length, 'w')].length).toBeGreaterThan(5000); expect(n).toBeLessThan(5); n = 0; apart(of(file), file.length, 'w'); expect(n).toBeLessThan(5);
    const read = nearby(of(file), file.length, 100), first = read(0, 50), kept = first.slice(); read(20, 90); read(300, 380); read(0, 5000); expect(first).toEqual(kept); expect(first.buffer.byteLength).toBe(50); expect(read(390, 420)).toEqual(file.slice(390, 420));
  });
  it('is refused when it is cut short or odd', () => {
    for (const size of [5, 60, file.length - 3]) expect(() => apart((a, b) => file.slice(a, Math.min(b, size)), size, 'w')).toThrow(/cut short/);
    expect(() => apart((a, b) => new Uint8Array([0x0f, 1, 2]).slice(a, b), 3, 'w')).toThrow(/unknown type/); expect(() => apart((a, b) => new Uint8Array(20).fill(255).slice(a, b), 20, 'w')).toThrow(/too long/);
  });
  // The guard for updates of the engine. It must ask for the weights and nothing more, or the memory that this saves is lost.
  it('works in the engine that is installed, which asks for each weight and never for the whole file', async () => {
    const { version } = JSON.parse(readFileSync(new URL('../node_modules/onnxruntime-web/package.json', import.meta.url), 'utf8')) as { version: string };
    expect(version, 'a new engine: run the tests, measure the memory of /trial-check again, then change ENGINE_VERSION').toBe(ENGINE_VERSION);
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = readFileSync(new URL('../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', import.meta.url)) as unknown as ArrayBuffer;
    const asked: number[] = [], data = lazyFile(file.length, (a, b) => { asked.push(b - a); return file.slice(a, b); });
    const session = await ort.InferenceSession.create(apart(read, file.length, 'weights'), { executionProviders: ['wasm'], externalData: [{ path: 'weights', data }] });
    const { y } = await session.run({ x: new ort.Tensor('float32', new Float32Array(COUNT).fill(1), [COUNT]) });
    expect(Array.from(y!.data as Float32Array).slice(0, 3)).toEqual(Array.from(weights.slice(0, 3), w => Math.fround(w + 1))); expect(asked).toEqual([COUNT * 4]);
  });
});

describe('the policies of the check trial', () => {
  const hosts = ['https://models.example'], file = headersFile(hosts), csp = (p: string) => headersFor(file, p)['content-security-policy'];
  it('let the worker calculate and nothing else', () => {
    expect(csp('/check/checker-x.js')).toBe(`${CHECK_CSP}; frame-ancestors 'none'`); expect(CHECK_CSP).toBe("default-src 'none'; script-src 'wasm-unsafe-eval'");
    expect(headersFor(file, '/check/checker-x.js')).toMatchObject({ 'cross-origin-embedder-policy': 'require-corp', 'cache-control': 'max-age=3600' });
  });
  it('let the page fetch the model but not run it, and change nothing for the app', () => {
    for (const p of ['/trial-check', '/trial-check.html']) expect(csp(p)).toBe(`${checkPageCsp(hosts)}; frame-ancestors 'none'`);
    expect(checkPageCsp(hosts)).not.toMatch(/unsafe|worker-src[^;]*blob/);
    for (const p of ['/check', '/checks/x', '/x/check/y', '/trial-checks', '/assets/check-x.js']) { expect(csp(p)).toBe(`${APP_CSP}; frame-ancestors 'none'`); expect(headersFor(file, p)['cache-control']).toBeUndefined(); }
  });
});

describe('the phrases', () => {
  it('are a hundred different ones for ten rounds, each with a recording and two sides', () => {
    const all = Array.from({ length: MOST_ROUNDS }, (_, r) => phrasesFor(r)).flat();
    expect(new Set(all.map(p => p.word)).size).toBe(MOST_ROUNDS * TEN); expect(new Set(phrasesFor(0).map(p => p.sound)).size).toBe(TEN); expect(phrasesFor(12)).toEqual(phrasesFor(0));
    const vocab = new Set(PHRASES.flatMap(p => soundsFor(p.word).flat().flatMap(s => s.split(' ')))); expect(vocab.has('')).toBe(false);
    for (let r = 0; r < MOST_ROUNDS; r++) for (const { word } of phrasesFor(r)) { expect(existsSync(fileURLToPath(new URL(`../public/${clipOf(word, r)}`, import.meta.url))), clipOf(word, r)).toBe(true); expect(sides(word).mistake).toBeTruthy(); expect(soundsFor(word)[0]).not.toEqual(soundsFor(word)[1]); }
    expect(phraseOf('fish')).toBe('Say fish again.'); expect(isPhrase('constructor')).toBe(false);
  });
});

const VOCAB = { s: 5, 'eɪ': 7 }, ANSWER = { type: 'answer', heard: 0, margin: 1.5, fit: -1, symbols: 's eɪ', heapMB: 375, way: 3 };
describe('what the worker says', () => {
  it('is copied out, without anything that was not asked for', () => {
    expect(readMessage({ ...ANSWER, html: '<b>' }, VOCAB)).toEqual(ANSWER); expect(readMessage({ type: 'error', message: '<img src=x>\n\u0000bad' }, VOCAB)).toEqual({ type: 'error', message: 'img src=x bad' });
    expect(readMessage({ type: 'tested', network: true, text: true, left: ['caches'] }, VOCAB)).toEqual({ type: 'tested', network: true, text: true, left: ['caches'] });
  });
  it.each([null, 5, 'x', [], {}, { type: 'constructor' }, { ...ANSWER, margin: NaN }, { ...ANSWER, margin: Infinity }, { ...ANSWER, margin: 51 }, { ...ANSWER, margin: '1' }, { ...ANSWER, fit: 1 }, { ...ANSWER, heard: 2 }, { ...ANSWER, heard: undefined }, { ...ANSWER, symbols: 's x' }, { ...ANSWER, symbols: 'toString' }, { ...ANSWER, symbols: 's '.repeat(400) }, { ...ANSWER, heapMB: -1 }, { type: 'stage', stage: 'x' }, { type: 'ready' }, { type: 'tested', network: true, text: true, left: ['<b>'] }, { type: 'tested', network: 1, text: true, left: [] }, { type: 'error', message: {} }])('%j is refused', x => expect(readMessage(x, VOCAB)).toBeNull());
});

describe('what is saved', () => {
  const round: Round = { bits: '8', pieces: true, part: 2, round: 1, end: 'done', done: 1, openMs: 20, filesMs: 1000, startMs: 2000, ms: 9000, heapMB: 375, words: [{ word: 'fish', secs: 1.4, ms: 1800, heard: 'right', margin: 4, fit: 0, symbols: 's eɪ', sure: true }] };
  it('comes back as it was', () => { expect(readRounds(JSON.stringify({ rounds: [round] }))).toEqual([round]); });
  it('is not trusted', () => {
    for (const x of [null, '', '{', '[]', '{"rounds":5}', '{"rounds":[null,[],{}]}']) expect(readRounds(x)).toEqual([]);
    for (const wrong of [{ part: 3 }, { bits: '16' }, { round: 1e9 }, { round: 1.5 }, { done: 11 }, { end: 'x' }, { pieces: 'yes' }]) expect(readRounds(JSON.stringify({ rounds: [{ ...round, ...wrong }] }))).toEqual([]);
    const [r] = readRounds(JSON.stringify({ rounds: [{ ...round, message: '<b>x</b>', extra: 1, stage: 'x', words: [{ word: 'evil', secs: 1, ms: 1 }, { ...round.words[0], margin: 1e9, heard: 'x', html: 1 }] }] }));
    expect(r).toEqual({ ...round, message: 'b x /b', words: [{ word: 'fish', secs: 1.4, ms: 1800, fit: 0, symbols: 's eɪ', sure: true }] });
    expect(readRounds(JSON.stringify({ rounds: Array(500).fill(round) })).length).toBe(100);
  });
  it('has a mark that is read strictly', () => {
    const mark = { bits: '4', pieces: false, part: 1, round: 10, stage: 'words', done: 9 };
    expect(readMark({ ...mark, x: 1 })).toEqual(mark); for (const wrong of [{ stage: 'x' }, { part: '1' }, { round: 11 }, { done: -1 }, { bits: 8 }]) expect(readMark({ ...mark, ...wrong })).toBeUndefined(); expect(readMark(null)).toBeUndefined();
  });
  it('is shared as numbers and our own words, without sound or dates', () => {
    const shared = report([round, { ...round, end: 'closed', words: [] }], { userAgent: 'x', threads: 1, crossOriginIsolated: true, serviceWorker: false }, null);
    expect(JSON.parse(shared).rounds).toEqual({ all: 2, done: 1, stopped: 0, hidden: 0, failed: 0, closed: 1 }); expect(shared).not.toMatch(/audio|date|"at"|20\d\d-/);
  });
});
