import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Checker, Silent } from '../src/check/start.ts';
import { checkRound, type Held } from '../src/app/check/run.ts';

/** What the worker answers, by its number. Null: nothing at all. */
let act: (n: number, m: { type: string }, say: (x: unknown) => void) => void, made: { ended: boolean }[], store: Map<string, string>;
const TESTED = { type: 'tested', network: true, text: true, left: [] }, ANSWER = { type: 'answer', heard: 0, margin: 3, fit: -0.5, symbols: 's', heapMB: 1 };
const start = { type: 'stage', stage: 'start' }, good = (m: { type: string }, say: (x: unknown) => void) => say(m.type === 'load' ? { type: 'ready', heapMB: 1 } : ANSWER);
const work = vi.hoisted(() => ({ damaged: false, mended: 0 }));
vi.mock('../src/app/check/model.ts', () => ({
  missing: async () => (work.damaged && work.mended ? 5 : 0), mend: async () => { work.mended++; },
  load: async () => { if (work.damaged) throw new Error('A part of the model is damaged.'); return { parts: [], hashes: [], vocab: { s: 1 }, wasm: new Uint8Array(1) }; },
}));
vi.mock('../src/app/check/sound.ts', () => ({ samples: async () => new Float32Array(16000).map((_, i) => Math.sin(i / 8) / 2), hasHiss: () => true, NEEDS_HISS: [] }));
const held = (n = 2): Held[] => ['house', 'hotel', 'horse'].slice(0, n).map(word => ({ id: `say/${word}`, word, clip: 'x', blob: new Blob(), at: 1 })), CHOICE = 'speakeasy:check', BUSY = 'speakeasy:check:busy';

beforeEach(() => {
  vi.useFakeTimers(); made = []; store = new Map([[CHOICE, '{"on":true,"got":true}']]); work.damaged = false; work.mended = 0; act = (_, m, say) => good(m, say);
  vi.stubGlobal('__CHECK_POLICY__', 'p'); vi.stubGlobal('document', { baseURI: 'http://localhost/' }); vi.stubGlobal('caches', {}); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('removeEventListener', () => {}); vi.stubGlobal('dispatchEvent', () => true);
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } });
  vi.stubGlobal('navigator', { locks: { request: (_: string, _o: unknown, work: (l: object) => unknown) => work({}) } });
  vi.spyOn(WebAssembly, 'instantiate').mockRejectedValue(new Error('refused') as never);
  vi.stubGlobal('Worker', class { ended = false; onmessage: ((e: { data: unknown }) => void) | null = null; n = made.push(this); say = (data: unknown) => { setTimeout(() => { if (!this.ended) this.onmessage?.({ data }); }, 1); }; constructor() { this.say(TESTED); } postMessage(m: { type: string }) { act(this.n, m, this.say); } terminate() { this.ended = true; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
/** Lets the clock run until the promise is settled. Gives the result and how long it took. */
async function settled<T>(p: Promise<T>): Promise<[T, number]> { const from = Date.now(); let over = false; const q = p.finally(() => { over = true; }); q.catch(() => {}); while (!over) await vi.advanceTimersByTimeAsync(100); return [await q, Date.now() - from]; }

describe('waiting for a worker', () => {
  const files = { parts: [], hashes: [], vocab: { s: 1 }, wasm: new Uint8Array(1), pieces: true }, open = async () => (await settled(Checker.open()))[0].checker!;
  it('goes on while it gives signs, and not after the whole limit', async () => {
    act = (_, _m, say) => { for (let i = 1; i <= 6; i++) setTimeout(() => say(start), i * 800); setTimeout(() => say({ type: 'ready', heapMB: 1 }), 5500); }; const [, ms] = await settled((await open()).load({ ...files, wasm: new Uint8Array(1) }, () => {}, 1000, 9000)); expect(ms).toBeGreaterThan(5000);
    act = (_, _m, say) => { for (let i = 1; i < 99; i++) setTimeout(() => say(start), i * 800); }; const c = await open(), from = Date.now(); await expect(settled(c.load({ ...files, wasm: new Uint8Array(1) }, () => {}, 1000, 9000))).rejects.toThrow('It took too long.'); expect(Date.now() - from).toBeLessThan(9300); expect(made.at(-1)!.ended).toBe(true);
  });
  it('ends one that gives no sign', async () => { act = () => {}; const c = await open(), from = Date.now(); await expect(settled(c.load({ ...files, wasm: new Uint8Array(1) }, () => {}, 1000, 9000))).rejects.toThrow(Silent); expect(Date.now() - from).toBeLessThan(1300); expect(made.at(-1)!.ended).toBe(true); });
});

describe('a start that fails', () => {
  const run = (signal = new AbortController().signal) => settled(checkRound(held(), signal, () => {}));
  it('is tried once more, with a new worker, and the round is checked', async () => {
    for (const fail of [() => {}, (say: (x: unknown) => void) => { say(start); say({ type: 'error', message: 'Out of memory' }); }]) { made = []; act = (n, m, say) => (n === 1 ? fail(say) : good(m, say)); const [o] = await run(); expect(o.is).toBe('done'); expect(o.is === 'done' && o.checked.map(c => c.tried.margin)).toEqual([3, 3]); expect(made.map(w => w.ended)).toEqual([true, true]); expect(store.has(BUSY)).toBe(false); }
  });
  it('is tried once more when the first word never comes, but not later in the round', async () => {
    let words = 0; act = (n, m, say) => { if (m.type === 'load' || n > 1) good(m, say); }; expect((await run())[0].is).toBe('done'); expect(made).toHaveLength(2);
    made = []; act = (_, m, say) => { if (m.type === 'load' || !words++) good(m, say); }; expect((await run())[0].is).toBe('failed'); expect(made).toHaveLength(1);
  });
  it('is given up after the second time, within a minute', async () => { act = () => {}; const [o, ms] = await run(); expect(o.is).toBe('failed'); expect(made).toHaveLength(2); expect(made.every(w => w.ended)).toBe(true); expect(ms).toBeLessThan(60e3); expect(store.has(BUSY)).toBe(false); });
  it('is not tried again when it was only slow, so nobody waits longer than two minutes', async () => {
    act = (_, _m, say) => { for (let i = 1; i < 60; i++) setTimeout(() => say(start), i * 10_000); }; const [o, ms] = await run(); expect(o.is).toBe('failed'); expect(made).toHaveLength(1); expect(ms).toBeLessThan(125e3);
  });
  it('is not tried again after a crash, with damaged files, after a failed safety test or after nonsense', async () => {
    act = () => {}; store.set(BUSY, '1'); expect((await run())[0].is).toBe('failed'); expect(made).toHaveLength(1); expect(JSON.parse(store.get(CHOICE)!).stops).toBe(1);
    store.set(CHOICE, '{"on":true,"got":true}'); made = []; act = (_, _m, say) => { say(start); say({ type: 'ready', heapMB: 'much' }); }; expect((await run())[0].is).toBe('failed'); expect(made).toHaveLength(1);
    made = []; work.mended = 0; work.damaged = true; expect((await run())[0].is).toBe('gone'); expect(made).toHaveLength(1); work.damaged = false;
    store.set(CHOICE, '{"on":true,"got":true}'); made = []; TESTED.network = false; try { expect((await run())[0].is).toBe('failed'); } finally { TESTED.network = true; } expect(made).toHaveLength(1);
  });
  it('stops at once when the page is left, also in the second try and between the two', async () => {
    for (const after of [500, 25_500, 27_000]) { made = []; act = () => {}; const leave = new AbortController(), p = checkRound(held(), leave.signal, () => {}); await vi.advanceTimersByTimeAsync(after); leave.abort(); const n = made.length; expect(made.every(w => w.ended), `${after}`).toBe(true); expect(store.has(BUSY)).toBe(false); expect((await settled(p))[0].is).toBe('stopped'); await vi.advanceTimersByTimeAsync(90e3); expect(made).toHaveLength(n); }
  });
});
