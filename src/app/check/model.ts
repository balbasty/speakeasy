/** The model for the check: gets it from our own site in checked parts, keeps it on this device, and lets it go. Loaded only when it is needed. */
import { FULL, has, isKept, keptFiles, keptParts, partSize, WRONG } from '../../check/files.ts';
import type { Files, Home } from '../../check/files.ts';
import { SOUND_MODEL_CACHE } from '../../config.ts';
import { engineKeys, engineSettings, engineSize } from '../../engine-file.ts';
import { IPA_FILE } from '../../models.ts';
import type { FileCheck } from '../../models.ts';
import { matches, partHashes } from '../../pieces.ts';
import { SOUND_MODEL } from '../../served.ts';
import { partPath, readStatus, STATUS_PATH } from '../../understand/models.ts';
import { stayAwake } from '../lib/wake.ts';
import { DELETED } from '../lib/store.ts';
import { alone } from '../../check/alone.ts';
import { choice, choose, countStop } from './choice.ts';

const site = () => new URL('./', document.baseURI).href, fileUrl = (hash: string) => site() + partPath(hash);
const VOCAB = SOUND_MODEL.files['vocab.json']!, MODEL = SOUND_MODEL.files[IPA_FILE.wasm]!, HASHES = partHashes(MODEL);
const home = (): Home => ({ cache: SOUND_MODEL_CACHE, vocab: { url: fileUrl(VOCAB[1]), check: VOCAB }, model: { check: MODEL, url: (_, hash) => fileUrl(hash) } });
const open = () => caches.open(SOUND_MODEL_CACHE);

/** The whole download, in bytes. */
export const SIZE = MODEL[0] + engineSize('wasm');
const hasEngine = async () => (await Promise.all(engineKeys(site(), 'wasm').map(k => has(SOUND_MODEL_CACHE, k)))).every(Boolean);
/** How many bytes are not on this device. An update of the app may need a newer engine, so that is counted by itself. */
export async function missing(): Promise<number> {
  try {
    const h = home(), engine = await hasEngine();
    const parts = await keptParts(h), left = parts.reduce((n, here, i) => (here ? n : n + partSize(MODEL[0], i)), 0);
    return left + (engine ? 0 : engineSize('wasm')) + (await isKept(h) || left ? 0 : VOCAB[0]);
  } catch { return SIZE; }
}
let known: boolean | null = null;
/** Whether our site has the model: a build can go out without it. Null: we could not ask. */
export const offered = async (): Promise<boolean | null> => known ??= await ask();
const ask = async (): Promise<boolean | null> => { try { const r = await fetch(`${site()}${STATUS_PATH}`, { cache: 'no-store' }); return r.ok ? !!readStatus(await r.json())?.available.includes(SOUND_MODEL.id) : r.status === 404 ? false : null; } catch { return null; } };
/** Everything a check needs, from this device only. */
const engine = async () => (await engineSettings(site(), 'wasm', 1, SOUND_MODEL_CACHE, { kept: true })).wasmBinary;
export const load = async (): Promise<Files & { wasm: Uint8Array }> => ({ ...await keptFiles(home()), wasm: await engine() });
/** Throws out what is damaged, so that Settings offers to get it again. */
export async function mend(): Promise<void> {
  const store = await open(), one = async (url: string, check: FileCheck) => { const bytes = await (await store.match(url))?.arrayBuffer(); if (bytes && !await matches(new Uint8Array(bytes), check)) await store.delete(url); };
  await one(fileUrl(VOCAB[1]), VOCAB);
  for (const [i, hash] of HASHES.entries()) await one(fileUrl(hash), [partSize(MODEL[0], i), hash]);
  await engine().catch(async () => { for (const k of engineKeys(site(), 'wasm')) await store.delete(k); });
}

/** What the download is doing. It goes on while the learner uses other pages of the app. */
export type Getting = { bytes: number } | { error: string } | null;
let getting: Getting = null, stop: AbortController | null = null;
const listeners = new Set<() => void>();
const tell = (g: Getting) => { getting = g; for (const fn of [...listeners]) fn(); };
export const progress = () => getting;
export const listen = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const stopGetting = () => stop?.abort();
addEventListener(DELETED, stopGetting);

const LOST = 'The connection was lost. Try again: it goes on from where it was.';
/** Gets what is missing, one part in memory at a time. If it was stopped before, it goes on from there. */
export async function get(): Promise<void> {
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
    const keys = engineKeys(site(), 'wasm'), had = await hasEngine();
    await engineSettings(site(), 'wasm', 1, SOUND_MODEL_CACHE, { signal }).catch(e => { throw signal.aborted ? e : new Error(LOST); });
    signal.throwIfAborted();
    if (!had) tell({ bytes: bytes += engineSize('wasm') });
    for (const old of await store.keys()) if (old.url.startsWith(`${site()}engine/`) && !keys.includes(old.url)) await store.delete(old);
    if (!await store.match(fileUrl(VOCAB[1]))) await one(VOCAB[1], VOCAB[0]);
    const here = await keptParts(home());
    for (const [i, hash] of HASHES.entries()) if (!here[i]) await one(hash, partSize(MODEL[0], i));
    if (await missing()) throw new Error('This browser did not keep the files. Private windows often do not.');
    signal.throwIfAborted();
    choose({ on: true, got: true, no: false, stops: 0 });
    tell(null);
  } catch (e) { tell(signal.aborted ? null : { error: (e as Error).message }); } finally { sleep(); stop = null; tell(getting); }
}
export async function remove(): Promise<void> { stopGetting(); await caches.delete(SOUND_MODEL_CACHE); choose({ on: false, got: false, no: true, stops: 0, each: false }); }
/** Before a round: switches the check off if it closed the page too often, or if the browser has removed files, so that no round starts that nobody can check. Settings offers it again. */
export async function look(): Promise<void> {
  if (choice().on) await alone(async () => { countStop(); }).catch(() => { /* another tab is checking */ });
  if (choice().on && await missing()) choose({ on: false });
}
