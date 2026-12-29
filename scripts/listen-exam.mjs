// Listens to the examiner's lines of an exam: measures each clip, and a speech model writes down what it hears.
//   node scripts/listen-exam.mjs --exam gese-5 --models <folder> --out <file.jsonl> [--model onnx-community/moonshine-base-ONNX] [--person callum] [--only id,id]
// Of the listening with marked answers it also notes in `unheard` which answers, and which words that prove one, the model did not hear: a voice that says these badly makes a question unfair.
// The folder holds the model as on Hugging Face. A second run goes on where the first stopped, and listens again to clips that have changed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer, env } from '@huggingface/transformers';
import { linesOf } from '../src/app/lib/types.ts';
import { ownFile } from './audio-lines.ts';
import { heardWords, unheard } from './check-heard.ts';

const { values: args } = parseArgs({ options: { exam: { type: 'string' }, models: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'onnx-community/moonshine-base-ONNX' }, only: { type: 'string' }, person: { type: 'string' } } });
const root = resolve(import.meta.dirname, '..'), manifest = JSON.parse(readFileSync(join(root, args.person ? ownFile(args.exam, args.person) : `scripts/audio-${args.exam}.json`), 'utf8')), folder = join(root, 'public/audio', args.person ? `people/${args.person}` : '', args.exam), only = args.only?.split(',');
const done = new Set(existsSync(args.out) ? readFileSync(args.out, 'utf8').trim().split('\n').filter(Boolean).map((l) => { const x = JSON.parse(l); return `${x.id} ${x.print}`; }) : []);
const exam = JSON.parse(readFileSync(join(root, `content/${args.exam}.json`), 'utf8'));
const clips = linesOf(exam).filter((l) => !manifest.beeps?.[l.id]).map((l) => ({ ...l, file: join(folder, `${l.id}.mp3`) }))
  .filter((c) => (!only || only.includes(c.id)) && existsSync(c.file)).map((c) => ({ ...c, print: createHash('sha256').update(readFileSync(c.file)).digest('hex').slice(0, 12) })).filter((c) => !done.has(`${c.id} ${c.print}`));

env.localModelPath = resolve(args.models) + '/'; env.allowRemoteModels = false;
const one = { dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 } };
const [processor, tokenizer, model] = [await AutoProcessor.from_pretrained(args.model), await AutoTokenizer.from_pretrained(args.model), await AutoModelForSpeechSeq2Seq.from_pretrained(args.model, one)];

/** A model hears half a minute at most. So a longer clip is cut in the middle of the longest pause in the second half of each stretch. In hundredths of a second. */
function pieces(voiced, most = 2600) {
  const cuts = [0];
  while (voiced.length - cuts.at(-1) > most) {
    const from = cuts.at(-1); let at = from + most, longest = 0, quiet = 0;
    for (let i = from + most / 2; i < from + most; i++) { quiet = voiced[i] ? 0 : quiet + 1; if (quiet > longest) { longest = quiet; at = i - (quiet >> 1); } }
    cuts.push(at);
  }
  return cuts.map((from, i) => [from, cuts[i + 1] ?? voiced.length]);
}

let odd = 0, lost = 0;
for (const c of clips) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', c.file, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1e8 }), audio = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const step = 160, level = [];
  for (let i = 0; i + step <= audio.length; i += step) level.push(Math.sqrt(audio.subarray(i, i + step).reduce((s, v) => s + v * v, 0) / step));
  const top = Math.max(...level), voiced = level.map((l) => l > top * 0.03), first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
  let quiet = 0, longest = 0;
  for (let i = first; i <= last; i++) { quiet = voiced[i] ? 0 : quiet + 1; longest = Math.max(longest, quiet); }
  const secs = audio.length / 16000, parts = [];
  for (const [from, to] of pieces(voiced)) { const cut = audio.slice(from * step, to * step); parts.push(tokenizer.batch_decode(await model.generate({ ...await processor(cut), max_new_tokens: Math.ceil((to - from) / 100 * 6.5) + 12 }), { skip_special_tokens: true })[0].trim()); }
  const heard = parts.join(' ');
  const same = heardWords(heard) === heardWords(manifest.spoken?.[c.id] ?? c.text), missing = unheard(exam, c.id, heard);
  if (!same) odd++;
  if (missing.length) { lost++; console.log(`${c.id}: the model did not hear ${missing.map((x) => `“${x}”`).join(', ')}`); }
  appendFileSync(args.out, JSON.stringify({ id: c.id, print: c.print, text: c.text, heard, same, ...(c.turns && { unheard: missing }), secs: +secs.toFixed(2), wordsPerSecond: +(c.text.split(' ').length / secs).toFixed(2), before: first / 100, after: +((level.length - 1 - last) / 100).toFixed(2), pause: longest / 100 }) + '\n');
}
console.log(`Listened to ${clips.length} clips. ${odd} were not heard as written.${lost ? ` In ${lost}, an answer or its proof was not heard.` : ''}`);
