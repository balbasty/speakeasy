/** The engine and the library that run the models, shared by the workers. */
import { MODEL_HOST, MODEL_PATH } from './config.ts';
import { matches } from './files.ts';
import type { Engine, Model } from './models.ts';
import { at } from './reporting.ts';

export type Files = Map<string, Uint8Array<ArrayBuffer>>;

/** Our own copies of the engine, listed by the build. */
declare const __ENGINE__: Record<Engine, { mjs: string; wasm: string[]; check: [number, string] }>;

/** Settings for the engine: its files, joined and checked, and how many processor cores it may use. With `cache`, its files are saved there. */
export async function engineSettings(site: string, engine: Engine, numThreads: number, cache?: string) {
  const { mjs, wasm, check } = __ENGINE__[engine], store = cache ? await caches.open(cache).catch(() => undefined) : undefined;
  const key = (name: string) => `${site}engine/${name}?${check[1]}`;
  const read = async (saved: boolean) => {
    const parts = await Promise.all(wasm.map(async name => {
      const response = (saved ? await store?.match(key(name)) : undefined) ?? await fetch(`${site}engine/${name}`);
      if (!response.ok) throw new Error(`The engine could not be loaded (${response.status})`);
      return response.arrayBuffer();
    }));
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    if (!await matches(bytes, check)) return undefined;
    for (const [i, name] of wasm.entries()) if (store && !(saved && await store.match(key(name)))) await store.put(key(name), new Response(parts[i])).catch(() => {}); // no room: it still works
    return bytes;
  };
  const wasmBinary = (store && await read(true)) ?? await read(false); // a damaged saved copy is replaced
  if (!wasmBinary) throw new Error('The engine file is not the expected one, so it was not used.');
  return { wasmPaths: { mjs: `${site}engine/${mjs}` }, wasmBinary, numThreads };
}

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
