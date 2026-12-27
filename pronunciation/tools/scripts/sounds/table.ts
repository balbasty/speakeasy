/** Writes the measured numbers into src/sounds/words.json: shift and slope per sound, for words alone and inside a phrase, and which words are for listening only.
 *    node scripts/sounds/table.ts --rows synthetic.jsonl --checks checks.json --real wiktionary.jsonl [--write] [--quiet alone:u-cup,phrase:ng-thing] */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { Ear } from '../../src/sounds/difficulty.ts';
import { asTries, clear, fair, fitEar, lines, REAL_NAMES, rows, separation } from './stats.ts';
import type { Real } from './stats.ts';
import { wordFile } from './ways.ts';

const { values: a } = parseArgs({ options: { rows: { type: 'string' }, checks: { type: 'string' }, real: { type: 'string' }, write: { type: 'boolean', default: false }, /** Sounds that failed in simulate.ts. */ quiet: { type: 'string', default: '' } } });
const real = lines<Real>(a.real!).filter(clear), good = rows(a.rows!, a.checks!).filter(r => !/^ff_|-fr$/.test(r.voice)), quiet = new Set(a.quiet.split(','));
/** Real words said right, and, where the pair of sounds works both ways, real words with the other sound. */
const realOf = (id: string) => ({
  right: real.filter(r => REAL_NAMES[`${r.sound}>${r.other}`] === id).map(r => r.margin),
  wrong: real.filter(r => REAL_NAMES[`${r.other}>${r.sound}`] === id).map(r => -r.margin),
});
/** Repeats the few real words, so that they count as much as the many synthetic ones. */
const even = (synthetic: number[], recorded: number[]) => (recorded.length < 15 ? synthetic : [...synthetic, ...Array.from({ length: Math.max(1, Math.round(synthetic.length / recorded.length)) }, () => recorded).flat()]);

type Entry = ReturnType<typeof wordFile>['sounds'][number] & { alone?: Ear | null; phrase?: Ear | null; listen?: string[] };
const file = wordFile(), entries = file.sounds as Entry[];
for (const mode of ['alone', 'phrase'] as const) {
  const said = asTries(good, mode === 'phrase').filter(s => s.clear);
  console.log(`\n| Sound, ${mode} | Separation | Real British words | Limit | Right taken for other | Other taken for right | Real words | Unreliable words |\n|---|---|---|---|---|---|---|---|`);
  for (const id of new Set([...entries.map(s => s.id), ...said.map(s => s.sound)])) {
    const mine = said.filter(s => s.sound === id), right = mine.filter(s => !s.wrong).map(s => s.margin), wrong = mine.filter(s => s.wrong).map(s => s.margin), r = realOf(id);
    if (!right.length || !wrong.length) continue;
    const ear = fair(mode === 'alone' ? fitEar(even(right, r.right), even(wrong, r.wrong)) : fitEar(right, wrong)), limit = ear.shift / ear.slope;
    const share = (xs: number[], below: boolean) => (xs.length ? `${Math.round((100 * xs.filter(m => (below ? m < limit : m > limit)).length) / xs.length)}%` : '–');
    const entry = entries.find(s => s.id === id), listen = Object.keys(entry?.words ?? {}).filter(w => {
      const x = mine.filter(s => s.word === `${w}~${id}/0`), bad = (rs: typeof x, f: (m: number) => boolean) => rs.filter(s => f(s.margin)).length / (rs.length || 1);
      return x.length && (bad(x.filter(s => !s.wrong), m => m < limit) > 0.2 || bad(x.filter(s => s.wrong), m => m > limit) > 0.4);
    });
    console.log(`| ${id} | ${separation(right, wrong).toFixed(2)} | ${mode === 'phrase' ? '' : r.right.length && r.wrong.length ? separation(r.right, r.wrong).toFixed(2) : '–'} | ${limit.toFixed(1)} | ${share(right, true)} of ${right.length} | ${share(wrong, false)} of ${wrong.length} | ${mode === 'phrase' ? '' : `${share(r.right, true)} / ${share(r.wrong, false)}`} | ${listen.join(', ')} |`);
    if (entry) { entry[mode] = quiet.has(`${mode}:${id}`) ? null : ear; if (mode === 'phrase') entry.listen = entry.phrase ? listen : []; }
  }
}
if (a.write) {
  const { pairs, ...lists } = file, list = (xs: unknown[]) => xs.map(x => `    ${JSON.stringify(x)}`).join(',\n');
  writeFileSync(new URL('../../src/sounds/words.json', import.meta.url), `{\n  ${Object.entries(lists).map(([k, v]) => `"${k}": [\n${list(v)}\n  ]`).join(',\n  ')},\n  "pairs": ${JSON.stringify(pairs)}\n}\n`);
}
