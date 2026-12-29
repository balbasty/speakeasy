// Makes all sounds of one person for one exam, listens to them, and makes again what is not heard as written. This is what the workflow “Make voice files” runs.
//   node scripts/make-voice.mjs --exam gese-5 --person callum --models <folder> --tts scripts/voices --piper <python with piper-tts> [--takes 8] [--jobs 4] [--report <file.json>]
// <folder> is made by scripts/voice-models.mjs. Sounds that are here and right stay, and those that a release has are not listened to again.
// A line that is still not heard as written is no error: it stands in the report, for a person to listen to. A sound that is missing, silent, or much shorter or longer than in the usual voice is one.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { linesOf } from '../src/app/lib/types.ts';
import { isPiper, ownFile, written } from './audio-lines.ts';
import { ears } from './ears.mjs';
import { clipsOf, FOLDER, roles } from './people.ts';
import { far, fine, inOrder, LONG, setWay, strange, wayOf, ways } from './takes.ts';
import { print } from './worker.ts';

const { values: args } = parseArgs({ options: { exam: { type: 'string' }, person: { type: 'string' }, models: { type: 'string' }, tts: { type: 'string' }, piper: { type: 'string' }, takes: { type: 'string', default: '8' }, jobs: { type: 'string', default: '4' }, report: { type: 'string' } } });
const root = resolve(import.meta.dirname, '..'), find = () => roles().find((r) => r.id === args.exam && r.person.id === args.person), role = find(), began = Date.now();
if (!role) throw new Error(`Nobody called ${args.person} can be another examiner in ${args.exam}`);
const file = join(root, ownFile(role.id, role.person.id)), fileOf = (id) => join(root, FOLDER, role.person.id, role.id, `${id}.mp3`), usualOf = (id) => join(root, 'public/audio', role.id, `${id}.mp3`);
const known = role.own?.pack?.sounds ?? {}, texts = new Map(linesOf(role.exam).map((l) => [l.id, l.text])), make = (...more) => execFileSync(process.execPath, [join(root, 'scripts/make-audio.mjs'), '--exam', role.id, '--person', role.person.id, '--jobs', args.jobs, '--models', args.models, '--piper-voices', join(args.models, 'piper'), ...(args.tts ? ['--tts', args.tts] : []), ...(args.piper ? ['--piper', args.piper] : []), ...more], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
console.log(make().trim().split('\n').slice(-1)[0]);

const clips = clipsOf(find()), piper = new Map(clips.map((c) => [c.id, isPiper(c.voice)])), todo = clips.map((c) => c.id).filter((id) => !existsSync(fileOf(id)) || known[id]?.[1] !== print(readFileSync(fileOf(id))));
const listen = await ears(args.models, 'onnx-community/whisper-small.en', Number(args.jobs)), usual = new Map(), best = new Map();
const own = () => JSON.parse(readFileSync(file, 'utf8')), save = (o) => writeFileSync(file, written(inOrder(o)));
/** Listens to a sound as it is now, and keeps it if it is better than those before. */
async function judge(id) {
  if (!usual.has(id)) usual.set(id, (await seconds(usualOf(id))));
  const h = await listen(fileOf(id)), odd = strange(h, usual.get(id)), away = far(h.heard, texts.get(id)), was = best.get(id);
  if (!was || (was.odd && !odd) || (!!was.odd === !!odd && away < was.away)) { const o = own(); best.set(id, { odd, away, heard: h.heard, secs: h.secs, sound: readFileSync(fileOf(id)), way: wayOf(o, id), line: o.lines[id] }); }
}
const seconds = async (f) => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', '8000', '-'], { maxBuffer: 1e8 }).length / 16000;
const good = (id) => { const b = best.get(id); return !b.odd && fine(b.away, b.secs); }, first = new Map(todo.map((id) => [id, wayOf(own(), id)]));
for (const id of todo) await judge(id);
const bad = todo.filter((id) => !good(id));
console.log(`Listened to ${todo.length} of ${clips.length} sounds. ${bad.length} were not heard as written.`);
for (let n = 0; n < Number(args.takes); n++) {
  const next = bad.filter((id) => !good(id)).flatMap((id) => { const way = ways(piper.get(id), first.get(id), texts.get(id))[n]; return way && !(n >= 3 && best.get(id).secs > LONG) ? [[id, way]] : []; });
  if (!next.length) continue;
  const o = own(); for (const [id, way] of next) setWay(o, id, way); save(o);
  make('--only', next.map(([id]) => id).join(','));
  for (const [id] of next) await judge(id);
  console.log(`Try ${n + 1}: ${next.length} made again, ${bad.filter((id) => !good(id)).length} left.`);
}
const o = own(); for (const id of bad) { const b = best.get(id); writeFileSync(fileOf(id), b.sound); setWay(o, id, b.way); o.lines[id] = b.line; } save(o);

const left = todo.filter((id) => best.get(id).away > 0).map((id) => ({ id, text: texts.get(id), heard: best.get(id).heard })), odd = todo.filter((id) => best.get(id).odd).map((id) => ({ id, why: best.get(id).odd })), minutes = Math.round((Date.now() - began) / 60_000);
if (args.report) writeFileSync(args.report, `${JSON.stringify({ clips: clips.length, made: todo.length, again: bad.length, left })}\n`);
const says = `${role.person.label} in ${role.id}: ${todo.length} of ${clips.length} sounds are new, ${bad.length} of them were made again, and ${left.length} are not heard as written. It took ${minutes} minutes.`;
console.log(says); for (const l of left) console.log(`  ${l.id}\n    text  ${l.text}\n    heard ${l.heard}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${says}\n`);
if (odd.length) { console.error(`These sounds cannot be right:\n${odd.map((x) => `  ${x.id}: ${x.why}`).join('\n')}`); process.exit(1); }
process.exit(0);
