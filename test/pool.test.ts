import { describe, expect, it } from 'vitest';
import { fill, partHashes } from '../src/files.ts';
import { filesFor, MODELS, PART } from '../src/models.ts';
import { canHoldSeveral, isPhoneOrTablet, ModelPool, Stopped } from '../src/pool.ts';
import type { Loadable } from '../src/pool.ts';
import { readMarker } from '../src/results.ts';

const later = (ms = 5) => new Promise<void>(r => setTimeout(r, ms));

/** Pretend models that take time to load and to end, and a log of what happened. */
function setup(limit = 1) {
  const log: string[] = [];
  let alive = 0, most = 0;
  class Fake implements Loadable {
    ready: Promise<void>;
    private ended?: Promise<void>;
    private fail!: (e: Error) => void;
    constructor(readonly name: string, works: boolean) {
      log.push(`start ${name}`);
      most = Math.max(most, ++alive);
      this.ready = new Promise((ok, no) => { this.fail = no; setTimeout(() => (works ? ok() : no(new Error('broken'))), 10); });
    }
    stop() { this.fail(new Error('stopped')); return this.ended ??= later(10).then(() => { alive--; log.push(`ended ${this.name}`); }); }
  }
  const replaced: string[] = [];
  const pool = new ModelPool<string, Fake>(() => limit, id => replaced.push(id));
  const ask = (id: string, works = true) => pool.request(id, [() => new Fake(id, works)]);
  return { pool, ask, log, replaced, Fake, most: () => most, setLimit: (n: number) => { limit = n; } };
}

describe('model pool', () => {
  it('waits for the old model to end before starting the new one', async () => {
    const { ask, log, replaced, most, pool } = setup();
    await ask('a'); await ask('b');
    expect(log).toEqual(['start a', 'ended a', 'start b']);
    expect([replaced, most(), pool.size]).toEqual([['a'], 1, 1]);
  });
  it('drops a model that is still loading or waiting when another is asked for', async () => {
    const { ask, most, log } = setup();
    const results = await Promise.allSettled([ask('a'), later(3).then(() => ask('b')), later(4).then(() => ask('c'))]);
    expect(results.map(r => r.status)).toEqual(['rejected', 'rejected', 'fulfilled']);
    for (const r of results.slice(0, 2)) expect((r as PromiseRejectedResult).reason).toBeInstanceOf(Stopped);
    expect(most()).toBe(1);
    expect(log).not.toContain('start b');
  });
  it('gives the same model to everyone who asks for it', async () => {
    const { ask, log } = setup();
    const [a, b] = await Promise.all([ask('a'), ask('a')]);
    expect(a).toBe(b);
    expect(log).toEqual(['start a']);
  });
  it('keeps several when allowed, loads them in turn, and shrinks to the newest', async () => {
    const { ask, pool, log, setLimit, replaced } = setup(3);
    await Promise.all([ask('a'), ask('b'), ask('c')]);
    expect(pool.size).toBe(3);
    setLimit(1); pool.shrink();
    expect(replaced).toEqual(['a', 'b']);
    await later(20);
    expect([pool.size, log.filter(l => l.startsWith('ended'))]).toEqual([1, ['ended a', 'ended b']]);
  });
  it('tries the next way when one fails, after the failed one has ended', async () => {
    const { pool, log, Fake } = setup();
    expect((await pool.request('a', [() => new Fake('gpu', false), () => new Fake('cpu', true)])).name).toBe('cpu');
    expect(log).toEqual(['start gpu', 'ended gpu', 'start cpu']);
  });
  it('can load again after a failure', async () => {
    const { ask, pool } = setup();
    await expect(ask('a', false)).rejects.toThrow('broken');
    expect(pool.size).toBe(0);
    await ask('a');
  });
  it('runs one piece of work at a time, and none on a stopped model', async () => {
    const { ask, pool } = setup(2);
    await ask('a'); await ask('b');
    const order: string[] = [];
    await Promise.all(['a', 'b'].map(id => pool.use(id, async m => { order.push(`${m.name} in`); await later(); order.push(`${m.name} out`); })));
    expect(order).toEqual(['a in', 'a out', 'b in', 'b out']);
    await pool.stopAll();
    await expect(pool.use('a', later as never)).rejects.toBeInstanceOf(Stopped);
  });
});

it('allows several models only on a computer that reports plenty of memory', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', android = 'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile';
  expect(canHoldSeveral({ userAgent: mac, deviceMemory: 8, maxTouchPoints: 0 })).toBe(true);
  expect(canHoldSeveral({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', deviceMemory: 16, maxTouchPoints: 10 })).toBe(true);
  expect(canHoldSeveral({ userAgent: mac, maxTouchPoints: 0 })).toBe(false); // Safari
  expect(canHoldSeveral({ userAgent: mac, deviceMemory: 8, maxTouchPoints: 5 })).toBe(false); // iPad
  expect(canHoldSeveral({ userAgent: phone })).toBe(false);
  expect(canHoldSeveral({ userAgent: android, deviceMemory: 12 })).toBe(false);
  expect(canHoldSeveral({ userAgent: mac, deviceMemory: 4 })).toBe(false);
  expect([{ userAgent: mac }, { userAgent: mac, maxTouchPoints: 5 }, { userAgent: phone }, { userAgent: android }].map(isPhoneOrTablet)).toEqual([false, true, true, true]);
});

describe('files in parts', () => {
  const hash = async (b: Uint8Array<ArrayBuffer>) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
  const source = new Uint8Array(PART + 1000).map((_, i) => i * 7);
  const body = (b: Uint8Array<ArrayBuffer>, step = 5_000_003) => new ReadableStream<Uint8Array<ArrayBuffer>>({ start(c) { for (let i = 0; i < b.length; i += step) c.enqueue(b.slice(i, i + step)); c.close(); } });
  it('checks and hands over each part', async () => {
    const hashes = [await hash(source.slice(0, PART)), await hash(source.slice(PART))], out = new Uint8Array(source.length), parts: number[] = [];
    await fill(out, body(source), hashes, () => {}, async p => { parts.push(p.length); });
    expect(parts).toEqual([PART, 1000]);
    expect(await hash(out)).toBe(await hash(source));
    const altered = source.slice(); altered[PART + 5]! ^= 1;
    await expect(fill(out, body(altered), hashes, () => {})).rejects.toThrow('not the expected one');
    await expect(fill(out, body(source.slice(0, -1)), hashes, () => {})).rejects.toThrow('stopped early');
    await expect(fill(out, body(new Uint8Array(source.length + 1)), hashes, () => {})).rejects.toThrow('not the expected one');
  });
  it('has a hash for every part of every file', () => {
    for (const m of MODELS) for (const e of ['wasm', 'webgpu'] as const) for (const f of Object.values(filesFor(m, e))) expect(partHashes(f)).toHaveLength(Math.ceil(f[0] / PART));
  });
});

it('reads crash records with and without the number of models', () => {
  const old = { model: 'ipa', engine: 'wasm', step: 'loading', hidden: false };
  expect(readMarker(old)).toEqual(old);
  expect(readMarker({ ...old, step: 'idle' })?.step).toBe('idle');
  expect(readMarker({ ...old, loaded: 3 })).toEqual({ ...old, loaded: 3 });
  expect(readMarker({ ...old, loaded: '<b>' })).toEqual(old);
});
