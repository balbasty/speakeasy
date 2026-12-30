// Listens to the examiner's lines of an exam: measures each clip, and a speech model writes down what it hears.
//   node scripts/listen-exam.mjs --exam gese-5 --models <folder> --out <file.jsonl> [--model onnx-community/moonshine-base-ONNX] [--person callum] [--only id,id]
// Of the listening with marked answers it also notes in `unheard` which answers, and which words that prove one, the model did not hear: a voice that says these badly makes a question unfair.
// The folder holds the model as on Hugging Face. A second run goes on where the first stopped, and listens again to clips that have changed.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { linesOf } from '../src/app/lib/types.ts';
import { ownFile } from './audio-lines.ts';
import { heardWords, unheard } from './check-heard.ts';
import { unheardIn } from './check-items.ts';
import { ears } from './ears.mjs';

const { values: args } = parseArgs({ options: { exam: { type: 'string' }, models: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'onnx-community/moonshine-base-ONNX' }, only: { type: 'string' }, person: { type: 'string' } } });
const root = resolve(import.meta.dirname, '..'), manifest = JSON.parse(readFileSync(join(root, args.person ? ownFile(args.exam, args.person) : `scripts/audio-${args.exam}.json`), 'utf8')), folder = join(root, 'public/audio', args.person ? `people/${args.person}` : '', args.exam), only = args.only?.split(',');
const done = new Set(existsSync(args.out) ? readFileSync(args.out, 'utf8').trim().split('\n').filter(Boolean).map((l) => { const x = JSON.parse(l); return `${x.id} ${x.print}`; }) : []);
const exam = JSON.parse(readFileSync(join(root, `content/${args.exam}.json`), 'utf8'));
const clips = linesOf(exam).filter((l) => !manifest.beeps?.[l.id]).map((l) => ({ ...l, file: join(folder, `${l.id}.mp3`) }))
  .filter((c) => (!only || only.includes(c.id)) && existsSync(c.file)).map((c) => ({ ...c, print: createHash('sha256').update(readFileSync(c.file)).digest('hex').slice(0, 12) })).filter((c) => !done.has(`${c.id} ${c.print}`));

const listen = await ears(args.models, args.model);
let odd = 0, lost = 0;
for (const c of clips) {
  const { heard, secs, before, after, pause } = await listen(c.file);
  const same = heardWords(heard) === heardWords(manifest.spoken?.[c.id] ?? c.text), missing = exam.bank ? unheardIn(exam.bank.find((i) => i.recording?.id === c.id), heard) : unheard(exam, c.id, heard);
  if (!same) odd++;
  if (missing.length) { lost++; console.log(`${c.id}: the model did not hear ${missing.map((x) => `“${x}”`).join(', ')}`); }
  appendFileSync(args.out, JSON.stringify({ id: c.id, print: c.print, text: c.text, heard, same, ...(c.turns && { unheard: missing }), secs: +secs.toFixed(2), wordsPerSecond: +(c.text.split(' ').length / secs).toFixed(2), before, after, pause }) + '\n');
}
console.log(`Listened to ${clips.length} clips. ${odd} were not heard as written.${lost ? ` In ${lost}, an answer or its proof was not heard.` : ''}`);
