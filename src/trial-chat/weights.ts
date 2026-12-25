import { PART } from '../models.ts';
import { matches } from '../files.ts';
import { addressOf, CHAT_CACHE, hashesOf, partSize } from './models.ts';
import type { Weights } from './models.ts';

type Bytes = Uint8Array<ArrayBuffer>;
/** What the page needs from the browser. Tests put pretend ones in their place. */
export interface World { store: Pick<Cache, 'match' | 'put' | 'delete' | 'keys'> | undefined; fetch: typeof fetch; wait(ms: number): Promise<void> }
export const world = async (): Promise<World> => ({ store: await caches.open(CHAT_CACHE).catch(() => undefined), fetch: (...a) => fetch(...a), wait: ms => new Promise(r => setTimeout(r, ms)) });

export class DiskFull extends Error {
  constructor(e?: unknown) {
    const name = (e as Error | undefined)?.name;
    super(`${name === 'QuotaExceededError' ? 'This browser has no room left for the model.' : `This browser could not save the model${name ? ` (${name})` : ''}. A private window often cannot.`} What had been saved of it was deleted again. You can load it without saving.`);
  }
}
const WRONG = 'A downloaded file is not the expected one, so it was not used.';
const WAITS = [1000, 4000, 15000]; // before each new try

export const partKey = (w: Weights, i: number) => `${addressOf(w)}?part=${i}`;
/** Which parts are on this device. They are checked when they are used, not here. */
export async function savedParts(w: Weights, store: World['store']): Promise<Set<number>> {
  const from = `${addressOf(w)}?part=`, keys = await store?.keys() ?? [];
  return new Set(keys.map(k => k.url).filter(u => u.startsWith(from)).map(u => Number(u.slice(from.length))).filter(i => i < hashesOf(w).length));
}
export const savedBytes = async (w: Weights, store: World['store']) => [...await savedParts(w, store)].reduce((n, i) => n + partSize(w.check, i), 0);
export async function deleteWeights(w: Weights, store: World['store']): Promise<void> { for (const i of await savedParts(w, store)) await store!.delete(partKey(w, i)); }

class Refused extends Error {} // trying again would not help

/** Reads the file from the start of one part to its end, whole parts at a time. */
async function* online(w: Weights, first: number, net: World['fetch'], signal?: AbortSignal): AsyncGenerator<Bytes> {
  const from = first * PART, [size] = w.check;
  const response = await net(addressOf(w), { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', ...(signal && { signal }), ...(from && { headers: { Range: `bytes=${from}-` } }) });
  if (!response.ok || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw new (response.status === 429 || response.status >= 500 ? Error : Refused)(response.status === 429 ? 'Hugging Face says that there were too many downloads from this connection. Please wait some minutes.' : `Hugging Face did not send the file (${response.status}).`);
  }
  let skip = from && response.status === 200 ? from : 0; // a server may send the whole file all the same
  const reader = response.body.getReader();
  try {
    let i = first, at = 0, part: Bytes = new Uint8Array(partSize(w.check, i));
    for (;;) {
      const { done, value } = await reader.read();
      if (done) throw new Error('The download stopped early.');
      let bytes = value;
      if (skip) { const n = Math.min(skip, bytes.length); skip -= n; bytes = bytes.subarray(n); }
      while (bytes.length) {
        const now = bytes.subarray(0, part.length - at);
        part.set(now, at); at += now.length; bytes = bytes.subarray(now.length);
        if (at < part.length) break;
        yield part;
        at = 0;
        if (++i * PART >= size) return;
        part = new Uint8Array(partSize(w.check, i));
      }
    }
  } finally { reader.cancel().catch(() => {}); }
}

export interface Reading {
  /** Whether to save what is downloaded. If there is no room, `must` ends the work with DiskFull and `may` goes on without saving. */ save: 'must' | 'may' | 'no';
  onBytes?: (n: number, from: 'network' | 'device') => void;
  onFull?: () => void;
  signal?: AbortSignal;
}
/**
 * The file in order, one checked part after the other, from this device where it is saved and from Hugging Face where it is not.
 * There are never more than two parts in memory here. A download that breaks off goes on from the part it had reached.
 */
export async function* checkedParts(w: Weights, { store, fetch: net, wait }: World, { save, onBytes, onFull, signal }: Reading): AsyncGenerator<Bytes> {
  const hashes = hashesOf(w), saved = await savedParts(w, store);
  let room = !!store && save !== 'no', source: AsyncGenerator<Bytes> | null = null, failures = 0;
  const drop = async () => { const old = source; source = null; await old?.return(undefined).catch(() => {}); };
  const full = async (e: unknown) => { room = false; await deleteWeights(w, store).catch(() => {}); if (save === 'must') throw new DiskFull(e); onFull?.(); };
  if (!store && save === 'must') throw new DiskFull();
  try {
    for (const [i, hash] of hashes.entries()) {
      signal?.throwIfAborted();
      const check = [partSize(w.check, i), hash] as const;
      let part: Bytes | undefined;
      if (saved.has(i)) {
        const bytes = await store!.match(partKey(w, i)).then(r => r?.arrayBuffer()).then(b => b && new Uint8Array(b)).catch(() => undefined);
        if (bytes && await matches(bytes, check)) part = bytes; else await store!.delete(partKey(w, i)).catch(() => {}); // other pages on this address can change it, and the browser can lose it
      }
      if (part) { await drop(); onBytes?.(part.length, 'device'); yield part; continue; }
      for (;;) {
        try {
          source ??= online(w, i, net, signal);
          const { done, value } = await source.next();
          if (done) throw new Refused(WRONG);
          if (!await matches(value, check)) throw new Refused(WRONG);
          part = value;
          break;
        } catch (e) {
          await drop();
          signal?.throwIfAborted();
          if (e instanceof Refused || failures >= WAITS.length) throw e instanceof TypeError ? new Error('Hugging Face could not be reached. Please check your connection.') : e;
          await wait(WAITS[failures++]!);
        }
      }
      failures = 0;
      if (room) await store!.put(partKey(w, i), new Response(part, { headers: { 'Content-Length': String(part.length) } })).catch(full);
      onBytes?.(part.length, 'network');
      yield part;
    }
  } finally { await drop(); }
}

/** The same as a stream, for the engine. It asks for the next part only when the engine has taken the last one. */
export function asStream(parts: AsyncGenerator<Bytes>): ReadableStream<Bytes> {
  return new ReadableStream<Bytes>({
    async pull(c) { try { const { done, value } = await parts.next(); if (done) c.close(); else c.enqueue(value); } catch (e) { c.error(e); } },
    async cancel() { await parts.return(undefined).catch(() => {}); },
  }, { highWaterMark: 0 });
}
