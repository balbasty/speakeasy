import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { asText, drawings, packed } from '../scripts/drawings.ts';
import { print, worker } from '../scripts/worker.ts';

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8'), SITE = 'https://app.example/';
type Files = Record<string, string>;
/** A site, and a browser that keeps what a worker stores. Each version of the worker sees the same store. */
function browser() {
  const kept = new Map<string, Map<string, Response>>(), asked: string[] = [], site: { files: Files; hangs?: boolean } = { files: {} }, updates: number[] = [];
  const cache = (name: string) => { if (!kept.has(name)) kept.set(name, new Map()); const m = kept.get(name)!, key = (r: string | { url: string }) => (typeof r === 'string' ? r : r.url); return { match: async (r: string) => m.get(key(r))?.clone(), put: async (r: string, v: Response) => { m.set(key(r), v); }, delete: async (r: string) => m.delete(key(r)), keys: async () => [...m.keys()].map(url => ({ url })) }; };
  const caches = { open: async (n: string) => cache(n), keys: async () => [...kept.keys()], delete: async (n: string) => kept.delete(n), match: async (r: string, { cacheName }: { cacheName: string }) => kept.get(cacheName)?.get(r)?.clone() };
  const fetched = async (r: string | { url: string }) => { const path = (typeof r === 'string' ? r : r.url).slice(SITE.length); asked.push(path); if (site.hangs) return new Promise<Response>(() => {}); const body = site.files[path]; return new Response(body ?? '', { status: body === undefined ? 404 : 200 }); };
  function start(version: string, files: Files, { windows = 1 } = {}) {
    const on: Record<string, (e: unknown) => void> = {}, prints = Object.fromEntries(Object.entries(files).filter(([f]) => f).map(([f, b]) => [f, print(b)]));
    const self = { addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; }, skipWaiting: async () => {}, clients: { matchAll: async () => Array(windows).fill({ postMessage() {} }), claim: async () => {} }, registration: { update: async () => { updates.push(1); } }, navigator: {} };
    runInNewContext(worker(read('../src/app/sw.js'), version, Object.keys(files), {}, {}, prints), { self, caches, location: { href: `${SITE}sw.js`, origin: SITE.slice(0, -1) }, URL, Response, Request, crypto: webcrypto, Uint8Array, AbortSignal, setTimeout: (f: (x?: unknown) => void, ms: number, x?: unknown) => setTimeout(f, ms / 100, x), fetch: fetched });
    const run = async (type: string, e: object) => { const jobs: Promise<unknown>[] = []; let answer: Promise<Response> | undefined; on[type]!({ ...e, waitUntil: (p: Promise<unknown>) => jobs.push(p), respondWith: (p: Promise<Response>) => { answer = p; } }); const r = await answer; if (!site.hangs) for (const j of jobs) await j; return r; };
    return { install: () => run('install', {}), tidy: () => run('message', { data: { tidy: Object.keys(files).map(f => SITE + f) } }), get: async (path: string, mode = 'cors') => (await run('fetch', { request: { method: 'GET', url: SITE + path, mode, headers: new Headers() } }))?.text() };
  }
  return { kept, asked, site, updates, start };
}
const page = (script: string) => `<script src="./assets/${script}.js"></script>`;
const ONE: Files = { '': page('one'), 'assets/one.js': '1', 'assets/same.js': 'same', 'icon.svg': 'old' }, TWO: Files = { '': page('two'), 'assets/two.js': '2', 'assets/same.js': 'same', 'icon.svg': 'new' };

describe('the worker', () => {
  it('fetches only what a release has changed', async () => {
    const b = browser(); b.site.files = ONE; await b.start('1', ONE).install(); expect(b.asked.sort()).toEqual(Object.keys(ONE).sort());
    b.asked.length = 0; b.site.files = TWO; await b.start('2', TWO).install(); expect(b.asked.sort()).toEqual(['', 'assets/two.js', 'icon.svg']); expect([...b.kept.get('speakeasy:app-2')!.keys()].sort()).toEqual(Object.keys(TWO).map(f => SITE + f).sort());
  });
  it('never stores a page or a file of another version, and goes on from where it was', async () => {
    const b = browser(), two = b.start('2', TWO); b.site.files = { ...TWO, '': ONE['']! }; await expect(two.install()).rejects.toThrow('the page');
    b.site.files = { ...TWO, 'icon.svg': 'old' }; await expect(two.install()).rejects.toThrow('icon.svg'); b.asked.length = 0; b.site.files = TWO; await two.install(); expect(b.asked).not.toContain('assets/two.js');
  });
  it('opens the stored page at once, also when the network hangs', async () => { const b = browser(); b.site.files = ONE; const one = b.start('1', ONE); await one.install(); b.site.hangs = true; expect(await one.get('', 'navigate')).toBe(page('one')); });
  it('shows an old version once at most, even when the new one cannot be stored', async () => {
    const b = browser(); b.site.files = ONE; const one = b.start('1', ONE); await one.install(); expect(await one.get('', 'navigate')).toBe(page('one')); expect(b.updates).toHaveLength(0);
    b.site.files = TWO; expect(await one.get('', 'navigate')).toBe(page('one')); expect(b.updates).toHaveLength(1); expect(await one.get('', 'navigate')).toBe(page('two'));
    b.site.hangs = true; expect(await one.get('', 'navigate')).toBe(page('one')); b.site.hangs = false; // not held up either
    b.site.files = ONE; await one.get('', 'navigate'); b.site.files = { '': 'Please sign in to this wireless network' }; expect(await one.get('', 'navigate')).toBe(page('one')); expect(await one.get('', 'navigate')).toBe(page('one')); // a page that is not ours means nothing
  });
  it('still has the files of the version before, until no page needs them', async () => {
    const b = browser(); b.site.files = ONE; await b.start('1', ONE).install(); b.site.files = TWO; const many = b.start('2', TWO, { windows: 2 }); await many.install(); await many.tidy();
    expect(await many.get('assets/one.js')).toBe('1'); await b.start('2', TWO).tidy(); expect([...b.kept.keys()].filter(k => k.includes('app-'))).toEqual(['speakeasy:app-2']);
  });
});

describe('the drawings of the panel', () => {
  const all = drawings();
  it('are there for every entrance, and only pictures', () => {
    expect(Object.keys(all).sort()).toEqual(read('../index.html').match(/name="entrances" content="([^"]+)"/)![1]!.split(' ').map(w => w.split(':')[0]).sort());
    for (const svg of Object.values(all)) { expect(svg).toMatch(/^<svg class="art street"[^>]*aria-hidden="true">.*<\/svg>$/s); expect(svg).not.toMatch(/<script|<style|<foreignObject| style=| on\w+=|href="(?!#)|undefined|\[object|NaN/i); }
  });
  it('are whole again after packing', () => { const { tags, ways } = packed(all); for (const [name, at] of Object.entries(ways)) expect(at.map(i => tags[i]).join('')).toBe(all[name]); });
  it('are written as text safely', () => { expect(asText({ type: 'p', props: { title: '"<', children: ['a<b', 1, null, false] } } as never)).toBe('<p title="&quot;&lt;">a&lt;b1</p>'); });
});
