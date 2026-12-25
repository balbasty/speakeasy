import { describe, expect, it } from 'vitest';
import { download } from '../scripts/download.ts';
import { EMPTY, readMarker, readSaved, report, summarise } from '../src/trial-examiner/results.ts';
import type { Attempt } from '../src/trial-examiner/results.ts';

const base: Attempt = { speech: 'moonshine-base', together: true, where: 'dog', kind: 'reply', secs: 4, ms: 1000, times: { hear: 900, match: 100 }, heard: 'My secret words', chose: ['the cost'], share: 0.8, good: true };
const silent: Attempt = { speech: 'moonshine-base', together: true, where: 'dog', kind: 'nothing', secs: 4, ms: 1000, times: { hear: 1000 }, heard: '', chose: [] };
const saved = { ...EMPTY, attempts: [base, { ...base, good: false, right: null, ms: 3000 }, { ...base, kind: 'unsure' as const, tapped: 'the dog', chose: ['the dog'] }, { ...base, kind: 'unsure' as const, tapped: null, good: false }, silent, { ...base, together: false, kind: 'problem' as const, problem: 'no memory', ms: 9 }] };

describe('the results of the examiner trial', () => {
  it('count what the model did by itself apart from what the reader tapped', () => {
    expect(summarise(saved)).toMatchObject([{ together: true, turns: 5, good: 1, bad: 1, asked: 2, guessed: 1, nothing: 1, problems: 0, ms: 1000, times: { hear: 900, match: 100 } }, { together: false, turns: 1, problems: 1, times: {} }]);
  });
  it('leave the words out unless asked', () => {
    const device = { userAgent: 'x', threads: 2 };
    expect(report(saved, device, false)).not.toMatch(/secret|"heard"/); expect(JSON.parse(report(saved, device, false)).turns[0].words).toBe(3);
    expect(report(saved, device, true)).toContain('My secret words');
  });
  it('come back as they were saved, and nothing else does', () => {
    expect(readSaved(JSON.stringify(saved))).toEqual(saved);
    expect(readSaved(JSON.stringify({ attempts: [null, 1, { ...base, speech: 'other' }, { ...base, kind: 'x' }, { ...base, chose: 'x' }, { ...base, times: { hear: 'x', __proto__: 1 }, extra: 1, right: 5 }], loads: [{}], crashes: ['x'] }))).toEqual({ attempts: [{ ...base, times: {} }], loads: [], crashes: [] });
    for (const x of [null, '', '{', '[]', '5']) expect(readSaved(x)).toEqual(EMPTY);
    expect(readMarker({ speech: 'moonshine-tiny', together: false, step: 'hear', models: ['hear', 5], hidden: 1 })).toEqual({ speech: 'moonshine-tiny', together: false, step: 'hear', models: ['hear'], hidden: false });
    expect(readMarker({ step: 'hear' })).toBeUndefined();
  });
});

describe('getting a model file', () => {
  const waits: number[] = [], wait = async (ms: number) => { waits.push(ms); }, ok = (b: Uint8Array) => b.length === 3, good = () => new Response(new Uint8Array(3));
  const site = (...answers: (() => Response)[]) => { let n = 0; return Object.assign(async () => answers[Math.min(n++, answers.length - 1)]!(), { times: () => n }) as unknown as typeof fetch & { times(): number }; };
  it('tries again when the site is busy, breaks off or sends something else', async () => {
    waits.length = 0;
    const get = site(() => new Response('', { status: 429, headers: { 'retry-after': '30' } }), () => { throw new TypeError('fetch failed'); }, () => new Response('<html>'), good);
    expect(await download('u', { ok, until: Date.now() + 1e6, get, wait })).toHaveLength(3); expect(waits).toEqual([30_000, 10_000, 20_000]);
  });
  it('gives up with the reason, after six tries or when the time is up', async () => {
    const down = site(() => new Response('', { status: 503 })), late = site(() => new Response('', { status: 503 }));
    await expect(download('u', { ok, until: Date.now() + 1e6, get: down, wait })).rejects.toThrow('status 503, after 6 tries'); expect(down.times()).toBe(6);
    await expect(download('u', { ok, until: Date.now() + 2000, get: late, wait })).rejects.toThrow('after 1 try');
  });
});
