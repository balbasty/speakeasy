/** The engine's own file. This has no side effects, so a page may use it as well as a worker. */
import { matches } from './files.ts';
import type { Engine } from './models.ts';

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
