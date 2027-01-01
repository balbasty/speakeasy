import { describe, expect, it } from 'vitest';
import { checkItems } from '../scripts/check-items.ts';
import { partlyFrom, skillsFrom, skillsIn } from '../scripts/skills.ts';
import { FORMS, placeOf } from '../src/app/items/forms.ts';
import { KINDS, kindsIn, skillsOfBank, touchedIn } from '../src/app/items/kinds.ts';
import { isHere, notHere } from '../src/app/lib/skills.ts';
import { PLAYED, isPlayed, gapsMark, markOf, minusOf, pairsOf, sumIn, type Answers, type Played } from '../src/app/items/mark.ts';
import { answer, begin, check, checkedIn, next, poolOf, practiceOfRun, roundOf, stepOf, usesIn, type Going } from '../src/app/items/run.ts';
import { KIND_IDS, MIXED, READ_KINDS, type Item, type ItemOf } from '../src/app/items/types.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { addPractice, newState, parseState, type Practice } from '../src/app/lib/state.ts';
import { PHASES } from '../src/app/lib/types.ts';
import { EXAMPLES, banked } from './fixture/bank.ts';
import { FAKE } from './fixture/content.ts';

const P = 'pte-academic', F = FORMS[P]!, E = (bank: readonly Item[]) => ({ id: P, bank }), of = <K extends Played['kind']>(kind: K) => structuredClone(EXAMPLES.find(i => i.kind === kind)) as ItemOf<K>;
const bits = (s: string) => [...s].map(c => c === '1'), none = () => 0;

describe('what an item earns', () => {
  it('is one point for each gap with its word', () => {
    expect(gapsMark(['produce', 'need', 'nothing'], ['need', 'produce', 'nothing'])).toEqual({ points: 1, of: 3, right: 1, wrong: 2 });
    expect(markOf(of('gap-list'), { 'gl-001.1': 'regarded', 'gl-001.2': 'low' })).toMatchObject({ points: 1, of: 3 }); expect(markOf(of('gap-bank'), { 'gb-001.3': 'nothing', 'gb-001.1': 'need' })).toMatchObject({ points: 1, of: 3 });
  });
  it.each<[number[], number, boolean[]]>([[[0, 1, 2, 3, 4], 4, bits('1111')], [[1, 2, 3, 4, 0], 3, bits('1110')], [[2, 3, 0, 1, 4], 2, bits('1010')], [[4, 3, 2, 1, 0], 0, bits('0000')]])('is one point for each pair in %j', (shown, points, pairs) => { expect(pairsOf(shown)).toEqual({ points, of: 4, right: points, wrong: 4 - points, pairs }); });
  it('is nothing for a text that was left as it stood', () => { expect(markOf(of('order'), {})).toMatchObject({ points: 0, of: 3 }); expect(markOf(of('order'), { 'or-001': '0123' })).toMatchObject({ points: 3, of: 3 }); });
  it.each([['110100', '2 right, 1 wrong: 1 of 3', 1], ['111111', '3 right, 3 wrong: 0 of 3', 0], ['100110', '1 right, 2 wrong: 0 of 3', 0], ['000000', '0 of 3', 0], ['111000', '3 of 3', 3]])('loses a point for each wrong choice: %s', (chosen, says, points) => { const m = minusOf(bits(chosen), bits('111000')); expect(m.points).toBe(points); expect(sumIn(m, true)).toBe(says); });
  it('never goes below none, whatever is chosen', () => { for (let c = 0; c < 64; c++) for (let r = 1; r < 64; r++) { const row = (n: number) => Array.from({ length: 6 }, (_, i) => !!(n >> i & 1)), m = minusOf(row(c), row(r)); expect(m.points).toBeGreaterThanOrEqual(0); expect(m.points).toBeLessThanOrEqual(m.of); } });
  it('is one or none for one answer', () => { expect(markOf(of('one-right'), { 'on-001': 'B' })).toEqual({ points: 1, of: 1, right: 1, wrong: 0 }); for (const a of ['A', '']) expect(markOf(of('one-right'), { 'on-001': a })).toMatchObject({ points: 0, of: 1 }); expect(markOf(of('all-right'), { 'ar-001': 'AC' })).toMatchObject({ points: 2, of: 2 }); });
});

/** Plays a round to its end. `right`: whether an item is answered well. */
function play(g: Going, right: (i: Played, again: boolean) => boolean, stop = Infinity): Going {
  for (let now = 0, n = 0, s = stepOf(g); s && n < stop; n++, s = stepOf(g)) {
    const { item: i, again } = s, good: Answers = i.kind === 'order' ? { [i.id]: i.parts.map((_, k) => k).join('') } : i.kind === 'spot' ? { [i.id]: i.wrong.map(w => w.at).join() } : i.kind === 'dictation' ? { [i.id]: i.text } : 'gaps' in i ? Object.fromEntries(i.gaps.map((x, k) => [`${i.id}.${k + 1}`, x.answer])) : { [i.id]: i.options.flatMap((o, k) => (o.correct ? ['ABCDEFG'[k]!] : [])).join('') };
    g = check(right(i, !!again) ? answer(g, good) : g, now += 20_000); if (n < stop - 1) g = next(g, now);
  }
  return g;
}
describe('a round', () => {
  const { bank } = banked();
  it('takes the items used least, and none of them twice', () => {
    const seen = new Set(bank.filter(i => i.kind === 'order').slice(0, 7).map(i => i.id)), r = roundOf(E(bank), 'order', 3, id => (seen.has(id) ? 2 : 0)); expect(r.phase).toBe('order'); expect(r.steps.every(s => s.item.kind === 'order' && !seen.has(s.item.id))).toBe(true);
    for (const of of [...PLAYED, 'all', 'sound', 'no-sound'] as const) for (const n of [3, 5, 10]) { const ids = roundOf(E(bank), of, n, none).steps.map(s => s.item.id); expect(ids).toHaveLength(n); expect(new Set(ids).size).toBe(n); }
    expect(roundOf(E(bank), 'all', 99, none).steps).toHaveLength(10); expect(roundOf(E(bank), 'order', 1, none).steps).toHaveLength(3);
  });
  it('goes through a mix in the order of the test', () => { const r = roundOf(E(bank), 'all', 10, none), at = r.steps.map(s => PLAYED.indexOf(s.item.kind)); expect(r.phase).toBe(MIXED); expect(at).toEqual([...at].sort((a, b) => a - b)); });
  it('offers only kinds with enough items', () => { const few = bank.filter(i => i.kind !== 'gap-bank' || i.id === 'gb-001'); expect(poolOf(E(few), 'gap-bank')).toEqual([]); expect(poolOf(E(few), 'all').some(i => i.kind === 'gap-bank')).toBe(false); expect(poolOf(E(bank), 'no-sound').map(i => i.kind)).toEqual(bank.flatMap(i => (READ_KINDS.some(k => k === i.kind) ? [i.kind] : []))); expect(new Set(poolOf(E(bank), 'sound').map(i => i.kind))).toEqual(new Set(['hear-all', 'hear-gaps', 'hear-summary', 'hear-one', 'hear-end', 'spot', 'dictation'])); /* and nothing to write in any mix */ expect(poolOf(E(bank), 'no-speaking')).toEqual(bank.filter(isPlayed)); expect(poolOf(E(bank), 'essay')).toEqual([]); expect(begin(roundOf(E([]), 'all', 5, none), 0).stage).toBe('end'); });
  it('goes only forwards, and brings a mistake back once, which does not count', () => {
    const run = roundOf(E(bank), 'one-right', 3, none), bad = run.steps[1]!.item, g = begin(run, 0); expect(next(g, 1)).toBe(g);
    let x = play(g, i => i !== bad, 3); expect(x.run.steps).toHaveLength(4); x = next(x, 0); expect(stepOf(x)).toEqual({ item: bad, again: true }); expect(x.answers[bad.id]).toBeUndefined();
    x = play(x, () => false); expect(x.stage).toBe('end'); expect(x.run.steps).toHaveLength(4); expect(practiceOfRun(x)!.score).toEqual([2, 3]); expect(practiceOfRun(play(x, () => true))!.score).toEqual([2, 3]); expect(checkedIn(x)).toHaveLength(3);
    const marked = check(answer(begin(run, 0), { [run.steps[0]!.item.id]: 'A' }), 5); expect(answer(marked, { [run.steps[0]!.item.id]: 'B' })).toBe(marked); expect(check(marked, 9)).toBe(marked);
  });
  it('is stored from the third item on, and each time with more seconds', () => {
    const g = begin(roundOf(E(bank), 'all', 5, none), 0), at = [1, 2, 3, 4, 5].map(n => play(g, () => true, n)); expect(at.slice(0, 2).map(x => practiceOfRun(x))).toEqual([null, null]);
    const three = practiceOfRun(at[2]!, null, 7)!, four = practiceOfRun(at[3]!, three, 99)!; expect([three.about.length, four.about.length]).toEqual([3, 4]); expect([four.id, four.at]).toEqual([three.id, 7]); expect(practiceOfRun(at[2]!, four)!.secs).toBeGreaterThan(four.secs);
  });
});

/** The limits of today, written out: a copy of the app from today must still read what a later one stores. */
const LIMITS = (p: Practice) => /^[a-z][a-z0-9-]{0,23}$/.test(p.phase) && p.about.length <= 40 && p.about.every(id => /^[a-z0-9][a-z0-9._-]{0,80}$/.test(id)) && p.secs <= 4 * 3600 && (!p.score || (p.score[1] >= 1 && p.score[1] <= 200 && p.score[0] <= p.score[1])) && Object.keys(p).every(k => ['id', 'at', 'phase', 'about', 'secs', 'turns', 'ticked', 'missed', 'markedAt', 'score'].includes(k));
describe('what is stored', () => {
  const { bank } = banked();
  it('is a practice as every version of today knows it', () => {
    for (const of of [...PLAYED, 'all'] as const) for (const good of [true, false]) for (let n = 3; n <= 10; n++) for (const stop of [3, 99]) {
      const p = practiceOfRun(play(begin(roundOf(E(bank), of, n, none), 0), () => good, stop), null, 1_800_000_000_000)!, s = addPractice({ ...newState(1), exam: P, examAt: 1 }, P, p); expect(LIMITS(p), JSON.stringify(p)).toBe(true); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(s.exams[P]!.practices).toEqual([p]);
    }
    const long = practiceOfRun({ ...play(begin(roundOf(E(bank), 'all', 3, none), 0), () => true), ms: Object.fromEntries(bank.map(i => [i.id, 9e9])) })!; expect(long.secs).toBe(4 * 3600);
  });
  it('says how often an item was used, and passes over what it does not know', () => { const p = (phase: string, ...about: string[]): Practice => ({ id: phase, at: 1, phase, about, secs: 1, turns: 0, ticked: [], missed: [], markedAt: 0 }), uses = usesIn([p('order', 'a', 'b'), p(MIXED, 'a'), p('tomorrow', 'a', 'c')]); expect(['a', 'b', 'c', 'constructor'].map(uses)).toEqual([2, 1, 0, 0]); });
  it('has names of its own, which no part of another exam has', () => { for (const k of [...KIND_IDS, MIXED]) { expect(PHASES as readonly string[]).not.toContain(k); expect(k).toMatch(/^[a-z][a-z0-9-]{0,23}$/); } expect(Object.keys(KINDS).sort()).toEqual([...KIND_IDS].sort()); expect(new Set(Object.values(KINDS).map(k => k.name)).size).toBe(KIND_IDS.length); expect([...PLAYED].sort((a, b) => KIND_IDS.indexOf(a) - KIND_IDS.indexOf(b))).toEqual([...PLAYED]); });
  it('has a title for each item', () => expect(aboutNames(banked(), ['gl-001', 'gone', 'or-001'])).toEqual(['Street trees', 'The paper mill']));
});

describe('the skills of a bank', () => {
  const { bank } = banked(), without = (kind: string, left: number): Item[] => { let n = 0; return bank.filter(i => i.kind !== kind || n++ < left); };
  it('are here when each of their kinds has enough items', () => { const all = ['speaking', 'listening', 'reading', 'writing']; expect(skillsOfBank(E(bank))).toEqual(all); expect(kindsIn(E(bank))).toEqual(KIND_IDS.filter(k => F.kinds[k])); for (const k of kindsIn(E(bank))) { expect(skillsOfBank(E(without(k, placeOf(F, k).least))), k).toEqual(all); expect(skillsOfBank(E(without(k, placeOf(F, k).least - 1))), k).toEqual(all.filter(s => !placeOf(F, k).tags.some(t => t === s))); } expect(skillsOfBank(E([]))).toEqual([]); });
  it('are said to be there in part, if only some of their kinds are', () => {
    const table = (b: Item[]) => { const e = { ...banked(), course: undefined, bank: b }; return partlyFrom([e], skillsFrom([e])); }; expect(table(bank)).toEqual({}); expect(table(without('sum-heard', 0))).toEqual({ [P]: ['listening', 'writing'] }); expect(table(without('repeat', 3))).toEqual({ [P]: ['speaking'] }); expect(table(without('intro', 0)), 'it does not count').toEqual({}); expect(table(bank.filter(i => i.kind === 'dictation'))).toEqual({ [P]: ['listening'] }); expect(table([])).toEqual({});
    expect(partlyFrom([banked()], skillsFrom([banked()], `${P}:speaking+reading`))).toEqual({ [P]: ['listening', 'writing'] }); expect(touchedIn(E(bank))).toEqual(['speaking', 'listening', 'reading', 'writing']);
    expect(notHere(['reading'], ['listening'])).toBe('Listening is not complete yet. Speaking and writing are not here yet.'); expect(notHere(['reading'])).toBe('Speaking, listening and writing are not here yet.'); expect(isHere(['listening', 'reading', 'writing'])).toBe('This app has the listening, the reading and the writing of this exam. Speaking is not here yet.');
  });
  it('stand in the table, also when there is none yet, and the table of the other exams is as it was', () => {
    expect(skillsIn({ ...banked(), course: undefined, bank: [] })).toEqual([]); expect(skillsFrom([{ ...banked(), bank: [] }])).toEqual({ [P]: [] }); expect(skillsFrom([banked()], `${P}:speaking+reading`)).toEqual({ [P]: ['speaking', 'reading'] }); expect(() => skillsFrom([banked()], `${P}:reading`)).toThrow('It must be an exam'); expect(skillsFrom([banked()], `${P}:`)).toEqual({}); expect(skillsFrom([banked()], `${P}:speaking`)).toEqual({ [P]: ['speaking'] });
    const four = ['speaking', 'listening', 'reading', 'writing']; expect(skillsFrom(Object.values(FAKE).map(f => f()))).toEqual({ 'languagecert-general': four, 'languagecert-academic': four, 'ielts-ukvi': four, [P]: four, 'pte-home-a1': ['speaking', 'listening'], 'pte-home-a2': ['speaking', 'listening'], 'pte-home-b1': ['speaking', 'listening'], 'skills-b1': four, 'skills-b2': four });
  });
});

describe('the check of the items', () => {
  const says = (...bank: unknown[]) => checkItems({ ...banked(), course: undefined, bank }).join('\n'), spoil = <K extends Played['kind']>(kind: K, f: (i: ItemOf<K>) => unknown) => { const i = of(kind); f(i); return says(i); };
  it('takes the examples, and the invented bank', () => { for (const i of EXAMPLES) expect(says(i), i.id).toBe(''); expect(checkItems(banked())).toEqual([]); });
  it('knows the rest of the file', () => { expect(checkItems({ ...banked(), level: 'C1', heard: {} }).join('\n')).toMatch(/“level” must be "B2"\nunknown field “heard”/); expect(checkItems(null).join()).toContain('must be a list'); expect(says()).toContain('must be a list of items'); });
  it.each<[string, string]>([
    ['an unknown kind', says({ ...of('order'), kind: 'riddle' })], ['does not exist', says(null)], ['“links” is missing', spoil('order', i => delete (i as Partial<typeof i>).links)], ['unknown field “lnks”', spoil('order', i => Object.assign(i, { lnks: [] }))],
    ['needs lower-case letters', spoil('order', i => { i.id = 'OR_1'; })], ['letters in the id', spoil('order', i => { i.id = 'a'.repeat(17); })], ['letters in the title', spoil('order', i => { i.title = 'x'.repeat(41); })], ['the level must be', spoil('order', i => { i.level = 'C1' as never; })], ['stray spaces', spoil('order', i => { i.title = 'A  <b>'; })],
    ['words in the text', spoil('gap-list', i => { i.text = 'Too [1] short [2] for [3] this.'; })], ['it must have 1 to 3', spoil('gap-list', i => { i.text = i.text.replace('[2]', '[4]'); })], ['it must have 1 to 3', spoil('gap-list', i => { i.text = i.text.replace('[1]', '[x]').replace('[2]', '[1]').replace('[x]', '[2]'); })],
    ['options for gap 1: 3', spoil('gap-list', i => { i.gaps[0]!.options.splice(0, 1); delete i.gaps[0]!.not.looked; })], ['two options for gap 1', spoil('gap-list', i => { i.gaps[0]!.options[0] = 'thought'; delete i.gaps[0]!.not.looked; })], ['is no option of gap', spoil('gap-list', i => { i.gaps[0]!.answer = 'seen'; i.gaps[0]!.not.regarded = 'A reason that is long enough.'; })],
    ['“fall” is missing', spoil('gap-list', i => { delete i.gaps[1]!.not.fall; })], ['unknown field “lower”', spoil('gap-list', i => { i.gaps[1]!.not.lower = 'It is the answer, so it is not wrong.'; })], ['two answers', spoil('gap-list', i => { i.gaps[0] = { ...i.gaps[2]! }; })], ['the title gives “lower” away', spoil('gap-list', i => { i.title = 'Trees lower the heat'; })], ['letters in the reason for gap 1', spoil('gap-list', i => { i.gaps[0]!.why = 'Because.'; })],
    ['spare words', spoil('gap-bank', i => { i.spares = i.spares.slice(1, 2); })], ['two words are the same', spoil('gap-bank', i => { i.spares[0]!.word = 'Need'; })], ['more than one word', spoil('gap-bank', i => { i.spares[0]!.word = 'a product'; })],
    ['two parts together', spoil('order', i => { i.start = [2, 3, 1, 0]; })], ['each place from 0 to 3 once', spoil('order', i => { i.start = [2, 0, 2, 1]; })], ['links: 2', spoil('order', i => { i.links.pop(); })], ['sentences in part 1: 3', spoil('order', i => { i.parts[0] = 'One came. Two left. Three stayed.'; })],
    ['right options: 1', spoil('all-right', i => { delete i.options[0]!.correct; })], ['needs its proof', spoil('all-right', i => { delete i.options[0]!.proof; })], ['word for word', spoil('all-right', i => { i.options[0]!.proof = 'fewer people voted'.toUpperCase(); })], ['about the other options', spoil('all-right', i => { i.options[1]!.text = 'All of the above.'; })], ['can only be true', spoil('all-right', i => { i.options[1]!.correct = false as never; })],
    ['right options: 2', spoil('one-right', i => { i.options[0]!.correct = true; i.options[0]!.proof = 'the journey itself'; })], ['options: 3', spoil('one-right', i => { i.options.pop(); })], ['used twice', says(of('order'), { ...of('order'), title: 'Another' })], ['the same title', says(of('order'), { ...of('order'), id: 'or-002' })],
  ].map(([a, b]) => [a === 'an unknown kind' ? 'does not exist' : a!, b!] as [string, string]))('says: %s', (what, found) => { expect(found).toContain(what); });
  it('looks at the bank as a whole', () => {
    const { bank } = banked(), all = (f: (i: Item) => Item) => says(...bank.map(i => f(structuredClone(i)))), first = <T>(xs: T[], good: (x: T) => boolean) => [...xs.filter(good), ...xs.filter(x => !good(x))];
    expect(all(i => (i.kind === 'gap-list' ? { ...i, gaps: i.gaps.map(g => ({ ...g, options: first(g.options, o => o === g.answer) })) } : i))).toContain('gap-list: the answer stands in place 2 only 0 times'); expect(all(i => (i.kind === 'one-right' ? { ...i, options: first(i.options, o => !!o.correct) } : i))).toContain('one-right: the answer stands in place 2');
    expect(all(i => (i.kind === 'order' ? { ...i, parts: [`First, ${i.parts[0]}`, ...i.parts.slice(1)] } : i))).toContain('begins with “First”'); expect(all(i => (i.kind === 'all-right' ? { ...i, options: i.options.map(o => (o.correct ? { ...o, text: `${o.text}, which is much longer than all the others` } : o)) } : i))).toContain('gives the answer away');
  });
});
