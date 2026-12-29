// The sounds of other people as the examiner, which a release of this repository has: see docs/CONTENT.md.
//   node scripts/voice-files.mjs get [--packs <folder with files of a release>]     npm run people. Before each build: puts the pinned sounds in public/audio/people
//   node scripts/voice-files.mjs pin --release voices-1                             after the workflow: checks every file of the release, and writes the pins into scripts/people/
// For the workflow “Make voice files”, which also takes --only <exam>/<person>,… for a few people:
//   node scripts/voice-files.mjs jobs --release voices-1                            whose sounds are not in a release yet, or not all of them as they are today
//   node scripts/voice-files.mjs pack --release voices-1 --out <folder>             one file for each person and exam, from public/audio/people, with its pins
//   node scripts/voice-files.mjs check --release voices-1 --out <folder>            all of them together: everything must be there and right. Writes pins.json and heard.md
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { clashes, otherUsual, ownFile, written } from './audio-lines.ts';
import { download } from './download.ts';
import { clipsOf, current, FOLDER, getPacks, oddPack, packed, pinsOf, put, RELEASE, RELEASED, roles, summary, unpacked } from './people.ts';

const { positionals: [what], values: args } = parseArgs({ allowPositionals: true, options: { release: { type: 'string' }, out: { type: 'string' }, only: { type: 'string' }, packs: { type: 'string' } } });
const root = resolve(import.meta.dirname, '..'), people = join(root, FOLDER), read = (f) => JSON.parse(readFileSync(f, 'utf8')), begun = Date.now(), stop = (...why) => { console.error(why.join('\n')); process.exit(1); };
const all = roles(), only = args.only ? args.only.split(',') : null, unknown = only?.filter((n) => !all.some((r) => r.name === n)) ?? [], chosen = only ? all.filter((r) => only.includes(r.name)) : all;
if (unknown.length) stop(`Nobody can be another examiner by the name of ${unknown.join(', ')}. The names are ${all.map((r) => r.name).join(', ')}`);
if (what !== 'get' && !RELEASE.test(args.release ?? '')) stop('Give the name of the release: --release voices-1, or a higher number');
if (['pack', 'check'].includes(what) && !args.out) stop('Say which folder: --out <folder>');
const fileOf = (r) => join(root, ownFile(r.id, r.person.id)), called = (r) => `${r.id}-${r.person.id}`, mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
/** Whether these sounds are all that a person has to say today, and nothing else. */
const whole = (r, sounds) => { const n = clipsOf(r).length; return n > 0 && Object.keys(current(r, sounds)).length === n && Object.keys(sounds).length === n; };

if (what === 'get') {
  // If some cannot be had, this still succeeds: the app matters more than its other voices.
  try {
    const got = await getPacks(people, pinsOf(chosen), { copies: args.packs, log: console.log }), from = Object.entries(got.fetched).map(([name, n]) => `${mb(n)} from ${name}`).join(', ') || 'nothing had to be fetched';
    console.log(`Getting the voices took ${Math.round((Date.now() - begun) / 1000)} s: ${from}.\n${summary(got)}`);
  } catch (e) { console.error('Getting the voices failed. The build goes on without them.', e); }
  process.exit(0); // a connection that hangs must not hold up the build
}

if (what === 'jobs') {
  const todo = chosen.filter((r) => !r.own?.pack || !whole(r, r.own.pack.sounds)), clash = todo.flatMap((r) => [...otherUsual(r.id, r.made), ...clashes(r.exam, r.made, r.person)].map((e) => `${r.name}: ${e}`));
  if (clash.length) stop(...clash);
  if (!todo.length) stop('Every sound of today is in a release already, so there is nothing to make');
  const out = `names=${todo.map((r) => r.name).join(',')}\nmatrix=${JSON.stringify({ include: todo.map((r) => ({ exam: r.id, person: r.person.id })) })}\n`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, out);
  console.log(`${todo.length} to make: ${todo.map((r) => r.name).join(', ')}`);
} else if (what === 'pack') {
  mkdirSync(args.out, { recursive: true });
  for (const r of chosen) {
    const { bytes, pack } = packed(join(people, r.person.id, r.id), args.release), wrong = !r.own ? ['it has no file in scripts/people'] : !whole(r, pack.sounds) ? [`it has ${Object.keys(current(r, pack.sounds)).length} of ${clipsOf(r).length} sounds of today, and ${Object.keys(pack.sounds).length} in all`] : oddPack(pack);
    if (wrong.length) stop(...wrong.map((w) => `${r.name}: ${w}`));
    if (r.own.pack?.sha256 === pack.sha256 && r.own.pack.release !== args.release) { console.log(`${r.name} is in ${r.own.pack.release} already`); continue; }
    const own = written({ ...r.own, pack }); writeFileSync(join(args.out, `${pack.sha256}.bin`), bytes); writeFileSync(join(args.out, `${called(r)}.json`), own); writeFileSync(fileOf(r), own);
    console.log(`${r.name}: ${Object.keys(pack.sounds).length} sounds, ${mb(bytes.length)}, ${pack.sha256}.bin`);
  }
} else if (what === 'check') {
  const errors = [], pins = {}, bins = new Set(), used = new Set(['pins.json', 'heard.md']), rows = [], left = [];
  for (const r of chosen) {
    const name = `${called(r)}.json`, notes = `${called(r)}.heard.json`; used.add(name).add(notes);
    if (!existsSync(join(args.out, name))) { errors.push(`${r.name} is missing`); continue; }
    const own = read(join(args.out, name)), now = { ...r, own }, odd = oddPack(own.pack ?? {}); if (odd.length) { errors.push(...odd.map((e) => `${r.name}: ${e}`)); continue; }
    const bin = `${own.pack.sha256}.bin`; used.add(bin); bins.add(bin);
    if (own.pack.release !== args.release) errors.push(`${r.name} is pinned to ${own.pack.release}`);
    if (!existsSync(join(args.out, bin)) || !unpacked(readFileSync(join(args.out, bin)), own.pack)) errors.push(`${r.name}: ${bin} is missing or wrong`);
    if (!whole(now, own.pack.sounds)) errors.push(`${r.name} does not have the sounds of today`);
    pins[r.name] = own;
    if (existsSync(join(args.out, notes))) { const h = read(join(args.out, notes)); rows.push(`| ${r.name} | ${h.clips} | ${h.made} | ${h.again} | ${h.left.length} |`); left.push(...h.left.map((l) => `- ${r.name}, \`${l.id}\`: “${l.text}” was heard as “${l.heard}”`)); }
  }
  errors.push(...readdirSync(args.out).filter((f) => !used.has(f)).map((f) => `${f} was not expected`));
  if (errors.length) stop(...errors);
  const report = `# What a speech model heard\n\nEach new sound was written down by Whisper small (English), and made again up to eight times if that was not the text. What is left is mostly spelling, and words that sound the same. A person should listen to these lines.\n\n| | Sounds | New | Made again | Not heard as written |\n|---|---|---|---|---|\n${rows.join('\n')}\n\n${left.join('\n')}\n`;
  writeFileSync(join(args.out, 'pins.json'), `${JSON.stringify(pins)}\n`); writeFileSync(join(args.out, 'heard.md'), report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.slice(0, 900_000)); // GitHub takes 1 MB
  console.log(`All ${bins.size} files are right.`);
} else if (what === 'pin') {
  const host = { name: 'The release', waits: [2, 5, 10], patience: 120 }, until = Date.now() + 30 * 60_000;
  const get = async (file, ok) => { const copy = args.packs && join(args.packs, file); if (!copy) return download(host, RELEASED(args.release, file), { ok, until, log: console.log }); const b = readFileSync(copy); if (!ok(b)) stop(`${copy} is not the expected file`); return b; };
  let pins; await get('pins.json', (b) => { try { pins = JSON.parse(String(Buffer.from(b))); return !!pins && typeof pins === 'object'; } catch { return false; } });
  const mine = Object.keys(pins).map((name) => ({ name, role: all.find((r) => r.name === name), own: pins[name] })), wrong = mine.flatMap(({ name, role, own }) => (!role ? [`${name} is nobody here`] : [...oddPack(own?.pack ?? {}), ...(own?.pack?.release === args.release ? [] : ['it is pinned to another release'])].map((e) => `${name}: ${e}`)));
  if (wrong.length || !mine.length) stop(...wrong, 'These pins cannot be used');
  for (const { name, role: r, own } of mine) {
    let sounds; await get(`${own.pack.sha256}.bin`, (b) => !!(sounds = unpacked(b, own.pack)));
    const folder = join(people, r.person.id, r.id), n = clipsOf({ ...r, own }).length, now = Object.keys(current({ ...r, own }, own.pack.sounds)).length;
    writeFileSync(fileOf(r), written(own)); if (!existsSync(folder)) put(people, { id: r.id, person: r.person.id }, sounds);
    console.log(`${name}: ${mb(own.pack.bytes)}, ${Object.keys(own.pack.sounds).length} sounds${now < n ? `. ${n - now} of ${n} lines have changed since then, and keep the usual voice` : ''}`);
  }
  rmSync(`${people}.new`, { recursive: true, force: true });
  console.log(`${mine.length} pins are in scripts/people. Look at the changes, run npm run validate, and commit them.`);
} else stop('Say what to do: get, pin, jobs, pack or check');
process.exit(0);
