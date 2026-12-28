// Makes the audio for an exam, or for the general practice: one MP3 per line, and only for lines that changed.
// Needs a separate folder with kokoro-js installed, and ffmpeg. See docs/CONTENT.md.
//   node scripts/make-audio.mjs --tts <folder> [--exam gese-7|gese-5|languagecert-b1|languagecert-general|ielts-life-b1|ise-2|general] [--limit 60] [--only id,id] [--jobs 2] [--dry]
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { linesOf } from '../src/app/lib/types.ts';
import { spokenClips } from './general-clips.ts';

const { values: args } = parseArgs({
  options: {
    exam: { type: 'string', default: 'gese-7' },
    tts: { type: 'string' },
    limit: { type: 'string', default: '1000' },
    only: { type: 'string' },
    jobs: { type: 'string', default: '2' },
    dry: { type: 'boolean', default: false },
  },
});

const root = resolve(import.meta.dirname, '..');
const outDir = join(root, 'public/audio', args.exam);
const manifestPath = join(root, 'scripts', `audio-${args.exam}.json`);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const { loudness, bitrate = 48 } = manifest;
const content = JSON.parse(readFileSync(join(root, 'content', `${args.exam}.json`), 'utf8'));
// Each line: id, what to say (`input`, or `phonemes`), voice and speed.
const lines = args.exam === 'general' ? spokenClips(content, manifest)
  : linesOf(content).map((l) => ({ id: l.id, input: manifest.spoken[l.id] ?? l.text, voice: manifest.voices?.[l.id] ?? manifest.by?.[l.by]?.voice ?? manifest.voice, speed: manifest.speeds?.[l.id] ?? manifest.by?.[l.by]?.speed ?? manifest.speed }));

const hashOf = (line) =>
  createHash('sha256').update(JSON.stringify([line.voice, line.speed, loudness, line.phonemes ?? line.input, ...(bitrate === 48 ? [] : [bitrate]), ...(line.stretch ? [line.stretch] : [])])).digest('hex').slice(0, 16);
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
for (const file of readdirSync(outDir, { recursive: true })) if (file.endsWith('.mp3') && !ids.has(file.replace(/\.mp3$/, ''))) rmSync(join(outDir, file));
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

/** Cuts the silence at both ends, but keeps a short margin so that no sound is clipped. */
function trim(samples, rate) {
  const step = Math.round(rate / 100);
  const level = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) sum += samples[j] ** 2;
    level.push(Math.sqrt(sum / step));
  }
  const floor = Math.max(...level) * 0.01;
  const start = Math.max(0, level.findIndex((v) => v > floor) - 8) * step;
  const end = Math.min(samples.length, (level.findLastIndex((v) => v > floor) + 16) * step);
  return samples.slice(start, end);
}

/** A text is made in pieces of a few sentences, with a short rest between them, and a longer one before a new paragraph. */
const LONG = 330, REST = 0.35, PARAGRAPH = 0.7; // letters; seconds
function pieces(text) {
  const out = [];
  for (const paragraph of text.split('\n\n')) {
    let rest = PARAGRAPH;
    for (const s of paragraph.split(/(?<=[.!?]"?) /)) {
      if (rest !== PARAGRAPH && out.at(-1).input.length + s.length < LONG - 60) out.at(-1).input += ` ${s}`; else out.push({ input: s, rest });
      rest = REST;
    }
  }
  return out;
}
/** `rests`: the seconds before each part, apart from the first. */
function joined(parts, rests, rate) {
  const gaps = rests.map((s, i) => (i ? Math.round(rate * s) : 0)), all = new Float32Array(parts.reduce((n, p, i) => n + gaps[i] + p.length, 0));
  let at = 0;
  parts.forEach((p, i) => { all.set(p, at + gaps[i]); at += gaps[i] + p.length; });
  return all;
}

const began = Date.now();
async function make(line) {
  const { voice, speed } = line;
  const parts = line.phonemes || line.input.length < LONG ? [line] : pieces(line.input);
  if (parts.length > 1) { // a long text: the voice cannot take it in one go, and would leave out the end without a word
    const said = [];
    for (const { input } of parts) said.push(await tts.generate(input, { voice, speed }));
    return write(line, joined(said.map((a) => trim(a.audio, a.sampling_rate)), parts.map((p) => p.rest), said[0].sampling_rate), said[0].sampling_rate);
  }
  const audio = line.phonemes ? await tts.generate_from_ids(tts.tokenizer(line.phonemes, { truncation: true }).input_ids, { voice, speed })
    : await tts.generate(line.input, { voice, speed });
  return write(line, trim(audio.audio, audio.sampling_rate), audio.sampling_rate);
}
function write(line, cut, rate) {
  const pcm = join(work, `${hashOf(line)}.f32`);
  const bytes = Buffer.from(cut.buffer, cut.byteOffset, cut.byteLength);
  writeFileSync(pcm, bytes);
  mkdirSync(dirname(fileOf(line.id)), { recursive: true });
  const input = ['-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', pcm];
  // Loudness is measured over at least 0.4 seconds, so a single word is repeated for the measurement.
  if (line.phonemes) writeFileSync(pcm, Buffer.concat(Array(8).fill(bytes)));
  const report = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...input, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const measured = Number(report.slice(report.lastIndexOf('Summary:')).match(/I:\s+(-?[\d.]+) LUFS/)[1]);
  writeFileSync(pcm, bytes);
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', ...input,
    '-af', `${line.stretch ? `atempo=${line.stretch},` : ''}volume=${(loudness - measured).toFixed(2)}dB,alimiter=limit=0.84:level=disabled:latency=1,afade=t=in:d=0.01`,
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-id3v2_version', '0', '-write_id3v1', '0',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', `${bitrate}k`, fileOf(line.id),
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
