/** Gets the model from Hugging Face in checked parts, and keeps them on the device. The page does this: the worker has no network and no storage. */
import { MODEL_CACHE } from '../config.ts';
import { FULL, isKept as isHomeKept, keptFiles as keptHome, keptParts, partSize, WRONG } from '../check/files.ts';
import type { Home } from '../check/files.ts';
import { folder, matches, partHashes } from '../files.ts';
import { engineSettings } from '../engine-file.ts';
import { IPA_FILE, MODELS, PART } from '../models.ts';
import type { FileCheck } from '../models.ts';

export const BITS = ['8', '4'] as const;
export type Bits = (typeof BITS)[number];
const MODEL = MODELS.find(m => m.id === 'ipa')!, VOCAB = `${folder(MODEL)}vocab.json`, VOCAB_CHECK = MODEL.files['vocab.json']!;
/** The same files, addresses and places as on the speech model trial, so that nobody gets them twice. */
const fileOf = (b: Bits): { url: string; check: FileCheck } => (b === '8' ? { url: folder(MODEL) + IPA_FILE.wasm, check: MODEL.varies!.wasm } : { url: folder(MODEL) + IPA_FILE.webgpu, check: MODEL.varies!.webgpu });
export const ENGINE = 14_000_000;
export const sizeOf = (b: Bits) => fileOf(b).check[0];
const partUrl = (url: string, i: number) => `${url}?part=${i}`;

const site = () => new URL('./', document.baseURI).href;
/** The engine's file, whole and checked. Its parts are kept too. */
export const engineFile = async () => (await engineSettings(site(), 'wasm', 1, MODEL_CACHE)).wasmBinary;

const homeOf = (b: Bits): Home => { const { url, check } = fileOf(b); return { cache: MODEL_CACHE, vocab: { url: VOCAB, check: VOCAB_CHECK }, model: { check, url: i => partUrl(url, i) } }; };
export const isKept = (b: Bits) => isHomeKept(homeOf(b));
export const keptFiles = (b: Bits) => keptHome(homeOf(b));

const BROKEN = 'The connection was lost.';
const get = async (url: string, signal: AbortSignal, from = 0) => {
  const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal, ...(from && { headers: { Range: `bytes=${from}-` } }) }).catch(e => { if (signal.aborted) throw e; throw new Error(BROKEN); });
  if (!r.ok || !r.body) throw new Error(`Download failed (${r.status})`);
  return r;
};

/** Gets what is missing, one part in memory at a time. If it was stopped before, it goes on from there. `onBytes` hears how much is there. */
export async function download(b: Bits, onBytes: (n: number) => void, signal: AbortSignal): Promise<void> {
  const { url, check } = fileOf(b), hashes = partHashes(check), [size] = check;
  const store = await caches.open(MODEL_CACHE).catch(() => { throw new Error(FULL); });
  const keep = (name: string, bytes: Uint8Array<ArrayBuffer>) => store.put(name, new Response(bytes)).catch(() => { throw new Error(FULL); });
  const vocab = new Uint8Array(await (await get(VOCAB, signal)).arrayBuffer());
  if (!await matches(vocab, VOCAB_CHECK)) throw new Error(WRONG);
  await keep(VOCAB, vocab);
  await engineFile();
  const have = await keptParts(homeOf(b)), first = have.indexOf(false);
  if (first < 0) return onBytes(size);
  // A part asked for on its own may be refused by the browser or the host. Then the file is read from the start.
  const response = first ? await get(url, signal, first * PART).catch(e => { if (signal.aborted) throw e; return get(url, signal); }) : await get(url, signal);
  let i = response.status === 206 ? first : 0, part = new Uint8Array(partSize(size, i)), at = 0;
  if (response.status === 206 && response.headers.get('content-range')?.startsWith(`bytes ${first * PART}-`) === false) throw new Error('Download failed (another part came than the one asked for)');
  const reader = response.body!.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read().catch(e => { if (signal.aborted) throw e; throw new Error(BROKEN); });
      if (done) break;
      for (let from = 0; from < value.length;) {
        if (i >= hashes.length) throw new Error(WRONG);
        const n = Math.min(value.length - from, part.length - at);
        part.set(value.subarray(from, from + n), at);
        at += n; from += n;
        if (at < part.length) continue;
        if (!await matches(part, [part.length, hashes[i]!])) throw new Error(WRONG);
        await keep(partUrl(url, i++), part);
        at = 0;
        if (i < hashes.length && partSize(size, i) !== part.length) part = new Uint8Array(partSize(size, i));
      }
      onBytes(i * PART + at);
    }
  } catch (e) { reader.cancel().catch(() => {}); throw e; }
  if (i < hashes.length) throw new Error('The download stopped early.');
}

/** Removes both files of this model and the engine. What other trial pages keep stays. */
export async function removeFiles(): Promise<void> {
  const store = await caches.open(MODEL_CACHE), mine = [VOCAB, ...BITS.map(b => fileOf(b).url), `${site()}engine/`];
  await Promise.all((await store.keys()).filter(r => mine.some(m => r.url.startsWith(m))).map(r => store.delete(r)));
}
