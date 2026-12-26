/** The model's files on this device. The page keeps them and hands them over, because the worker has no network and no storage. */
import { matches, partHashes } from '../pieces.ts';
import { PART } from '../models.ts';
import type { FileCheck } from '../models.ts';
import { isNumber, isObject } from '../untrusted.ts';

/** Where a page keeps the model: the name of the store, and of each file in it. The large file is in parts. */
export interface Home { cache: string; vocab: { url: string; check: FileCheck }; model: { check: FileCheck; url(part: number, hash: string): string } }
export const partSize = (size: number, i: number) => Math.min(PART, size - i * PART);
export const WRONG = 'A downloaded file is not the expected one, so it was not used.';
export const FULL = 'There is not enough room for the model on this device, or this browser does not let the page save it. Private windows often do not.';

const readVocab = (text: string): Record<string, number> => {
  const x: unknown = JSON.parse(text);
  if (!isObject(x) || !Object.values(x).every(n => isNumber(n) && Number.isInteger(n) && n >= 0)) throw new Error('The list of sounds is not the expected one.');
  return x as Record<string, number>;
};
/** Whether a file is in a store. To open the store would make it, also just after it was deleted. */
export const has = async (cacheName: string, url: string) => !!await caches.match(url, { cacheName });
/** Which parts are on the device. They are checked when they are used. */
export const keptParts = ({ cache, model }: Home): Promise<boolean[]> => Promise.all(partHashes(model.check).map((hash, i) => has(cache, model.url(i, hash))));
export const isKept = async (h: Home) => { try { return (await keptParts(h)).every(Boolean) && await has(h.cache, h.vocab.url); } catch { return false; } };

export interface Files { parts: Blob[]; hashes: string[]; vocab: Record<string, number> }
/** The parts as Blobs, which the browser can leave on the disk. */
export async function keptFiles({ cache, vocab, model }: Home): Promise<Files> {
  const store = await caches.open(cache), hashes = partHashes(model.check);
  const read = async (name: string, wanted: number) => { const blob = await (await store.match(name))?.blob(); if (blob?.size !== wanted) throw new Error('The model is no longer on this device. Download it again.'); return blob; };
  const list = new Uint8Array(await (await read(vocab.url, vocab.check[0])).arrayBuffer());
  if (!await matches(list, vocab.check)) throw new Error('A part of the model is damaged. Remove the model and download it again.');
  const parts: Blob[] = [];
  for (const [i, hash] of hashes.entries()) parts.push(await read(model.url(i, hash), partSize(model.check[0], i)));
  return { parts, hashes, vocab: readVocab(new TextDecoder().decode(list)) };
}
