// Makes the examiner's audio for an exam: one MP3 per line, and only for lines that changed.
// Needs a separate folder with kokoro-js installed, and ffmpeg. See docs/CONTENT.md.
//   node scripts/make-audio.mjs --tts <folder> [--exam gese-7] [--limit 60] [--only id,id] [--dry]
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { linesOf } from './exam-lines.mjs';

const { values: args } = parseArgs({
  options: {
    exam: { type: 'string', default: 'gese-7' },
    tts: { type: 'string' },
    limit: { type: 'string', default: '1000' },
    only: { type: 'string' },
    dry: { type: 'boolean', default: false },
  },
});

const root = resolve(import.meta.dirname, '..');
const outDir = join(root, 'public/audio', args.exam);
const manifestPath = join(root, 'scripts', `audio-${args.exam}.json`);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const { voice, speed, loudness, spoken } = manifest;
const lines = linesOf(JSON.parse(readFileSync(join(root, 'content', `${args.exam}.json`), 'utf8')));

const inputOf = (line) => spoken[line.id] ?? line.text;
const hashOf = (line) =>
  createHash('sha256').update(JSON.stringify([voice, speed, loudness, inputOf(line)])).digest('hex').slice(0, 16);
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
for (const file of readdirSync(outDir)) if (!ids.has(file.replace(/\.mp3$/, ''))) rmSync(join(outDir, file));
for (const id of Object.keys(manifest.lines)) if (!ids.has(id)) delete manifest.lines[id];
save();
if (!todo.length) process.exit(0);
if (!args.tts) throw new Error('Give the folder where kokoro-js is installed: --tts <folder>');

const require = createRequire(join(resolve(args.tts), 'package.json'));
const { KokoroTTS } = await import(pathToFileURL(require.resolve('kokoro-js')).href);
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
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

for (const line of todo) {
  const audio = await tts.generate(inputOf(line), { voice, speed });
  const pcm = join(work, 'line.f32');
  const cut = trim(audio.audio, audio.sampling_rate);
  writeFileSync(pcm, Buffer.from(cut.buffer, cut.byteOffset, cut.byteLength));
  const input = ['-f', 'f32le', '-ar', String(audio.sampling_rate), '-ac', '1', '-i', pcm];
  const report = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...input, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const measured = Number(report.slice(report.lastIndexOf('Summary:')).match(/I:\s+(-?[\d.]+) LUFS/)[1]);
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', ...input,
    '-af', `volume=${(loudness - measured).toFixed(2)}dB,alimiter=limit=0.84:level=disabled:latency=1,afade=t=in:d=0.01`,
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-id3v2_version', '0', '-write_id3v1', '0',
    '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', fileOf(line.id),
  ]);
  manifest.lines[line.id] = hashOf(line);
  save();
}
rmSync(work, { recursive: true });
console.log(`Made ${todo.length}. ${changed.length - todo.length} left.`);
