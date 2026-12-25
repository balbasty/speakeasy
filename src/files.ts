import { MODEL_CACHE, MODEL_HOST, MODEL_PATH } from './config.ts';
import { PART } from './models.ts';
import type { FileCheck, Model } from './models.ts';
import { PARTS } from './parts.ts';

type Bytes = Uint8Array<ArrayBuffer>;
export const folder = (m: Pick<Model, 'repo' | 'revision'>) => MODEL_HOST + MODEL_PATH.replace('{model}', m.repo).replace('{revision}', m.revision);

async function hashIs(bytes: Bytes, sha256: string): Promise<boolean> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash].map(b => b.toString(16).padStart(2, '0')).join('') === sha256;
}
export const matches = async (bytes: Bytes, [size, sha256]: FileCheck) => bytes.length === size && hashIs(bytes, sha256);

/** The hash of each part. Hashing and saving copy their input, so they only ever get one part at a time. */
export const partHashes = ([size, sha256]: FileCheck): string[] => (size <= PART ? [sha256] : PARTS[sha256]!);

const WRONG = 'A downloaded file is not the expected one, so it was not used.';

/** Reads a file straight into `bytes`, checking each part as soon as it is complete. */
export async function fill(bytes: Bytes, body: ReadableStream<Bytes>, hashes: string[], onBytes: (n: number) => void, onPart: (part: Bytes, i: number) => Promise<void> = async () => {}) {
  let at = 0, checked = 0;
  const reader = body.getReader();
  const check = async () => {
    const part = bytes.subarray(checked * PART, at);
    if (!await hashIs(part, hashes[checked]!)) throw new Error(WRONG);
    await onPart(part, checked++);
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (at + value.length > bytes.length) throw new Error(WRONG);
      for (let from = 0; from < value.length;) {
        const n = Math.min(value.length - from, (checked + 1) * PART - at);
        bytes.set(value.subarray(from, from + n), at);
        at += n; from += n;
        if (at === (checked + 1) * PART) await check();
      }
      onBytes(value.length);
    }
  } catch (e) { reader.cancel().catch(() => {}); throw e; }
  if (at !== bytes.length) throw new Error('A download stopped early. Please try again.');
  if (checked < hashes.length) await check();
}

/** Where files are saved, and, when a site serves them in parts, the address of the part with a given hash. */
export interface Place { cache: string; partUrl?: (hash: string) => string }

/** Every file of a model, checked against its known hash. Saved copies are checked again too: other pages on this address can change them. */
export async function modelFiles(model: Pick<Model, 'repo' | 'revision'>, wanted: Record<string, FileCheck>, onProgress: (done: number) => void, place: Place = { cache: MODEL_CACHE }) {
  const store = await caches.open(place.cache).catch(() => undefined); // private windows may refuse storage
  const files = new Map<string, Bytes>();
  let done = 0, downloaded = 0;
  for (const [name, check] of Object.entries(wanted)) {
    const url = folder(model) + name, hashes = partHashes(check), before = done;
    const partUrl = (i: number) => (hashes.length > 1 ? `${url}?part=${i}` : url);
    const forget = () => Promise.all([url, ...hashes.map((_, i) => partUrl(i))].map(u => store?.delete(u).catch(() => {})));
    const bytes = new Uint8Array(check[0]);
    const progress = (n: number) => onProgress(done += n);

    const saved = async () => {
      const whole = await store?.match(url); // also large files saved by the first version of this page
      if (whole?.body) { await fill(bytes, whole.body, hashes, progress); return true; }
      if (hashes.length === 1) return false;
      for (const [i, hash] of hashes.entries()) {
        const part = await store?.match(partUrl(i));
        if (!part?.body) return false;
        await fill(bytes.subarray(i * PART, (i + 1) * PART), part.body, [hash], progress);
      }
      return true;
    };
    if (!await saved().catch(() => false)) {
      await forget();
      done = before;
      let room = !!store; // if storage is full, the model still works this time
      const own = place.partUrl, from: [string, string[]][] = own ? hashes.map(h => [own(h), [h]]) : [[url, hashes]];
      for (const [i, [address, expected]] of from.entries()) {
        const response = await fetch(address, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
        if (!response.ok || !response.body) throw new Error(`Download failed (${response.status})`);
        await fill(own ? bytes.subarray(i * PART, (i + 1) * PART) : bytes, response.body, expected, n => { downloaded += n; progress(n); }, async (part, j) => {
          if (room) await store!.put(partUrl(i + j), new Response(part)).catch(async () => { room = false; await forget(); });
        });
      }
    }
    files.set(url, bytes);
  }
  return { files, downloaded };
}
