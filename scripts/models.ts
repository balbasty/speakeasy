/** The models that our site serves: where the build gets them, and which of them the site can offer. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { folder, partHashes } from '../src/files.ts';
import { PART } from '../src/models.ts';
import { SERVED } from '../src/served.ts';
import type { Served } from '../src/served.ts';
import { partPath, readStatus } from '../src/understand/models.ts';
import type { Status } from '../src/understand/models.ts';
import { download, NoFile } from './download.ts';
import type { Host, How } from './download.ts';

/** Our own places have the files in parts. The live site still serves those of the last version; a release never changes. */
export const SITE = (h: string) => `https://speakeazy.pages.dev/${partPath(h)}`;
export const RELEASED = (h: string, release: string) => `https://github.com/balbasty/speakeasy/releases/download/${release}/${h}.bin`;
/** The whole step may take this long, for 442 MB. After that the site is built without what is missing. Cloudflare ends a build after 20 minutes. */
export const LIMIT = 300_000;

const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const right = (dir: string, h: string) => { const f = join(dir, `${h}.bin`); return existsSync(f) && hash(readFileSync(f)) === h; };
const partsOf = (s: Served) => Object.values(s.files).flatMap(partHashes);
const clean = (dir: string, wanted: Set<string>) => { for (const f of existsSync(dir) ? readdirSync(dir) : []) if (f.endsWith('.bin') && !wanted.has(f.slice(0, -4))) rmSync(join(dir, f)); };

/** Finds out from the files themselves which models are complete, and writes that down. `reasons` say why the others are not. */
function settle(dir: string, reasons: Record<string, string>, sources: Served[]): Status {
  const good = new Set(sources.flatMap(partsOf).filter(h => right(dir, h))), whole = sources.filter(s => partsOf(s).every(h => good.has(h)));
  const status: Status = { available: whole.map(s => s.id), missing: Object.fromEntries(sources.filter(s => !whole.includes(s)).map(s => [s.id, reasons[s.id] ?? 'not fetched'])) };
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'status.json'), `${JSON.stringify(status)}\n`);
  return status;
}

/** For the finished site: takes out every part that no complete model needs. */
export function publish(dir: string, sources: Served[] = SERVED): Status {
  let old: Status | null = null;
  try { old = readStatus(JSON.parse(readFileSync(join(dir, 'status.json'), 'utf8'))); } catch { /* the models were never asked for */ }
  const status = settle(dir, old?.missing ?? {}, sources);
  clean(dir, new Set(sources.filter(s => status.available.includes(s.id)).flatMap(partsOf)));
  return status;
}

type Options = { /** A folder with copies of the whole files. */ copies?: string; sources?: Served[] } & Pick<How, 'get' | 'wait' | 'now' | 'log'>;
/** Gets every part that is not in `dir` yet. A file that cannot be had is not an error: its model is then listed as missing. `fetched` counts the bytes from each place. */
export async function getModels(dir: string, { copies, sources = SERVED, now = Date.now, ...how }: Options = {}): Promise<{ status: Status; fetched: Record<string, number> }> {
  const until = now() + LIMIT, reasons: Record<string, string> = {}, fetched: Record<string, number> = {};
  const mirrors: [Host, (h: string, release: string) => string][] = [[{ name: 'Our site', waits: [1], patience: 15 }, SITE], [{ name: 'Our release', waits: [1], patience: 20 }, RELEASED]];
  const hub: Host = { name: 'Hugging Face', waits: [3, 10, 20], patience: 30 };
  mkdirSync(dir, { recursive: true });
  clean(dir, new Set(sources.flatMap(partsOf))); // left from an older model
  const keep = (h: string, bytes: Uint8Array) => writeFileSync(join(dir, `${h}.bin`), bytes);
  /** One file from one place, or null with the reason in `why`. */
  async function from(host: Host, url: string, ok: How['ok'], why: Map<string, string>): Promise<Uint8Array | null> {
    try {
      const bytes = await download(host, url, { ...how, now, until, ok });
      fetched[host.name] = (fetched[host.name] ?? 0) + bytes.length;
      return bytes;
    } catch (e) { if (!(e instanceof NoFile)) throw e; why.set(host.name, e.message); return null; }
  }
  /** Returns why the file cannot be had, or null when all its parts are there. */
  async function getFile(url: string, [size, sha256]: readonly [number, string], hashes: string[], release: string, copy?: string): Promise<string | null> {
    const why = new Map<string, string>(), ok = (b: Uint8Array) => b.length === size && hash(b) === sha256;
    const split = (b: Uint8Array) => { hashes.forEach((h, i) => keep(h, b.subarray(i * PART, (i + 1) * PART))); return null; };
    if (hashes.every(h => right(dir, h))) return null;
    if (copy && existsSync(copy)) { const b = readFileSync(copy); if (ok(b)) return split(b); }
    let all = true;
    for (const h of hashes) {
      let there = right(dir, h);
      for (const [host, address] of mirrors) {
        if (there) break;
        const bytes = await from(host, address(h, release), b => hash(b) === h, why);
        if (bytes) { keep(h, bytes); there = true; }
      }
      if (!there) { all = false; break; }
    }
    if (all) return null;
    hub.patience = Math.max(30, Math.ceil(size / 5e6)); // whole seconds: a timer takes nothing else
    const whole = await from(hub, url, ok, why);
    return whole ? split(whole) : [...why].map(([name, w]) => `${name}: ${w}`).join('; ');
  }
  for (const source of sources.toReversed()) { // without the matching model the others are of no use, so it comes first
    for (const [name, check] of Object.entries(source.files)) {
      const why = await getFile(folder(source) + name, check, partHashes(check), source.release, copies && join(copies, source.repo, name));
      if (why) { reasons[source.id] = why; break; } // the rest of this model is of no use
    }
  }
  return { status: settle(dir, reasons, sources), fetched };
}

/** The last words in the build log. */
export function summary({ available, missing }: Status): string {
  const gone = Object.entries(missing), line = '='.repeat(72);
  return !gone.length ? `Models: ${available.join(', ')} are in the site.`
    : [line, 'MODELS ARE MISSING. The site is published without them, and everything else works.', ...gone.map(([id, why]) => `  ${id}: ${why}`), `In the site: ${available.join(', ') || 'none'}. README.md says how to add the others.`, line].join('\n');
}
