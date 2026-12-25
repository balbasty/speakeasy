// Stops unless a folder holds every part of every model, each with the right content, and no other part: node scripts/check-parts.mjs <folder>
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { partHashes } from '../src/files.ts';
import { SOURCES } from '../src/understand/models.ts';

const folder = process.argv[2], wanted = new Set(SOURCES.flatMap(m => Object.values(m.files).flatMap(partHashes)));
const found = readdirSync(folder).filter(f => f.endsWith('.bin')).map(f => f.slice(0, -4));
const wrong = [...wanted].filter(h => !found.includes(h) || createHash('sha256').update(readFileSync(join(folder, `${h}.bin`))).digest('hex') !== h);
const extra = found.filter(h => !wanted.has(h));
if (wrong.length || extra.length) { console.error('Missing or wrong:', wrong, 'Not expected:', extra); process.exit(1); }
console.log(`All ${wanted.size} parts are right.`);
