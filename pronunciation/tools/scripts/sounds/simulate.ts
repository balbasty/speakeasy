/** Tries the rule of src/sounds/difficulty.ts on invented learners whose tries are real measurements.
 *    node scripts/sounds/simulate.ts --rows synthetic.jsonl --checks checks.json [--real real.jsonl] [--phrase]
 *  An invented learner has one voice, says a share of the words with the other sound, and is judged with numbers measured on the other kind of synthetic voice only. */
import { parseArgs } from 'node:util';
import { advice, RULE } from '../../src/sounds/difficulty.ts';
import type { Ear, Try } from '../../src/sounds/difficulty.ts';
import words from '../../src/sounds/words.json' with { type: 'json' };
import { asTries, clear, fair, family, fitEar, lines, REAL_NAMES, rows } from './stats.ts';
import type { Real } from './stats.ts';
import { random } from './sound.ts';

const { values: a } = parseArgs({ options: { rows: { type: 'string' }, checks: { type: 'string' }, real: { type: 'string' }, learners: { type: 'string', default: '200' }, all: { type: 'boolean', default: false }, rule: { type: 'string', default: '{}' }, phrase: { type: 'boolean', default: false } } });
Object.assign(RULE, JSON.parse(a.rule)); // to compare other settings
const LEARNERS = Number(a.learners), LENGTH = 30, AT = [5, 10, 20, 30];
const said = asTries(rows(a.rows!, a.checks!).filter(r => !/^ff_|-fr$/.test(r.voice)), a.phrase);
const checked = new Map((words.sounds as { id: string; alone: Ear | null; phrase: Ear | null }[]).flatMap(s => { const ear = a.phrase ? s.phrase : s.alone; return ear ? [[s.id, ear] as const] : []; }));
const pick = <T>(xs: T[], r: () => number) => xs[Math.floor(r() * xs.length)]!;
const group = <T>(xs: T[], key: (x: T) => string) => { const m = new Map<string, T[]>(); for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]); return m; };

const runs: { sound: string; rate: number; first: number; shown: boolean[]; unsure: number }[] = [];
for (const [sound, all] of group(said, s => s.sound)) {
  if (!a.all && !checked.has(sound)) continue;
  for (const [voice, mine] of group(all, s => s.voice)) {
    const others = all.filter(s => family(s.voice).split(' ')[0] !== family(voice).split(' ')[0] && s.clear);
    const ear: Ear = fair(fitEar(others.filter(s => !s.wrong).map(s => s.margin), others.filter(s => s.wrong).map(s => s.margin)));
    const byWord = [...group(mine, s => s.word).values()].filter(w => w.some(s => s.wrong) && w.some(s => !s.wrong));
    if (byWord.length < 3 || !others.length) continue;
    for (const rate of [0, 0.1, 0.3, 0.5, 0.8, 1]) for (let l = 0; l < LEARNERS / 10; l++) {
      const r = random(`${sound}${voice}${rate}${l}`), tries: Try[] = [], shown: boolean[] = [];
      let first = Infinity, unsure = 0;
      for (let n = 1; n <= LENGTH; n++) {
        const w = pick(byWord, r), wrong = r() < rate, s = pick(w.filter(x => x.wrong === wrong), r);
        tries.push({ word: s.word, margin: s.margin, clear: s.clear });
        const now = advice(ear, tries);
        shown.push(now === 'practise'); unsure += now === 'unsure' ? 1 : 0;
        if (now === 'practise') first = Math.min(first, n);
      }
      runs.push({ sound, rate, first, shown, unsure });
    }
  }
}
const pc = (k: number, n: number) => (n ? `${Math.round((100 * k) / n)}%` : '–');
const show = (title: string, rs: typeof runs) => {
  for (const rate of [0, 0.1, 0.3, 0.5, 0.8, 1]) {
    const x = rs.filter(r => r.rate === rate); if (!x.length) continue;
    const firsts = x.map(r => r.first).sort((p, q) => p - q), half = firsts[Math.floor(x.length / 2)]!;
    console.log(`| ${title} | ${100 * rate}% | ${AT.map(n => pc(x.filter(r => r.first <= n).length, x.length)).join(' | ')} | ${Number.isFinite(half) ? half : 'over 30'} | ${pc(x.reduce((s, r) => s + r.unsure, 0), x.length * LENGTH)} |`);
  }
};
console.log(`| Sound | Goes wrong | Said “may need practice” by try ${AT.join(' | by ')} | Half of them told by try | “Not sure” shown |\n|---|---|${AT.map(() => '---|').join('')}---|---|`);
show('all', runs);
for (const [s, rs] of group(runs, r => r.sound)) show(s, rs);

if (a.real) { // people who say the words right, recorded for a dictionary: how often would the rule be unfair to them?
  console.log('\n| Real speakers, same sound, words in random order | People | Told by try 5 | by 10 | by 20 |\n|---|---|---|---|---|');
  const real = lines<Real>(a.real).filter(r => r.source !== 'so762').map(r => ({ ...r, id: REAL_NAMES[`${r.sound}>${r.other}`] })).filter(r => r.id && (a.all || checked.has(r.id)));
  for (const [key, rs] of group(real, r => `${r.source}: ${r.id}`)) {
    const all = said.filter(s => s.sound === rs[0]!.id && s.clear), ear = checked.get(rs[0]!.id!) ?? fair(fitEar(all.filter(s => !s.wrong).map(s => s.margin), all.filter(s => s.wrong).map(s => s.margin)));
    const people = [...group(rs, r => r.speaker).values()].filter(p => p.length >= 5), hits = [0, 0, 0];
    for (const p of people) for (let l = 0; l < 50; l++) {
      const r = random(`${key}${p[0]!.speaker}${l}`), order = p.map(x => [r(), x] as const).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      let first = Infinity;
      for (let n = 1; n <= Math.min(20, order.length) && first === Infinity; n++) if (advice(ear, order.slice(0, n).map(x => ({ word: x.text + x.at, margin: x.margin, clear: clear(x) }))) === 'practise') first = n;
      [5, 10, 20].forEach((n, i) => { if (first <= n) hits[i]!++; });
    }
    if (people.length) console.log(`| ${key} | ${people.length} | ${hits.map(h => pc(h, people.length * 50)).join(' | ')} |`);
  }
}
