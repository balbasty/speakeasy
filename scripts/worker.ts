import { createHash } from 'node:crypto';
import { CHECK_CSP, ONLY } from './headers.ts';

const print = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

/** Fills in the service worker's blanks: what to install, and the fingerprint of every sound file. */
export function worker(source: string, version: string, files: string[], sounds: Record<string, Uint8Array>, more: Record<string, Uint8Array> = {}): string {
  const prints = (x: Record<string, Uint8Array>) => Object.fromEntries(Object.entries(x).map(([p, b]) => [p, print(b)])), size = (x: Record<string, Uint8Array>) => Object.values(x).reduce((n, b) => n + b.length, 0);
  const blanks: Record<string, unknown> = { __FILES__: files, __SOUNDS__: prints(sounds), __SIZE__: size(sounds), __MORE__: prints(more), __MORE_SIZE__: size(more) };
  return source.replace('__VERSION__', version).replace('__CHECK_POLICY__', JSON.stringify(CHECK_CSP + ONLY)).replace(/__(?:FILES|SOUNDS|SIZE|MORE|MORE_SIZE)__/g, k => JSON.stringify(blanks[k]));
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
