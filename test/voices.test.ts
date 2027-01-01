import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clashes, examClips, hashOf, isPiper, othersOf, otherUsual, PEOPLE as SPOKEN, personClips, usualOf as usualThere, voiceOf, type Manifest } from '../scripts/audio-lines.ts';
import { packOf, print, worker } from '../scripts/worker.ts';
import { deleteEverything } from '../src/app/lib/store.ts';
import { ANY, canCome, choiceFor, drawnFor, folderOf, peopleFor, saveVoice, savedVoice, VOICE_KEY, voicesOf, type Offers } from '../src/app/examiner/voice.ts';
import { ALL as OFFERED } from '../src/app/lib/exams.ts';
import { BANKED } from '../scripts/check-items.ts';
import { PEOPLE, usualOf } from '../src/app/lib/people.ts';
import { Player } from '../src/app/lib/player.ts';
import { heardLinesOf, linesOf, type Exam } from '../src/app/lib/types.ts';

/** Those with an examiner, who has a voice. */
const ALL = OFFERED.filter(e => !BANKED.includes(e.id));
const read = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')) as unknown, exam = (id: string) => read(`content/${id}.json`) as Exam, manifest = (id: string) => read(`scripts/audio-${id}.json`) as Manifest;
const person = (id: string) => PEOPLE.find(p => p.id === id)!;
/** A place to keep things, as the browser has it. */
function drawer(): Storage { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } as unknown as Storage; }
const offers: Offers = { one: { sample: 'hello', people: { george: { size: 1, usual: [] }, megan: { size: 2, usual: ['p-1'] }, somebody: { size: 3, usual: [] } } }, two: { sample: 'hello', people: {} }, 'ielts-ukvi': { sample: 'hello', people: { emma: { size: 1, usual: [] }, megan: { size: 2, usual: [] } } } };

describe('the people who can be the examiner', () => {
  it('have a usual one for each exam, and the exam’s own sounds have that voice: Emma, and George for IELTS for UKVI', () => {
    expect(PEOPLE).toEqual(SPOKEN); expect(ALL.map(e => [e.id, usualOf(e.id).id]).filter(([, p]) => p !== 'emma')).toEqual([['ielts-ukvi', 'george']]); expect(usualOf('constructor').id).toBe('emma');
    for (const { id } of ALL) { expect(usualThere(id)).toEqual(usualOf(id)); expect(otherUsual(id, manifest(id)), id).toEqual([]); expect(othersOf(id).map(p => p.id).sort()).toEqual(PEOPLE.map(p => p.id).filter(p => p !== usualOf(id).id).sort()); }
    for (const { id } of ALL.filter(e => e.id !== 'ielts-ukvi' && !manifest(e.id).stretch)) expect(manifest(id).speed).toBe(usualOf(id).speed);
    for (const id of ['gese-2', 'gese-3']) expect(manifest(id).speed * manifest(id).stretch!).toBeLessThan(usualOf(id).speed); // for beginners it is slower still
    expect(manifest('gese-2').speed * manifest('gese-2').stretch!).toBeLessThan(manifest('gese-3').speed * manifest('gese-3').stretch!); // and slowest at A1
    expect(personClips(exam('gese-2'), manifest('gese-2'), person('callum'), {}).every(c => c.stretch === 0.9)).toBe(true); expect(personClips(exam('gese-5'), manifest('gese-5'), person('callum'), {}).some(c => 'stretch' in c)).toBe(false); // whoever speaks
  });
  it('are named for exams that exist, and for each exam only one', () => { const named = PEOPLE.flatMap(p => p.usualFor ?? []); expect(new Set(named).size).toBe(named.length); for (const e of named) expect(ALL.map(x => x.id)).toContain(e); });
  it('would be found out if the app named somebody else', () => { expect(otherUsual('ielts-ukvi', { voice: 'bf_emma' }).join()).toMatch(/bf_emma.*George/); expect(otherUsual('gese-5', { voice: 'bm_george' }).join()).toMatch(/bm_george.*Emma/); });
  it('have an id, a name and a voice of their own', () => { for (const of of [PEOPLE.map(p => p.id), PEOPLE.map(p => p.label), PEOPLE.map(voiceOf)]) expect(new Set(of).size).toBe(PEOPLE.length); for (const p of PEOPLE) { expect(p.id).toMatch(/^[a-z]+$/); expect(p.id).not.toBe(ANY); expect(isPiper(voiceOf(p))).toBe(p.engine === 'piper'); expect(p.accent).toMatch(/^a (wo)?man, .+ accent$/); } });
  it('never sound like the partner or like somebody in a recording, in any exam', () => { for (const { id } of ALL) for (const p of othersOf(id)) expect(clashes(exam(id), manifest(id), p), `${id} ${p.id}`).toEqual([]); });
  it('would be found out if they did', () => {
    const duo = exam('ielts-life-b1'), m = manifest('ielts-life-b1'), { instead: _, ...alone } = person('george'); expect(clashes(duo, m, alone).length).toBeGreaterThan(0);
    expect(clashes(duo, m, { ...alone, instead: { bm_george: 'bf_alice' } }).join()).toMatch(/the same voice twice/); expect(clashes(duo, m, { ...alone, instead: { bm_george: 'bm_lewis' } }).join()).toMatch(/has the voice of the partner/);
  });
});

describe('the sounds of a person', () => {
  const clips = (id: string, p: string, own = {}) => personClips(exam(id), manifest(id), person(p), own);
  it('are all of the exam where there is only the examiner', () => { const all = clips('gese-5', 'callum'); expect(all.map(c => c.id)).toEqual(linesOf(exam('gese-5')).map(l => l.id)); expect(new Set(all.map(c => c.voice))).toEqual(new Set(['en_GB-vctk-medium#p252'])); });
  it('hold the long recordings of ISE II too', () => { const all = clips('ise-2', 'alba'), of = exam('ise-2').report!.recordings.map(r => r.text.id); expect(of.length).toBe(8); for (const id of of) expect(all.find(c => c.id === id)?.voice).toBe('en_GB-alba-medium'); });
  it('leave out the partner and the recordings, whose voices stay, but where somebody would sound the same', () => {
    const lines = linesOf(exam('ielts-life-b1')), by = new Map(lines.map(l => [l.id, l.by])), mine = lines.filter(l => !l.by).length; expect(clips('ielts-life-b1', 'megan')).toHaveLength(mine);
    const george = clips('ielts-life-b1', 'george'); expect([...new Set(george.filter(c => by.get(c.id) === 'recording').map(c => c.voice))]).toEqual(['bm_daniel']); expect(george.some(c => by.get(c.id) === 'partner')).toBe(false);
    const jack = clips('ielts-life-b1', 'jack'); expect([...new Set(jack.filter(c => by.get(c.id) === 'partner').map(c => c.voice))]).toEqual(['bm_george']); expect(jack.find(c => by.get(c.id) === 'partner')!.speed).toBe(0.85);
  });
  it('leave the listening with marked answers as it is: it has a narrator, and no examiner', () => { const of = exam('languagecert-general'), heard = new Set(heardLinesOf(of).map(l => l.id)), all = clips('languagecert-general', 'erin'); expect(heard.size).toBeGreaterThan(20); expect(all).toHaveLength(linesOf(of).length - heard.size); expect(all.some(c => heard.has(c.id))).toBe(false); });
  it('leave the listening that is heard once as it is, too', () => { const of = exam('ielts-ukvi'), heard = new Set(heardLinesOf(of).map(l => l.id)), all = clips('ielts-ukvi', 'erin'); expect(heard.size).toBeGreaterThan(20); expect(all).toHaveLength(linesOf(of).length - heard.size); expect(all.some(c => heard.has(c.id))).toBe(false); });
  it('are made again when something about them changes, and only then', () => {
    const m = { loudness: -18, bitrate: 32 }, one = (own = {}) => clips('gese-5', 'callum', own).find(c => c.id === 'greeting-hello')!, was = hashOf(one(), m);
    expect(hashOf(one({ speeds: { 'greeting-start': 1 } }), m)).toBe(was); for (const own of [{ speeds: { 'greeting-hello': 0.9 } }, { spoken: { 'greeting-hello': 'Hi' } }]) expect(hashOf(one(own), m)).not.toBe(was); expect(hashOf(one(), { ...m, bitrate: 48 })).not.toBe(was); expect(hashOf({ ...one(), voice: 'en_GB-vctk-medium#p270' }, m)).not.toBe(was);
  });
  it('leave those of the exams as they were', () => { for (const { id } of ALL) { const m = manifest(id); for (const c of examClips(exam(id), m)) expect(m.lines[c.id], `${id} ${c.id}`).toBe(hashOf(c, m)); } });
});

describe('the worker’s list of a person’s sounds', () => {
  const tone = new Uint8Array([1, 2]), other = new Uint8Array([3]), known = (b: Uint8Array) => [b.length, print(b)] as const;
  it('is short, and says where the person has no sound', () => { expect(packOf(['a', 'b', 'c'], { a: known(tone), c: known(other) })).toEqual({ size: 3, prints: `${print(tone).slice(0, 8)}        ${print(other).slice(0, 8)}` }); expect(() => packOf(['a'], { x: known(tone) })).toThrow(/x is not a sound of the exam/); });
  it('becomes a set of sounds like the others', () => {
    const source = worker(readFileSync(new URL('../src/app/sw.js', import.meta.url), 'utf8'), 'v', [''], { 'exam-1': { 'audio/exam-1/a.mp3': tone, 'audio/exam-1/b.mp3': tone } }, { 'audio/general/y.mp3': other }, {}, { 'exam-1/george': packOf(['a', 'b'], { b: known(other) }) });
    const self = { addEventListener() {}, location: { origin: 'https://x', href: 'https://x/sw.js' } }, { SETS, SOUNDS, EXTRA } = new Function('self', 'location', `${source}; return { SETS, SOUNDS, EXTRA };`)(self, self.location) as { SETS: Record<string, { of: Record<string, string>; size: number }>; SOUNDS: Record<string, string>; EXTRA: string[] };
    expect(SETS['exam-1/george']).toEqual({ size: 1, of: { 'audio/people/george/exam-1/b.mp3': print(other).slice(0, 8) } }); expect(Object.keys(SOUNDS)).toHaveLength(4); expect(EXTRA).toEqual(['more', 'exam-1/george']);
  });
  describe('when the build could not get the sounds', () => {
    /** The worker with a store, two pages and a site that notes what it is asked for. */
    function installed(away: boolean) {
      const kept = new Map<string, Response>(), asked: string[] = [], told: Record<string, { have: number; total: number; state: string; why?: string }>[] = [], on: Record<string, (e: unknown) => void> = {}, waits: Promise<unknown>[] = [];
      const cache = { keys: async () => [...kept.keys()].map(url => ({ url })), match: async (r: string | { url: string }) => kept.get(typeof r === 'string' ? r : r.url)?.clone(), put: async (r: string, x: Response) => { kept.set(r, x); }, delete: async (r: { url: string }) => kept.delete(r.url) }, caches = { open: async () => cache, keys: async () => [], match: async (r: string) => cache.match(r) };
      const page = { postMessage: (m: never) => { told.push(m); } }, self = { addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; }, location: { origin: 'https://x', href: 'https://x/sw.js' }, registration: {}, navigator: {}, clients: { matchAll: async () => [page] } }, known = (b: Uint8Array) => [b.length, print(b)] as const;
      const source = worker(readFileSync(new URL('../src/app/sw.js', import.meta.url), 'utf8'), 'v', [''], { 'exam-1': { 'audio/exam-1/a.mp3': tone, 'audio/exam-1/b.mp3': tone } }, {}, {}, { 'exam-1/george': packOf(['a', 'b'], { a: known(tone), b: known(other) }, away) });
      const { sweep, keyFor } = new Function('self', 'location', 'caches', 'fetch', `${source}; return { sweep, keyFor };`)(self, self.location, caches, async (url: string) => { asked.push(url); return new Response('', { status: 404 }); }) as { sweep: () => Promise<void>; keyFor: (p: string) => string };
      const say = async (m: object) => { on.message!({ data: m, source: page, waitUntil: (p: Promise<unknown>) => { waits.push(p); } }); await Promise.all(waits.splice(0)); return told.at(-1)?.['exam-1/george']; };
      return { kept, asked, sweep, keyFor, say };
    }
    const A = 'audio/people/george/exam-1/a.mp3', B = 'audio/people/george/exam-1/b.mp3', WANTED = 'https://x/wanted/exam-1/george';
    it('what is stored of them stays, and so does the wish to have them', async () => { const { kept, sweep, keyFor } = installed(true); for (const k of [keyFor(A), WANTED, 'https://x/audio/old.mp3?1']) kept.set(k, new Response('x')); await sweep(); expect([...kept.keys()]).toEqual([keyFor(A), WANTED]); });
    it('a page of an earlier version that asks for them hears that the app has changed, and nothing is fetched', async () => {
      const { kept, asked, keyFor, say } = installed(true); kept.set(keyFor(A), new Response('x')); expect(await say({ 'exam-1/george': 'fill' })).toMatchObject({ have: 1, total: 2, state: 'part', why: 'stale' }); expect(asked).toEqual([]); expect(kept.size).toBe(1);
      kept.set(keyFor(B), new Response('x')); const all = await say({ 'exam-1/george': 'look' }); expect(all).toMatchObject({ have: 2, state: 'done' }); expect(all!.why).toBeUndefined(); expect(await say({ 'exam-1/george': 'drop' })).toMatchObject({ have: 0 }); expect(kept.size).toBe(0);
    });
    it('and otherwise they are fetched', async () => { const { asked, say } = installed(false); await say({ 'exam-1/george': 'fill' }); expect(asked).toEqual([`https://x/${A}`, `https://x/${B}`]); });
  });
});

describe('the choice', () => {
  it('is there only where somebody else has sounds, and never for a person that this version does not know', () => { expect(peopleFor('one', offers).map(p => p.id)).toEqual(['emma', 'george', 'megan']); expect([peopleFor('two', offers), peopleFor('three', offers), peopleFor('constructor', offers)]).toEqual([[], [], []]); expect([choiceFor('one', 'megan', offers), choiceFor('one', 'jack', offers), choiceFor('one', ANY, offers), choiceFor('two', ANY, offers), choiceFor('two', 'megan', offers)]).toEqual(['megan', 'emma', ANY, 'emma', 'emma']); });
  it('is saved on the device, and nothing at all for the usual voice', () => { const d = drawer(), disk = () => d; expect(savedVoice(disk)).toBe(''); expect(saveVoice('megan', 'one', disk)).toBe(true); expect(savedVoice(disk)).toBe('megan'); saveVoice(ANY, 'one', disk); expect(savedVoice(disk)).toBe(ANY); saveVoice('emma', 'one', disk); expect(d.getItem(VOICE_KEY)).toBeNull(); d.setItem(VOICE_KEY, 'constructor'); expect(savedVoice(disk)).toBe(''); });
  it('means the usual person of each exam where nothing is saved, and the same person in every exam otherwise', () => {
    const d = drawer(), disk = () => d, now = () => ['one', 'two', 'ielts-ukvi'].map(e => choiceFor(e, savedVoice(disk), offers)); expect(now()).toEqual(['emma', 'emma', 'george']);
    saveVoice('emma', 'ielts-ukvi', disk); expect(d.getItem(VOICE_KEY)).toBe('emma'); expect(now()).toEqual(['emma', 'emma', 'emma']); expect(choiceFor('ielts-ukvi', 'emma', {})).toBe('george');
    saveVoice('george', 'ielts-ukvi', disk); expect(d.getItem(VOICE_KEY)).toBeNull(); saveVoice('george', 'one', disk); expect(d.getItem(VOICE_KEY)).toBe('george'); expect(now()).toEqual(['george', 'emma', 'george']);
    saveVoice('megan', 'one', disk); expect(now()).toEqual(['megan', 'emma', 'megan']); saveVoice(ANY, 'one', disk); expect(now()).toEqual([ANY, 'emma', ANY]); saveVoice('emma', 'one', disk); expect(now()).toEqual(['emma', 'emma', 'george']);
  });
  it('has the exam’s own sounds for George in IELTS for UKVI, and a folder for Emma', () => {
    expect(peopleFor('ielts-ukvi', offers).map(p => p.id)).toEqual(['george', 'emma', 'megan']); expect(voicesOf('ielts-ukvi', 'george', offers)).toEqual([{ folder: './audio/ielts-ukvi/' }]); expect(folderOf('ielts-ukvi', 'george')).toBe('./audio/ielts-ukvi/');
    expect(voicesOf('ielts-ukvi', 'emma', offers)).toEqual([{ folder: './audio/people/emma/ielts-ukvi/', without: new Set() }, { folder: './audio/ielts-ukvi/' }]);
  });
  it('copes with a browser that keeps nothing', () => { const none = () => { throw new Error('blocked'); }; expect(savedVoice(none)).toBe(''); expect(saveVoice('megan', 'one', none)).toBe(false); });
  it('leads to the person’s sounds first, and then to the usual ones', () => { expect(voicesOf('one', 'emma', offers)).toEqual([{ folder: './audio/one/' }]); expect(voicesOf('one', 'megan', offers)).toEqual([{ folder: './audio/people/megan/one/', without: new Set(['p-1']) }, { folder: './audio/one/' }]); expect(voicesOf('two', 'megan', offers)).toEqual([{ folder: './audio/two/' }]); });
});

describe('somebody new each time', () => {
  const all = ['emma', 'george', 'megan'];
  it('is anybody of those who can come', () => { expect([0, 0.33, 0.34, 0.67, 0.99, 1].map(x => drawnFor('one', all, () => x))).toEqual(['emma', 'emma', 'george', 'megan', 'megan', 'megan']); });
  it('has nothing noted that could bring back somebody from before a reload', () => { expect(readFileSync(new URL('../src/app/examiner/voice.ts', import.meta.url), 'utf8')).not.toMatch(/sessionStorage/); });
  it('is only somebody whose sounds are here, without a connection', () => { expect(canCome('one', true, () => false, offers)).toEqual(all); expect(canCome('one', false, p => p === 'megan', offers)).toEqual(['emma', 'megan']); expect(canCome('one', false, () => false, offers)).toEqual(['emma']); expect(canCome('ielts-ukvi', false, () => false, offers)).toEqual(['george']); expect(canCome('ielts-ukvi', false, p => p === 'emma', offers)).toEqual(['george', 'emma']); });
  it('is the usual person of the exam where nobody can be drawn', () => { expect(drawnFor('ielts-ukvi', [], () => 0)).toBe('george'); });
});

describe('the player', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  /** The addresses it asks for, when only some of them have a sound. */
  function site(has: (url: string) => boolean): string[] { const asked: string[] = []; vi.stubGlobal('Audio', class { addEventListener() {} removeAttribute() {} pause() {} load() {} }); vi.stubGlobal('fetch', async (url: string) => { asked.push(url); return has(url) ? new Response('x', { headers: { 'content-type': 'audio/mpeg' } }) : new Response('', { status: 404 }); }); return asked; }
  const settled = () => new Promise(r => setTimeout(r, 20));
  it('takes the usual sound where the person has none, or where it is missing, and asks for no more than it needs', async () => {
    const asked = site(u => !u.endsWith('people/megan/one/gone.mp3')), p = new Player(voicesOf('one', 'megan', offers), () => {}); p.prepare(['hello', 'p-1', 'gone']); await settled();
    expect(asked.sort()).toEqual(['./audio/one/gone.mp3', './audio/one/p-1.mp3', './audio/people/megan/one/gone.mp3', './audio/people/megan/one/hello.mp3']); p.close();
  });
  it('gets the same lines ready again for somebody else, and does nothing for the same person', async () => {
    const asked = site(() => true), p = new Player(voicesOf('one', 'emma', offers), () => {}); p.prepare(['hello']); await settled(); p.use(voicesOf('one', 'emma', offers)); await settled(); expect(asked).toEqual(['./audio/one/hello.mp3']);
    p.use(voicesOf('one', 'george', offers)); await settled(); expect(asked).toEqual(['./audio/one/hello.mp3', './audio/people/george/one/hello.mp3']); p.close();
  });
  it('cuts a sound that stands still, also one of the second voice', async () => {
    const asked = site(u => !u.includes('people/')), said: string[] = [], cuts: number[] = [], audio = { currentTime: 0, duration: 60, paused: true, ended: false };
    vi.stubGlobal('Audio', class { constructor() { return Object.assign(audio, { addEventListener() {}, removeEventListener() {}, removeAttribute() {}, load() {}, pause() { audio.paused = true; }, play: async () => { audio.paused = false; } }); } }); vi.stubGlobal('document', { hidden: false }); vi.useFakeTimers();
    try {
      const p = new Player(voicesOf('one', 'megan', offers), s => said.push(s), () => cuts.push(audio.currentTime), undefined, true); void p.play('hello'); await vi.advanceTimersByTimeAsync(100); expect(asked).toEqual(['./audio/people/megan/one/hello.mp3', './audio/one/hello.mp3']); expect(said.at(-1)).toBe('playing');
      audio.currentTime = 5; await vi.advanceTimersByTimeAsync(7000); expect(cuts).toEqual([]); await vi.advanceTimersByTimeAsync(3000); expect(cuts).toEqual([5]); expect(audio.paused).toBe(true); expect(await p.goOn()).toBe(true); expect(audio.paused).toBe(false); p.close();
    } finally { vi.useRealTimers(); }
  });
});

describe('“Delete everything”', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const at = 'https://x/', people = ['audio/people/megan/one/hello.mp3?12345678', 'wanted/one/megan', 'audio/people/jack/ise-2/a.mp3?1', 'wanted/ielts-ukvi/emma'], stay = ['audio/one/hello.mp3?1', 'audio/general/cues/a.mp3?1', 'wanted/more'];
  function device(names: string[], worker: boolean) {
    const kept = new Set([...people, ...stay].map(u => at + u)), told: unknown[] = [], open: string[] = [];
    vi.stubGlobal('caches', { keys: async () => names, delete: async () => true, open: async (n: string) => { open.push(n); return { keys: async () => [...kept].map(url => ({ url })), delete: async (r: { url: string }) => kept.delete(r.url) }; } });
    vi.stubGlobal('localStorage', drawer()); vi.stubGlobal('sessionStorage', drawer()); vi.stubGlobal('window', { localStorage: drawer() }); vi.stubGlobal('dispatchEvent', () => true);
    vi.stubGlobal('navigator', worker ? { serviceWorker: { getRegistration: async () => ({ active: { postMessage: (m: unknown) => told.push(m) } }) } } : {}); return { kept, told, open };
  }
  it('takes the voices of other people, tells the worker, and keeps the usual ones and the general practice', async () => {
    const d = device(['speakeasy:sounds'], true); await deleteEverything(); expect([...d.kept]).toEqual(stay.map(u => at + u)); expect(d.told).toEqual([{ 'one/megan': 'drop', 'ise-2/jack': 'drop', 'ielts-ukvi/emma': 'drop' }]);
  });
  it('works without a worker, and makes no store where there is none', async () => { const d = device(['speakeasy:sounds'], false); await deleteEverything(); expect(d.kept.size).toBe(3); const e = device([], true); await deleteEverything(); expect(e.open).toEqual([]); expect(e.told).toEqual([]); });
});
