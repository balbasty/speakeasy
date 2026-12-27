/** Prints how often the sound model is wrong, per pair and direction.   node scripts/sounds/rates.ts --rows synthetic.jsonl --checks checks.json [--by voice|change] */
import { parseArgs } from 'node:util';
import { asTries, clear, family, fitEar, percent, rows, separation, soundOf } from './stats.ts';
import type { Row } from './stats.ts';
import { tested } from './ways.ts';

const { values: a } = parseArgs({ options: { rows: { type: 'string' }, checks: { type: 'string' }, by: { type: 'string' }, from: { type: 'string' } } });
const all = rows(a.rows!, a.checks!).filter(r => !r.voice.endsWith('-fr') && !r.voice.startsWith('ff_'));
const summary = (rs: Row[]) => {
  const n = rs.length, other = rs.filter(r => r.heard !== null && r.heard !== r.said).length;
  return { n, other, neither: rs.filter(r => r.heard === null).length, text: percent(other, n) };
};
const plain = (r: Row) => r.change === 'clean' && r.set !== 'carrier' && r.speed === 1;

if (a.by) {
  const from = new Set(tested().filter(t => t.from === (a.from ?? 'trial')).map(t => t.id));
  const groups = new Map<string, Row[]>();
  for (const r of all) if (from.has(r.pair)) {
    if (a.by === 'voice' && !plain(r)) continue;
    const key = a.by === 'voice' ? `${family(r.voice)} ${r.voice}` : r.change !== 'clean' ? r.change : r.set === 'carrier' ? 'in “Say … again”' : `speed ${r.speed}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  console.log('| Group | Words | Taken for the other word | Neither |\n|---|---|---|---|');
  for (const [k, rs] of [...groups].sort(([x], [y]) => (x < y ? -1 : 1))) { const s = summary(rs); console.log(`| ${k} | ${s.n} | ${s.text} | ${percent(s.neither, s.n)} |`); }
} else {
  // The limit between “right” and “other” is fair for both words once it is put where the sound's own measurements put it.
  const tries = asTries(all), ears = new Map([...new Set(tries.map(t => t.sound))].map(id => { const x = tries.filter(t => t.sound === id && t.clear); return [id, fitEar(x.filter(t => !t.wrong).map(t => t.margin), x.filter(t => t.wrong).map(t => t.margin))]; }));
  console.log('| Pair | Today: 1st taken for 2nd | 2nd for 1st | Better symbols and limit: 1st for 2nd | 2nd for 1st | Fits neither | Separation | n |\n|---|---|---|---|---|---|---|---|');
  for (const t of tested()) {
    if (a.from && t.from !== a.from) continue;
    const mine = all.filter(r => r.pair === t.id && r.set !== 'carrier'), x = [0, 1].map(i => mine.filter(r => r.said === i));
    if (!x[0]!.length || !x[1]!.length) continue;
    const ear = ears.get(soundOf(t.id, 0) ?? ''), back = ears.get(soundOf(t.id, 1) ?? '');
    const limit = ear ? ear.shift / ear.slope : back ? -back.shift / back.slope : 0;
    const today = x.map((rs, i) => (t.today ? percent(rs.filter(r => r.today === 1 - i).length, rs.length) : '')), fair = x.map((rs, i) => { const c = rs.filter(clear); return percent(c.filter(r => (i ? -r.margin > limit : r.margin < limit)).length, c.length); });
    console.log(`| ${t.id} | ${[...today, ...fair].join(' | ')} | ${Math.round((100 * mine.filter(r => !clear(r)).length) / mine.length)}% | ${separation(x[0]!.filter(clear).map(r => r.margin), x[1]!.filter(clear).map(r => -r.margin)).toFixed(2)} | ${x[0]!.length}+${x[1]!.length} |`);
  }
  console.log('\n| Sound | shift | slope |\n|---|---|---|');
  for (const [id, e] of ears) console.log(`| ${id} | ${e.shift} | ${e.slope} |`);
}
