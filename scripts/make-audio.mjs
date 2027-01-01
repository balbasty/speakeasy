// Makes the audio for an exam, or for the general practice: one MP3 per line, and only for lines that changed.
// Needs a separate folder with kokoro-js installed, and ffmpeg. See docs/CONTENT.md.
//   node scripts/make-audio.mjs --tts <folder> [--exam gese-7|gese-5|gese-3|gese-2|languagecert-b1|languagecert-general|languagecert-academic|ielts-life-b1|ielts-ukvi|ise-2|pte-academic|pte-home-a1|pte-home-a2|pte-home-b1|skills-b1|skills-b2|general] [--limit 60] [--only id,id] [--jobs 2] [--dry]
//   node scripts/make-audio.mjs --exam gese-5 --person callum --piper <python with piper-tts> --piper-voices <folder>   Another person of src/people.json as the examiner. One with a voice of Kokoro needs --tts, and some need both. make-voice.mjs does this and listens too.
//   --models <folder>   The model of Kokoro as scripts/voice-models.mjs gets it. Without it, kokoro-js gets the newest from Hugging Face.
//   node scripts/make-audio.mjs --tts <folder> --trial <file.json>   A trial outside the repository: the file has the settings of a manifest, and `recordings`. The sounds go beside it.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { resample } from '../src/audio.ts';
import { beepClips, examClips, hashOf as hash, isPiper, joinedClip, othersOf, otherUsual, ownFile, personClips, seedOf, written } from './audio-lines.ts';
import { spokenClips } from './general-clips.ts';
import { evened, joined, LONG, pieces, toneOf, trim } from './join-sounds.ts';

const { values: args } = parseArgs({
  options: {
    exam: { type: 'string', default: 'gese-7' },
    tts: { type: 'string' },
    models: { type: 'string' },
    trial: { type: 'string' },
    person: { type: 'string' },
    piper: { type: 'string' },
    'piper-voices': { type: 'string' },
    limit: { type: 'string', default: '1000' },
    only: { type: 'string' },
    jobs: { type: 'string', default: '2' },
    dry: { type: 'boolean', default: false },
  },
});

const root = resolve(import.meta.dirname, '..');
const person = args.person && othersOf(args.exam).find((p) => p.id === args.person);
if (args.person && (!person || args.exam === 'general')) throw new Error(`Nobody called ${args.person} can be another examiner here`);
const usualPath = join(root, 'scripts', `audio-${args.exam}.json`), usual = person && JSON.parse(readFileSync(usualPath, 'utf8'));
if (usual && otherUsual(args.exam, usual).length) throw new Error(otherUsual(args.exam, usual)[0]);
const manifestPath = args.trial ? resolve(args.trial) : person ? join(root, ownFile(args.exam, person.id)) : usualPath;
const outDir = args.trial ? join(dirname(manifestPath), 'sounds') : person ? join(root, 'public/audio/people', person.id, args.exam) : join(root, 'public/audio', args.exam);
const manifest = person && !existsSync(manifestPath) ? { bitrate: 40 } : JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.lines ??= {};
const { bitrate = 48 } = manifest, { loudness } = person ? usual : manifest;
// Each line: id, what to say (`input`, `phonemes` or several `parts`; or a `tone`), voice and speed.
function clips() {
  if (args.trial) return [...manifest.recordings.map((r) => joinedClip(r, manifest)), ...beepClips(manifest)];
  const content = JSON.parse(readFileSync(join(root, 'content', `${args.exam}.json`), 'utf8'));
  if (person) return personClips(content, usual, person, manifest);
  return args.exam === 'general' ? spokenClips(content, manifest) : [...examClips(content, manifest), ...beepClips(manifest)];
}
const lines = clips();

const hashOf = (line) => hash(line, { loudness, bitrate });
/** The bitrate for ffmpeg. MP3 has only some constant ones. Any other is an average, and then “s” and “f” are kept up to 10 kHz, which the encoder would cut off at so few bits. */
const rateOf = (kbps) => ['-b:a', `${kbps}k`, ...([32, 40, 48, 56, 64].includes(kbps) ? [] : ['-abr', '1', '-cutoff', '10000'])];
const fileOf = (id) => join(outDir, `${id}.mp3`);
const save = () => {
  manifest.lines = Object.fromEntries(Object.entries(manifest.lines).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(manifestPath, written(manifest));
};

const only = args.only?.split(',');
const changed = lines.filter((l) =>
  only ? only.includes(l.id) : manifest.lines[l.id] !== hashOf(l) || !existsSync(fileOf(l.id)));
const todo = changed.slice(0, Number(args.limit));
console.log(`${lines.length} lines, ${changed.length} to make, ${todo.length} now`);
if (args.dry) process.exit(0);
// The sounds of a person may be in a release and not here. Then nothing is made: every line would be new, although its words are not.
const ids = new Set(lines.map((l) => l.id)), pinned = manifest.pack?.sounds ?? {}, away = Object.keys(pinned).filter((id) => ids.has(id) && !existsSync(fileOf(id)));
if (away.length) throw new Error(`${away.length} sounds of ${person.label} are not here, but in the release ${manifest.pack.release}. Get them first: npm run people. To make all of them again, take \`pack\` out of ${manifestPath}`);
mkdirSync(outDir, { recursive: true });
mkdirSync(dirname(manifestPath), { recursive: true });

if (todo.length || Object.keys(pinned).some((id) => !ids.has(id))) delete manifest.pack; // what is here will not be what the release has
if (!args.trial) for (const file of readdirSync(outDir, { recursive: true })) if (file.endsWith('.mp3') && !ids.has(file.replace(/\.mp3$/, ''))) rmSync(join(outDir, file));
for (const id of Object.keys(manifest.lines)) if (!ids.has(id)) delete manifest.lines[id];
save();
if (!todo.length) process.exit(0);
const voices = todo.flatMap((l) => (l.tone ? [] : l.parts ? l.parts.map((p) => p.voice) : [l.voice])), kokoro = voices.some((v) => !isPiper(v)), piper = voices.some(isPiper);
if (kokoro && !args.tts) throw new Error('Give the folder where kokoro-js is installed: --tts <folder>');
if (piper && !(args.piper && args['piper-voices'])) throw new Error('Give the Python that has piper-tts, and the folder with its voices: --piper <python> --piper-voices <folder>');

// One thread for each line and several lines at once: with short lines this is much faster than many threads for one line.
async function openKokoro() {
  const require = createRequire(join(resolve(args.tts), 'package.json'));
  const { KokoroTTS } = require('kokoro-js'), { AutoTokenizer, StyleTextToSpeech2Model, env } = require('@huggingface/transformers');
  if (args.models) { env.localModelPath = resolve(args.models) + '/'; env.allowRemoteModels = false; }
  const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX', session_options = { intraOpNumThreads: 1, interOpNumThreads: 1 };
  return new KokoroTTS(await StyleTextToSpeech2Model.from_pretrained(MODEL, { dtype: 'fp32', device: 'cpu', session_options }), await AutoTokenizer.from_pretrained(MODEL));
}
const tts = kokoro ? await openKokoro() : null;
const work = mkdtempSync(join(tmpdir(), 'audio-'));
/** Several of them, because each says one line at a time. */
const speakers = piper ? Array.from({ length: Number(args.jobs) }, () => {
  const child = spawn(args.piper, [join(root, 'scripts/piper-say.py'), resolve(args['piper-voices'])], { stdio: ['pipe', 'pipe', 'inherit'] }), answers = createInterface(child.stdout)[Symbol.asyncIterator]();
  return { child, ask: async (x) => { child.stdin.write(`${JSON.stringify(x)}\n`); const { value, done } = await answers.next(); if (done) throw new Error('Piper stopped'); return JSON.parse(value); } };
}) : [];

const RATE = 24000; // of the voice, and of the files
const began = Date.now();
async function sayPiper({ input, voice, speed, seed }) {
  const file = rawFile(), s = speakers.pop();
  const { rate, phonemes } = await s.ask({ text: input, voice, speed, file, ...(seed !== undefined && { seed }) }).finally(() => speakers.push(s));
  if (args.only) console.log(`${voice}: ${phonemes}`);
  const b = readFileSync(file);
  rmSync(file);
  return trim(resample(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), rate, RATE), RATE);
}
async function say({ input, phonemes, voice, speed, seed }) {
  if (isPiper(voice)) return sayPiper({ input, voice, speed, seed });
  if (phonemes) return trim((await tts.generate_from_ids(tts.tokenizer(phonemes, { truncation: true }).input_ids, { voice, speed })).audio, RATE);
  // A long text: the voice cannot take it in one go, and would leave out the end without a word.
  const parts = input.length < LONG ? [{ input, rest: 0 }] : pieces(input), said = [];
  for (const part of parts) said.push(trim((await tts.generate(part.input, { voice, speed })).audio, RATE));
  return joined(said, parts.map((p) => p.rest), RATE).all;
}
async function make(line) {
  if (line.tone) return write(line, toneOf(line.tone, RATE));
  if (!line.parts) return write(line, await say(person ? { ...line, seed: seedOf(args.exam, person.id, line.id, line.take) } : line));
  const turns = [];
  for (const part of line.parts) turns.push({ voice: part.voice, sound: await say(part) });
  const { end } = line, { all, starts } = joined([...evened(turns, loudness, RATE, loudnessOf), ...(end ? [toneOf(end, RATE)] : [])], [...line.rests, ...(end ? [end.rest] : [])], RATE, line.lead);
  write(line, all);
  const before = [...new Set(turns.map((t) => t.voice))].map((v) => `${v} was ${loudnessOf(joined(turns.filter((t) => t.voice === v).map((t) => t.sound), [], RATE).all)}`);
  console.log(`${line.id}: ${(all.length / RATE).toFixed(1)} s, LUFS before: ${before.join(', ')}. Turns at ${starts.map((s) => s.toFixed(2)).join(' ')}`);
}
const bytesOf = (sound) => Buffer.from(sound.buffer, sound.byteOffset, sound.byteLength);
let files = 0;
const rawFile = () => join(work, `${files++}.f32`), rawInput = (file) => ['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', file];
/** In LUFS. It is measured over at least 0.4 seconds, so a short sound is repeated. */
function loudnessOf(sound, repeat = sound.length < 3 * RATE) {
  const pcm = rawFile();
  writeFileSync(pcm, repeat ? Buffer.concat(Array(8).fill(bytesOf(sound))) : bytesOf(sound));
  const report = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...rawInput(pcm), '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  rmSync(pcm);
  return Number(report.slice(report.lastIndexOf('Summary:')).match(/I:\s+(-?[\d.]+) LUFS/)[1]);
}
function write(line, sound) {
  const pcm = rawFile(), measured = loudnessOf(sound, Boolean(line.phonemes || line.tone));
  writeFileSync(pcm, bytesOf(sound));
  mkdirSync(dirname(fileOf(line.id)), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', ...rawInput(pcm),
    '-af', `${line.stretch ? `atempo=${line.stretch},` : ''}volume=${(loudness - measured).toFixed(2)}dB,alimiter=limit=0.84:level=disabled:latency=1,afade=t=in:d=0.01`,
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-id3v2_version', '0', '-write_id3v1', '0',
    '-ac', '1', '-ar', String(RATE), '-c:a', 'libmp3lame', ...rateOf(line.bitrate ?? bitrate), fileOf(line.id),
  ]);
  manifest.lines[line.id] = hashOf(line);
  rmSync(pcm);
  save();
}
const queue = [...todo];
await Promise.all(Array.from({ length: Number(args.jobs) }, async () => { for (let line = queue.shift(); line; line = queue.shift()) await make(line); }));
for (const { child } of speakers) child.stdin.end();
rmSync(work, { recursive: true });
console.log(`${((Date.now() - began) / todo.length / 1000).toFixed(1)} s each.`);
console.log(`Made ${todo.length}. ${changed.length - todo.length} left.`);
