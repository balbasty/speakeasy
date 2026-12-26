/** Loads one model and runs it. Each model has its own worker, so stopping the worker gives back all of its memory. */
import type { InferenceSession } from 'onnxruntime-web/webgpu';
import { chooseBySound, logSoftmax } from './ctc.ts';
import type { Heard } from './ctc.ts';
import { folder, modelFiles } from './files.ts';
import { engineSettings } from './engine-file.ts';
import { library } from './library.ts';
import type { Files } from './library.ts';
import { chooseByText } from './match.ts';
import { filesFor, IPA_FILE, MODELS } from './models.ts';
import type { Engine, Model, ModelId } from './models.ts';
import type { Word } from './pairs.ts';
import { at, failed } from './reporting.ts';

export type ToWorker =
  | { type: 'load'; model: ModelId; engine: Engine; site: string; threads: number }
  | { type: 'run'; id: number; audio: Float32Array; words: [Word, Word] };
export interface Answer { heard: Heard; text: string; margin?: number; fit?: number }
export type FromWorker =
  | { type: 'progress'; done: number }
  | { type: 'starting' }
  | { type: 'ready'; loadMs: number; startMs: number; downloaded: number }
  | { type: 'answer'; id: number; ms: number; answer: Answer };

type Run = (audio: Float32Array, words: [Word, Word]) => Promise<Answer>;

async function words(model: Model, engine: Engine, site: string, files: Files, threads: number): Promise<Run> {
  const { AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer } = await library(model, engine, site, files, threads);
  const options = { revision: model.revision };
  const processor = await AutoProcessor.from_pretrained(model.repo, options);
  const tokenizer = await AutoTokenizer.from_pretrained(model.repo, options);
  const network = await AutoModelForSpeechSeq2Seq.from_pretrained(model.repo, { ...options, device: engine, dtype: 'q8' });
  files.clear();
  return async (audio, pair) => {
    // Not the ready-made pipeline: that allows six tokens per whole second, which cuts short words off.
    const output = await network.generate({ ...await processor(audio), max_new_tokens: 12 } as never);
    const text = (tokenizer.batch_decode(output as never, { skip_special_tokens: true })[0] ?? '').trim();
    return { heard: chooseByText(text, pair), text };
  };
}

/** Frees the memory now, without waiting for the browser to notice that nobody uses it. */
function release({ buffer }: Uint8Array<ArrayBuffer>) {
  if (buffer.transfer) buffer.transfer(0); else structuredClone(buffer, { transfer: [buffer] });
}

async function sounds(model: Model, engine: Engine, site: string, files: Files, threads: number): Promise<Run> {
  const ort = await import('onnxruntime-web/webgpu');
  Object.assign(ort.env.wasm, await engineSettings(site, engine, threads));
  at('model');
  const vocab = JSON.parse(new TextDecoder().decode(files.get(`${folder(model)}vocab.json`))) as Record<string, number>;
  const bytes = files.get(folder(model) + IPA_FILE[engine])!;
  files.clear();
  const session: InferenceSession = await ort.InferenceSession.create(bytes, {
    executionProviders: [engine], logSeverityLevel: 3,
    // The engine copies the file into its own memory, then reads this option, then unpacks its copy. So this is the moment to free
    // ours, before memory use is highest. If a later engine changes that order, loading fails with an error: it cannot go wrong quietly.
    get externalData() { release(bytes); return undefined; },
  } as InferenceSession.SessionOptions);
  return async (audio, pair) => {
    let mean = 0, spread = 0;
    for (const x of audio) mean += x / audio.length;
    for (const x of audio) spread += (x - mean) ** 2 / audio.length;
    const input = new ort.Tensor('float32', audio.map(x => (x - mean) / Math.sqrt(spread + 1e-7)), [1, audio.length]);
    const output = await session.run({ [session.inputNames[0]!]: input });
    const logits = output[session.outputNames[0]!]!;
    const [, count, size] = logits.dims as [number, number, number];
    return chooseBySound(logSoftmax(await logits.getData() as Float32Array, count, size), pair, vocab);
  };
}

let run: Run | undefined;
const send = (m: FromWorker) => postMessage(m);

addEventListener('message', async ({ data }: MessageEvent<ToWorker>) => {
  try {
    if (data.type === 'load') {
      const model = MODELS.find(m => m.id === data.model)!;
      const begun = performance.now();
      at('download', model.id);
      let shown = 0;
      const { files, downloaded } = await modelFiles(model, filesFor(model, data.engine), done => { if (done - shown > 5e5) { shown = done; send({ type: 'progress', done }); } });
      send({ type: 'starting' });
      const starting = performance.now();
      run = await (model.id === 'ipa' ? sounds : words)(model, data.engine, data.site, files, data.threads);
      at('first');
      await run(new Float32Array(16000).map((_, i) => Math.sin(i / 10) / 100), [{ text: '', sounds: ['a'] }, { text: '', sounds: ['b'] }]); // the first run is slower, so it counts as loading
      send({ type: 'ready', loadMs: performance.now() - begun, startMs: performance.now() - starting, downloaded });
      at('run');
    } else {
      const begun = performance.now();
      const answer = await run!(data.audio, data.words);
      send({ type: 'answer', id: data.id, ms: performance.now() - begun, answer });
    }
  } catch (e) {
    failed(e, data.type === 'run' ? data.id : undefined);
  }
});
