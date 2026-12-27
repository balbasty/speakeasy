/** Finds the words that Moonshine tends to mishear in clear speech.
 *    node scripts/sounds/transcribe.ts --list lines.json --models FOLDER --size tiny|base [--ort FOLDER]      lines.json: [{ "file": "a.wav", "text": "…" }], 16 kHz
 *  Prints one JSON line per file, then the totals to the error output. */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { trim } from '../../src/audio.ts';
import { normalise } from '../../src/match.ts';
import { readWav } from './sound.ts';

const { values: a } = parseArgs({ options: { list: { type: 'string' }, models: { type: 'string' }, size: { type: 'string', default: 'tiny' }, ort: { type: 'string', default: '.' } } });
interface Library { env: { allowRemoteModels: boolean; localModelPath: string }; AutoProcessor: Loader; AutoTokenizer: Loader; AutoModelForSpeechSeq2Seq: Loader }
interface Loader { from_pretrained(name: string, options?: object): Promise<((x: unknown) => Promise<object>) & { generate(x: object): Promise<unknown>; batch_decode(x: unknown, o: object): string[] }> }
const lib = await import(pathToFileURL(join(resolve(a.ort), 'node_modules/@huggingface/transformers/dist/transformers.node.mjs')).href) as Library;
lib.env.allowRemoteModels = false;
lib.env.localModelPath = resolve(a.models!) + '/';
const name = `onnx-community/moonshine-${a.size}-ONNX`;
const [processor, tokenizer, network] = await Promise.all([lib.AutoProcessor.from_pretrained(name), lib.AutoTokenizer.from_pretrained(name), lib.AutoModelForSpeechSeq2Seq.from_pretrained(name, { dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 } })]);

/** Which words of the text are missing, and what was written in their place. */
function compare(said: string[], heard: string[]) {
  const cost = Array.from({ length: said.length + 1 }, (_, i) => Array.from({ length: heard.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= said.length; i++) for (let j = 1; j <= heard.length; j++) cost[i]![j] = Math.min(cost[i - 1]![j - 1]! + (said[i - 1] === heard[j - 1] ? 0 : 1), cost[i - 1]![j]! + 1, cost[i]![j - 1]! + 1);
  const wrong: [string, string][] = [];
  for (let i = said.length, j = heard.length; i || j;) {
    const same = i && j && said[i - 1] === heard[j - 1];
    if (i && j && cost[i]![j] === cost[i - 1]![j - 1]! + (same ? 0 : 1)) { if (!same) wrong.push([said[i - 1]!, heard[j - 1]!]); i--; j--; }
    else if (i && cost[i]![j] === cost[i - 1]![j]! + 1) wrong.push([said[--i]!, '']);
    else wrong.push(['', heard[--j]!]);
  }
  return { errors: cost[said.length]![heard.length]!, wrong: wrong.reverse() };
}

let words = 0, errors = 0;
for (const { file, text } of JSON.parse(readFileSync(a.list!, 'utf8')) as { file: string; text: string }[]) {
  const audio = trim(readWav(readFileSync(file)));
  if (!audio) continue;
  const output = await network.generate({ ...await processor(audio), max_new_tokens: Math.ceil(audio.length / 16000 * 6.5) + 12 });
  const heard = tokenizer.batch_decode(output, { skip_special_tokens: true })[0]!.trim();
  const r = compare(normalise(text), normalise(heard));
  words += normalise(text).length; errors += r.errors;
  console.log(JSON.stringify({ file, text, heard, wrong: r.wrong }));
}
console.error(`${a.size}: ${words} words, ${(100 * errors / words).toFixed(1)}% wrong`);
