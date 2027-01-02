import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashOf, outdated, personClips, seedOf, written, type Own } from '../scripts/audio-lines.ts';
import { bundlesOf, joined } from '../scripts/bundles.ts';
import { clipsOf, current, enough, fitting, gaps, getPacks, holds, isFree, LIMIT, oddPack, packed, pinsOf, RELEASED, roles, SITE, soundsIn, summary, unfit, unpacked, type Pin, type Role } from '../scripts/people.ts';
import { asHeard, far, fine, inOrder, setWay, strange, wayOf, ways } from '../scripts/takes.ts';
import { download, type Host } from '../scripts/download.ts';
import { ALL as OFFERED } from '../src/app/lib/exams.ts';
import { BANKED } from '../scripts/check-items.ts';

/** Those with an examiner, who has a voice. */
const ALL = OFFERED.filter(e => !BANKED.includes(e.id));
let dir = ''; const root = () => join(dir, 'people');
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'people-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));
const sound = (n: number) => new Uint8Array(2500 + n).fill(n), folderOf = (p: Pin) => join(root(), p.person, p.id);
/** Three people with a few sounds. The numbers say how long each sound is, and what is in it. */
function pin(person: string, id: string, sounds: Record<string, number>): { pin: Pin; bytes: Buffer } {
  const from = join(dir, `made-${person}-${id}`); mkdirSync(from); for (const [line, n] of Object.entries(sounds)) writeFileSync(join(from, `${line}.mp3`), sound(n));
  const { bytes, pack } = packed(from, 'voices-1'); return { pin: { name: `${id}/${person}`, id, person, pack, files: bundlesOf(id, person, Object.keys(sounds), ['a'], pack.sounds).files }, bytes };
}
const three = () => [pin('callum', 'one', { b: 2, a: 1, 'a-2': 3 }), pin('megan', 'one', { a: 4 }), pin('callum', 'two', { a: 5, c: 6 })];
type Answer = (x: { pin: Pin; bytes: Buffer }, lines: string[] | null) => Response;
const none: Answer = () => new Response('', { status: 404 }), wrong: Answer = () => new Response('<html>'), busy: Answer = () => new Response('', { status: 429 });
const has: Answer = ({ pin: p, bytes }, lines) => new Response(new Uint8Array(!lines ? bytes : joined(lines, l => unpacked(bytes, p.pack)![l]!)));
function places(all: ReturnType<typeof three>, release: Answer, site: Answer, slow = 0) {
  const asked: string[] = [], log: string[] = []; let time = 0;
  const get = (async (url: string) => {
    time += slow; const mine = all.find(x => url === RELEASED(x.pin.pack.release, `${x.pin.pack.sha256}.bin`)); if (mine) { asked.push(`r ${mine.pin.name}`); return release(mine, null); }
    for (const x of all) for (const [file, lines] of Object.entries(x.pin.files)) if (url === SITE(file)) { asked.push(`s ${x.pin.name} ${lines.join()}`); return site(x, lines); }
    throw new Error(url);
  }) as typeof fetch;
  return { asked, log, time: () => time, run: (more = {}) => getPacks(root(), all.map(x => x.pin), { get, now: () => time, wait: async ms => { time += ms; }, log: m => log.push(m), ...more }) };
}

describe('one file for all sounds of a person', () => {
  it('is cut into the same sounds again, and not at all if a bit is wrong', () => {
    const { pin: p, bytes } = pin('callum', 'one', { b: 2, a: 1, 'a-2': 3 }), out = unpacked(bytes, p.pack)!; expect(Object.keys(out)).toEqual(['a', 'a-2', 'b']); expect(Buffer.from(out['a-2']!).equals(sound(3))).toBe(true); expect(oddPack(p.pack)).toEqual([]);
    const bad = Buffer.from(bytes); bad[10] = 99; expect(unpacked(bad, p.pack)).toBeNull(); expect(unpacked(bytes.subarray(1), p.pack)).toBeNull(); expect(unpacked(bytes, { ...p.pack, sounds: { ...p.pack.sounds, b: [2502, '0'.repeat(16)] } })).toBeNull(); expect(unpacked(bytes, { ...p.pack, sounds: { a: p.pack.sounds.a! } })).toBeNull();
  });
  it('is only accepted with pins that have the right form', () => {
    const { pack } = pin('callum', 'one', { a: 1 }).pin; for (const [change, says] of [[{ release: 'models-1' }, /name of a release/], [{ release: '../x' }, /name of a release/], [{ sha256: 'x' }, /SHA-256/], [{ sounds: {} }, /sounds/], [{ sounds: { '../a': [2501, '0'.repeat(16)] } }, /sounds/], [{ sounds: { a: [9, '0'.repeat(16)] } }, /2500/], [{ bytes: 1 }, /sum/]] as const) expect(oddPack({ ...pack, ...change } as never).join()).toMatch(says);
    expect(oddPack({} as never).length).toBeGreaterThan(0);
  });
  it('has pins with one line for each sound', () => { const own = { bitrate: 40, lines: { a: 'x' }, pack: pin('callum', 'one', { a: 1, b: 2 }).pin.pack }, text = written(own); expect(JSON.parse(text)).toEqual(own); expect(text).toMatch(/\n {6}"b": \[2502, "[0-9a-f]{16}"\]\n/); });
});

describe('getting the voices for the site', () => {
  it('takes them from the release, with one request for each, and keeps what is there', async () => {
    const all = three(), p = places(all, has, none), got = await p.run(); expect(p.asked).toEqual(['r one/callum', 'r one/megan', 'r two/callum']); expect(got.away).toEqual({}); expect(got.here.sort()).toEqual(['one/callum', 'one/megan', 'two/callum']); for (const x of all) expect(holds(folderOf(x.pin), x.pin.pack)).toBe(true);
    const again = places(all, busy, busy); expect((await again.run()).here).toHaveLength(3); expect(again.asked).toEqual([]); expect(existsSync(`${root()}.new`)).toBe(false); expect(summary(got)).toBe('Other examiners: all 3 are in the site.');
  });
  it.each([['is not there', none], ['sends something else', wrong], ['refuses', busy]])('asks the live site for each of its files if the release %s', async (_, r) => { const all = three(), p = places(all, r, has), got = await p.run(); expect(got.away).toEqual({}); expect(p.asked.filter(a => a.startsWith('s')).sort()).toEqual(['s one/callum a,a-2', 's one/callum b', 's one/megan a', 's two/callum a', 's two/callum c']); for (const x of all) expect(holds(folderOf(x.pin), x.pin.pack)).toBe(true); });
  it('has all sounds of a person or none, says why, and does not fail', async () => {
    const all = three(), p = places(all, none, (x, lines) => (x.pin.name === 'one/callum' && lines!.includes('b') ? wrong(x, lines) : has(x, lines))), got = await p.run(); expect(Object.keys(got.away)).toEqual(['one/callum']); expect(got.away['one/callum']).toBe('Our release: status 404; Our site: not the expected file');
    expect(existsSync(folderOf(all[0]!.pin))).toBe(false); expect(readdirSync(root()).sort()).toEqual(['callum', 'megan']); expect(got.here).toHaveLength(2); expect(summary(got)).toMatch(/MISSING[^]*one\/callum: Our release/); expect(JSON.stringify(got) + p.log.join()).not.toMatch(/https?:/);
  });
  it('takes no sound from the live site that is not exactly the one of the pins, or not all there', async () => {
    for (const change of [(b: Uint8Array) => { b[b.length - 9]! ^= 1; return b; }, (b: Uint8Array) => b.subarray(0, -1)]) { const all = three(), got = await places(all, none, (x, l) => new Response(l!.includes('a-2') ? change(Buffer.from(joined(l!, i => unpacked(x.bytes, x.pin.pack)![i]!))) as BodyInit : has(x, l).body)).run(); expect(Object.keys(got.away)).toEqual(['one/callum']); rmSync(dir, { recursive: true }); mkdirSync(dir); }
  });
  it('is quick where no release exists yet and the site has nothing', async () => { const all = three(), p = places(all, none, none), got = await p.run(); expect(Object.keys(got.away)).toHaveLength(3); expect(p.time()).toBe(0); expect(existsSync(join(root(), 'callum'))).toBe(false); });
  it('begins nothing after its limit', async () => { const p = places(three(), has, has, 0.6 * LIMIT), got = await p.run(); expect(p.time()).toBeLessThan(2 * LIMIT); expect(Object.values(got.away).join()).toMatch(/out of time|^$/); expect(got.here.length + Object.keys(got.away).length).toBe(3); });
  it('goes on with the release after one file that is slow, and with the site for that one', async () => {
    const all = three(), slow = () => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }); }, p = places(all, (x, l) => (x.pin.name === 'one/callum' ? slow() : has(x, l)), has), got = await p.run();
    expect(got.away).toEqual({}); expect(p.asked.filter(a => a === 'r one/callum')).toHaveLength(3); expect(p.asked).toContain('r two/callum'); expect(p.asked.filter(a => a.startsWith('s')).every(a => a.startsWith('s one/callum'))).toBe(true); expect(p.log.join()).not.toMatch(/not asked again/);
  });
  it('leaves other sounds alone, which may be somebody’s work', async () => { const all = three(), at = folderOf(all[1]!.pin); mkdirSync(at, { recursive: true }); writeFileSync(join(at, 'a.mp3'), sound(9)); const p = places(all, has, none), got = await p.run(); expect(got.other).toEqual(['one/megan']); expect(soundsIn(at)!.a![0]).toBe(2509); expect(p.log.join()).toMatch(/They stay/); });
  it('takes a copy that is here, unless it is wrong', async () => { const all = three(), copies = join(dir, 'copies'); mkdirSync(copies); for (const x of all) writeFileSync(join(copies, `${x.pin.pack.sha256}.bin`), x === all[0] ? 'broken' : x.bytes); const p = places(all, has, none); expect((await p.run({ copies })).here).toHaveLength(3); expect(p.asked).toEqual(['r one/callum']); });
  it('does nothing without pins', async () => { const got = await getPacks(root(), []); expect(got.here).toEqual([]); expect(summary(got)).toMatch(/no sounds are pinned/); });
});

describe('a place that has many files', () => {
  const ok = () => true, late = () => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }); }, how = (get: () => Response) => ({ ok, until: Infinity, wait: async () => {}, get: (async () => get()) as unknown as typeof fetch }), good = () => new Response('x');
  const host = (lives?: number): Host => ({ name: 'It', waits: [1], patience: 9, ...(lives && { lives }) });
  it('is given up after several failures in a row, and not after as many with others between', async () => {
    const h = host(3); for (const get of [late, late, good, late, late]) await download(h, 'u', how(get)).catch(() => {}); expect(h.off).toBeUndefined(); await expect(download(h, 'u', how(late))).rejects.toThrow('too slow'); expect(h.off).toBe('too slow'); await expect(download(h, 'u', how(good))).rejects.toThrow('too slow');
  });
  it('is given up after the first one, if nothing is said', async () => { const h = host(); await download(h, 'u', how(late)).catch(() => {}); expect(h.off).toBe('too slow'); });
  it('is given up at once when it refuses twice', async () => { const h = host(3); let n = 0; await download(h, 'u', how(() => { n++; return new Response('', { status: 429 }); })).catch(() => {}); expect(n).toBe(2); expect(h.off).toBe('status 429'); });
  it('is not asked again by a file that was waiting when another one found out', async () => { const h = host(3); let n = 0; await expect(download(h, 'u', { ...how(() => { n++; return late(); }), wait: async () => { h.off = 'status 403'; } })).rejects.toThrow('status 403'); expect(n).toBe(1); });
});

describe('the room on the site', () => {
  const all = ['a', 'b'].flatMap(exam => ['x', 'y', 'z'].map(person => ({ exam, person, files: 10 }))), fit = (room: number, list = all) => [...fitting(list, room, ['x', 'y', 'z'], ['a', 'b'])].map(p => `${p.exam}/${p.person}`);
  it('is for everybody, if there is enough', () => { expect(fit(60)).toHaveLength(6); });
  it('goes to the first people of every exam, whatever the order they come in', () => { expect(fit(59)).toEqual(['a/x', 'b/x', 'a/y', 'b/y', 'a/z']); expect(fit(25)).toEqual(['a/x', 'b/x']); expect(fit(25, all.toReversed())).toEqual(['a/x', 'b/x']); expect(fit(9)).toEqual([]); expect(fit(-1)).toEqual([]); });
  it('does not skip somebody for a smaller one, so that it stays the same people', () => { const list = all.map(p => (p.person === 'y' && p.exam === 'a' ? { ...p, files: 30 } : p)); expect(fit(45, list)).toEqual(['a/x', 'b/x']); });
});

describe('the sounds of today', () => {
  const role = (own: Partial<Own> = {}): Role => { const r = roles(['gese-5']).find(x => x.person.id === 'callum')!, o = { bitrate: 40, ...own } as Own, clips = personClips(r.exam, r.made, r.person, o); return { ...r, own: { ...o, lines: Object.fromEntries(clips.map(c => [c.id, hashOf(c, { bitrate: 40, loudness: r.made.loudness })])) } }; };
  const all = (r: Role) => Object.fromEntries(clipsOf(r).map(c => [c.id, [3000, '0'.repeat(16)] as const]));
  it('are there for every exam and everybody but its usual person', () => { expect([...new Set(roles().map(r => r.id))].sort()).toEqual(ALL.map(e => e.id).sort()); expect(roles().filter(r => r.id === 'ielts-ukvi').map(r => r.person.id)).not.toContain('george'); for (const p of pinsOf(roles())) expect(oddPack(p.pack), p.name).toEqual([]); });
  it('leave out a line whose words have changed, and one that is gone, so that the usual voice says it', () => {
    const r = role(), sounds = all(r); expect(current(r, sounds)).toEqual(sounds); expect(current(r, { ...sounds, gone: [3000, 'x'] })).toEqual(sounds); const exam = structuredClone(r.exam); exam.greeting[0]!.text += ' And hello again.'; const now = current({ ...r, exam }, sounds); expect(Object.keys(sounds).filter(id => !now[id])).toEqual([exam.greeting[0]!.id]); expect(enough(r, now)).toBe(true);
    expect(enough(r, Object.fromEntries(Object.entries(sounds).slice(0, 0.85 * Object.keys(sounds).length)))).toBe(false); expect(current({ ...r, own: null }, sounds)).toEqual({});
  });
  it('fit a release if all are there, but for a few that could not be made', () => {
    const r = role(), sounds = all(r), ids = Object.keys(sounds), but = (n: number) => Object.fromEntries(Object.entries(sounds).slice(n)), without = (n: number): Role => ({ ...r, own: { ...r.own!, without: Object.fromEntries(ids.slice(0, n).map(id => [id, 'it is silent'])) } });
    expect(unfit(r, sounds)).toBeNull(); expect(unfit(r, but(1))).toMatch(/1 lines have no sound/); expect(unfit(without(1), but(1))).toBeNull(); expect(unfit(without(1), but(2))).toMatch(/1 lines/); expect(unfit(without(60), but(60))).toMatch(/too many/); expect(unfit(r, { ...sounds, gone: [3000, 'x'] })).toMatch(/not needed: gone/); expect(gaps(without(1), but(1))).toEqual({ missing: [ids[0]], extra: [] });
  });
  it('are other ones with another take, but as before without one', () => {
    const r = role(), id = r.exam.greeting[0]!.id; expect(current({ ...r, own: { ...r.own!, takes: { [id]: 2 } } }, all(r))).not.toHaveProperty(id); expect(outdated(clipsOf({ ...r, own: { ...r.own!, takes: { [id]: 0 } } }), { ...r.own!, speed: 1, loudness: r.made.loudness })).toEqual([]);
    expect(new Set([seedOf('a', 'b', 'c'), seedOf('a', 'b', 'c', 1), seedOf('a', 'b', 'd'), seedOf('a', 'x', 'c')]).size).toBe(4); expect(seedOf('a', 'b', 'c')).toBe(seedOf('a', 'b', 'c', 0)); expect(seedOf('gese-5', 'callum', 'x')).toBeLessThan(2 ** 31);
  });
});

describe('listening to what was made', () => {
  it('counts other spellings, short forms and numbers as the same words', () => { for (const [a, b] of [['Thank you. That is the end.', 'Thank you! That’s the end.'], ['My favorite color', 'my favourite colour'], ['songs from the 1960s and the 80s', 'songs from the nineteen sixties and the eighties'], ['It takes 25 minutes', 'It takes twenty-five minutes'], ['I do not know', 'I don’t know'], ['It costs £35.', 'It costs thirty-five pounds.'], ['A cafe to-day', 'A café today'], ['We practice', 'We practise'], ['not anymore', 'not any more']]) expect(far(a!, b!), a).toBe(0); expect(asHeard('')).toBe(''); });
  it('counts every other word', () => { expect(far('a b c d', 'a x c d')).toBe(0.25); expect(far('It costs £35', 'It costs forty-five pounds')).toBeGreaterThan(0); expect(far('', 'one two')).toBe(1); expect(far('one two two', 'one two')).toBeCloseTo(1 / 3); expect(fine(0.02, 5)).toBe(false); expect(fine(0.02, 100)).toBe(true); expect(fine(0.05, 100)).toBe(false); });
  it('finds a sound that cannot be right, whatever was heard', () => { expect(strange({ secs: 2, top: 0.3 }, 2.2)).toBeNull(); expect(strange({ secs: 2, top: 0 }, 2)).toMatch(/silent/); expect(strange({ secs: 0.9, top: 0.3 }, 2)).toMatch(/too short/); expect(strange({ secs: 4.5, top: 0.3 }, 2)).toMatch(/too long/); });
  it('tries another take of Piper each time, and another speed of Kokoro', () => {
    const piper = ways(true, {}, 'Why?'), kokoro = ways(false, { spoken: 'Wye?' }, 'Why?'); expect(piper.map(w => w.take)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); expect(piper.at(-1)).toMatchObject({ speed: 0.9, spoken: 'Why' }); expect(kokoro.every(w => w.take === undefined)).toBe(true); expect(kokoro[0]).toMatchObject({ speed: 0.8, spoken: 'Wye?' }); expect(kokoro.at(-1)!.spoken).toBe('Wye');
  });
  it('has more tries for a sound that cannot be right, and never the takes of the last release again', () => { expect(ways(true, {}, 'Why?', true).map(w => w.take)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1)); expect(ways(true, { take: 16 }, 'Why?')[0]!.take).toBe(17); expect(ways(false, {}, 'Why?', true).length).toBeGreaterThan(ways(false, {}, 'Why?').length); expect(new Set(ways(false, {}, 'Why?', true).map(w => `${w.speed} ${w.spoken}`)).size).toBe(8); });
  it('notes how a line is said, and nothing for the usual way', () => { const own: Own = { bitrate: 40, speeds: { b: 1 }, lines: {} }; setWay(own, 'a', { speed: 0.9, take: 3 }); expect(own).toEqual({ bitrate: 40, speeds: { a: 0.9, b: 1 }, takes: { a: 3 }, lines: {} }); expect(wayOf(own, 'a')).toEqual({ speed: 0.9, spoken: undefined, take: 3 }); setWay(own, 'a', {}); setWay(own, 'b', {}); expect(own).toEqual({ bitrate: 40, lines: {} }); expect(Object.keys(inOrder({ lines: {}, speeds: { a: 1 }, bitrate: 40 }))).toEqual(['bitrate', 'speeds', 'lines']); });
});

describe('what goes into a release', () => {
  const run = (...more: string[]) => spawnSync(process.execPath, ['scripts/voice-files.mjs', ...more], { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: join(dir, 'summary') } }), NAMES = ['gese-5/callum', 'gese-5/megan'];
  /** What the job of one person hands over. `gone`: the lines that could not be made. */
  function job(name: string, gone = 0, note = true) {
    const [id, who] = name.split('/') as [string, string], r = roles([id]).find(x => x.person.id === who)!, folder = join(dir, `s-${who}`), out = join(dir, 'packs'); mkdirSync(folder); mkdirSync(out, { recursive: true });
    const clips = clipsOf({ ...r, own: null }), own: Own = { bitrate: 40, lines: {} }; clips.forEach((c, i) => { if (i < gone) { if (note) (own.without ??= {})[c.id] = 'it is silent'; return; } own.lines[c.id] = hashOf(c, { bitrate: 40, loudness: r.made.loudness }); writeFileSync(join(folder, `${c.id}.mp3`), sound((i + who.length) % 200)); });
    const { bytes, pack } = packed(folder, 'voices-9'), at = (f: string) => join(out, f); writeFileSync(at(`${pack.sha256}.bin`), bytes); writeFileSync(at(`${id}-${who}.json`), written({ ...own, pack })); writeFileSync(at(`${id}-${who}.heard.json`), JSON.stringify({ clips: clips.length, made: clips.length, again: 0, left: [], out: [] })); return { bin: at(`${pack.sha256}.bin`), json: at(`${id}-${who}.json`), first: clips[0]!.id };
  }
  const check = () => run('check', '--release', 'voices-9', '--only', NAMES.join(), '--out', join(dir, 'packs'), '--to', join(dir, 'release')), pins = () => JSON.parse(readFileSync(join(dir, 'release/pins.json'), 'utf8')) as { people: Record<string, Own>; missing: Record<string, string> }, says = () => readFileSync(join(dir, 'release/heard.md'), 'utf8');
  it('is everybody, if all jobs are done', () => { NAMES.forEach(n => job(n)); const x = check(); expect(x.stderr).toBe(''); expect(x.status).toBe(0); expect(Object.keys(pins().people)).toEqual(NAMES); expect(pins().missing).toEqual({}); expect(readdirSync(join(dir, 'release'))).toHaveLength(4); expect(says()).toMatch(/2 of the 2/); expect(says()).not.toMatch(/missing/); });
  it('is whoever is complete, and says who is not, and why', () => {
    job(NAMES[0]!); writeFileSync(join(dir, 'packs/odd.bin'), 'x'); const x = check(); expect(x.status).toBe(0); expect(Object.keys(pins().people)).toEqual([NAMES[0]]); expect(pins().missing).toEqual({ [NAMES[1]!]: expect.stringMatching(/did not finish/) }); expect(readdirSync(join(dir, 'release'))).toHaveLength(3);
    for (const t of [says(), readFileSync(join(dir, 'summary'), 'utf8')]) expect(t).toMatch(/1 of the 2[^]*missing[^]*gese-5\/megan: its job did not finish/);
  });
  it.each([['a broken file', (j: ReturnType<typeof job>) => { const b = readFileSync(j.bin); b[9]! ^= 1; writeFileSync(j.bin, b); }, /missing or wrong/], ['broken pins', (j: ReturnType<typeof job>) => writeFileSync(j.json, '{'), /cannot be read/], ['another release', (j: ReturnType<typeof job>) => writeFileSync(j.json, readFileSync(j.json, 'utf8').replace('voices-9', 'voices-8')), /pinned to voices-8/]])('never has %s', (_, spoil, why) => { job(NAMES[0]!); const j = job(NAMES[1]!); spoil(j); expect(check().status).toBe(0); expect(pins().missing[NAMES[1]!]).toMatch(why); expect(readdirSync(join(dir, 'release'))).toHaveLength(3); });
  it('may lack a line that could not be made, but not one that nobody has noticed', () => { const j = job(NAMES[0]!, 1); job(NAMES[1]!, 1, false); expect(check().status).toBe(0); expect(pins().people[NAMES[0]!]!.without).toEqual({ [j.first]: 'it is silent' }); expect(says()).toMatch(new RegExp(`Lines without a sound[^]*gese-5/callum, \`${j.first}\`: it is silent`)); expect(pins().missing[NAMES[1]!]).toMatch(/1 lines have no sound/); });
  it('is nothing at all if nobody is complete, also where no job has handed over anything', () => { const x = check(); expect(x.status).toBe(1); expect(x.stderr).toMatch(/Nothing is complete/); expect(existsSync(join(dir, 'release'))).toBe(false); job(NAMES[0]!, 100); expect(check().status).toBe(1); expect(existsSync(join(dir, 'release'))).toBe(false); });
  it('has a name that is free, and GitHub has to say so', async () => {
    const says = (status: number) => (async (url: string) => { expect(url).toBe('https://api.github.com/repos/a/b/releases/tags/voices-9'); return new Response(null, { status }); }) as typeof fetch; expect(await isFree('voices-9', 'a/b', '', says(404))).toBe(true); expect(await isFree('voices-9', 'a/b', 't', says(200))).toBe(false);
    for (const s of [401, 403, 429, 500, 502]) await expect(isFree('voices-9', 'a/b', '', says(s))).rejects.toThrow(/does not say/); await expect(isFree('voices-9', 'a/b', '', (async () => { throw new TypeError('fetch failed'); }) as typeof fetch)).rejects.toThrow('fetch failed');
  });
});

describe('the workflow that makes the voices', () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), flow = read('.github/workflows/make-voice-files.yml');
  it('never puts what a person types into a command', () => { const lines = flow.split('\n').filter(l => /^\s*(- )?run:/.test(l)); expect(lines.length).toBeGreaterThan(8); for (const l of lines) expect(l).not.toContain('${{'); expect(flow).not.toMatch(/run: [|>]/); });
  it('may write only where the release is made, after everything has been checked', () => { expect(flow.match(/contents: write/g)).toHaveLength(1); expect(flow.indexOf('contents: write')).toBeGreaterThan(flow.indexOf('\n  store:')); expect(flow.indexOf('voice-files.mjs check')).toBeLessThan(flow.indexOf('gh release create')); expect(flow).not.toMatch(/gh release (upload|edit|delete)/); expect(flow).toMatch(/^permissions: \{\}$/m); expect(flow).toContain("if: github.event_name == 'push' || github.ref == 'refs/heads/main'"); });
  it('starts by itself only when one branch, which is not main, asks for it in a file', () => { const on = flow.slice(flow.indexOf('\non:'), flow.indexOf('\npermissions:')); expect(on).toMatch(/\n {2}push:\n {4}branches: \[claude\/[\w/-]+\][^\n]*\n {4}paths: \[\.github\/voice-files\.json\]\n/); expect(on).not.toMatch(/pull_request|schedule/); });
  it('takes the release from the file only if the form is empty', () => {
    const asked = join(dir, 'asked.json'), out = join(dir, 'out'), jobs = (release: string, only = '') => { writeFileSync(out, ''); const x = spawnSync(process.execPath, ['scripts/voice-files.mjs', 'jobs', `--release=${release}`, `--only=${only}`, `--asked=${asked}`], { encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: out } }); return { status: x.status, said: x.stdout.split('\n')[0], out: readFileSync(out, 'utf8') }; };
    writeFileSync(asked, JSON.stringify({ release: 'voices-901', only: 'gese-5/callum' })); expect(jobs('').said).toBe('Asked for: voices-901, gese-5/callum'); expect(jobs('voices-902', 'gese-7/alba').said).toBe('Asked for: voices-902, gese-7/alba'); for (const { out } of [jobs(''), jobs('voices-902')]) if (out) expect(out).toMatch(/^release=voices-90[12]\nnames=/);
    writeFileSync(asked, JSON.stringify({ release: 'voices-1\nnames=x', only: '' })); expect(jobs('')).toEqual({ status: 1, said: '', out: '' });
  });
  it('makes a release of what is done when some jobs have failed, but not when it was cancelled or had no plan', () => { const store = flow.slice(flow.indexOf('\n  store:')); expect(store).toContain("if: ${{ !cancelled() && needs.plan.result == 'success' }}"); expect(store).toMatch(/voice-files\.mjs check .*--to=release\n/); expect(store).toMatch(/gh release create "\$RELEASE" release\/\*\.bin release\/pins\.json release\/heard\.md/); });
  it('asks first whether the name is free, and keeps the models as long as the voices', () => { expect(flow.indexOf('voice-files.mjs free')).toBeLessThan(flow.indexOf('voice-models.mjs')); expect(flow).not.toContain('gh release view'); expect([...flow.matchAll(/retention-days: (\d+)/g)].map(m => m[1])).toEqual(['7', '7']); });
  it('has fixed programs and models', () => { const models = JSON.parse(read('scripts/voices/models.json')) as { revision: string; files: Record<string, [number, string]> }[]; for (const m of models) { expect(m.revision).toMatch(/^[0-9a-f]{40}$/); for (const [size, sha] of Object.values(m.files)) { expect(size).toBeGreaterThan(0); expect(sha).toMatch(/^[0-9a-f]{64}$/); } } for (const v of Object.values((JSON.parse(read('scripts/voices/package.json')) as { dependencies: Record<string, string> }).dependencies)) expect(v).toMatch(/^\d/); for (const l of read('scripts/voices/requirements.txt').split('\n').filter(x => /^[a-z]/.test(x))) expect(l).toMatch(/==[\d.]+ \\$/); expect(flow).toContain('--require-hashes'); });
  it('puts the credit of each voice in the release', () => { const notes = read('docs/voice-files.md'); for (const x of ['CSTR', 'datashare.ed.ac.uk/handle/10283/3270', 'datashare.ed.ac.uk/handle/10283/3443', 'CC BY 4.0', 'Kokoro']) expect(notes).toContain(x); for (const r of roles()) expect(notes).toContain(r.person.label); });
});
