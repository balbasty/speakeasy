/** The sounds of other people as the examiner: which there are, where the build gets them, and which of them the site can offer. They are not in Git. A release of this repository has them, and `pack` in scripts/people/ says what each file must be. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Person } from '../src/app/lib/people.ts';
import type { Exam } from '../src/app/lib/types.ts';
import { cutter } from '../src/app/lib/bundle.js';
import { linesOf } from '../src/app/lib/types.ts';
import { othersOf, outdated, ownFile, personClips, type Known, type Manifest, type Own, type Pack } from './audio-lines.ts';
import { bundlesOf, familiesOf, largest } from './bundles.ts';
import { RULES } from './check-exam.ts';
import { download, NoFile, type Host, type How } from './download.ts';
import { packName, print } from './worker.ts';

export const FOLDER = 'public/audio/people', RELEASE = /^voices-[1-9]\d{0,3}$/;
/** The live site still serves the sounds of the last version, many in each file. The address is the same as today's for as long as neither the sounds nor the lines of the exam have changed. A release never changes. */
export const SITE = (file: string) => `https://speakeazy.pages.dev/${file}`;
export const RELEASED = (release: string, file: string) => `https://github.com/balbasty/speakeasy/releases/download/${release}/${file}`;
/** The whole step may take this long, for about 330 MB. It comes after the models, and Cloudflare ends a build after 20 minutes. */
export const LIMIT = 180_000;

/** Somebody who is not the usual examiner of an exam. `own`: null when nobody has made any sounds yet. */
export interface Role { name: string; id: string; exam: Exam; made: Manifest; person: Person; own: Own | null }
const at = (f: string) => fileURLToPath(new URL(`../${f}`, import.meta.url)), read = (f: string) => JSON.parse(readFileSync(at(f), 'utf8')) as unknown;
export const roles = (ids: readonly string[] = Object.keys(RULES)): Role[] => ids.filter(id => existsSync(at(`content/${id}.json`))).flatMap(id => {
  const exam = read(`content/${id}.json`) as Exam, made = read(`scripts/audio-${id}.json`) as Manifest;
  return othersOf(id).map(person => ({ name: packName(id, person.id), id, exam, made, person, own: existsSync(at(ownFile(id, person.id))) ? read(ownFile(id, person.id)) as Own : null }));
});
/** What a person has to say in an exam, as it is today. */
export const clipsOf = (r: Role) => personClips(r.exam, r.made, r.person, r.own ?? {});
/** Those of the sounds that were made from the words, the voice and the speed of today. The others are not used: the usual voice says such a line, until somebody makes the sound again. So a line of an exam can be changed before there is a new release. */
export function current(r: Role, sounds: Known): Known {
  if (!r.own?.lines) return {};
  const clips = clipsOf(r), old = new Set(outdated(clips, { ...r.own, speed: r.person.speed, loudness: r.made.loudness }));
  return Object.fromEntries(clips.flatMap(({ id }) => (!old.has(id) && Object.hasOwn(sounds, id) ? [[id, sounds[id]!]] : [])));
}
/** Whether there is enough to offer this person: nine lines in ten. */
export const enough = (r: Role, now: Known): boolean => { const all = clipsOf(r).length; return all > 0 && Object.keys(now).length >= 0.9 * all; };

/** What is not as it is today: the lines without a sound, and the sounds that no line needs or that are old. */
export function gaps(r: Role, sounds: Known): { missing: string[]; extra: string[] } { const now = current(r, sounds); return { missing: clipsOf(r).map(c => c.id).filter(id => !Object.hasOwn(now, id)), extra: Object.keys(sounds).filter(id => !Object.hasOwn(now, id)) }; }
/** Why a release cannot have these sounds, or null. A line may only be missing if it could not be made and `without` says so, and if there is still enough. */
export function unfit(r: Role, sounds: Known): string | null {
  const { missing, extra } = gaps(r, sounds), silent = missing.filter(id => !Object.hasOwn(r.own?.without ?? {}, id)), some = (ids: string[]) => ids.slice(0, 5).join(', ') + (ids.length > 5 ? ' and others' : '');
  return extra.length ? `${extra.length} sounds are old or not needed: ${some(extra)}` : silent.length ? `${silent.length} lines have no sound: ${some(silent)}` : !enough(r, current(r, sounds)) ? `${missing.length} lines have no sound, which is too many` : null;
}
/**
 * Which of these the site has room for. Cloudflare refuses a site with too many files, and then nothing at all is published, so whoever comes last here stays away: first everybody's
 * place in src/people.json counts, and then the exam's place in RULES. So each exam keeps some people, and the same ones each time. `files`: how many somebody's sounds are on the site.
 */
export function fitting<T extends { exam: string; person: string; files: number }>(all: readonly T[], room: number, people: readonly string[] = (read('src/people.json') as Person[]).map(p => p.id), exams: readonly string[] = Object.keys(RULES)): Set<T> {
  const place = (p: T) => people.indexOf(p.person) * exams.length + exams.indexOf(p.exam), fit = new Set<T>(); let left = room;
  for (const p of [...all].sort((a, b) => place(a) - place(b))) { left -= p.files; if (left < 0) break; fit.add(p); }
  return fit;
}
/** Whether no release has this name yet. Throws if GitHub does not say so clearly: it would be a pity to find out after hours. */
export async function isFree(release: string, repo: string, token = '', get: typeof fetch = fetch): Promise<boolean> {
  const { status } = await get(`https://api.github.com/repos/${repo}/releases/tags/${release}`, { headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(30_000) });
  if (status !== 200 && status !== 404) throw new Error(`GitHub does not say whether ${release} exists: status ${status}`);
  return status === 404;
}

const mp3s = (folder: string) => (existsSync(folder) ? readdirSync(folder).filter(f => f.endsWith('.mp3')).sort() : []);
/** The sounds in a folder. Null if it has none. */
export function soundsIn(folder: string): Known | null { const all = mp3s(folder); return all.length ? Object.fromEntries(all.map(f => { const b = readFileSync(join(folder, f)); return [f.slice(0, -4), [b.length, print(b)] as const]; })) : null; }
const same = (a: Known, b: Known) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([id, [n, p]]) => b[id]?.[0] === n && b[id]?.[1] === p);
/** Whether a folder holds these sounds and no others. */
export const holds = (folder: string, { sounds }: Pick<Pack, 'sounds'>): boolean => same(soundsIn(folder) ?? {}, sounds);

/* ---------- One file for all sounds of a person in an exam ---------- */

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex'), order = (sounds: Known) => Object.keys(sounds).sort();
export function packed(folder: string, release: string): { bytes: Buffer; pack: Pack } {
  const sounds = soundsIn(folder) ?? {}, bytes = Buffer.concat(order(sounds).map(id => readFileSync(join(folder, `${id}.mp3`))));
  return { bytes, pack: { release, sha256: sha(bytes), bytes: bytes.length, sounds } };
}
/** Each sound out of such a file, or null if one bit of it is not as it should be. */
export function unpacked(bytes: Uint8Array, pack: Pack): Record<string, Uint8Array> | null {
  if (bytes.length !== pack.bytes || sha(bytes) !== pack.sha256) return null;
  const out: Record<string, Uint8Array> = {}; let from = 0;
  for (const id of order(pack.sounds)) { const [size, mark] = pack.sounds[id]!; out[id] = bytes.subarray(from, from += size); if (print(out[id]!) !== mark) return null; }
  return from === bytes.length ? out : null;
}
/** What is wrong with the form of a `pack`. */
export function oddPack(p: Pack): string[] {
  const all = Object.entries(p.sounds ?? {}), errors: string[] = [];
  if (!RELEASE.test(p.release)) errors.push(`“${p.release}” is not the name of a release, such as voices-1`);
  if (!/^[0-9a-f]{64}$/.test(p.sha256)) errors.push('`sha256` is not a SHA-256');
  if (!all.length || !all.every(([id, s]) => /^[\w-]+$/.test(id) && Array.isArray(s) && Number.isInteger(s[0]) && s[0] >= 2500 && /^[0-9a-f]{16}$/.test(s[1]))) errors.push('`sounds` must have the bytes and the fingerprint of each line, and at least 2500 bytes');
  else if (all.reduce((n, [, [size]]) => n + size, 0) !== p.bytes) errors.push('`bytes` is not the sum of the sounds');
  return errors;
}

/* ---------- Getting them for the site ---------- */

/** `files`: the lines in each file of the live site. */
export interface Pin { name: string; id: string; person: string; pack: Pack; files: Record<string, string[]> }
/** The lines of an exam in their order, and which of them are in one file, for everybody in it. */
export const layoutOf = (exam: Exam, all: readonly Known[]) => { const order = linesOf(exam).map(l => l.id); return { order, families: familiesOf(largest(order, all)) }; };
export const pinsOf = (all: readonly Role[]): Pin[] => {
  const packs = all.flatMap(r => (r.own?.pack ? [{ r, pack: r.own.pack, now: current(r, r.own.pack.sounds) }] : [])), layouts = new Map<string, ReturnType<typeof layoutOf>>();
  for (const { r } of packs) if (!layouts.has(r.id)) layouts.set(r.id, layoutOf(r.exam, packs.filter(p => p.r.id === r.id).map(p => p.now)));
  return packs.map(({ r, pack, now }) => { const { order, families } = layouts.get(r.id)!; return { name: r.name, id: r.id, person: r.person.id, pack, files: bundlesOf(r.id, r.person.id, order, families, now).files }; });
};
/** Puts the sounds of a person in their folder, all at once: nobody ever finds a part of them. */
export function put(root: string, { id, person }: Pick<Pin, 'id' | 'person'>, sounds: Record<string, Uint8Array>) {
  const next = join(`${root}.new`, `${id}-${person}`), folder = join(root, person, id);
  rmSync(next, { recursive: true, force: true }); mkdirSync(next, { recursive: true }); mkdirSync(dirname(folder), { recursive: true });
  for (const [line, b] of Object.entries(sounds)) writeFileSync(join(next, `${line}.mp3`), b);
  rmSync(folder, { recursive: true, force: true }); renameSync(next, folder);
}
/** `here`: whose sounds are in the folder, as pinned. `other`: whose folder has other sounds, which nobody touches: they may be somebody's work. `away`: whose sounds cannot be had, and why. */
export interface Got { here: string[]; other: string[]; away: Record<string, string>; fetched: Record<string, number> }
type Options = { /** A folder with the files of a release. */ copies?: string; /** Without the live site. */ released?: boolean } & Pick<How, 'get' | 'wait' | 'now' | 'log'>;
/** Gets the sounds that are not in `root` yet: from the release, 42 files at most, and what it does not give from the live site, which has them in other files. All sounds of a person, or none. */
export async function getPacks(root: string, pins: readonly Pin[], { copies, released, now = Date.now, log = () => {}, ...how }: Options = {}): Promise<Got> {
  const until = now() + LIMIT, got: Got = { here: [], other: [], away: {}, fetched: {} }, whys = new Map<string, string[]>(), left: Pin[] = [];
  const release: Host = { name: 'Our release', waits: [1, 3], patience: 30, lives: 4 }, site: Host = { name: 'Our site', waits: [1], patience: 15, lives: 4 }; // one slow file says nothing about the next
  const count = (host: Host, n: number) => { got.fetched[host.name] = (got.fetched[host.name] ?? 0) + n; }, how_ = { ...how, now, until, log };
  /** Several at a time, until the list is empty. */
  const each = async <T>(list: readonly T[], many: number, run: (x: T) => Promise<void>) => { const rest = [...list]; await Promise.all(Array.from({ length: many }, async () => { for (let x = rest.shift(); x !== undefined; x = rest.shift()) await run(x); })); };
  const why = (e: unknown, p: Pin, host: Host) => { if (!(e instanceof NoFile)) throw e; whys.set(p.name, [...(whys.get(p.name) ?? []), `${host.name}: ${e.message}`]); };
  try {
    for (const p of pins) {
      const has = soundsIn(join(root, p.person, p.id));
      if (!has) left.push(p); else if (same(has, p.pack.sounds)) got.here.push(p.name); else { got.other.push(p.name); log(`${p.name}: its folder has other sounds than its pins. They stay. Delete ${join(root, p.person, p.id)} to get the pinned ones.`); }
    }
    await each(left.splice(0), 4, async p => {
      const file = `${p.pack.sha256}.bin`, copy = copies && join(copies, file), mine = copy && existsSync(copy) ? unpacked(readFileSync(copy), p.pack) : null;
      if (mine) { put(root, p, mine); got.here.push(p.name); return; }
      let sounds: Record<string, Uint8Array> | null = null;
      try { const b = await download(release, RELEASED(p.pack.release, file), { ...how_, ok: x => !!(sounds = unpacked(x, p.pack)) }); count(release, b.length); put(root, p, sounds!); got.here.push(p.name); } catch (e) { why(e, p, release); left.push(p); }
    });
    for (const p of left) {
      if (!released) try {
        const sounds: Record<string, Uint8Array> = {}; let failed: unknown;
        await each(Object.entries(p.files), 8, async ([file, lines]) => {
          if (failed) return;
          const ok = (b: Uint8Array) => { const got: Record<string, Uint8Array> = {}; try { cutter((id, s) => { got[id] = s; })(b); } catch { return false; } if (!lines.every(l => got[l] && print(got[l]) === p.pack.sounds[l]![1])) return false; for (const l of lines) sounds[l] = got[l]!; return true; };
          try { count(site, (await download(site, SITE(file), { ...how_, ok })).length); } catch (e) { failed ??= e; }
        });
        if (failed) throw failed;
        if (!unpacked(Buffer.concat(order(sounds as never).map(l => sounds[l]!)), p.pack)) throw new NoFile('not the expected sounds');
        put(root, p, sounds); got.here.push(p.name); continue;
      } catch (e) { why(e, p, site); }
      got.away[p.name] = whys.get(p.name)?.join('; ') ?? 'not fetched';
    }
  } finally { rmSync(`${root}.new`, { recursive: true, force: true }); }
  return got;
}
/** For the build log. */
export function summary({ here, other, away }: Pick<Got, 'here' | 'other' | 'away'>): string {
  const gone = Object.entries(away), line = '='.repeat(72);
  if (!here.length && !other.length && !gone.length) return 'Other examiners: no sounds are pinned, so every exam has its usual voice only.';
  return gone.length ? [line, 'VOICES ARE MISSING. The site is published without them, and those exams keep their other voices.', ...gone.map(([name, why]) => `  ${name}: ${why}`), `In the site: ${[...here, ...other].sort().join(', ') || 'none'}.`, line].join('\n') : `Other examiners: all ${here.length + other.length} are in the site.`;
}
