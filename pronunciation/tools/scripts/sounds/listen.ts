/** Runs the sound model of the trial on a folder of WAV files (16 kHz, mono) and keeps its answer for every moment, so scoring can be repeated without the model.
 *    node scripts/sounds/listen.ts --in FOLDER --out FOLDER --model model_quantized.onnx [--ort FOLDER] [--change echo|noise|phone] [--only text,text] [--whole] [--margin 0.2]
 *  Each output file: the number of moments, then 392 log-probabilities × 1000 per moment, as 16-bit numbers. */
import { mkdirSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { trim } from '../../src/audio.ts';
import { logSoftmax } from '../../src/ctc.ts';
import { change, readWav } from './sound.ts';
import type { Change } from './sound.ts';

const { values: a } = parseArgs({ options: { in: { type: 'string' }, out: { type: 'string' }, model: { type: 'string' }, ort: { type: 'string', default: '.' }, change: { type: 'string' }, only: { type: 'string' }, whole: { type: 'boolean', default: false }, margin: { type: 'string', default: '0.2' } } });
if (!a.in || !a.out || !a.model) throw new Error('Give --in, --out and --model');

interface Ort { Tensor: new (type: string, data: Float32Array, dims: number[]) => unknown; InferenceSession: { create(file: string, options: object): Promise<{ inputNames: string[]; outputNames: string[]; run(x: Record<string, unknown>): Promise<Record<string, { data: Float32Array; dims: number[] }>> }> } }
// The Node engine comes with @huggingface/transformers.
const ort = createRequire(createRequire(join(resolve(a.ort), 'package.json')).resolve('@huggingface/transformers'))('onnxruntime-node') as Ort;
const session = await ort.InferenceSession.create(a.model, { intraOpNumThreads: 1, interOpNumThreads: 1, logSeverityLevel: 3 });

const only = a.only?.split(',');
const files = readdirSync(a.in, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.wav') && (!only || only.some(o => f.includes(o)))).sort();
let done = 0;
const begun = Date.now();
for (const f of files) {
  const out = join(a.out, a.change ?? '.', f.replace(/\.wav$/, '.lp'));
  if (existsSync(out)) continue;
  let audio: Float32Array | null = readWav(readFileSync(join(a.in, f)));
  if (a.change) audio = change(audio, a.change as Change, f);
  if (!a.whole) audio = trim(audio, 16000, Number(a.margin));
  if (!audio || audio.length < 1600) { console.log('no voice', f); continue; }
  let mean = 0, spread = 0;
  for (const x of audio) mean += x / audio.length;
  for (const x of audio) spread += (x - mean) ** 2 / audio.length;
  const result = (await session.run({ [session.inputNames[0]!]: new ort.Tensor('float32', audio.map(x => (x - mean) / Math.sqrt(spread + 1e-7)), [1, audio.length]) }))[session.outputNames[0]!]!;
  const [, count, size] = result.dims as [number, number, number];
  const { data } = logSoftmax(result.data, count, size);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Int16Array.from([count, ...data.map(x => Math.max(-32000, Math.round(x * 1000)))]));
  if (++done % 200 === 0) console.log(done, `${((Date.now() - begun) / done / 1000).toFixed(2)} s each`);
}
console.log('done', done, 'of', files.length);
