import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashOf, outdated, personClips, seedOf, written, type Own } from '../scripts/audio-lines.ts';
import { clipsOf, current, enough, getPacks, holds, LIMIT, oddPack, packed, pinsOf, RELEASED, roles, SITE, soundsIn, summary, unpacked, type Pin, type Role } from '../scripts/people.ts';
import { asHeard, far, fine, inOrder, setWay, strange, wayOf, ways } from '../scripts/takes.ts';
import { ALL } from '../src/app/lib/exams.ts';

let dir = ''; const root = () => join(dir, 'people');
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'people-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));
const sound = (n: number) => new Uint8Array(2500 + n).fill(n), folderOf = (p: Pin) => join(root(), p.person, p.id);
/** Three people with a few sounds. The numbers say how long each sound is, and what is in it. */
function pin(person: string, id: string, sounds: Record<string, number>): { pin: Pin; bytes: Buffer } {
  const from = join(dir, `made-${person}-${id}`); mkdirSync(from); for (const [line, n] of Object.entries(sounds)) writeFileSync(join(from, `${line}.mp3`), sound(n));
  const { bytes, pack } = packed(from, 'voices-1'); return { pin: { name: `${id}/${person}`, id, person, pack }, bytes };
}
const three = () => [pin('callum', 'one', { b: 2, a: 1, 'a-2': 3 }), pin('megan', 'one', { a: 4 }), pin('callum', 'two', { a: 5, c: 6 })];
type Answer = (x: { pin: Pin; bytes: Buffer }, line: string | null) => Response;
const none: Answer = () => new Response('', { status: 404 }), wrong: Answer = () => new Response('<html>'), busy: Answer = () => new Response('', { status: 429 });
const has: Answer = ({ pin: p, bytes }, line) => new Response(new Uint8Array(line === null ? bytes : unpacked(bytes, p.pack)![line]!));
function places(all: ReturnType<typeof three>, release: Answer, site: Answer, slow = 0) {
  const asked: string[] = [], log: string[] = []; let time = 0;
  const get = (async (url: string) => {
    time += slow; const mine = all.find(x => url === RELEASED(x.pin.pack.release, `${x.pin.pack.sha256}.bin`)); if (mine) { asked.push(`r ${mine.pin.name}`); return release(mine, null); }
    for (const x of all) for (const line of Object.keys(x.pin.pack.sounds)) if (url === SITE(x.pin.id, x.pin.person, line)) { asked.push(`s ${x.pin.name} ${line}`); return site(x, line); }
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
  it.each([['is not there', none], ['sends something else', wrong], ['refuses', busy]])('asks the live site for each sound if the release %s', async (_, r) => { const all = three(), p = places(all, r, has), got = await p.run(); expect(got.away).toEqual({}); expect(p.asked.filter(a => a.startsWith('s'))).toHaveLength(6); for (const x of all) expect(holds(folderOf(x.pin), x.pin.pack)).toBe(true); });
  it('has all sounds of a person or none, says why, and does not fail', async () => {
    const all = three(), p = places(all, none, (x, line) => (x.pin.name === 'one/callum' && line === 'b' ? wrong(x, line) : has(x, line))), got = await p.run(); expect(Object.keys(got.away)).toEqual(['one/callum']); expect(got.away['one/callum']).toBe('Our release: status 404; Our site: not the expected file');
    expect(existsSync(folderOf(all[0]!.pin))).toBe(false); expect(readdirSync(root()).sort()).toEqual(['callum', 'megan']); expect(got.here).toHaveLength(2); expect(summary(got)).toMatch(/MISSING[^]*one\/callum: Our release/); expect(JSON.stringify(got) + p.log.join()).not.toMatch(/https?:/);
  });
  it('is quick where no release exists yet and the site has nothing', async () => { const all = three(), p = places(all, none, none), got = await p.run(); expect(Object.keys(got.away)).toHaveLength(3); expect(p.time()).toBe(0); expect(existsSync(join(root(), 'callum'))).toBe(false); });
  it('begins nothing after its limit', async () => { const p = places(three(), has, has, 0.6 * LIMIT), got = await p.run(); expect(p.time()).toBeLessThan(2 * LIMIT); expect(Object.values(got.away).join()).toMatch(/out of time|^$/); expect(got.here.length + Object.keys(got.away).length).toBe(3); });
  it('leaves other sounds alone, which may be somebody’s work', async () => { const all = three(), at = folderOf(all[1]!.pin); mkdirSync(at, { recursive: true }); writeFileSync(join(at, 'a.mp3'), sound(9)); const p = places(all, has, none), got = await p.run(); expect(got.other).toEqual(['one/megan']); expect(soundsIn(at)!.a![0]).toBe(2509); expect(p.log.join()).toMatch(/They stay/); });
  it('takes a copy that is here, unless it is wrong', async () => { const all = three(), copies = join(dir, 'copies'); mkdirSync(copies); for (const x of all) writeFileSync(join(copies, `${x.pin.pack.sha256}.bin`), x === all[0] ? 'broken' : x.bytes); const p = places(all, has, none); expect((await p.run({ copies })).here).toHaveLength(3); expect(p.asked).toEqual(['r one/callum']); });
  it('does nothing without pins', async () => { const got = await getPacks(root(), []); expect(got.here).toEqual([]); expect(summary(got)).toMatch(/no sounds are pinned/); });
});

describe('the sounds of today', () => {
  const role = (own: Partial<Own> = {}): Role => { const r = roles(['gese-5']).find(x => x.person.id === 'callum')!, o = { bitrate: 40, ...own } as Own, clips = personClips(r.exam, r.made, r.person, o); return { ...r, own: { ...o, lines: Object.fromEntries(clips.map(c => [c.id, hashOf(c, { bitrate: 40, loudness: r.made.loudness })])) } }; };
  const all = (r: Role) => Object.fromEntries(clipsOf(r).map(c => [c.id, [3000, '0'.repeat(16)] as const]));
  it('are there for every exam and everybody but its usual person', () => { expect([...new Set(roles().map(r => r.id))].sort()).toEqual(ALL.map(e => e.id).sort()); expect(roles().filter(r => r.id === 'ielts-ukvi').map(r => r.person.id)).not.toContain('george'); for (const p of pinsOf(roles())) expect(oddPack(p.pack), p.name).toEqual([]); });
  it('leave out a line whose words have changed, and one that is gone, so that the usual voice says it', () => {
    const r = role(), sounds = all(r); expect(current(r, sounds)).toEqual(sounds); expect(current(r, { ...sounds, gone: [3000, 'x'] })).toEqual(sounds); const exam = structuredClone(r.exam); exam.greeting[0]!.text += ' And hello again.'; const now = current({ ...r, exam }, sounds); expect(Object.keys(sounds).filter(id => !now[id])).toEqual([exam.greeting[0]!.id]); expect(enough(r, now)).toBe(true);
    expect(enough(r, Object.fromEntries(Object.entries(sounds).slice(0, 0.85 * Object.keys(sounds).length)))).toBe(false); expect(current({ ...r, own: null }, sounds)).toEqual({});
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
  it('notes how a line is said, and nothing for the usual way', () => { const own: Own = { bitrate: 40, speeds: { b: 1 }, lines: {} }; setWay(own, 'a', { speed: 0.9, take: 3 }); expect(own).toEqual({ bitrate: 40, speeds: { a: 0.9, b: 1 }, takes: { a: 3 }, lines: {} }); expect(wayOf(own, 'a')).toEqual({ speed: 0.9, spoken: undefined, take: 3 }); setWay(own, 'a', {}); setWay(own, 'b', {}); expect(own).toEqual({ bitrate: 40, lines: {} }); expect(Object.keys(inOrder({ lines: {}, speeds: { a: 1 }, bitrate: 40 }))).toEqual(['bitrate', 'speeds', 'lines']); });
});

describe('the workflow that makes the voices', () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), flow = read('.github/workflows/make-voice-files.yml');
  it('never puts what a person types into a command', () => { const lines = flow.split('\n').filter(l => /^\s*(- )?run:/.test(l)); expect(lines.length).toBeGreaterThan(8); for (const l of lines) expect(l).not.toContain('${{'); expect(flow).not.toMatch(/run: [|>]/); });
  it('may write only where the release is made, after everything has been checked', () => { expect(flow.match(/contents: write/g)).toHaveLength(1); expect(flow.indexOf('contents: write')).toBeGreaterThan(flow.indexOf('\n  store:')); expect(flow.indexOf('voice-files.mjs check')).toBeLessThan(flow.indexOf('gh release create')); expect(flow).not.toMatch(/gh release (upload|edit|delete)/); expect(flow).toMatch(/^permissions: \{\}$/m); expect(flow).toContain("if: github.ref == 'refs/heads/main'"); });
  it('has fixed programs and models', () => { const models = JSON.parse(read('scripts/voices/models.json')) as { revision: string; files: Record<string, [number, string]> }[]; for (const m of models) { expect(m.revision).toMatch(/^[0-9a-f]{40}$/); for (const [size, sha] of Object.values(m.files)) { expect(size).toBeGreaterThan(0); expect(sha).toMatch(/^[0-9a-f]{64}$/); } } for (const v of Object.values((JSON.parse(read('scripts/voices/package.json')) as { dependencies: Record<string, string> }).dependencies)) expect(v).toMatch(/^\d/); for (const l of read('scripts/voices/requirements.txt').split('\n').filter(x => /^[a-z]/.test(x))) expect(l).toMatch(/==[\d.]+ \\$/); expect(flow).toContain('--require-hashes'); });
  it('puts the credit of each voice in the release', () => { const notes = read('docs/voice-files.md'); for (const x of ['CSTR', 'datashare.ed.ac.uk/handle/10283/3270', 'datashare.ed.ac.uk/handle/10283/3443', 'CC BY 4.0', 'Kokoro']) expect(notes).toContain(x); for (const r of roles()) expect(notes).toContain(r.person.label); });
});
