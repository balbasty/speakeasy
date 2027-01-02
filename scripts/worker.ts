import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Known } from './audio-lines.ts';
import { CHECK_CSP, ONLY } from './headers.ts';

export const print = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

type Files = Record<string, Uint8Array>;
/** What a person's sounds are called for the worker and the page: the exam and the person. */
export const packName = (exam: string, person: string) => `${exam}/${person}`;
const SHORT = 8; // letters of a fingerprint
/**
 * The sounds of one person for one exam, as short as possible, because everybody downloads the worker: a piece of each fingerprint, in the order of the exam's own sounds, and
 * spaces for a sound that the person does not have. `usual`: the exam's sounds, `mine`: the person's, both by their line. `away`: the site does not have them this time, so nobody
 * is offered them, but whoever has them stored keeps them. `mark`: see src/app/lib/bundle.js.
 */
export function packOf(usual: string[], mine: Known, away = false, mark?: string): { size: number; prints: string; away?: true; mark?: string } {
  const odd = Object.keys(mine).filter(id => !usual.includes(id)); if (odd.length) throw new Error(`${odd[0]} is not a sound of the exam`);
  return { size: Object.values(mine).reduce((n, [size]) => n + size, 0), prints: usual.map(id => (mine[id] ? mine[id][1].slice(0, SHORT) : ' '.repeat(SHORT))).join(''), ...(away ? { away } : mark && { mark }) };
}
/** Fills in the service worker's blanks: what to install, with the fingerprint of each file in `prints`, and the fingerprint of every sound file. `voices` holds the sounds of each exam, by its id, and `packs` those of other people, by `packName`. `families`: for each exam, which of its lines are in one file. */
export function worker(source: string, version: string, files: string[], voices: Record<string, Files>, more: Files = {}, prints: Record<string, string> = {}, packs: Record<string, ReturnType<typeof packOf>> = {}, families: Record<string, string[]> = {}): string {
  const set = (x: Files) => ({ of: Object.fromEntries(Object.entries(x).map(([p, b]) => [p, print(b)])), size: Object.values(x).reduce((n, b) => n + b.length, 0) });
  const blanks: Record<string, unknown> = { __FILES__: files, __PRINTS__: prints, __SETS__: { ...Object.fromEntries(Object.entries(voices).map(([id, x]) => [id, set(x)])), more: set(more) }, __PACKS__: packs, __FAMILIES__: families };
  return source.replace('/* lib/bundle.js */', () => readFileSync(new URL('../src/app/lib/bundle.js', import.meta.url), 'utf8').replace(/^(\/\/.*\n)+|^export /gm, '').trim()).replace('__VERSION__', version).replace('__CHECK_POLICY__', JSON.stringify(CHECK_CSP + ONLY)).replace(/__(?:FILES|PRINTS|SETS|PACKS|FAMILIES)__/g, k => JSON.stringify(blanks[k]));
}

interface Chunk { type: 'chunk'; isEntry: boolean; fileName: string; facadeModuleId: string | null; imports: string[]; dynamicImports: string[]; viteMetadata?: { importedCss: Set<string>; importedAssets: Set<string> } }
type Output = Record<string, Chunk | { type: 'asset'; fileName: string }>;
/** Every built file that one page needs, found by following its imports. Older font formats are left out: any browser with a service worker reads the newest. */
export function filesOf(bundle: Output, page: string): string[] {
  const start = Object.values(bundle).find((c): c is Chunk => c.type === 'chunk' && c.isEntry && !!c.facadeModuleId?.endsWith(page));
  if (!start) throw new Error(`No script found for ${page}`);
  const out = new Set<string>(), visit = (name: string) => {
    const c = bundle[name];
    if (out.has(name) || c?.type !== 'chunk') return;
    out.add(name);
    for (const f of [...(c.viteMetadata?.importedCss ?? []), ...(c.viteMetadata?.importedAssets ?? [])]) if (!f.endsWith('.woff')) out.add(f);
    [...c.imports, ...c.dynamicImports].forEach(visit);
  };
  visit(start.fileName);
  return [...out].sort();
}
