// Puts the models that understand the learner on our own site, before each build: node scripts/model-files.mjs [--models <folder with copies>] [--out public/models]
// Each file comes from Hugging Face at its pinned revision, must match its SHA-256, and is written in parts of at most 16 MiB,
// each named after its own SHA-256. Cloudflare refuses files over 25 MiB. Parts that are already there and right are kept.
// If a file cannot be had, this fails, and with it the build: the site is never published without its models.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { folder, partHashes } from '../src/files.ts';
import { PART } from '../src/models.ts';
import { SOURCES } from '../src/understand/models.ts';
import { download } from './download.ts';

const { values: args } = parseArgs({ options: { models: { type: 'string' }, out: { type: 'string', default: 'public/models' } } });
const hash = b => createHash('sha256').update(b).digest('hex'), begun = Date.now(), until = begun + 5 * 60_000; // GitHub's check may take 10 minutes in all
const path = h => join(args.out, `${h}.bin`), right = h => existsSync(path(h)) && hash(readFileSync(path(h))) === h;
const files = SOURCES.flatMap(model => Object.entries(model.files).map(([name, check]) => ({ model, name, check, hashes: partHashes(check) })));
mkdirSync(args.out, { recursive: true });
const wanted = new Set(files.flatMap(f => f.hashes.map(h => `${h}.bin`)));
for (const f of readdirSync(args.out)) if (/^[0-9a-f]{64}\.bin$/.test(f) && !wanted.has(f)) rmSync(join(args.out, f)); // from an older model
let fetched = 0;
try {
  for (const { model, name, check, hashes } of files) {
    if (hashes.every(right)) continue;
    const copy = args.models && join(args.models, model.repo, name), ok = b => b.length === check[0] && hash(b) === check[1];
    const bytes = copy && existsSync(copy) ? readFileSync(copy) : await download(folder(model) + name, { ok, until, log: m => console.log(`${model.repo}/${name}: ${m}`) });
    if (!ok(bytes)) throw new Error(`${copy} is not the expected file`);
    hashes.forEach((h, i) => writeFileSync(path(h), bytes.subarray(i * PART, (i + 1) * PART)));
    fetched += bytes.length;
  }
} catch (e) {
  console.error(`\nThe build stops here: a model file could not be had, and the site must not be published without it.\n${e.message}\nIf Hugging Face is down, build again later. Nothing in this repository needs to change.\n`);
  process.exit(1);
}
console.log(`Models: ${wanted.size} parts are ready. ${Math.round(fetched / 1e6)} MB fetched in ${Math.round((Date.now() - begun) / 1000)} s.`);
