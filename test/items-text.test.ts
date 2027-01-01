import { describe, expect, it } from 'vitest';
import { converted } from '../scripts/add-items.ts';
import { checkItems, unheardIn } from '../scripts/check-items.ts';
import { chosenIn, isMany, markOf, sumIn, type Asked } from '../src/app/items/mark.ts';
import { usesIn } from '../src/app/items/run.ts';
import { FORMS } from '../src/app/items/forms.ts';
import { LENGTH, WRITTEN, isWritten, practiceOfText, secsOf, sentencesIn, taskOf, writtenIn, type Written } from '../src/app/items/text.ts';
import type { Item, Kind } from '../src/app/items/types.ts';
import { addPractice, newState, parseState } from '../src/app/lib/state.ts';
import { banked } from './fixture/bank.ts';

const { bank } = banked(), first = <T extends Item = Item>(kind: Kind) => structuredClone(bank.find(i => i.kind === kind)) as T, F = FORMS['pte-academic']!, E = (bank: readonly Item[]) => ({ id: 'pte-academic', bank });

describe('a talk with options', () => {
  const give = (i: Asked, letters: string) => markOf(i, { [i.id]: letters });
  it('takes a point away for each wrong choice where several are right, and never below none', () => {
    const i = first<Asked>('hear-all'), right = i.options.flatMap((o, k) => (o.correct ? ['ABCDEFG'[k]!] : [])), wrong = i.options.flatMap((o, k) => (o.correct ? [] : ['ABCDEFG'[k]!])); expect(isMany(i)).toBe(true); expect(right.length).toBe(2);
    expect(give(i, right.join(''))).toEqual({ points: 2, of: 2, right: 2, wrong: 0 }); expect(sumIn(give(i, right.join('') + wrong[0]), true)).toBe('2 right, 1 wrong: 1 of 2'); expect(give(i, wrong.join('')).points).toBe(0); expect(give(i, right[0]! + wrong.join('')).points).toBe(0); expect(give(i, '')).toEqual({ points: 0, of: 2, right: 0, wrong: 0 }); expect(chosenIn(i, { [i.id]: 'A' })).toEqual([true, false, false, false, false]);
  });
  it('is one point or none where one is right', () => { for (const kind of ['hear-one', 'hear-summary'] as const) { const i = first<Asked>(kind), at = i.options.findIndex(o => o.correct); expect(isMany(i)).toBe(false); expect(give(i, 'ABCD'[at]!)).toEqual({ points: 1, of: 1, right: 1, wrong: 0 }); expect(give(i, 'ABCD'[(at + 1) % 4]!).points).toBe(0); } });
  it('knows what somebody had to hear', () => { expect(unheardIn(first('hear-one'), 'Nothing of it')).toEqual(['only here for the tests']); expect(unheardIn(first('hear-summary'), 'It is only here for the tests')).toEqual([]); expect(unheardIn(first('sum-heard'), '')).toEqual([]); });
});

describe('one sentence', () => {
  it.each<[string, number, boolean]>([
    ['', 0, false], ['   \n ', 0, false], ['Trees cool the air.', 1, true], ['Trees cool the air', 1, false], ['Trees cool the air. They cost money.', 2, true], ['Trees cool the air.They cost money.', 1, true], ['One came. Two left. Three stayed.', 3, true],
    ['Dr. Smith says that trees, e.g. oaks, cool the air.', 1, true], ['The U.K. government plants trees, shrubs, etc. in every town.', 1, true], ['It planted trees, shrubs, etc. Then it stopped.', 2, true], ['Towns plant trees at 5 p.m. on Sundays.', 1, true], ['The council said no. Then it changed its mind.', 2, true], ['Tree no. 5 was cut.', 1, true],
    ['J. Smith and A. B. Jones agree.', 1, true], ['It costs 3.5 million pounds.', 1, true], ['Is it cheap? No!', 2, true], ['Trees are … well, expensive.', 1, true], ['Trees are expensive... But they help.', 2, true], ['He said, “Plant trees.”', 1, true], ['He said, “Plant trees.” They did.', 2, true], ['Trees cool the air. ', 1, true], ['Trees cool the air. :-)', 1, false], ['trees help. they are cheap.', 2, true], ['<b>Trees</b> help.', 1, true],
  ])('“%s” looks like %i', (text, count, closed) => { expect(sentencesIn(text)).toEqual({ count, closed }); });
  it('is found quickly in a very long text', () => { const t = performance.now(); sentencesIn('a. '.repeat(2000)); sentencesIn('"'.repeat(6000)); sentencesIn('.'.repeat(6000)); sentencesIn(`${'.'.repeat(3000)}${' '.repeat(3000)}`); expect(performance.now() - t).toBeLessThan(300); });
});

describe('a text', () => {
  it('has the length and the time of the test', () => { expect(writtenIn(E(bank))).toEqual([...WRITTEN]); expect(writtenIn(E(bank.filter(i => i.kind !== 'essay')))).toEqual(['sum-text', 'sum-heard']); expect(WRITTEN.map(k => secsOf(F, k))).toEqual([600, 1200, 600]); for (const k of WRITTEN) expect([taskOf(first<Written>(k)).words, LENGTH[k].counts[0] <= LENGTH[k].words[0], LENGTH[k].counts[1] >= LENGTH[k].words[1]]).toEqual([LENGTH[k].words, true, true]); });
  it('is stored as time and words, without points and without itself, and every version of today can read it', () => {
    for (const k of WRITTEN) for (const words of [10, 75, 380, 99999, null]) { const i = first<Written>(k), p = practiceOfText(i, words, 600_400, 5)!; expect(p).toEqual({ id: p.id, at: 5, phase: k, about: [i.id], secs: 600, turns: 0, ticked: [], missed: [], markedAt: 0, ...(words !== null && { words: Math.min(words, 20000) }) }); const s = addPractice({ ...newState(1), exam: 'pte-academic', examAt: 1 }, 'pte-academic', p); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(usesIn([p])(i.id)).toBe(1); }
    expect(practiceOfText(first<Written>('essay'), 300, 9e9)!.secs).toBe(4 * 3600); expect(practiceOfText(first<Written>('essay'), 300, 0)!.secs).toBe(1);
  });
  it('is not counted when there is hardly any', () => { expect([practiceOfText(first<Written>('essay'), 9, 1000), practiceOfText(first<Written>('sum-heard'), 0, 1000), practiceOfText(first<Written>('sum-text'), 4, 1000)]).toEqual([null, null, null]); expect(practiceOfText(first<Written>('sum-text'), 5, 1000)).not.toBeNull(); });
});

describe('the check of these items', () => {
  const says = (i: unknown) => checkItems({ ...banked(), course: undefined, bank: [i] }).join('\n'), spoil = <T,>(kind: Kind, f: (i: T) => unknown) => { const i = first(kind); f(i as T); return says(i); };
  type Any = { text: string; prompt: string; model: string; points: string[]; checklist: string[]; options: { text: string; correct?: true; proof?: string }[]; recording: { id: string; turns: { text: string }[] }; [f: string]: unknown };
  it('takes them as they are', () => { for (const k of ['hear-all', 'hear-one', 'hear-summary', ...WRITTEN] as const) expect(says(first(k)), k).toBe(''); });
  it.each<[string, string]>([
    ['right options: 1', spoil<Any>('hear-all', i => { const o = i.options.find(x => x.correct)!; delete o.correct; delete o.proof; })], ['options: 3', spoil<Any>('hear-one', i => { i.options.splice(i.options.findIndex(o => !o.correct), 1); })], ['each right one needs a proof', spoil<Any>('hear-all', i => { delete i.options.find(o => o.correct)!.proof; })], ['not in the recording', spoil<Any>('hear-summary', i => { i.options.find(o => o.correct)!.proof = 'never said'; })],
    ['words in the recording', spoil<Any>('hear-all', i => { i.recording.turns[0]!.text = 'It is only here for the tests.'; })], ['has no end', spoil<Any>('hear-one', i => { i.recording.turns[0]!.text = i.recording.turns[0]!.text.slice(0, -1); })], ['words in option 1', spoil<Any>('hear-summary', i => { i.options[0]!.text = 'Too short.'; })], ['“ask” is missing', spoil<Any>('hear-one', i => { delete i.ask; })], ['unknown field “ask”', spoil<Any>('hear-summary', i => { i.ask = 'Which?'; })], ['about the other options', spoil<Any>('hear-one', i => { i.options[0]!.text = 'All of these'; })],
    ['one sentence', spoil<Any>('sum-text', i => { i.model = i.model.replace(', and', '. And'); })], ['words in the text: 2', spoil<Any>('sum-text', i => { i.text = i.text.split('. ')[0]!; })], ['words in the model', spoil<Any>('sum-text', i => { i.model = 'Too short.'; })], ['main points: 2', spoil<Any>('sum-text', i => { i.points.pop(); })], ['two main points', spoil<Any>('sum-text', i => { i.points[1] = i.points[0]!; })], ['capital letter', spoil<Any>('sum-text', i => { i.points[0] = 'no capital'; })],
    ['words in the model', spoil<Any>('essay', i => { i.model = i.model.split('\n\n')[0]!; })], ['lines of the checklist: 4', spoil<Any>('essay', i => { i.checklist.pop(); })], ['words in the question', spoil<Any>('essay', i => { i.prompt = 'Why?'; })], ['words in the model', spoil<Any>('sum-heard', i => { i.model = 'Too short.'; })], ['the id of its item', spoil<Any>('sum-heard', i => { i.recording.id = 'x'; })], ['has figures', spoil<Any>('sum-heard', i => { i.recording.turns[0]!.text += ' 5.'; })], ['unknown field “text”', spoil<Any>('sum-heard', i => { i.text = 'x'; })],
  ])('says: %s', (what, found) => { expect(found).toContain(what); });
  it('are converted, also without a sound', () => { const e = first('essay'); expect(converted(e as never)).toEqual({ item: e, cast: null }); });
  it('are told apart from the marked ones', () => { expect(bank.filter(isWritten).map(i => i.kind)).toEqual([...Array(3).fill('sum-text'), ...Array(3).fill('essay'), ...Array(3).fill('sum-heard')]); });
});
