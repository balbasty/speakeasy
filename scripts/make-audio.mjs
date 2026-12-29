// Makes the audio for an exam, or for the general practice: one MP3 per line, and only for lines that changed.
// Needs a separate folder with kokoro-js installed, and ffmpeg. See docs/CONTENT.md.
//   node scripts/make-audio.mjs --tts <folder> [--exam gese-7|gese-5|languagecert-b1|languagecert-general|ielts-life-b1|ielts-ukvi|ise-2|general] [--limit 60] [--only id,id] [--jobs 2] [--dry]
//   node scripts/make-audio.mjs --tts <folder> --trial <file.json>   A trial outside the repository: the file has the settings of a manifest, and `recordings`. The sounds go beside it.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { beepClips, examClips, hashOf as hash, joinedClip } from './audio-lines.ts';
import { spokenClips } from './general-clips.ts';
import { evened, joined, LONG, pieces, toneOf, trim } from './join-sounds.ts';

const { values: args } = parseArgs({
  options: {
    exam: { type: 'string', default: 'gese-7' },
    tts: { type: 'string' },
    trial: { type: 'string' },
    limit: { type: 'string', default: '1000' },
    only: { type: 'string' },
    jobs: { type: 'string', default: '2' },
    dry: { type: 'boolean', default: false },
  },
});

const root = resolve(import.meta.dirname, '..');
const manifestPath = args.trial ? resolve(args.trial) : join(root, 'scripts', `audio-${args.exam}.json`);
const outDir = args.trial ? join(dirname(manifestPath), 'sounds') : join(root, 'public/audio', args.exam);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.lines ??= {};
const { loudness, bitrate = 48 } = manifest;
// Each line: id, what to say (`input`, `phonemes` or several `parts`; or a `tone`), voice and speed.
function clips() {
  if (args.trial) return [...manifest.recordings.map((r) => joinedClip(r, manifest)), ...beepClips(manifest)];
  const content = JSON.parse(readFileSync(join(root, 'content', `${args.exam}.json`), 'utf8'));
  return args.exam === 'general' ? spokenClips(content, manifest) : [...examClips(content, manifest), ...beepClips(manifest)];
}
const lines = clips();

const hashOf = (line) => hash(line, manifest);
const fileOf = (id) => join(outDir, `${id}.mp3`);
const save = () => {
  manifest.lines = Object.fromEntries(Object.entries(manifest.lines).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
};

const only = args.only?.split(',');
const changed = lines.filter((l) =>
  only ? only.includes(l.id) : manifest.lines[l.id] !== hashOf(l) || !existsSync(fileOf(l.id)));
const todo = changed.slice(0, Number(args.limit));
console.log(`${lines.length} lines, ${changed.length} to make, ${todo.length} now`);
if (args.dry) process.exit(0);
mkdirSync(outDir, { recursive: true });

const ids = new Set(lines.map((l) => l.id));
if (!args.trial) for (const file of readdirSync(outDir, { recursive: true })) if (file.endsWith('.mp3') && !ids.has(file.replace(/\.mp3$/, ''))) rmSync(join(outDir, file));
for (const id of Object.keys(manifest.lines)) if (!ids.has(id)) delete manifest.lines[id];
save();
if (!todo.length) process.exit(0);
if (!args.tts) throw new Error('Give the folder where kokoro-js is installed: --tts <folder>');

const require = createRequire(join(resolve(args.tts), 'package.json'));
const { KokoroTTS } = require('kokoro-js'), { AutoTokenizer, StyleTextToSpeech2Model } = require('@huggingface/transformers');
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
// One thread for each line and several lines at once: with short lines this is much faster than many threads for one line.
const session_options = { intraOpNumThreads: 1, interOpNumThreads: 1 };
const tts = new KokoroTTS(await StyleTextToSpeech2Model.from_pretrained(MODEL, { dtype: 'fp32', device: 'cpu', session_options }), await AutoTokenizer.from_pretrained(MODEL));
const work = mkdtempSync(join(tmpdir(), 'audio-'));

const RATE = 24000; // of the voice, and of the files
const began = Date.now();
async function say({ input, phonemes, voice, speed }) {
  if (phonemes) return trim((await tts.generate_from_ids(tts.tokenizer(phonemes, { truncation: true }).input_ids, { voice, speed })).audio, RATE);
  // A long text: the voice cannot take it in one go, and would leave out the end without a word.
  const parts = input.length < LONG ? [{ input, rest: 0 }] : pieces(input), said = [];
  for (const part of parts) said.push(trim((await tts.generate(part.input, { voice, speed })).audio, RATE));
  return joined(said, parts.map((p) => p.rest), RATE).all;
}
async function make(line) {
  if (line.tone) return write(line, toneOf(line.tone, RATE));
  if (!line.parts) return write(line, await say(line));
  const turns = [];
  for (const part of line.parts) turns.push({ voice: part.voice, sound: await say(part) });
  const { all, starts } = joined(evened(turns, loudness, RATE, loudnessOf), line.rests, RATE, line.lead);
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
    '-ac', '1', '-ar', String(RATE), '-c:a', 'libmp3lame', '-b:a', `${line.bitrate ?? bitrate}k`, fileOf(line.id),
  ]);
  manifest.lines[line.id] = hashOf(line);
  rmSync(pcm);
  save();
}
const queue = [...todo];
await Promise.all(Array.from({ length: Number(args.jobs) }, async () => { for (let line = queue.shift(); line; line = queue.shift()) await make(line); }));
rmSync(work, { recursive: true });
console.log(`${((Date.now() - began) / todo.length / 1000).toFixed(1)} s each.`);
console.log(`Made ${todo.length}. ${changed.length - todo.length} left.`);
