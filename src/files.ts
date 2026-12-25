import { MODEL_CACHE, MODEL_HOST, MODEL_PATH } from './config.ts';
import type { FileCheck, Model } from './models.ts';

export const folder = (m: Pick<Model, 'repo' | 'revision'>) => MODEL_HOST + MODEL_PATH.replace('{model}', m.repo).replace('{revision}', m.revision);

export async function matches(bytes: Uint8Array<ArrayBuffer>, [size, sha256]: FileCheck): Promise<boolean> {
  if (bytes.length !== size) return false;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash].map(b => b.toString(16).padStart(2, '0')).join('') === sha256;
}

async function download(url: string, size: number, onBytes: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
  if (!response.ok || !response.body) throw new Error(`Download failed (${response.status})`);
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > size) { void reader.cancel(); throw new Error('A downloaded file is not the expected one, so it was not used.'); }
    bytes.set(value, at);
    at += value.length;
    onBytes(value.length);
  }
  if (at !== size) throw new Error('A download stopped early. Please try again.');
  return bytes;
}

/** Every file of a model, checked against its known hash. Saved copies are checked again too: other pages on this address can change them. */
export async function modelFiles(model: Model, wanted: Record<string, FileCheck>, onProgress: (done: number) => void) {
  const store = await caches.open(MODEL_CACHE).catch(() => undefined); // private windows may refuse storage
  const files = new Map<string, Uint8Array<ArrayBuffer>>();
  let done = 0, downloaded = 0;
  for (const [name, check] of Object.entries(wanted)) {
    const url = folder(model) + name;
    const saved = await store?.match(url);
    if (saved) {
      const bytes = new Uint8Array(await saved.arrayBuffer());
      if (await matches(bytes, check)) { files.set(url, bytes); onProgress(done += check[0]); continue; }
      await store?.delete(url);
    }
    const bytes = await download(url, check[0], n => { downloaded += n; onProgress(done += n); });
    if (!await matches(bytes, check)) throw new Error('A downloaded file is not the expected one, so it was not used.');
    await store?.put(url, new Response(bytes)).catch(() => {}); // storage full: the model still works this time
    files.set(url, bytes);
  }
  return { files, downloaded };
}
