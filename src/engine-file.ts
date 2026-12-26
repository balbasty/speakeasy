/** The engine's own file. This has no side effects, so a page may use it as well as a worker. */
import { matches } from './pieces.ts';
import type { Engine } from './models.ts';

/** Our own copies of the engine, listed by the build. */
declare const __ENGINE__: Record<Engine, { mjs: string; wasm: string[]; check: [number, string] }>;

/** Where the parts of an engine's file are saved: a new version of the engine has other names. */
export const engineKeys = (site: string, engine: Engine) => __ENGINE__[engine].wasm.map(name => `${site}engine/${name}?${__ENGINE__[engine].check[1]}`);
/** The size of an engine's file, in bytes. */
export const engineSize = (engine: Engine) => __ENGINE__[engine].check[0];

/** Settings for the engine: its files, joined and checked, and how many processor cores it may use. With `cache`, its files are saved there. `kept`: only from there, never from the network. */
export async function engineSettings(site: string, engine: Engine, numThreads: number, cache?: string, { kept = false, signal }: { kept?: boolean; signal?: AbortSignal } = {}) {
  const { mjs, wasm, check } = __ENGINE__[engine], store = cache ? await caches.open(cache).catch(() => undefined) : undefined;
  const keys = engineKeys(site, engine), key = (name: string) => keys[wasm.indexOf(name)]!;
  const read = async (saved: boolean) => {
    const parts = await Promise.all(wasm.map(async name => {
      const here = saved ? await store?.match(key(name)) : undefined;
      if (!here && kept) throw new Error('The engine is no longer on this device.');
      const response = here ?? await fetch(`${site}engine/${name}`, { signal });
      if (!response.ok) throw new Error(`The engine could not be loaded (${response.status})`);
      return response.arrayBuffer();
    }));
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    if (!await matches(bytes, check)) return undefined;
    signal?.throwIfAborted();
    for (const [i, name] of wasm.entries()) if (store && !(saved && await store.match(key(name)))) await store.put(key(name), new Response(parts[i])).catch(() => {}); // no room: it still works
    return bytes;
  };
  const wasmBinary = (store && await read(true)) ?? (kept ? undefined : await read(false)); // a damaged saved copy is replaced
  if (!wasmBinary) throw new Error('The engine file is not the expected one, so it was not used.');
  return { wasmPaths: { mjs: `${site}engine/${mjs}` }, wasmBinary, numThreads };
}
