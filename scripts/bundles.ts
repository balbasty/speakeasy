/** Joins the sounds of other people as the examiner into fewer files. src/app/lib/bundle.js cuts them again. Nothing here is about people but the address, so another set of sounds could use it too. */
import { createHash } from 'node:crypto';
import { bundleAt, groupOf } from '../src/app/lib/bundle.js';
import type { Known } from './audio-lines.ts';

/** In bytes. A family of lines, such as all about transport, is one file, unless it is larger than MOST and has several items: then each of its items is, such as one question with what belongs to it. A family smaller than LEAST goes to the lines that belong to none. docs/CONTENT.md says how these were chosen. */
export const MOST = 500_000, LEAST = 60_000;
/** The families of an exam, for `groupOf`: what is heard together has an id that begins in the same way. The same ones for everybody. `sizes`: the bytes of each line. */
export function familiesOf(sizes: ReadonlyMap<string, number>, most = MOST, least = LEAST): string[] {
  const all = new Map<string, { size: number; items: Set<string> }>();
  for (const [id, size] of sizes) { const [f, item, more] = id.split('-'), x = all.get(f!) ?? { size: 0, items: new Set() }; all.set(f!, x); x.size += size; if (more) x.items.add(item!); }
  return [...all].filter(([, x]) => x.size >= least).map(([f, x]) => (x.size <= most || x.items.size < 2 ? f : `${f}-`));
}
/** The most bytes that anybody needs for each line, for `familiesOf`. `order`: the lines of the exam. */
export const largest = (order: readonly string[], all: readonly Known[]): Map<string, number> => new Map(order.flatMap(id => { const sizes = all.flatMap(k => (Object.hasOwn(k, id) ? [k[id]![0]] : [])); return sizes.length ? [[id, Math.max(...sizes)] as const] : []; }));

export interface Bundles { mark: string; /** The lines in each file, by its address on the site. */ files: Record<string, string[]> }
/** What goes where. That needs only the size and the fingerprint of each sound, so the address is known without the sounds. */
export function bundlesOf(exam: string, person: string, order: readonly string[], families: readonly string[], sounds: Known): Bundles {
  const by = new Map<string, string[]>(); for (const id of order) if (Object.hasOwn(sounds, id)) { const g = groupOf(id, families); by.set(g, [...(by.get(g) ?? []), id]); }
  const mark = createHash('sha256').update(JSON.stringify([...by].map(([g, ids]) => [g, ids.map(id => [id, ...sounds[id]!])]))).digest('hex').slice(0, 8);
  return { mark, files: Object.fromEntries([...by].map(([g, ids]) => [bundleAt(exam, person, mark, g), ids])) };
}
/** One such file: a line that says what is in it, and the sounds as they are. */
export const joined = (ids: readonly string[], soundOf: (id: string) => Uint8Array): Buffer => { const all = ids.map(soundOf); return Buffer.concat([Buffer.from(`${JSON.stringify(ids.map((id, n) => [id, all[n]!.length]))}\n`), ...all]); };
