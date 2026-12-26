// Stops unless a folder holds every part of the models of one release, each with the right content, and no other part: node scripts/check-parts.mjs <folder> <release>
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { partHashes } from '../src/files.ts';
import { SERVED } from '../src/served.ts';

const [folder, release] = process.argv.slice(2), wanted = new Set(SERVED.filter(s => s.release === release).flatMap(m => Object.values(m.files).flatMap(partHashes)));
if (!wanted.size) throw new Error(`No model belongs to ${release}`);
const found = readdirSync(folder).filter(f => f.endsWith('.bin')).map(f => f.slice(0, -4));
const wrong = [...wanted].filter(h => !found.includes(h) || createHash('sha256').update(readFileSync(join(folder, `${h}.bin`))).digest('hex') !== h);
const extra = found.filter(h => !wanted.has(h));
if (wrong.length || extra.length) { console.error('Missing or wrong:', wrong, 'Not expected:', extra); process.exit(1); }
console.log(`All ${wanted.size} parts are right.`);
