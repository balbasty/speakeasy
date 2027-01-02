import { webcrypto } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Known } from '../scripts/audio-lines.ts';
import { bundlesOf, familiesOf, joined, largest, LEAST, MOST } from '../scripts/bundles.ts';
import { current, layoutOf, pinsOf, roles } from '../scripts/people.ts';
import { packOf, print, worker } from '../scripts/worker.ts';
import { voicesOf, type Offers } from '../src/app/examiner/voice.ts';
import { cutter, groupOf } from '../src/app/lib/bundle.js';
import { Player, type Sound } from '../src/app/lib/player.ts';
import { linesOf } from '../src/app/lib/types.ts';

/** Sounds with every byte in them, line ends too, so that nothing in them is taken for something else. */
const sound = (n: number, size = 700) => Uint8Array.from({ length: size + n }, (_, i) => (i * 7 + n) % 256), same = (a: Uint8Array | undefined, b: Uint8Array) => !!a && Buffer.from(a).equals(b);
const IDS = ['hello', 'songs-intro', 'songs-1-ask', 'songs-1-back', 'songs-2-ask', 'bye'], SOUNDS: Record<string, Uint8Array> = Object.fromEntries(IDS.map((id, n) => [id, sound(n)])), known: Known = Object.fromEntries(IDS.map(id => [id, [SOUNDS[id]!.length, print(SOUNDS[id]!)] as const]));
const FAMILIES = ['songs-'], { mark, files } = bundlesOf('one', 'george', IDS, FAMILIES, known), made: Record<string, Buffer> = Object.fromEntries(Object.entries(files).map(([at, ids]) => [at, joined(ids, id => SOUNDS[id]!)]));
const at = (group: string) => `audio/people/george/one/${mark}/${group}.bin`, single = (id: string) => `audio/people/george/one/${id}.mp3`;
const cut = (whole: Uint8Array, size = whole.length) => { const out: Record<string, Uint8Array> = {}, push = cutter((id, s) => { out[id] = s; }); for (let n = 0; n < whole.length; n += size) push(whole.subarray(n, n + size)); return out; };

describe('which sounds are in one file', () => {
  it('goes by how their ids begin', () => {
    expect(IDS.concat('songs', 'song-1-a', 'topic-x', 'topic').map(id => groupOf(id, ['songs-', 'topic']))).toEqual(['', '', 'songs-1', 'songs-1', 'songs-2', '', '', '', 'topic', 'topic']);
    const sizes = new Map([['a-1-x', 30], ['a-2-x', 30], ['a-intro', 5], ['b-1', 30], ['c-1', 5], ['d-text', 40], ['d-again', 40]]); expect(familiesOf(sizes, 50, 20)).toEqual(['a-', 'b', 'd']); // `d` has no items, so it stays whole
  });
  it('has each sound once, and only those of the person', () => { const { beep: _, ...few } = { beep: 0, ...known }; delete (few as Record<string, unknown>)['songs-2-ask']; expect(Object.values(files).flat().sort()).toEqual([...IDS].sort()); expect(files).toEqual({ [at('other')]: ['hello', 'songs-intro', 'bye'], [at('songs-1')]: ['songs-1-ask', 'songs-1-back'], [at('songs-2')]: ['songs-2-ask'] }); expect(Object.values(bundlesOf('one', 'george', IDS, FAMILIES, few as Known).files)).toHaveLength(2); });
  it('has other addresses when a sound changes, or what is in which file', () => { const marks = [known, { ...known, bye: [known['bye']![0], '0'.repeat(16)] as const }].map(k => bundlesOf('one', 'george', IDS, FAMILIES, k).mark).concat(bundlesOf('one', 'george', IDS, [], known).mark, bundlesOf('one', 'george', IDS.toReversed(), FAMILIES, known).mark); expect(new Set(marks).size).toBe(4); expect(bundlesOf('one', 'george', IDS, FAMILIES, known).mark).toBe(mark); });
  it('suits every exam: many fewer files, and none of them large', () => {
    const all = roles().filter(r => r.own?.pack), pins = pinsOf(all); expect(pins.length).toBeGreaterThan(30);
    for (const p of pins) {
      const r = all.find(x => x.name === p.name)!, now = current(r, p.pack.sounds), lists = Object.values(p.files); expect(lists.flat().sort(), p.name).toEqual(Object.keys(now).sort()); expect(lists.length, p.name).toBeLessThan(100);
      for (const ids of lists) { const size = ids.reduce((n, id) => n + now[id]![0], 0); expect(size, `${p.name} ${ids[0]}`).toBeLessThan(1.5e6); }
      const { families } = layoutOf(r.exam, all.filter(x => x.id === r.id).map(x => current(x, x.own!.pack!.sounds))), order = linesOf(r.exam).map(l => l.id); expect(bundlesOf(r.id, r.person.id, order, families, now).files, p.name).toEqual(p.files);
    }
    expect(MOST).toBeGreaterThan(LEAST); expect(largest(['a', 'b', 'c'], [{ a: [1, 'x'], c: [5, 'x'] }, { a: [2, 'x'] }])).toEqual(new Map([['a', 2], ['c', 5]]));
  });
});

describe('a bundle', () => {
  const whole = made[at('songs-1')]!, here = (out: Record<string, Uint8Array>) => Object.keys(out).filter(id => same(out[id], SOUNDS[id]!));
  it('gives back each sound to the byte, however it arrives', () => { for (const size of [1, 7, 23, 700, 1e6]) expect(here(cut(whole, size)), String(size)).toEqual(['songs-1-ask', 'songs-1-back']); });
  it('of real sounds does too', () => { const folder = new URL('../public/audio/gese-5/', import.meta.url); expect(existsSync(folder)).toBe(true); const ids = readdirSync(folder).slice(0, 40).map(f => f.slice(0, -4)), of = (id: string) => readFileSync(new URL(`${id}.mp3`, folder)), out = cut(joined(ids, of), 16_384); expect(ids.every(id => same(out[id], of(id)))).toBe(true); });
  it('gives each sound as soon as its bytes are there', () => { const found: string[] = [], push = cutter(id => found.push(id)), head = whole.indexOf(10) + 1; push(whole.subarray(0, head + 701)); expect(found).toEqual([]); push(whole.subarray(head + 701, head + 702)); expect(found).toEqual(['songs-1-ask']); });
  it('that is cut short gives only what is whole', () => { expect(here(cut(whole.subarray(0, -1), 100))).toEqual(['songs-1-ask']); expect(Object.keys(cut(whole.subarray(0, -1)))).toEqual(['songs-1-ask']); expect(cut(whole.subarray(0, 9))).toEqual({}); expect(cut(whole.subarray(0, 0))).toEqual({}); });
  it('with a broken beginning gives nothing', () => { const bad = Buffer.from(whole); bad[1] = 0; expect(() => cut(bad)).toThrow(); expect(() => cut(Buffer.from('<html>\n</html>'))).toThrow(); });
});

/** The site has only bundles. `swap` changes them on their way. */
const SITE = 'https://app.example/', binary = { headers: { 'content-type': 'application/octet-stream' } };
describe('the service worker', () => {
  function run({ swap = (_: string, b: Uint8Array): Uint8Array | null => b, kept = new Map<string, Response>(), full = false } = {}) {
    const on: Record<string, (e: unknown) => void> = {}, told: Record<string, { have: number; total: number; state: string; why?: string }>[] = [], asked: string[] = [], page = { postMessage: (m: never) => told.push(m) }, gate: { shut: Promise<void> | null } = { shut: null };
    const store = { put: async (k: string, v: Response) => { if (full) throw new DOMException('', 'QuotaExceededError'); kept.set(k, v); }, keys: async () => [...kept.keys()].map(url => ({ url })), match: async (k: string) => kept.get(k)?.clone(), delete: async (r: { url: string }) => kept.delete(r.url) };
    const self = { addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; }, clients: { matchAll: async () => [page], claim: async () => {} }, registration: {}, navigator: {} };
    const source = worker(readFileSync(new URL('../src/app/sw.js', import.meta.url), 'utf8'), 'v', [''], { one: Object.fromEntries([...IDS, 'beep'].map(id => [`audio/one/${id}.mp3`, sound(9)])) }, {}, {}, { 'one/george': packOf([...IDS, 'beep'], known, false, mark) }, { one: FAMILIES });
    runInNewContext(source, { self, caches: { open: async () => store, keys: async () => [], match: async (k: string) => store.match(k) }, location: { href: `${SITE}sw.js`, origin: SITE.slice(0, -1) }, URL, Response, Request, TextDecoder, crypto: webcrypto, Uint8Array, AbortSignal, fetch: async (url: string) => { const f = url.slice(SITE.length); asked.push(f); await gate.shut; const b = made[f] && swap(f, made[f]); return b ? new Response(b as BodyInit, binary) : new Response('', { status: 404 }); } });
    const send = (type: string, e: object) => { const jobs: Promise<unknown>[] = []; let answer: Promise<Response> | undefined; on[type]!({ ...e, waitUntil: (p: Promise<unknown>) => jobs.push(p), respondWith: (p: Promise<Response>) => { answer = p; } }); return { answer, done: async () => { await Promise.all(jobs); } }; };
    const get = (path: string) => send('fetch', { request: { method: 'GET', url: SITE + path, mode: 'cors', headers: new Headers() } }), say = (data: object) => send('message', { data, source: page }).done();
    return { asked, told, kept, gate, get, say, sounds: () => [...kept.keys()].filter(k => k.includes('people')).map(k => /(?:one\/)([\w-]+)\.mp3\?/.exec(k)![1]).sort(), last: () => told.at(-1)!['one/george']! };
  }
  const SORTED = [...IDS].sort();
  it('has the sound out of its store, and says so without an error if it is not there', async () => {
    const w = run(), none = await w.get(single('hello')).answer!; expect(none.status).toBe(204); expect(none.ok).toBe(true); expect(none.headers.get('content-type')).toBeNull(); expect((await w.get(single('unheard-of')).answer!).status).toBe(204); expect(w.asked).toEqual([]); // a page of the version before takes that for a missing sound
    await w.say({ 'one/george': 'fill' }); const r = await w.get(single('songs-1-back')).answer!; expect(r.headers.get('content-type')).toBe('audio/mpeg'); expect(same(new Uint8Array(await r.arrayBuffer()), SOUNDS['songs-1-back']!)).toBe(true);
  });
  it('stores every sound by itself, under the name that the version before gave it', async () => { const w = run(); await w.say({ 'one/george': 'fill' }); expect(w.asked.sort()).toEqual(Object.keys(made).sort()); expect([...w.kept.keys()].filter(k => k.includes('people')).sort()).toEqual(SORTED.map(id => `${SITE}${single(id)}?${known[id]![1].slice(0, 8)}`)); expect(w.last()).toMatchObject({ have: 6, total: 6, state: 'done' }); });
  it('downloads nothing for whoever has all of it, and only the bundle of what is missing otherwise', async () => { const w = run(); await w.say({ 'one/george': 'fill' }); const again = run({ kept: w.kept }); await again.say({ 'one/george': 'fill' }); expect(again.asked).toEqual([]); w.kept.delete(`${SITE}${single('songs-1-ask')}?${known['songs-1-ask']![1].slice(0, 8)}`); await again.say({ 'one/george': 'fill' }); expect(again.asked).toEqual([at('songs-1')]); expect(again.sounds()).toEqual(SORTED); });
  it('fetches a bundle once for everybody who wants it at the same time, and stores what it brings', async () => {
    const w = run(), [a, b, fill] = [w.get(at('songs-1')), w.get(at('songs-1')), w.say({ 'one/george': 'fill' })]; for (const x of [a, b]) expect(same(new Uint8Array(await (await x.answer!).arrayBuffer()), made[at('songs-1')]!)).toBe(true);
    await Promise.all([a.done(), b.done(), fill]); expect(w.asked.filter(f => f === at('songs-1'))).toHaveLength(1); expect(w.sounds()).toEqual(SORTED);
    const v = run(), one = v.get(at('songs-1')); await one.answer; await one.done(); expect(v.sounds()).toEqual(['songs-1-ask', 'songs-1-back']); await v.say({ 'one/george': 'fill' }); expect(v.asked).toHaveLength(3);
  });
  it.each([['damaged', (b: Uint8Array) => { const x = Buffer.from(b); x[x.length - 5]! ^= 1; return x; }, 'stale'], ['cut short', (b: Uint8Array) => b.subarray(0, -5), 'stale'], ['something else', () => Buffer.from('<html>\n'), 'stale'], ['gone', () => null, 'stale']])('keeps nothing wrong of a bundle that is %s', async (_, change, why) => {
    const w = run({ swap: (f, b) => (f === at('songs-1') ? change(b) : b) }); await w.say({ 'one/george': 'fill' }); expect(w.sounds()).not.toContain('songs-1-back'); expect(w.last()).toMatchObject({ state: 'part', why }); for (const [k, r] of w.kept) if (k.includes('people')) { const id = /one\/([\w-]+)\.mp3/.exec(k)![1]!; expect(same(new Uint8Array(await r.clone().arrayBuffer()), SOUNDS[id]!), id).toBe(true); }
    const mended = run({ kept: w.kept }); await mended.say({ 'one/george': 'fill' }); expect(mended.asked).toEqual([at('songs-1')]); expect(mended.sounds()).toEqual(SORTED);
  });
  it('lets what the page asks for go first', async () => { const w = run(); let open = () => {}; w.gate.shut = new Promise(r => { open = r; }); const x = w.get(at('songs-2')), fill = w.say({ 'one/george': 'fill', one: 'fill' }); await new Promise(r => setTimeout(r, 50)); expect(w.asked).toEqual([at('songs-2')]); open(); await Promise.all([x.done(), fill]); expect(w.sounds()).toEqual(SORTED); expect(w.asked.filter(f => f === at('songs-2'))).toHaveLength(1); });
  it('does not bring back a voice that is let go while its bundle arrives', async () => { const w = run(); let open = () => {}; w.gate.shut = new Promise(r => { open = r; }); const x = w.get(at('songs-1')); await w.say({ 'one/george': 'drop' }); open(); await x.answer; await x.done(); expect(w.sounds()).toEqual([]); w.gate.shut = null; await w.say({ 'one/george': 'fill' }); expect(w.sounds()).toEqual(SORTED); });
  it('still hands a bundle on when there is no room to store it, and says that there is none', async () => { const w = run({ full: true }), x = w.get(at('songs-1')); expect(same(new Uint8Array(await (await x.answer!).arrayBuffer()), made[at('songs-1')]!)).toBe(true); await x.done(); await w.say({ 'one/george': 'fill' }); expect(w.last()).toMatchObject({ have: 0, state: 'part', why: 'full' }); });
  it('leaves the bundles of another version to the site', () => { expect(run().get(`audio/people/george/one/00000000/other.bin`).answer).toBeUndefined(); expect(run().get(`audio/people/somebody/one/${mark}/other.bin`).answer).toBeUndefined(); });
});

describe('the player', () => {
  const offers: Offers = { one: { sample: 'hello', families: FAMILIES, people: { george: { size: 1, usual: [], mark } } } }, voices = voicesOf('one', 'george', offers), USUAL = './audio/one/', bin = (g: string) => `./${at(g)}`;
  let asked: string[], urls: Map<string, Blob>, played: string[], players: Player[];
  /** `stream`: gives the chunks of a bundle when told to. */
  type Part = Uint8Array | 'end'; let pipes: Record<string, (x: Part) => void>, slow: string[], swap: (at: string, b: Uint8Array) => Uint8Array | null, stored: Record<string, Uint8Array>, aborted: string[];
  beforeEach(() => {
    asked = []; urls = new Map(); played = []; players = []; pipes = {}; slow = []; swap = (_, b) => b; stored = {}; aborted = []; vi.useFakeTimers(); vi.stubGlobal('document', { hidden: false });
    vi.stubGlobal('Audio', class extends EventTarget { src = ''; currentTime = 0; paused = true; ended = false; load() {} pause() {} removeAttribute() {} async play() { played.push(this.src); } });
    let n = 0; vi.spyOn(URL, 'createObjectURL').mockImplementation(b => { const u = `blob:${++n}`; urls.set(u, b as Blob); return u; }); vi.spyOn(URL, 'revokeObjectURL').mockImplementation(u => { urls.delete(u); });
    vi.stubGlobal('fetch', async (f: string, { signal }: { signal: AbortSignal }) => {
      asked.push(f); signal.addEventListener('abort', () => aborted.push(f)); if (f.startsWith(USUAL)) return new Response('usual', { headers: { 'content-type': 'audio/mpeg' } });
      if (f.endsWith('.mp3')) { const b = stored[/([\w-]+)\.mp3$/.exec(f)![1]!]; return b ? new Response(b as BodyInit, { headers: { 'content-type': 'audio/mpeg' } }) : new Response(null, { status: 204 }); }
      if (slow.includes(f)) return new Response(new ReadableStream({ start(c) { pipes[f] = x => (x === 'end' ? c.close() : c.enqueue(x)); signal.addEventListener('abort', () => c.error(signal.reason)); } }), binary);
      const b = swap(f, made[f.slice(2)]!); return b ? new Response(b as BodyInit, binary) : new Response('<html>', { status: 404 });
    });
  });
  afterEach(() => { for (const p of players) p.close(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const player = (say: (s: Sound) => void = () => {}) => { const p = new Player(voices, say); players.push(p); return p; }, pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const last = async () => new Uint8Array(await urls.get(played.at(-1)!)!.arrayBuffer()), isUsual = async () => Buffer.from(await last()).toString() === 'usual';
  it('cuts the lines out of their bundles without a service worker, and fetches each bundle once', async () => {
    const p = player(); p.prepare(['songs-1-ask', 'songs-1-back', 'hello', 'bye']); const q = player(); q.prepare(['songs-1-ask']); await pass(50); expect(asked.sort()).toEqual([bin('other'), bin('songs-1')]); void p.play('songs-1-back'); await pass(50); expect(same(await last(), SOUNDS['songs-1-back']!)).toBe(true); expect(urls.get(played[0]!)!.type).toBe('audio/mpeg');
    void p.play('songs-intro'); await pass(50); expect(same(await last(), SOUNDS['songs-intro']!)).toBe(true); expect(asked).toHaveLength(2); // it came with the others
  });
  it('asks the worker for the sound first, and takes the bundle if it has none', async () => { vi.stubGlobal('navigator', { serviceWorker: { controller: {} } }); stored = { hello: SOUNDS['hello']! }; const p = player(); void p.play('hello'); await pass(50); expect(same(await last(), SOUNDS['hello']!)).toBe(true); expect(asked).toEqual([`./${single('hello')}`]); void p.play('bye'); await pass(50); expect(same(await last(), SOUNDS['bye']!)).toBe(true); expect(asked.slice(1)).toEqual([`./${single('bye')}`, bin('other')]); });
  it('plays a line as soon as it is there, before the bundle is whole', async () => { slow = [bin('songs-1')]; const p = player(), b = made[at('songs-1')]!; void p.play('songs-1-ask'); await pass(50); pipes[bin('songs-1')]!(b.subarray(0, -100)); await pass(50); expect(same(await last(), SOUNDS['songs-1-ask']!)).toBe(true); });
  it.each([['is not there', () => null], ['is cut short', (b: Uint8Array) => b.subarray(0, -5)], ['has a broken beginning', () => Buffer.from('<html>\n')]])('takes the usual voice if the bundle %s, and tries again for the next line', async (_, change) => {
    swap = (_, b) => change(b); const said: Sound[] = [], p = player(s => said.push(s)); void p.play('songs-1-back'); await pass(50); expect(await isUsual()).toBe(true); expect(said).toEqual(['loading', 'playing']); swap = (_, b) => b; void p.play('songs-1-ask'); await pass(50); expect(same(await last(), SOUNDS['songs-1-ask']!)).toBe(true);
  });
  it('gives up a bundle of which nothing comes for six seconds, and not one that goes on arriving', async () => {
    slow = [bin('songs-1')]; const b = made[at('songs-1')]!, p = player(); p.prepare(['songs-1-ask', 'songs-1-back']); await pass(0); for (let n = 0; n < b.length; n += 300) { await pass(5000); pipes[bin('songs-1')]!(b.subarray(n, n + 300)); } pipes[bin('songs-1')]!('end'); await pass(50); expect(aborted).toEqual([]); void p.play('songs-1-back'); await pass(50); expect(same(await last(), SOUNDS['songs-1-back']!)).toBe(true);
    p.close(); aborted = []; const q = player(); q.prepare(['songs-1-ask']); await pass(5900); expect(asked.at(-1)).toBe(bin('songs-1')); await pass(200); expect(aborted).toEqual([bin('songs-1')]); expect(asked.at(-1)).toBe(`${USUAL}songs-1-ask.mp3`);
  });
  it('lets nobody wait longer than six seconds for a line, even if the bundle goes on arriving', async () => { slow = [bin('songs-1')]; const b = made[at('songs-1')]!, p = player(); void p.play('songs-1-back'); await pass(0); for (let n = 0; n < 5; n++) { pipes[bin('songs-1')]!(b.subarray(n * 100, n * 100 + 100)); await pass(1180); } expect(played).toEqual([]); await pass(200); expect(await isUsual()).toBe(true); expect(aborted).toEqual([]); });
  it('stops what nobody needs any more, and only that', async () => { slow = [bin('songs-1'), bin('other')]; const p = player(), q = player(); p.prepare(['songs-1-ask', 'hello']); q.prepare(['hello']); await pass(0); p.use(voicesOf('one', 'emma', offers)); await pass(0); expect(aborted).toEqual([bin('songs-1')]); q.close(); expect(aborted).toEqual([bin('songs-1'), bin('other')]); });
  it('has two bundles on their way at most, in the order of the lines', async () => { slow = Object.keys(made).map(f => `./${f}`); const p = player(); p.prepare(['songs-2-ask', 'songs-1-ask', 'hello']); await pass(0); expect(asked).toEqual([bin('songs-2'), bin('songs-1')]); pipes[bin('songs-2')]!(made[at('songs-2')]!); pipes[bin('songs-2')]!('end'); await pass(0); expect(asked.at(-1)).toBe(bin('other')); });
  it('has single files on the dev server', () => { expect(voicesOf('one', 'george', { one: { sample: 'hello', people: { george: { size: 1, usual: [] } } } })[0]!.bundle).toBeUndefined(); });
});
