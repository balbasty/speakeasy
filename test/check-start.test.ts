import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Checker, Silent } from '../src/check/start.ts';
import { Session, type Outcome } from '../src/app/check/session.ts';

/** What the worker answers, by its number. Null: nothing at all. */
let act: (n: number, m: { type: string }, say: (x: unknown) => void) => void, made: { ended: boolean }[], store: Map<string, string>;
const TESTED = { type: 'tested', network: true, text: true, left: [] }, ANSWER = { type: 'answer', heard: 0, margin: 3, fit: -0.5, symbols: 's', heapMB: 1 };
const start = { type: 'stage', stage: 'start' }, good = (m: { type: string }, say: (x: unknown) => void) => say(m.type === 'load' ? { type: 'ready', heapMB: 1 } : ANSWER);
const work = vi.hoisted(() => ({ damaged: false, mended: 0 }));
vi.mock('../src/app/check/model.ts', () => ({
  missing: async () => (work.damaged && work.mended ? 5 : 0), mend: async () => { work.mended++; },
  load: async () => { if (work.damaged) throw new Error('A part of the model is damaged.'); return { parts: [], hashes: [], vocab: { s: 1 }, wasm: new Uint8Array(1) }; },
}));
vi.mock('../src/app/check/sound.ts', () => ({ samples: async () => new Float32Array(16000).map((_, i) => Math.sin(i / 8) / 2), hasHiss: () => true, needsHiss: () => false }));
const WORDS = ['house', 'hotel', 'horse'], CHOICE = 'speakeasy:check', BUSY = 'speakeasy:check:busy', blob = new Blob();

beforeEach(() => {
  vi.useFakeTimers(); made = []; store = new Map([[CHOICE, '{"on":true,"got":true}']]); work.damaged = false; work.mended = 0; act = (_, m, say) => good(m, say);
  vi.stubGlobal('__CHECK_POLICY__', 'p'); vi.stubGlobal('document', { baseURI: 'http://localhost/', hidden: false, addEventListener() {}, removeEventListener() {} }); vi.stubGlobal('caches', {}); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('removeEventListener', () => {}); vi.stubGlobal('dispatchEvent', () => true);
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } });
  vi.stubGlobal('navigator', { locks: { request: (_: string, _o: unknown, work: (l: object) => unknown) => work({}) } });
  vi.spyOn(WebAssembly, 'instantiate').mockRejectedValue(new Error('refused') as never);
  vi.stubGlobal('Worker', class { ended = false; onmessage: ((e: { data: unknown }) => void) | null = null; n = made.push(this); say = (data: unknown) => { setTimeout(() => { if (!this.ended) this.onmessage?.({ data }); }, 1); }; constructor() { this.say(TESTED); } postMessage(m: { type: string }) { act(this.n, m, this.say); } terminate() { this.ended = true; } });
});
afterEach(async () => { await vi.advanceTimersByTimeAsync(5000); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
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

const checked = (o: Outcome) => (o.is === 'done' ? o.tried.margin : o.is);
/** Checks some words in one session, one after the other. */
const words = async (n = 2, s = new Session()) => { const out: Outcome[] = []; for (const w of WORDS.slice(0, n)) out.push((await settled(s.check(w, blob, 1, () => {})))[0]); return { s, out: out.map(checked) }; };
const last = () => JSON.parse(store.get(CHOICE)!) as Record<string, unknown>, open = () => made.filter(w => !w.ended).length;

describe('one worker for a round', () => {
  it('starts at the first word, stays, and ends at once', async () => {
    const stages: boolean[] = [], s = new Session(); expect(made).toHaveLength(0); expect((await settled(s.check('house', blob, 1, x => stages.push(x))))[0].is).toBe('done'); await settled(s.check('hotel', blob, 2, x => stages.push(x)));
    expect(stages).toEqual([false, true, true]); expect(made).toHaveLength(1); expect(open()).toBe(1); expect(store.get(BUSY)).toBe('1'); s.end(); expect(open()).toBe(0); expect(store.has(BUSY)).toBe(false);
    expect((await words(1, s)).out).toEqual([3]); expect(made).toHaveLength(2); s.end();
  });
  it('hears one word at a time, also after ten quick taps', async () => {
    let now = 0, most = 0; act = (_, m, say) => { if (m.type === 'load') return good(m, say); most = Math.max(most, ++now); setTimeout(() => { now--; say(ANSWER); }, 50); };
    const s = new Session(), all = Array.from({ length: 10 }, (_, i) => s.check('house', blob, i, () => {})); const [out] = await settled(Promise.all(all)); expect(out.map(checked)).toEqual(Array(10).fill(3)); expect([made.length, most]).toEqual([1, 1]); s.end();
  });
  it('starts another one after an error, and goes on', async () => {
    let n = 0; act = (_, m, say) => { if (m.type !== 'load' && ++n === 2) say({ type: 'error', message: 'Out of memory' }); else good(m, say); }; const { out, s } = await words(3); expect(out).toEqual([3, 'failed', 3]); expect(made).toHaveLength(2); expect(open()).toBe(1); s.end();
  });
  it('gives a word that makes no sense as not clear, and goes on', async () => { act = (_, m, say) => { if (m.type === 'load') good(m, say); else say({ ...ANSWER, margin: NaN }); }; const s = new Session(), [o] = await settled(s.check('house', blob, 1, () => {})); expect(o).toMatchObject({ is: 'done', tried: { clear: false, margin: 0 } }); expect(open()).toBe(1); s.end(); });
  it('says that another tab has the model, and leaves its mark alone', async () => { store.set(BUSY, '1'); vi.stubGlobal('navigator', { locks: { request: async (_: string, _o: unknown, work: (l: object | null) => unknown) => work(null) } }); expect((await words(1)).out).toEqual(['busy']); expect(store.get(BUSY)).toBe('1'); expect(made).toHaveLength(0); });
});

describe('after a page that died', () => {
  it('the model goes after every word, and stays that way', async () => {
    store.set(BUSY, '1'); const { out, s } = await words(3); expect(out).toEqual([3, 3, 3]); expect(made).toHaveLength(3); expect(open()).toBe(0); expect(store.has(BUSY)).toBe(false); expect(last()).toMatchObject({ on: true, stops: 0, each: true });
    s.end(); made = []; await words(2); expect(made).toHaveLength(2);
  });
  it('twice in a row, the check goes off', async () => { store.set(BUSY, '1'); store.set(CHOICE, '{"on":true,"got":true,"stops":1,"each":true}'); expect((await words(1)).out).toEqual(['off']); expect(made).toHaveLength(0); expect(last()).toMatchObject({ on: false, no: true, stops: 2, told: true }); expect(store.has(BUSY)).toBe(false); });
});

describe('a start that fails', () => {
  it('is tried once more, with a new worker', async () => {
    for (const fail of [() => {}, (say: (x: unknown) => void) => { say(start); say({ type: 'error', message: 'Out of memory' }); }]) { made = []; act = (n, m, say) => (n === 1 ? fail(say) : good(m, say)); const { out, s } = await words(); expect(out).toEqual([3, 3]); expect(made.map(w => w.ended)).toEqual([true, false]); s.end(); }
  });
  it('is tried once more when the first word never comes, but not later', async () => {
    act = (n, m, say) => { if (m.type === 'load' || n > 1) good(m, say); }; const a = await words(1); expect(a.out).toEqual([3]); expect(made).toHaveLength(2); a.s.end();
    let n = 0; made = []; act = (_, m, say) => { if (m.type === 'load' || !n++) good(m, say); }; expect((await words(2)).out).toEqual([3, 'failed']); expect(made).toHaveLength(1); expect(open()).toBe(0);
  });
  it('is given up after the second time, within a minute', async () => { act = () => {}; const from = Date.now(); expect((await words(1)).out).toEqual(['failed']); expect(made).toHaveLength(2); expect(open()).toBe(0); expect(Date.now() - from).toBeLessThan(60e3); expect(store.has(BUSY)).toBe(false); });
  it('is not tried again when it was only slow, so nobody waits longer than two minutes', async () => {
    act = (_, _m, say) => { for (let i = 1; i < 60; i++) setTimeout(() => say(start), i * 10_000); }; const from = Date.now(); expect((await words(1)).out).toEqual(['failed']); expect(made).toHaveLength(1); expect(Date.now() - from).toBeLessThan(125e3);
  });
  it('is not tried again after a crash, with damaged files, after a failed safety test or after nonsense', async () => {
    act = () => {}; store.set(BUSY, '1'); expect((await words(1)).out).toEqual(['failed']); expect(made).toHaveLength(1); expect(last().stops).toBe(1);
    store.set(CHOICE, '{"on":true,"got":true}'); made = []; act = (_, _m, say) => { say(start); say({ type: 'ready', heapMB: 'much' }); }; expect((await words(1)).out).toEqual(['failed']); expect(made).toHaveLength(1);
    made = []; work.mended = 0; work.damaged = true; expect((await words(1)).out).toEqual(['gone']); expect(made).toHaveLength(1); work.damaged = false;
    store.set(CHOICE, '{"on":true,"got":true}'); made = []; TESTED.network = false; try { expect((await words(1)).out).toEqual(['failed']); } finally { TESTED.network = true; } expect(made).toHaveLength(1); expect(open()).toBe(0);
  });
  it('stops at once when the page is left, also in the second try and between the two', async () => {
    for (const after of [500, 25_500, 27_000]) { made = []; act = () => {}; const s = new Session(), p = s.check('house', blob, 1, () => {}); await vi.advanceTimersByTimeAsync(after); s.end(); const n = made.length; expect(open(), `${after}`).toBe(0); expect(store.has(BUSY)).toBe(false); expect((await settled(p))[0].is).toBe('stopped'); await vi.advanceTimersByTimeAsync(90e3); expect(made).toHaveLength(n); }
  });
});
