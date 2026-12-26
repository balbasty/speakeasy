// Listens to the audio of the general practice with speech models, because isolated words from synthetic speech are often wrong.
// It measures each clip, then: the sound model of the trial says which word of a pair it hears, and Moonshine writes down the sentences.
// For “Say … again.” both listen: the sound model compares the word with the mistake that its topic is about, such as “sink” for “think”.
//   node scripts/listen-general.mjs --models <folder> --out <file.jsonl> [--kind word|again|sentence|slow|cue|way] [--only part,part]
// The folder holds onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX and onnx-community/moonshine-base-ONNX, as on Hugging Face.
// A second run goes on where the first stopped, and listens again to clips that have changed. The models are often wrong too: see docs/CONTENT.md.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { trim } from '../src/audio.ts';
import { clipsOf } from '../src/app/general/types.ts';
import { chooseBySound, logSoftmax } from '../src/ctc.ts';
import { normalise } from '../src/match.ts';

const { values: args } = parseArgs({ options: { models: { type: 'string' }, out: { type: 'string' }, kind: { type: 'string' }, only: { type: 'string' } } });
const root = resolve(import.meta.dirname, '..'), content = JSON.parse(readFileSync(join(root, 'content/general.json'), 'utf8'));
const print = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12);
const seen = new Set(existsSync(args.out) ? readFileSync(args.out, 'utf8').trim().split('\n').filter(Boolean).map((l) => { const x = JSON.parse(l); return `${x.id} ${x.print}`; }) : []);
const only = args.only?.split(',');
const clips = clipsOf(content).filter((c) => (!args.kind || args.kind === c.kind) && (!only || only.some((o) => c.id.includes(o))))
  .map((c) => ({ ...c, file: join(root, 'public/audio/general', `${c.id}.mp3`) })).filter((c) => existsSync(c.file)).map((c) => ({ ...c, print: print(c.file) })).filter((c) => !seen.has(`${c.id} ${c.print}`));

/** How the sound model may write our British symbols. The dictionary symbol is not always what it writes. */
const WAYS = {
  'iː': ['iː', 'i'], i: ['i', 'iː'], ɪ: ['ɪ', 'ᵻ'], e: ['ɛ', 'e'], æ: ['æ', 'a'], ʌ: ['ʌ', 'ɐ'], ɒ: ['ɑː', 'ɔ', 'ɑ', 'ɔː', 'ɒ'], ʊ: ['ʊ'], 'uː': ['uː', 'u'], 'ɔː': ['ɔː', 'ɔ', 'oː', 'ɔːɹ', 'oːɹ'], 'ɜː': ['ɜː', 'ɜ', 'ɚ', 'əː1'],
  'ɑː': ['ɑː', 'ɑːɹ', 'ɑ', 'a'], əʊ: ['oʊ', 'əʊ', 'o'], ɪə: ['ɪɹ', 'iə', 'ɪ ə', 'iː ə'], eə: ['ɛɹ', 'ɛ ə', 'eə', 'ɛː'], ʊə: ['ʊɹ', 'ʊ ə', 'ɔː', 'ɔːɹ'], ə: ['ə', 'ɐ', 'ᵻ', 'ɚ'], r: ['ɹ'], eɪ: ['eɪ', 'e'], ɔɪ: ['ɔɪ'],
};
/** For two sounds that are easily confused: what it writes for the first and for the second. Measured with clear British speech. */
const AW = ['ɔː', 'ɔ', 'oː', 'ɔːɹ', 'oːɹ'];
const APART = [
  ['ɪ', 'iː', ['ɪ', 'e', 'ɛ'], ['iː', 'i']], ['ʊ', 'uː', ['ʊ', 'ə', 'ɔ', 'o', 'ʌ'], ['uː', 'u', 'ʉ', 'y', 'yː']], ['æ', 'ʌ', ['æ', 'a'], ['ʌ', 'ɐ']], ['ɜː', 'ɔː', ['ɜː', 'ɜ', 'ɚ', 'əː1', 'ə', 'ɛ'], AW], ['əʊ', 'ɔː', ['oʊ', 'əʊ', 'ɐ ʊ'], [...AW, 'o']],
  ['θ', 's', ['θ', 'f'], ['s', 'z']], ['θ', 't', ['θ', 'f'], ['t', 'tʃ']], ['ð', 'd', ['ð', 'v', 'z'], ['d']], ['tʃ', 'ʃ', ['tʃ', 't ʃ', 'tɕ'], ['ʃ']], ['dʒ', 'tʃ', ['dʒ', 'd ʒ'], ['tʃ', 't ʃ', 'tɕ']],
];
const vocab = JSON.parse(readFileSync(join(args.models, 'onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json'), 'utf8'));
const spellings = (sounds, special = {}) => sounds.replaceAll('ˈ', '').split(' ').reduce((made, s) => made.flatMap((m) => (special[s] ?? WAYS[s] ?? [s]).filter((x) => x.split(' ').every((y) => y in vocab)).map((x) => (m ? `${m} ${x}` : x))), ['']);
const wordOf = (w, special) => ({ text: w, sounds: spellings(content.words[w].sounds, special) });
/** Two words, each in the spellings that tell it from the other. */
function against(a, b) {
  const [x, y] = [a, b].map((w) => content.words[w].sounds.replaceAll('ˈ', '').split(' ')), at = x.length === y.length ? x.findIndex((s, i) => s !== y[i]) : -1;
  const known = at < 0 ? null : APART.find(([p, q]) => (p === x[at] && q === y[at]) || (q === x[at] && p === y[at])), special = known && { [known[0]]: known[2], [known[1]]: known[3] };
  return [wordOf(a, special ?? {}), wordOf(b, special ?? {})];
}
const rivals = (w) => content.sounds.flatMap((t) => t.pairs.filter((p) => p.includes(w)).map((p) => p.find((x) => x !== w)));

/** The mistake that each topic is about: another sound, or a sound that is missing or added. */
const SWAP = { 'i-ee': { ɪ: 'iː', 'iː': 'ɪ' }, 'u-oo': { ʊ: 'uː' }, 'or-er': { 'ɜː': 'ɔː' }, 'a-u': { æ: 'ʌ', ʌ: 'æ' }, 'a-e': { æ: 'e' }, 'oh-aw': { əʊ: 'ɔː' }, 'th-s': { θ: 's' }, 'th-voiced': { ð: 'd' }, 'ch-sh': { tʃ: 'ʃ' } };
/** “Say … again.”, right and with that mistake, in the ways in which the sound model may write them. */
function phrasesOf(word) {
  const topic = content.sounds.find((t) => t.again?.includes(word)).id, right = content.words[word].sounds.replaceAll('ˈ', '').split(' '), swap = SWAP[topic], at = swap ? right.findIndex((s) => s in swap) : topic === 'h' ? right.indexOf('h') : right.length - 1;
  const wrong = swap ? right.with(at, swap[right[at]]) : topic === 'h' ? (at < 0 ? ['h', ...right] : right.toSpliced(at, 1)) : right.slice(0, -1);
  const known = swap && APART.find(([p, q]) => [p, q].includes(right[at]) && [p, q].includes(wrong[at])), special = known ? { [known[0]]: known[2], [known[1]]: known[3] } : { t: ['t', 'd'], d: ['d', 't'], s: ['s', 'z'] };
  // Only the sound in question gets the stricter spellings. The same sound elsewhere in the word may be written in any way.
  const whole = (all) => [all.slice(0, Math.max(at, 0)), all.slice(Math.max(at, 0), at + 1), all.slice(at + 1)].map((part, i) => (part.length ? spellings(part.join(' '), i === 1 && (known || all === right) ? special : {}) : [''])).reduce((made, next) => made.flatMap((m) => next.map((n) => [m, n].filter(Boolean).join(' '))));
  return [right, wrong].map((all, i) => ({ text: i ? 'mistake' : 'right', sounds: whole(all).flatMap((w) => ['ɐ', 'ə'].flatMap((a) => ['ɛ', 'eɪ'].map((e) => `s eɪ ${w} ${a} ɡ ${e} n`))) }));
}

/** Length, silence at both ends and loudness of a clip at 24 kHz. */
function measure(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1e8 });
  const audio = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), step = 160, level = [];
  for (let i = 0; i + step <= audio.length; i += step) level.push(Math.sqrt(audio.subarray(i, i + step).reduce((s, v) => s + v * v, 0) / step));
  const top = Math.max(...level), voiced = level.map((l) => l > top * 0.03), first = voiced.indexOf(true), last = voiced.lastIndexOf(true), loud = level.filter((l) => l > top * 0.1);
  return { audio, secs: +(audio.length / 16000).toFixed(2), before: first / 100, after: +((level.length - 1 - last) / 100).toFixed(2), db: +(20 * Math.log10(Math.sqrt(loud.reduce((s, l) => s + l * l, 0) / loud.length))).toFixed(1), peak: +audio.reduce((m, v) => Math.max(m, Math.abs(v)), 0).toFixed(2) };
}

const ort = createRequire(createRequire(join(root, 'package.json')).resolve('@huggingface/transformers'))('onnxruntime-node');
let sounds, writer;
async function framesOf(audio) {
  sounds ??= await ort.InferenceSession.create(join(args.models, 'onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx'), { intraOpNumThreads: 1, interOpNumThreads: 1, logSeverityLevel: 3 });
  const x = trim(audio) ?? audio, mean = x.reduce((s, v) => s + v, 0) / x.length, spread = Math.sqrt(x.reduce((s, v) => s + (v - mean) ** 2, 0) / x.length + 1e-7);
  const out = (await sounds.run({ [sounds.inputNames[0]]: new ort.Tensor('float32', x.map((v) => (v - mean) / spread), [1, x.length]) }))[sounds.outputNames[0]];
  return logSoftmax(out.data, out.dims[1], out.dims[2]);
}
async function hearAgain(audio, word) { const h = chooseBySound(await framesOf(audio), phrasesOf(word), vocab); return { clear: h.heard !== null, fit: +h.fit.toFixed(2), rivals: [{ rival: 'mistake', margin: +h.margin.toFixed(2) }] }; }
async function hear(audio, word) {
  const frames = await framesOf(audio), all = rivals(word).map((r) => { const h = chooseBySound(frames, against(word, r), vocab); return { rival: r, margin: +h.margin.toFixed(2) }; });
  const alone = chooseBySound(frames, [wordOf(word), wordOf(word)], vocab);
  return { heard: alone.text, fit: +alone.fit.toFixed(2), rivals: all };
}
async function write(audio) {
  if (!writer) {
    const lib = await import('@huggingface/transformers'), name = 'onnx-community/moonshine-base-ONNX';
    lib.env.localModelPath = resolve(args.models) + '/'; lib.env.allowRemoteModels = false;
    const [processor, tokenizer, model] = [await lib.AutoProcessor.from_pretrained(name), await lib.AutoTokenizer.from_pretrained(name), await lib.AutoModelForSpeechSeq2Seq.from_pretrained(name, { dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 } })];
    writer = async (x) => tokenizer.batch_decode(await model.generate({ ...await processor(x), max_new_tokens: Math.ceil(x.length / 16000 * 6.5) + 12 }), { skip_special_tokens: true })[0].trim();
  }
  return writer(trim(audio) ?? audio);
}

let odd = 0;
for (const c of clips) {
  const { audio, ...m } = measure(c.file), r = { id: c.id, print: c.print, text: c.text, ...m };
  if (c.kind === 'word') Object.assign(r, await hear(audio, c.text));
  else { r.heard = await write(audio); r.same = normalise(r.heard).join(' ') === normalise(c.text).join(' '); }
  if (c.kind === 'again') Object.assign(r, await hearAgain(audio, c.id.split('/').at(-1)));
  appendFileSync(args.out, JSON.stringify(r) + '\n');
  if (r.same === false || r.clear === false || r.rivals?.some((x) => x.margin < 0)) odd++;
}
console.log(`Listened to ${clips.length} clips. ${odd} were not heard as written.`);

// The model leans to one side for some sounds: it writes “a” for the vowels of both “cap” and “cup”. So the two words of a pair are also compared
// with each other, in the same voice: together, they must sound more like themselves than like each other.
const all = new Map(readFileSync(args.out, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((x) => [x.id, x])), margin = (v, w, r) => all.get(`words/${v}/${w}`)?.rivals?.find((x) => x.rival === r)?.margin;
let compared = 0;
const mixed = content.voices.flatMap((v) => content.sounds.flatMap((t) => t.pairs.flatMap(([a, b]) => {
  const [x, y] = [margin(v, a, b), margin(v, b, a)];
  if (x === undefined || y === undefined || [a, b].some((w) => content.words[w].without?.includes(v))) return [];
  compared++;
  return x + y > 0 ? [] : [`${v}: ${a}, ${b} (${x}, ${y})`];
})));
console.log(`Compared ${compared} pairs within a voice. ${mixed.length} not told apart in the right direction.${mixed.map((m) => `\n  ${m}`).join('')}`);
