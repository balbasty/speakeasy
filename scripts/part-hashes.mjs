// Writes src/parts.ts from the pinned model files: node scripts/part-hashes.mjs file.onnx ...
// Each whole file must match its SHA-256 in src/models.ts, so the parts are as trustworthy as the whole.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { filesFor, MODELS, PART } from '../src/models.ts';

const hash = b => createHash('sha256').update(b).digest('hex');
const large = new Set(MODELS.flatMap(m => ['wasm', 'webgpu'].flatMap(e => Object.values(filesFor(m, e)))).filter(([size]) => size > PART).map(([, sha256]) => sha256));
const lines = process.argv.slice(2).map(f => {
  const bytes = readFileSync(f), whole = hash(bytes);
  if (!large.delete(whole)) throw new Error(`${f} is not a large file listed in src/models.ts`);
  const parts = [];
  for (let at = 0; at < bytes.length; at += PART) parts.push(hash(bytes.subarray(at, at + PART)));
  return `  '${whole}': [\n${parts.map(p => `    '${p}',\n`).join('')}  ],\n`;
});
if (large.size) throw new Error(`Missing: ${[...large].join(', ')}`);
writeFileSync(new URL('../src/parts.ts', import.meta.url), `/** SHA-256 of each 16 MiB part of the large model files, by the SHA-256 of the whole file. Made by scripts/part-hashes.mjs. */\nexport const PARTS: Record<string, string[]> = {\n${lines.join('')}};\n`);
