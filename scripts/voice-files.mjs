// The sounds of other people as the examiner, which a release of this repository has: see docs/CONTENT.md.
//   node scripts/voice-files.mjs get [--packs <folder with files of a release>]     npm run people. Before each build: puts the pinned sounds in public/audio/people
//   node scripts/voice-files.mjs pin --release voices-1                             after the workflow: checks every file of the release, and writes the pins into scripts/people/
// For the workflow “Make voice files”, which also takes --only <exam>/<person>,… for a few people:
//   node scripts/voice-files.mjs jobs --release voices-1                            whose sounds are not in a release yet, or not all of them as they are today. With --asked <file>, that file says release and only, if --release is empty
//   node scripts/voice-files.mjs pack --release voices-1 --out <folder>             one file for each person and exam, from public/audio/people, with its pins
//   node scripts/voice-files.mjs check --release voices-1 --out <folder> --to <new folder>   all of them together: puts what is complete and right in the new folder, for the release, with pins.json and heard.md, which also say who is missing
//   node scripts/voice-files.mjs free --release voices-1                            fails if this release exists, or if GitHub does not say
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { clashes, otherUsual, ownFile, written } from './audio-lines.ts';
import { download } from './download.ts';
import { clipsOf, current, FOLDER, gaps, getPacks, isFree, oddPack, packed, pinsOf, put, RELEASE, RELEASED, roles, summary, unfit, unpacked } from './people.ts';

const { positionals: [what], values: args } = parseArgs({ allowPositionals: true, options: { release: { type: 'string' }, out: { type: 'string' }, to: { type: 'string' }, only: { type: 'string' }, asked: { type: 'string' }, packs: { type: 'string' } } });
const root = resolve(import.meta.dirname, '..'), people = join(root, FOLDER), read = (f) => JSON.parse(readFileSync(f, 'utf8')), begun = Date.now(), stop = (...why) => { console.error(why.join('\n')); process.exit(1); };
if (args.asked && !args.release) { const { release, only } = read(resolve(root, args.asked)); Object.assign(args, { release, only }); } // a push has no form to fill in
const all = roles(), only = args.only ? args.only.split(',') : null, unknown = only?.filter((n) => !all.some((r) => r.name === n)) ?? [], chosen = only ? all.filter((r) => only.includes(r.name)) : all;
if (unknown.length) stop(`Nobody can be another examiner by the name of ${unknown.join(', ')}. The names are ${all.map((r) => r.name).join(', ')}`);
if (what !== 'get' && !RELEASE.test(args.release ?? '')) stop('Give the name of the release: --release voices-1, or a higher number');
if (['pack', 'check'].includes(what) && !args.out) stop('Say which folder: --out <folder>');
const fileOf = (r) => join(root, ownFile(r.id, r.person.id)), called = (r) => `${r.id}-${r.person.id}`, mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
/** Whether a release has all that a person has to say today, and nothing else. */
const whole = (r) => { const sounds = r.own?.pack?.sounds, g = sounds && gaps(r, sounds); return !!g && !g.missing.length && !g.extra.length; };

if (what === 'get') {
  // If some cannot be had, this still succeeds: the app matters more than its other voices.
  try {
    const got = await getPacks(people, pinsOf(all).filter((p) => chosen.some((r) => r.name === p.name)), { copies: args.packs, log: console.log }), from = Object.entries(got.fetched).map(([name, n]) => `${mb(n)} from ${name}`).join(', ') || 'nothing had to be fetched';
    console.log(`Getting the voices took ${Math.round((Date.now() - begun) / 1000)} s: ${from}.\n${summary(got)}`);
  } catch (e) { console.error('Getting the voices failed. The build goes on without them.', e); }
  process.exit(0); // a connection that hangs must not hold up the build
}

if (what === 'jobs') {
  console.log(`Asked for: ${args.release}, ${args.only || 'everybody'}`);
  const todo = chosen.filter((r) => !whole(r)), clash = todo.flatMap((r) => [...otherUsual(r.id, r.made), ...clashes(r.exam, r.made, r.person)].map((e) => `${r.name}: ${e}`));
  if (clash.length) stop(...clash);
  if (!todo.length) stop('Every sound of today is in a release already, so there is nothing to make');
  const out = `release=${args.release}\nnames=${todo.map((r) => r.name).join(',')}\nmatrix=${JSON.stringify({ include: todo.map((r) => ({ exam: r.id, person: r.person.id })) })}\n`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, out);
  console.log(`${todo.length} to make: ${todo.map((r) => r.name).join(', ')}`);
} else if (what === 'pack') {
  mkdirSync(args.out, { recursive: true });
  for (const r of chosen) {
    const { bytes, pack } = packed(join(people, r.person.id, r.id), args.release), unfitting = r.own ? unfit(r, pack.sounds) : 'it has no file in scripts/people', wrong = unfitting ? [unfitting] : oddPack(pack);
    if (wrong.length) stop(...wrong.map((w) => `${r.name}: ${w}`));
    if (r.own.pack?.sha256 === pack.sha256 && r.own.pack.release !== args.release) { console.log(`${r.name} is in ${r.own.pack.release} already`); continue; }
    const own = written({ ...r.own, pack }); writeFileSync(join(args.out, `${pack.sha256}.bin`), bytes); writeFileSync(join(args.out, `${called(r)}.json`), own); writeFileSync(fileOf(r), own);
    console.log(`${r.name}: ${Object.keys(pack.sounds).length} sounds, ${mb(bytes.length)}, ${pack.sha256}.bin`);
  }
} else if (what === 'free') {
  if (!await isFree(args.release, process.env.GITHUB_REPOSITORY || 'balbasty/speakeasy', process.env.GH_TOKEN)) stop(`${args.release} exists already. A release is never changed: take the next number`);
  console.log(`${args.release} is free.`);
} else if (what === 'check') {
  if (!args.to || existsSync(args.to)) stop('Say where the files for the release go: --to <a folder that does not exist yet>');
  const people = {}, missing = {}, files = {}, rows = [], left = [], out = [], at = (f) => join(args.out, f), json = (f) => { try { return read(at(f)); } catch { return null; } };
  /** Why the release cannot have this person, or null. */
  const fault = (r, own, notes) => {
    if (!own) return existsSync(at(`${called(r)}.json`)) ? 'its pins cannot be read' : notes ? `nothing is new, so what ${r.own?.pack?.release ?? 'an earlier release'} has stays` : 'its job did not finish. The log of the job says why';
    const odd = oddPack(own.pack ?? {}); if (odd.length) return odd.join('; ');
    if (own.pack.release !== args.release) return `it is pinned to ${own.pack.release}`;
    const file = `${own.pack.sha256}.bin`, bytes = existsSync(at(file)) ? readFileSync(at(file)) : null;
    if (!bytes || !unpacked(bytes, own.pack)) return `${file} is missing or wrong`;
    const no = unfit({ ...r, own }, own.pack.sounds); if (no) return no;
    files[file] = bytes; return null;
  };
  for (const r of chosen) {
    const own = json(`${called(r)}.json`), h = json(`${called(r)}.heard.json`), why = fault(r, own, h);
    if (why) { missing[r.name] = why; continue; }
    people[r.name] = own; out.push(...Object.entries(own.without ?? {}).map(([id, w]) => `- ${r.name}, \`${id}\`: ${w}`));
    if (h) { rows.push(`| ${r.name} | ${h.clips} | ${h.made} | ${h.again} | ${h.left.length} |`); left.push(...h.left.map((l) => `- ${r.name}, \`${l.id}\`: “${l.text}” was heard as “${l.heard}”`)); }
  }
  const gone = Object.entries(missing).map(([name, why]) => `- ${name}: ${why}`), some = Object.keys(people).length;
  const report = `# What is in this release\n\n${some} of the ${chosen.length} that were to be made.${gone.length ? ` **These are missing.** A later release can add them.\n\n${gone.join('\n')}` : ''}\n${out.length ? `\n## Lines without a sound\n\nNone of the tries was right, so the usual voice says them.\n\n${out.join('\n')}\n` : ''}\n## What a speech model heard\n\nEach new sound was written down by Whisper small (English), and made again up to eight times if that was not the text. What is left is mostly spelling, and words that sound the same. A person should listen to these lines.\n\n| | Sounds | New | Made again | Not heard as written |\n|---|---|---|---|---|\n${rows.join('\n')}\n\n${left.join('\n')}\n`;
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.slice(0, 900_000)); // GitHub takes 1 MB
  if (gone.length) console.error(`Missing:\n${gone.join('\n')}`);
  if (!some) stop('Nothing is complete, so there is no release');
  mkdirSync(args.to, { recursive: true }); for (const [f, b] of Object.entries(files)) writeFileSync(join(args.to, f), b);
  writeFileSync(join(args.to, 'pins.json'), `${JSON.stringify({ people, missing })}\n`); writeFileSync(join(args.to, 'heard.md'), report);
  console.log(`${Object.keys(files).length} files are right.`);
} else if (what === 'pin') {
  const host = { name: 'The release', waits: [2, 5, 10], patience: 120 }, until = Date.now() + 30 * 60_000;
  const get = async (file, ok) => { const copy = args.packs && join(args.packs, file); if (!copy) return download(host, RELEASED(args.release, file), { ok, until, log: console.log }); const b = readFileSync(copy); if (!ok(b)) stop(`${copy} is not the expected file`); return b; };
  let pins; await get('pins.json', (b) => { try { pins = JSON.parse(String(Buffer.from(b))); return !!pins?.people && typeof pins.people === 'object'; } catch { return false; } });
  const mine = Object.entries(pins.people).map(([name, own]) => ({ name, role: all.find((r) => r.name === name), own })), wrong = mine.flatMap(({ name, role, own }) => (!role ? [`${name} is nobody here`] : [...oddPack(own?.pack ?? {}), ...(own?.pack?.release === args.release ? [] : ['it is pinned to another release'])].map((e) => `${name}: ${e}`)));
  if (wrong.length || !mine.length) stop(...wrong, 'These pins cannot be used');
  for (const { name, role: r, own } of mine) {
    let sounds; await get(`${own.pack.sha256}.bin`, (b) => !!(sounds = unpacked(b, own.pack)));
    const folder = join(people, r.person.id, r.id), n = clipsOf({ ...r, own }).length, now = Object.keys(current({ ...r, own }, own.pack.sounds)).length;
    writeFileSync(fileOf(r), written(own)); if (!existsSync(folder)) put(people, { id: r.id, person: r.person.id }, sounds);
    console.log(`${name}: ${mb(own.pack.bytes)}, ${Object.keys(own.pack.sounds).length} sounds${now < n ? `. ${n - now} of ${n} lines have changed since then, and keep the usual voice` : ''}`);
  }
  rmSync(`${people}.new`, { recursive: true, force: true });
  for (const [name, why] of Object.entries(pins.missing ?? {})) console.log(`${name} is not in this release: ${why}`);
  console.log(`${mine.length} pins are in scripts/people. Look at the changes, run npm run validate, and commit them.`);
} else stop('Say what to do: get, pin, free, jobs, pack or check');
process.exit(0);
