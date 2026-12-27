/**
 * The worker of the examiner that listens. It has no network, no storage and no helpers: the page gives it the files, then a recording or sentences, and gets
 * words or numbers back. The build makes one file of it, with the library and the engine's script inside, because its policy lets it load no other.
 */
import { heapMB, test } from '../check/guard.ts'; // first: it runs before the library
import { AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer, env, pipeline } from '@huggingface/transformers';
import { InferenceSession } from 'onnxruntime-web/wasm';
import { apart } from '../check/apart.ts';
import { lazyFile, release } from '../check/lazy.ts';
import { describe } from '../errors.ts';
import { PART } from '../models.ts';
import { matches, partHashes } from '../pieces.ts';
import { sourceOf } from '../understand/models.ts';
import type { Role } from '../understand/models.ts';
import { FIRST, START } from '../understand/runs.ts';
import type { Answer, Run } from '../understand/runs.ts';
import { MOST_LETTERS, MOST_SAMPLES, MOST_TEXTS, NUMBERS } from './limits.ts';
import type { FromWorker, ToWorker } from './protocol.ts';

const say = (m: FromWorker, transfer: Transferable[] = []) => postMessage(m, { transfer });
/** The files of the model that is starting, by the end of their address. */
const files = new Map<string, Blob>();
// The library looks for its files at an address. It gets them from memory, and nothing else: the policy refuses every address anyway.
Object.assign(env, { allowLocalModels: false, useBrowserCache: false, useWasmCache: false, useFSCache: false, remoteHost: 'https://files.invalid/', remotePathTemplate: '{model}/',
  fetch: async (address: unknown) => {
    const name = String(address), blob = files.get(name);
    return !blob ? new Response(null, { status: 404 }) : new Response(name.endsWith('.onnx') ? name : blob);
  } });
/** Only workers have it, and the types here are those of a page. */
declare const FileReaderSync: new () => { readAsArrayBuffer(b: Blob): ArrayBuffer };
/**
 * The library would read a whole model into memory, and the engine would then copy it twice. So the library gets only the name of the file in place of the model, and
 * the engine reads the weights from the Blob one by one, as in the check: see `src/check/lazy.ts`.
 */
const create = InferenceSession.create.bind(InferenceSession) as (model: Uint8Array, options?: InferenceSession.SessionOptions) => Promise<InferenceSession>;
InferenceSession.create = (async (name: Uint8Array, options?: InferenceSession.SessionOptions) => {
  const file = files.get(new TextDecoder().decode(name)); if (!file) throw new Error('This model is not known.');
  const reader = new FileReaderSync(), read = (from: number, to: number) => new Uint8Array(reader.readAsArrayBuffer(file.slice(from, to)));
  return create(apart(read, file.size, 'weights'), { ...options, externalData: [{ path: 'weights', data: lazyFile(file.size, read) }] });
}) as typeof InferenceSession.create;
const runs: Partial<Record<Role, Run>> = {};

async function load({ roles, speech, wasm, parts }: Extract<ToWorker, { type: 'load' }>) {
  Object.assign(env.backends.onnx.wasm!, { wasmBinary: wasm, wasmPaths: undefined, numThreads: 1 }); // no paths: the engine's script is in this file
  for (const role of roles) { // one after the other, so that the files of only one are in memory
    const source = sourceOf(role, speech);
    for (const [name, check] of Object.entries(source.files)) {
      say({ type: 'stage', stage: 'files' });
      const own = partHashes(check).map(hash => [hash, parts[hash]] as const); let left = check[0];
      for (const [hash, blob] of own) {
        const size = Math.min(left, PART); left -= size;
        const bytes = blob?.size === size ? new Uint8Array(await blob.arrayBuffer()) : null;
        if (!bytes || !await matches(bytes, [size, hash])) throw new Error('A part of the model is damaged. Remove the model and download it again.');
        release(bytes);
      }
      files.set(`https://files.invalid/${source.repo}/${name}`, new Blob(own.map(([, blob]) => blob!)));
    }
    say({ type: 'stage', stage: 'start' });
    runs[role] = await START[role]({ AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer, pipeline }, source);
    files.clear();
    say({ type: 'stage', stage: 'start' });
    await runs[role]!(FIRST[role]());
  }
  say({ type: 'ready', heapMB: heapMB() });
}
async function work(role: Role, given: Parameters<Run>[0]): Promise<Answer> { const run = runs[role]; if (!run) throw new Error('This model was not loaded.'); return run(given); }

onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  try {
    if (data.type === 'load') return await load(data);
    if (data.type === 'hear') return say({ type: 'heard', text: (await work('hear', { audio: data.audio.subarray(-MOST_SAMPLES) }) as string).slice(0, MOST_LETTERS), heapMB: heapMB() });
    const all = await work('match', { texts: data.texts.slice(0, MOST_TEXTS).map(t => t.slice(0, MOST_LETTERS)) }) as Float32Array[], vectors = new Float32Array(all.length * NUMBERS);
    all.forEach((v, i) => vectors.set(v, i * NUMBERS));
    say({ type: 'vectors', vectors }, [vectors.buffer]);
  } catch (e) { say({ type: 'error', message: describe(e) }); }
};
void test().then(t => say({ type: 'tested', ...t }));
