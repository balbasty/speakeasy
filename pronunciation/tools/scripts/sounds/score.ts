/** Compares the kept answers of the sound model with the words, using the app's own scoring code. Prints one JSON line per test.
 *    node scripts/sounds/score.ts --lp FOLDER --vocab vocab.json      synthetic words: FOLDER/<set or change>/<voice>/<speed>/<word>.lp
 *    node scripts/sounds/score.ts --lp FOLDER --vocab vocab.json --real tests.json        real recordings, prepared by real.py */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { chooseBySound, ctcDecode, ctcScore } from '../../src/ctc.ts';
import type { Frames } from '../../src/ctc.ts';
import { apart } from '../../src/sounds/notation.ts';
import { kept } from './kept.ts';
import { tested } from './ways.ts';

const { values: a } = parseArgs({ options: { lp: { type: 'string' }, vocab: { type: 'string' }, real: { type: 'string' }, phrase: { type: 'boolean', default: false } } });
if (!a.lp || !a.vocab) throw new Error('Give --lp and --vocab');
const vocab = JSON.parse(readFileSync(a.vocab, 'utf8')) as Record<string, number>;
const symbols = Object.fromEntries(Object.entries(vocab).map(([s, i]) => [i, s]));
const SIZE = Object.keys(vocab).length;

const frames = (file: string) => kept(file, SIZE);
const CHANGED = new Set(['echo', 'noise', 'phone']); // folders made with listen.ts --change
const round = (x: number) => Math.round(x * 100) / 100;

if (a.real) {
  interface Test { file: string; source: string; speaker: string; text: string; sound: string; other: string; at: number; right: string[][]; wrong: string[][]; accuracy?: number; said?: string }
  let last = '', f: Frames | undefined, free = 0, heard = '';
  for (const t of JSON.parse(readFileSync(a.real, 'utf8')) as Test[]) {
    const file = join(a.lp, t.file.replace(/\.wav$/, '.lp'));
    if (file !== last) {
      last = file; f = existsSync(file) ? frames(file) : undefined;
      if (f) { const d = ctcDecode(f, 0); free = ctcScore(f, d, 0); heard = d.map(i => symbols[i]).join(' '); }
    }
    if (!f) continue;
    const best = (ways: string[][]) => Math.max(...ways.map(w => ctcScore(f!, w.map(s => vocab[s]!), 0)));
    // the same symbols as for the synthetic words; the rest of the recording is written as espeak-ng writes it
    const rp = (s: string) => ({ ɛ: 'e', oʊ: 'əʊ' })[s] ?? s, [a1, b1] = apart(rp(t.sound), rp(t.other));
    const put = (ways: string[]) => ways.map(w => t.right[0]!.flatMap((s, i) => (i !== t.at ? [s] : t.sound ? w.split(' ').filter(Boolean) : [...w.split(' ').filter(Boolean), s])));
    const right = best(put(a1)), wrong = best(put(b1));
    console.log(JSON.stringify({ file: t.file, source: t.source, speaker: t.speaker, text: t.text, sound: t.sound, other: t.other, at: t.at, length: t.right[0]!.length, margin: round(right - wrong), fit: round((Math.max(right, wrong) - free) / t.right[0]!.length), ...(t.accuracy !== undefined && { accuracy: t.accuracy }), ...(t.said !== undefined && { said: t.said }), ...(t.right[0]!.length < 9 && { heard }) }));
  }
} else {
  const list = tested();
  const CARRIER = (s: string) => ['ɐ', 'ə'].flatMap(x => [`s eɪ ${s} ${x} ɡ ɛ n`, `s eɪ ${s} ${x} ɡ eɪ n`]);
  for (const file of readdirSync(a.lp, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.lp')).sort()) {
    const parts = file.split(sep), word = parts.at(-1)!.slice(0, -3), [set, voice, speed] = parts.slice(-4, -1) as [string, string, string];
    const uses = list.flatMap(p => p.words.flatMap((w, i) => (w.text === word ? [{ p, i }] : [])));
    if (!uses.length) continue;
    const f = frames(join(a.lp, file));
    for (const { p, i } of uses) {
      const phrase = /^(carrier|lists)$/.test(set) || a.phrase;
      const words = phrase ? p.words.map(w => ({ ...w, sounds: w.sounds.flatMap(CARRIER) })) as typeof p.words : p.words;
      const r = chooseBySound(f, words, vocab), old = p.today && !phrase && chooseBySound(f, p.today, vocab);
      console.log(JSON.stringify({ pair: p.id, said: i, change: CHANGED.has(set) ? set : 'clean', set: CHANGED.has(set) ? (phrase ? 'carrier' : 'alone') : set, voice, speed: Number(speed), heard: r.heard, margin: round(i ? -r.margin : r.margin), fit: round(r.fit), text: r.text, ...(old && { today: old.heard, todayMargin: round(i ? -old.margin : old.margin) }) }));
    }
  }
}
