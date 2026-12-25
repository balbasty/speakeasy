import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getModels, LIMIT, publish, RELEASED, SITE, summary } from '../scripts/models.ts';
import { folder } from '../src/files.ts';
import { readStatus, RELEASE, speechIn } from '../src/understand/models.ts';

/** Three small models. The two speech models share a file. */
const bytes = (s: string) => new TextEncoder().encode(s), hash = (s: string) => createHash('sha256').update(s).digest('hex');
const model = (id: string, ...files: string[]) => ({ id, repo: `someone/${id}`, revision: 'r1', licence: 'MIT', files: Object.fromEntries(files.map(f => [f, [f.length, hash(f)] as const])) });
const sources = [model('moonshine-base', 'shared', 'base'), model('moonshine-tiny', 'shared', 'tiny'), model('e5-small', 'words', 'match')];
const FILES = ['shared', 'base', 'tiny', 'words', 'match'], ALL = FILES.map(f => `${hash(f)}.bin`).sort();
type Answer = (file: string) => Response | Promise<Response>;
const has: Answer = f => new Response(bytes(f)), none: Answer = () => new Response('', { status: 404 }), busy: Answer = () => new Response('', { status: 429 }), wrong: Answer = () => new Response('<html>');
const unreachable: Answer = () => Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND', message: 'secret.example' } }));

let dir = '';
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'models-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));
const parts = () => readdirSync(dir).filter(f => f.endsWith('.bin')).sort();
/** The three places, a clock that only waiting moves, and a list of what was asked: s, r or h, and the file. */
function places(site: Answer, release: Answer, hub: Answer, slow = 0) {
  const asked: string[] = [], log: string[] = [];
  let time = 0;
  const get = (async (url: string) => {
    const f = FILES.find(x => url === SITE(hash(x)) || url === RELEASED(hash(x)) || sources.some(s => url === folder(s) + x))!, where = url === SITE(hash(f)) ? 's' : url === RELEASED(hash(f)) ? 'r' : 'h';
    asked.push(`${where} ${f}`); time += slow;
    return { s: site, r: release, h: hub }[where]!(f);
  }) as typeof fetch;
  return { asked, log, time: () => time, run: () => getModels(dir, { sources, get, now: () => time, wait: async ms => { time += ms; }, log: m => log.push(m) }) };
}

describe('getting the models for the site', () => {
  it('asks our site first, and nobody else when it has everything', async () => {
    const p = places(has, has, has), { status, fetched } = await p.run();
    expect(status).toEqual({ available: ['moonshine-base', 'moonshine-tiny', 'e5-small'], missing: {} }); expect(parts()).toEqual(ALL); expect(Object.keys(fetched)).toEqual(['Our site']);
    expect(p.asked).toEqual(['s words', 's match', 's shared', 's tiny', 's base']);
    const again = places(busy, busy, busy); expect((await again.run()).status).toEqual(status); expect(again.asked).toEqual([]);
  });
  it('then asks our release, then Hugging Face, and is quiet about a file that is not there', async () => {
    const p = places(none, f => (f === 'match' ? none(f) : has(f)), has), { status, fetched } = await p.run();
    expect(p.asked.slice(0, 5)).toEqual(['s words', 'r words', 's match', 'r match', 'h match']); expect(status.missing).toEqual({}); expect(p.log).toEqual([]);
    expect(Object.keys(fetched)).toEqual(['Our release', 'Hugging Face']);
  });
  it.each([['our site', wrong, has, has, 'r words'], ['our release', none, wrong, has, 'h words']])('refuses a wrong file from %s and asks the next', async (_, s, r, h, then) => {
    const p = places(s, r, h); expect((await p.run()).status.missing).toEqual({}); expect(p.asked).toContain(then); expect(parts()).toEqual(ALL);
    for (const f of FILES) expect(readFileSync(join(dir, `${hash(f)}.bin`), 'utf8')).toBe(f);
  });
  it('refuses a wrong file from Hugging Face', async () => { const p = places(none, none, wrong), { status } = await p.run(); expect(status.missing['e5-small']).toBe('Our site: status 404; Our release: status 404; Hugging Face: not the expected file'); expect(parts()).toEqual([]); });
  it('stops asking a place that refuses twice', async () => {
    const p = places(busy, none, busy), { status } = await p.run();
    expect(p.asked.filter(a => a.startsWith('s'))).toHaveLength(2); expect(p.asked.filter(a => a.startsWith('h'))).toHaveLength(2);
    expect(status).toEqual({ available: [], missing: Object.fromEntries(sources.map(s => [s.id, 'Our site: status 429; Our release: status 404; Hugging Face: status 429'])) });
    expect(p.time()).toBeLessThan(10_000);
  });
  it('tries again after a short break, as asked', async () => {
    let n = 0;
    const p = places(none, none, f => (n++ ? has(f) : new Response('', { status: 503, headers: { 'retry-after': '12' } })));
    expect((await p.run()).status.missing).toEqual({}); expect(p.time()).toBe(12_000);
  });
  it('begins nothing after its limit', async () => {
    const p = places(has, has, has, 40_000), { status } = await p.run();
    expect(p.asked).toHaveLength(3); expect(p.time()).toBeLessThan(LIMIT + 40_000); expect(status.available).toEqual(['e5-small']); expect(status.missing['moonshine-base']).toMatch(/out of time/);
  });
  it('gives reasons that hold no address', async () => {
    const p = places(unreachable, unreachable, unreachable), { status } = await p.run();
    expect(status.missing['e5-small']).toBe('Our site: no connection (ENOTFOUND); Our release: no connection (ENOTFOUND); Hugging Face: no connection (ENOTFOUND)'); expect(JSON.stringify(status) + p.log.join()).not.toMatch(/https?:|secret/);
    expect(p.time()).toBeLessThan(60_000);
  });
  it('looks in the release that the workflow makes', () => expect(readFileSync(new URL('../.github/workflows/store-model-files.yml', import.meta.url), 'utf8')).toContain(`gh release create ${RELEASE} `));
});

describe('what is published', () => {
  const but = (gone: string): Answer => f => (f === gone ? none(f) : has(f));
  it('has no part of a model that is not whole, but keeps what another one needs', async () => {
    await places(but('base'), but('base'), but('base')).run();
    writeFileSync(join(dir, `${hash('base')}.bin`), 'broken'); writeFileSync(join(dir, `${'0'.repeat(64)}.bin`), 'old');
    const status = publish(dir, sources); expect(status.available).toEqual(['moonshine-tiny', 'e5-small']); expect(status.missing).toEqual({ 'moonshine-base': 'Our site: status 404; Our release: status 404; Hugging Face: status 404' });
    expect(parts()).toEqual(ALL.filter(f => f !== `${hash('base')}.bin`)); expect(readStatus(JSON.parse(readFileSync(join(dir, 'status.json'), 'utf8')))).toEqual(status);
    expect(speechIn(status)).toEqual(['moonshine-tiny']); expect(summary(status)).toMatch(/MISSING[^]*moonshine-base: Our site: status 404/);
  });
  it('offers nothing without the matching model, or when the models were never asked for', async () => {
    await places(but('match'), none, none).run(); const status = publish(dir, sources);
    expect(speechIn(status)).toEqual([]); expect(status.available).toEqual(['moonshine-base', 'moonshine-tiny']); expect(parts()).not.toContain(`${hash('words')}.bin`);
    const bare = join(dir, 'x'); expect(publish(bare, sources).missing).toEqual({ 'moonshine-base': 'not fetched', 'moonshine-tiny': 'not fetched', 'e5-small': 'not fetched' }); expect(existsSync(join(bare, 'status.json'))).toBe(true);
  });
  it('is read with care by the page', () => { for (const x of [null, 1, [], {}, { available: 'x', missing: {} }, { available: [1], missing: {} }, { available: [], missing: { a: 1 } }]) { expect(readStatus(x)).toBeNull(); expect(speechIn(readStatus(x))).toEqual([]); } });
});
