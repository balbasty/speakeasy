/** The engine and the library that run the models, shared by the workers. */
import { MODEL_HOST, MODEL_PATH } from './config.ts';
import { engineSettings } from './engine-file.ts';
import type { Engine, Model } from './models.ts';
import { at } from './reporting.ts';

export type Files = Map<string, Uint8Array<ArrayBuffer>>;

/** Transformers.js, set up for one model. It may only have the files that were checked: it cannot reach the network or any store. */
export async function library(model: Pick<Model, 'revision'>, engine: Engine, site: string, files: Files, numThreads: number, cache?: string) {
  const library = await import('@huggingface/transformers'), { env } = library;
  env.allowLocalModels = false;
  env.useBrowserCache = false;
  env.useWasmCache = false;
  env.fetch = async (input, init) => {
    const bytes = files.get(String(input));
    if (!bytes) return new Response(null, { status: 404 });
    if (String(input).endsWith('.onnx') && !new Headers(init?.headers).has('Range')) files.delete(String(input)); // the weights are read once, so keep no copy. The small files are read again
    return new Response(bytes, { headers: { 'Content-Length': String(bytes.length) } });
  };
  env.remoteHost = MODEL_HOST;
  env.remotePathTemplate = MODEL_PATH.replace('{revision}', model.revision); // the library sometimes asks for the newest version instead
  Object.assign(env.backends.onnx.wasm!, await engineSettings(site, engine, numThreads, cache));
  at('model');
  return library;
}
