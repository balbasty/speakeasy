import { describe, expect, it } from 'vitest';
import { ModelFailed } from '../src/errors.ts';
import type { News } from '../src/understand/engine.ts';
import { EMPTY, noted, readMarker, readSaved, report, summarise } from '../src/trial-examiner/results.ts';
import type { Attempt, Start } from '../src/trial-examiner/results.ts';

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
    expect(readSaved(JSON.stringify({ attempts: [null, 1, { ...base, speech: 'other' }, { ...base, kind: 'x' }, { ...base, chose: 'x' }, { ...base, times: { hear: 'x', __proto__: 1 }, extra: 1, right: 5 }], loads: [{}], crashes: ['x'], starts: [{ n: 1 }, null] }))).toEqual({ ...EMPTY, attempts: [{ ...base, times: {} }] });
    for (const x of [null, '', '{', '[]', '5']) expect(readSaved(x)).toEqual(EMPTY);
    expect(readMarker({ speech: 'moonshine-tiny', together: false, step: 'hear', models: ['hear', 5], hidden: 1 })).toEqual({ speech: 'moonshine-tiny', together: false, step: 'hear', models: ['hear'], hidden: false });
    expect(readMarker({ step: 'hear' })).toBeUndefined();
  });
});

describe('the list of engine starts', () => {
  const two = { threads: 2, together: true }, one = { threads: 1, together: true }, apart = { threads: 1, together: false }, bad = new ModelFailed('A helper stopped (https://x.example/engine/a.mjs?1, line 3)', 'engine', 2, 'match');
  const play = (...news: News[]) => { let n = 0; return news.reduce<Start[]>((s, x) => noted(s, x, 'moonshine-tiny', x.is === 'start' ? ++n : n), []); };
  it('says what was tried after a failure, and whether it helped', () => {
    const starts = play({ is: 'start', mode: two, roles: ['hear', 'match'] }, { is: 'failed', error: bad, next: one }, { is: 'start', mode: one, roles: ['hear', 'match'] }, { is: 'failed', error: bad, seconds: 4, next: apart }, { is: 'start', mode: apart, roles: ['match'] }, { is: 'works', mode: apart });
    expect(starts).toMatchObject([{ n: 1, threads: 2, failed: { next: 'one thread', recovered: true, message: 'A helper stopped (a.mjs, line 3)' } }, { n: 2, threads: 1, failed: { next: 'one model at a time', secs: 4, recovered: true } }, { n: 3, together: false, works: true }]);
    expect(noted(starts, { is: 'works', mode: apart }, 'moonshine-tiny', 3)).toBe(starts);
    const saved = { ...EMPTY, starts }, shared = JSON.parse(report(saved, { userAgent: 'x', threads: 2, crossOriginIsolated: true, serviceWorker: false }, false));
    expect(readSaved(JSON.stringify(saved))).toEqual(saved); expect(shared.starts).toHaveLength(3); expect(shared.failures).toHaveLength(2); expect(shared.failures[0]).toMatchObject({ n: 1, stage: 'engine', model: 'match', threads: 2, recovered: true }); expect(shared.device.crossOriginIsolated).toBe(true);
  });
  it('says so when nothing helped', () => {
    const starts = play({ is: 'start', mode: one, roles: ['hear', 'match'] }, { is: 'failed', error: bad, next: apart }, { is: 'start', mode: apart, roles: ['match'] }, { is: 'failed', error: bad, next: null });
    expect(starts.map(s => [s.failed!.next, s.failed!.recovered])).toEqual([['one model at a time', false], [null, undefined]]);
  });
});
