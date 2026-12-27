/** Shows how the margin moves over the steps that morph.py made.   node scripts/sounds/between.ts --lp FOLDER --vocab vocab.json */
import { readFileSync, readdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chooseBySound } from '../../src/ctc.ts';
import { kept } from './kept.ts';
import { tested } from './ways.ts';

const { values: a } = parseArgs({ options: { lp: { type: 'string' }, vocab: { type: 'string' } } });
const vocab = JSON.parse(readFileSync(a.vocab!, 'utf8')) as Record<string, number>;
const list = tested();
for (const voice of readdirSync(a.lp!)) for (const pair of readdirSync(`${a.lp}/${voice}`)) {
  const words = list.find(t => t.id === pair)!.words, steps = readdirSync(`${a.lp}/${voice}/${pair}`).sort();
  console.log(`| ${voice} | ${pair} | ${steps.map(f => { const r = chooseBySound(kept(`${a.lp}/${voice}/${pair}/${f}`, Object.keys(vocab).length), words, vocab); return `${r.margin.toFixed(1)}${r.heard === null ? '?' : ''}`; }).join(' | ')} |`);
}
