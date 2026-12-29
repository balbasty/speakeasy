// Writes src/trial-chat/weights-parts.ts: node scripts/chat-part-hashes.mjs <model files of src/trial-chat/models.ts>
// Files that are not given keep the parts that are written down already.
// Each whole file must match its SHA-256 there, so the parts are as trustworthy as the whole.
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';

const PART = 16 * 1024 * 1024; // as in src/models.ts
const wanted = [...readFileSync(new URL('../src/trial-chat/models.ts', import.meta.url), 'utf8').matchAll(/check: \[(\d+), '([0-9a-f]{64})'\]/g)].map(m => [Number(m[1]), m[2]]);
const out = new URL('../src/trial-chat/weights-parts.ts', import.meta.url), had = readFileSync(out, 'utf8');
const found = new Map([...had.matchAll(/'([0-9a-f]{64})': \[([^\]]*)\]/g)].map(m => [m[1], [...m[2].matchAll(/[0-9a-f]{64}/g)].map(String)]).filter(([hash]) => wanted.some(([, h]) => h === hash)));
for (const f of process.argv.slice(2)) {
  const whole = createHash('sha256'), parts = [];
  let part = createHash('sha256'), room = PART, size = 0;
  for await (let bytes of createReadStream(f)) {
    whole.update(bytes); size += bytes.length;
    while (bytes.length) {
      const now = bytes.subarray(0, room);
      part.update(now); room -= now.length; bytes = bytes.subarray(now.length);
      if (!room) { parts.push(part.digest('hex')); part = createHash('sha256'); room = PART; }
    }
  }
  if (room < PART) parts.push(part.digest('hex'));
  const hash = whole.digest('hex');
  if (!wanted.some(([s, h]) => s === size && h === hash)) throw new Error(`${f} is not a file listed in src/trial-chat/models.ts`);
  found.set(hash, parts);
}
const missing = wanted.filter(([, h]) => !found.has(h));
if (missing.length) throw new Error(`Missing: ${missing.map(([, h]) => h).join(', ')}`);
const lines = [...found].map(([whole, parts]) => `  '${whole}': [\n${parts.map(p => `    '${p}',\n`).join('')}  ],\n`);
writeFileSync(out, `/** SHA-256 of each 16 MiB part of the two large models and of the voice, by the SHA-256 of the whole file. Made by scripts/chat-part-hashes.mjs. */\nexport const WEIGHTS: Record<string, readonly string[]> = {\n${lines.join('')}};\n`);
