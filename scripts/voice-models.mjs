// Gets the models that make the examiner's sounds and listen to them: node scripts/voice-models.mjs <folder>
// scripts/voices/models.json fixes the revision, the size and the SHA-256 of each file. A file that is already there and right is kept. The folder is then
// what make-audio.mjs and make-voice.mjs take as --models, and <folder>/piper as --piper-voices.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { download } from './download.ts';

const [folder] = process.argv.slice(2); if (!folder) throw new Error('Say where the models go: node scripts/voice-models.mjs <folder>');
const hub = { name: 'Hugging Face', waits: [3, 10, 20, 40], patience: 300 }, until = Date.now() + 15 * 60_000;
for (const { repo, revision, files } of JSON.parse(readFileSync(new URL('./voices/models.json', import.meta.url), 'utf8'))) for (const [name, [size, sha256]] of Object.entries(files)) {
  const to = repo === 'rhasspy/piper-voices' ? join(folder, 'piper', basename(name)) : join(folder, repo, name), ok = (b) => b.length === size && createHash('sha256').update(b).digest('hex') === sha256;
  if (existsSync(to) && ok(readFileSync(to))) continue;
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, await download(hub, `https://huggingface.co/${repo}/resolve/${revision}/${name}`, { ok, until, log: console.log }));
  console.log(`${repo}: ${name}, ${(size / 1e6).toFixed(1)} MB`);
}
console.log('All models are there.');
process.exit(0);
