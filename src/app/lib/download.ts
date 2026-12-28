/** Models that the app keeps on this device: gets them from our own site in checked parts, one after the other, and lets them go. */
import { FULL, has, partSize, WRONG } from '../../check/files.ts';
import { engineKeys, engineSettings, engineSize } from '../../engine-file.ts';
import type { FileCheck } from '../../models.ts';
import { matches, partHashes } from '../../pieces.ts';
import { partPath, readStatus, STATUS_PATH } from '../../understand/models.ts';
import { DELETED } from './store.ts';
import { stayAwake } from './wake.ts';

/** What the download is doing. It goes on while the learner uses other pages of the app. */
export type Getting = { bytes: number } | { error: string } | null;
export const site = () => new URL('./', document.baseURI).href;
export const fileUrl = (hash: string) => site() + partPath(hash);
export const inMB = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;
const LOST = 'The connection was lost. Try again: it goes on from where it was.';

/** `ids`: the models, as the site's status names them. `files`: all their files. The engine comes along. `got`: everything is here. */
export function download({ cache, ids, files, got }: { cache: string; ids: readonly string[]; files: readonly FileCheck[]; got: () => void }) {
  const parts = files.flatMap(f => partHashes(f).map((hash, i): [string, number] => [hash, partSize(f[0], i)])), open = () => caches.open(cache);
  /** The whole download, in bytes. */
  const SIZE = parts.reduce((n, [, size]) => n + size, 0) + engineSize();
  const kept = () => Promise.all(parts.map(([hash]) => has(cache, fileUrl(hash)))), hasEngine = async () => (await Promise.all(engineKeys(site()).map(k => has(cache, k)))).every(Boolean);
  /** How many bytes are not on this device. An update of the app may need a newer engine, so that is counted by itself. */
  const missing = async (): Promise<number> => { try { const engine = await hasEngine(), here = await kept(); return parts.reduce((n, [, size], i) => (here[i] ? n : n + size), engine ? 0 : engineSize()); } catch { return SIZE; } };

  let known: boolean | null = null;
  const ask = async (): Promise<boolean | null> => { try { const r = await fetch(`${site()}${STATUS_PATH}`, { cache: 'no-store' }); if (!r.ok) return r.status === 404 ? false : null; const s = readStatus(await r.json()); return !!s && ids.every(id => s.available.includes(id)); } catch { return null; } };

  let getting: Getting = null, stop: AbortController | null = null;
  const listeners = new Set<() => void>(), tell = (g: Getting) => { getting = g; for (const fn of [...listeners]) fn(); }, stopGetting = () => stop?.abort();
  addEventListener(DELETED, stopGetting);

  /** Gets what is missing, one part in memory at a time. If it was stopped before, it goes on from there. */
  async function get(): Promise<void> {
    if (stop) return;
    const { signal } = stop = new AbortController(), sleep = stayAwake(); let bytes = SIZE - await missing(), shown = bytes;
    tell({ bytes });
    try {
      void navigator.storage?.persist?.().catch(() => false); // so that the browser keeps it when space runs low. It may say no
      const room = await navigator.storage?.estimate?.().catch(() => null), need = SIZE - bytes;
      if (room?.quota && room.quota - (room.usage ?? 0) < need) throw new Error(FULL);
      const store = await open().catch(() => { throw new Error(FULL); });
      const one = async (hash: string, size: number) => {
        const lost = (e: unknown): never => { if (signal.aborted) throw e; throw new Error(LOST); };
        const r = await fetch(fileUrl(hash), { cache: 'no-store', signal }).catch(lost);
        if (!r.ok || !r.body) throw new Error('The files are not available at the moment. Please try again later.');
        const part = new Uint8Array(size), reader = r.body.getReader(); let at = 0;
        for (;;) {
          const { done, value } = await reader.read().catch(lost);
          if (done) break;
          if (at + value.length > size) { void reader.cancel().catch(() => {}); throw new Error(WRONG); }
          part.set(value, at); at += value.length; bytes += value.length;
          if (bytes - shown > 1e6) { shown = bytes; tell({ bytes }); }
        }
        if (at < size) throw new Error(LOST);
        if (!await matches(part, [size, hash])) throw new Error(WRONG);
        signal.throwIfAborted();
        await store.put(fileUrl(hash), new Response(part)).catch(() => { throw new Error(FULL); });
      };
      const keys = engineKeys(site()), had = await hasEngine();
      await engineSettings(site(), 1, cache, { signal }).catch(e => { throw signal.aborted ? e : new Error(LOST); });
      signal.throwIfAborted();
      if (!had) tell({ bytes: bytes += engineSize() });
      for (const old of await store.keys()) if (old.url.startsWith(`${site()}engine/`) && !keys.includes(old.url)) await store.delete(old);
      const here = await kept();
      for (const [i, [hash, size]] of parts.entries()) if (!here[i]) await one(hash, size);
      if (await missing()) throw new Error('This browser did not keep the files. Private windows often do not.');
      signal.throwIfAborted();
      got();
      tell(null);
    } catch (e) { tell(signal.aborted ? null : { error: (e as Error).message }); } finally { sleep(); stop = null; tell(getting); }
  }
  return {
    SIZE, missing, get, stopGetting,
    /** Whether our site has the models: a build can go out without them. Null: we could not ask. */
    offered: async (): Promise<boolean | null> => known ??= await ask(),
    progress: () => getting, listen: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    /** The engine, from this device only. */
    engine: async () => (await engineSettings(site(), 1, cache, { kept: true })).wasmBinary,
    /** The parts as Blobs, which the browser can leave on the disk. Whoever uses them checks what is in them. */
    async load(): Promise<[hash: string, part: Blob][]> { const store = await open(); return Promise.all(parts.map(async ([hash, size]) => { const part = await (await store.match(fileUrl(hash)))?.blob(); if (part?.size !== size) throw new Error('The model is no longer on this device. Download it again.'); return [hash, part]; })); },
    /** Throws out what is damaged, so that Settings offers to get it again. */
    async mend(): Promise<void> {
      const store = await open();
      for (const [hash, size] of parts) { const url = fileUrl(hash), bytes = await (await store.match(url))?.arrayBuffer(); if (bytes && !await matches(new Uint8Array(bytes), [size, hash])) await store.delete(url); }
      await this.engine().catch(async () => { for (const k of engineKeys(site())) await store.delete(k); });
    },
    async remove(): Promise<void> { stopGetting(); await caches.delete(cache); },
  };
}
export type Download = ReturnType<typeof download>;
