// Puts the models that understand the learner on our own site: node scripts/model-files.mjs [--models <folder with copies>] [--out public/models]
// Each file comes from Hugging Face at its pinned revision, must match its SHA-256, and is written in parts of at most 16 MiB,
// each named after its own SHA-256. Cloudflare refuses files over 25 MiB. Parts that are already there are kept.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { folder, partHashes } from '../src/files.ts';
import { PART } from '../src/models.ts';
import { SOURCES } from '../src/understand/models.ts';

const { values: args } = parseArgs({ options: { models: { type: 'string' }, out: { type: 'string', default: 'public/models' } } });
const hash = b => createHash('sha256').update(b).digest('hex');
mkdirSync(args.out, { recursive: true });
for (const model of Object.values(SOURCES)) for (const [name, check] of Object.entries(model.files)) {
  const hashes = partHashes(check), path = h => join(args.out, `${h}.bin`);
  if (hashes.every(h => existsSync(path(h)) && hash(readFileSync(path(h))) === h)) continue;
  const copy = args.models && join(args.models, model.repo, name);
  let bytes;
  if (copy && existsSync(copy)) bytes = readFileSync(copy);
  else {
    const response = await fetch(folder(model) + name);
    if (!response.ok) throw new Error(`${model.repo}/${name}: ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (bytes.length !== check[0] || hash(bytes) !== check[1]) throw new Error(`${model.repo}/${name} is not the expected file`);
  hashes.forEach((h, i) => writeFileSync(path(h), bytes.subarray(i * PART, (i + 1) * PART)));
  console.log(`${model.repo}/${name}: ${hashes.length} part${hashes.length > 1 ? 's' : ''}`);
}
