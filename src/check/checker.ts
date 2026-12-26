/**
 * The worker of the check. It has no network, no storage and no helpers: the page gives it the files, then samples, and gets numbers back.
 * The build makes one file of it, with the engine's script inside, because its policy lets it load no other.
 */
import { heapMB, test } from './guard.ts'; // first: it runs before the engine
import * as ort from 'onnxruntime-web/wasm';
import { matches } from '../pieces.ts';
import { chooseBySound, logSoftmax } from '../ctc.ts';
import { describe } from '../errors.ts';
import { PART } from '../models.ts';
import { apart } from './apart.ts';
import { lazyFile, release } from './lazy.ts';
import { MOST_SAMPLES } from './protocol.ts';
import type { FromWorker, Load, Spoken, ToWorker } from './protocol.ts';

/** Only workers have it, and the types here are those of a page. */
declare const FileReaderSync: new () => { readAsArrayBuffer(b: Blob): ArrayBuffer };
const say = (m: FromWorker) => postMessage(m);
/** After so many bytes of weights, the page hears that the start goes on. */
const SIGN = 16e6;
let session: ort.InferenceSession, vocab: Record<string, number>;

async function load({ wasm, parts, hashes, vocab: symbols, pieces }: Load) {
  say({ type: 'stage', stage: 'files' });
  for (const [i, b] of parts.entries()) {
    const bytes = b.size <= PART ? new Uint8Array(await b.arrayBuffer()) : null;
    if (!bytes || !await matches(bytes, [b.size, hashes[i]!])) throw new Error('A part of the model is damaged. Remove the model and download it again.');
    release(bytes);
  }
  say({ type: 'stage', stage: 'start' });
  Object.assign(ort.env.wasm, { wasmBinary: wasm, numThreads: 1 });
  const file = new Blob(parts), options: ort.InferenceSession.SessionOptions = { executionProviders: ['wasm'], logSeverityLevel: 3 };
  let model: Uint8Array;
  if (pieces) {
    const reader = new FileReaderSync(), read = (from: number, to: number) => new Uint8Array(reader.readAsArrayBuffer(file.slice(from, to)));
    model = apart(read, file.size, 'weights');
    let since = 0;
    options.externalData = [{ path: 'weights', data: lazyFile(file.size, (from, to) => { if ((since += to - from) > SIGN) { since = 0; say({ type: 'stage', stage: 'start' }); } return read(from, to); }) }];
  } else {
    const whole = new Uint8Array(await file.arrayBuffer());
    model = whole;
    // As in src/worker.ts: the engine reads this option when it has its own copy, so ours can go.
    Object.defineProperty(options, 'externalData', { enumerable: true, get() { release(whole); return undefined; } });
  }
  session = await ort.InferenceSession.create(model, options);
  vocab = symbols;
  say({ type: 'ready', heapMB: heapMB() });
}

async function run(samples: Float32Array, sounds: Spoken) {
  const audio = samples.subarray(0, MOST_SAMPLES);
  let mean = 0, spread = 0;
  for (const x of audio) mean += x / audio.length;
  for (const x of audio) spread += (x - mean) ** 2 / audio.length;
  const input = new ort.Tensor('float32', audio.map(x => (x - mean) / Math.sqrt(spread + 1e-7)), [1, audio.length]);
  const output = (await session.run({ [session.inputNames[0]!]: input }))[session.outputNames[0]!]!;
  const { heard, text, margin, fit, way } = chooseBySound(logSoftmax(output.data as Float32Array, output.dims[1]!, output.dims[2]!), [{ text: '', sounds: sounds[0] }, { text: '', sounds: sounds[1] }], vocab, 0, sounds[2]);
  output.dispose();
  say({ type: 'answer', heard, margin, fit, symbols: text, heapMB: heapMB(), way: sounds[margin >= 0 ? 0 : 1].indexOf(way) });
}

onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  try { await (data.type === 'load' ? load(data) : run(data.audio, data.sounds)); } catch (e) { say({ type: 'error', message: describe(e) }); }
};
void test().then(t => say({ type: 'tested', ...t }));
