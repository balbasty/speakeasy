// Writes src/parts.ts from the pinned model files: node scripts/part-hashes.mjs file.onnx ...
// Each whole file must match its SHA-256 in src/models.ts or src/understand/models.ts, so the parts are as trustworthy as the whole.
// Files that are already in src/parts.ts need not be given again.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { filesFor, MODELS, PART } from '../src/models.ts';
import { PARTS } from '../src/parts.ts';
import { SOURCES } from '../src/understand/models.ts';

const hash = b => createHash('sha256').update(b).digest('hex');
const all = [...MODELS.flatMap(m => ['wasm', 'webgpu'].map(e => filesFor(m, e))), ...Object.values(SOURCES).map(m => m.files)].flatMap(f => Object.values(f));
const large = new Map(all.filter(([size]) => size > PART).map(([, sha256]) => [sha256, PARTS[sha256]]));
for (const f of process.argv.slice(2)) {
  const bytes = readFileSync(f), whole = hash(bytes);
  if (!large.has(whole)) throw new Error(`${f} is not a large file listed in src/models.ts or src/understand/models.ts`);
  const parts = [];
  for (let at = 0; at < bytes.length; at += PART) parts.push(hash(bytes.subarray(at, at + PART)));
  large.set(whole, parts);
}
const missing = [...large].filter(([, parts]) => !parts).map(([whole]) => whole);
if (missing.length) throw new Error(`Missing: ${missing.join(', ')}`);
const lines = [...large].map(([whole, parts]) => `  '${whole}': [\n${parts.map(p => `    '${p}',\n`).join('')}  ],\n`);
writeFileSync(new URL('../src/parts.ts', import.meta.url), `/** SHA-256 of each 16 MiB part of the large model files, by the SHA-256 of the whole file. Made by scripts/part-hashes.mjs. */\nexport const PARTS: Record<string, string[]> = {\n${lines.join('')}};\n`);
