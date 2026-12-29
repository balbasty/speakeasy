/**
 * Reads sentences with Piper on the processor, so that the graphics chip stays free for the large model. The words come in as text and go out as sound, and nothing is kept.
 * Stopping the worker gives back all of its memory.
 */
import * as ort from 'onnxruntime-web/wasm';
import { engineSettings } from '../../engine-file.ts';
import { at, failed } from '../../reporting.ts';
import { VOICE } from '../models.ts';
import { checkedParts, world } from '../weights.ts';
import { ids } from './ids.ts';
import { startEspeak } from './espeak.ts';
import type { Sounds } from './espeak.ts';
import { soundsOf } from './phonemes.ts';

export interface Load { /** The address of eSpeak NG. */ espeak: string; /** Whether the voice stays on this device, if there is room. */ save: boolean }
export interface Work { sentence: string; speaker: number; pace: number }
export type Sound = Float32Array<ArrayBuffer>;

/** The usual settings of this voice: how much it varies the sound, and the length of sounds. */
const VARIES = 0.333, RHYTHM = 0.5;
/** Everybody is about as loud as the others: the average of what is louder than a breath, and the most that may be. */
const LOUD = 0.12, MOST = 0.95, BREATH = 0.02;
let session: ort.InferenceSession, espeak: Sounds;

const sounds = async (address: string) => { const r = await fetch(address); if (!r.ok) throw new Error(`The program that knows how words sound could not be loaded (${r.status}).`); return startEspeak(await WebAssembly.compile(await r.arrayBuffer())); };
async function load({ espeak: address, save, site, threads }: Load & { site: string; threads: number }) {
  const begun = performance.now(), model = new Uint8Array(VOICE.check[0]);
  let done = 0, downloaded = 0;
  at('download');
  const words = sounds(address);
  words.catch(() => {}); // heard of below
  for await (const part of checkedParts(VOICE, await world(), { save: save ? 'may' : 'no', onBytes: (n, from) => { if (from === 'network') downloaded += n; } })) { model.set(part, done); done += part.length; postMessage({ type: 'progress', done }); }
  espeak = await words;
  const starting = performance.now();
  postMessage({ type: 'starting' });
  Object.assign(ort.env.wasm, await engineSettings(site, threads));
  at('model');
  const options: ort.InferenceSession.SessionOptions = { executionProviders: ['wasm'], logSeverityLevel: 3 };
  // The engine reads this option when it has its own copy, so ours can go: as in src/check/checker.ts.
  Object.defineProperty(options, 'externalData', { enumerable: true, get() { structuredClone(model.buffer, { transfer: [model.buffer] }); return undefined; } });
  session = await ort.InferenceSession.create(model, options);
  at('first');
  await read({ sentence: 'Hello.', speaker: 0, pace: 1 }); // the first run is slower, so it counts as loading
  postMessage({ type: 'ready', loadMs: performance.now() - begun, startMs: performance.now() - starting, downloaded });
}

async function read({ sentence, speaker, pace }: Work): Promise<Sound> {
  const input = BigInt64Array.from(ids(soundsOf(sentence, espeak)), BigInt);
  const { output } = await session.run({ input: new ort.Tensor('int64', input, [1, input.length]), input_lengths: new ort.Tensor('int64', [BigInt(input.length)], [1]), scales: new ort.Tensor('float32', [VARIES, pace, RHYTHM], [3]), sid: new ort.Tensor('int64', [BigInt(speaker)], [1]) });
  const sound = (output!.data as Float32Array).slice();
  output!.dispose();
  let sum = 0, n = 0, peak = 1e-4;
  for (const x of sound) { const a = Math.abs(x); if (a > BREATH) { sum += a * a; n++; } if (a > peak) peak = a; }
  const gain = Math.min(MOST / peak, n ? LOUD / Math.sqrt(sum / n) : 1);
  for (let i = 0; i < sound.length; i++) sound[i]! *= gain;
  return sound;
}

addEventListener('message', async ({ data }: MessageEvent<({ type: 'load'; site: string; threads: number } & Load) | ({ type: 'run'; id: number } & Work)>) => {
  const begun = performance.now();
  try {
    if (data.type === 'load') return await load(data);
    at('run');
    const answer = await read(data);
    postMessage({ type: 'answer', id: data.id, ms: performance.now() - begun, answer }, { transfer: [answer.buffer] });
  } catch (e) { failed(e, data.type === 'run' ? data.id : undefined); }
});
