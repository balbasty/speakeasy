import { describe, expect, it } from 'vitest';
import { added, SETTINGS } from '../scripts/add-items.ts';
import { examClips, unready } from '../scripts/audio-lines.ts';
import { checkItems, unheardIn } from '../scripts/check-items.ts';
import { hasSaidMix, turnsOf, type Turn } from '../src/app/items/say.ts';
import * as story from '../src/app/items/story.ts';
import { answersTo, pointsFor, verdictOf, type Question, type Story } from '../src/app/items/story.ts';
import { hadEach, practiceOfTalk, type Told } from '../src/app/items/told.ts';
import type { ItemOf } from '../src/app/items/types.ts';
import { linesOf, recordingsIn } from '../src/app/lib/types.ts';
import { addPractice, newState, parseState } from '../src/app/lib/state.ts';
import { homely } from './fixture/pte-home-b1.ts';

const exam = homely(), stories = exam.bank.filter((i): i is Story => i.kind === 'hear-answer'), one = () => structuredClone(stories[0]!), none = () => 0;
const q = (ask: string, accept: string[], not?: string[]): Question => ({ recording: { id: 'x-1', speakers: [{ sex: 'f' }], turns: [{ by: 0, text: ask }] }, accept, ...(not && { not }) }), is = (x: Question, typed: string) => verdictOf(x, typed).is;

describe('the order of a story with questions', () => {
  const start = story.begin<string>(3), first = story.told(start, 0);
  it('is the story, and then question and answer, one after the other', () => {
    expect([start.at, first.at]).toEqual([-1, 0]); const two = story.answered(first, 0, 0, 'a'), three = story.answered(two, 0, 1, 'b'), end = story.answered(three, 0, 2, 'c');
    expect([two.at, three.at, story.isOver(three), story.isOver(end), end.given]).toEqual([1, 2, false, true, ['a', 'b', 'c']]);
  });
  it('passes over what comes late, twice, or for another place', () => {
    const two = story.answered(first, 0, 0, 'a'); for (const x of [story.told(two, 0), story.answered(two, 0, 0, 'again'), story.answered(two, 0, 2, 'too soon'), story.answered(two, 1, 1, 'other turn'), story.cut(two, 0, 0), story.cut(two, 1, 1)]) expect(x).toBe(two);
    expect(story.answered(start, 0, -1, 'x')).toBe(start); expect(story.told(start, 1)).toBe(start);
  });
  it('begins again with the story after something came between, without the answers, and the old turn changes nothing', () => {
    const two = story.answered(first, 0, 0, 'a'), stopped = story.cut(two); expect(stopped.cut).toBe(true); expect(story.answered(stopped, 0, 1, 'b')).toBe(stopped); const again = story.anew(stopped); expect(again).toEqual({ turn: 1, at: -1, of: 3, cut: false, given: [] });
    expect(story.told(again, 0)).toBe(again); expect(story.answered(again, 0, 1, 'b')).toBe(again); expect(story.told(again, 1).at).toBe(0);
  });
  it('leaves the story itself to once.ts, and an exercise that is over as it is', () => { expect(story.cut(start)).toBe(start); let x = first; for (const k of [0, 1, 2]) x = story.answered(x, 0, k, ''); expect([story.cut(x), story.anew(x), story.answered(x, 0, 3, 'd')]).toEqual([x, x, x]); });
});

describe('a typed answer', () => {
  const jar = q('What was in the bag with the gloves?', ['honey', 'jar of honey'], ['money']), job = q("What is the owner's job?", ['a hairdresser', 'cuts hair']), days = q('How many days later did the parcel arrive?', ['twelve']), roof = q('What had the boy fallen off?', ['a garage roof', 'roof']);
  it.each(['honey', 'Honey.', ' THE HONEY ', 'some honey', 'a jar of honey', 'There was honey in the bag', 'Honey!!', 'it was “honey”'])('is right as “%s”', t => expect(is(jar, t)).toBe('right'));
  it('may have figures, another order, a word in two parts, an American spelling or an accent', () => {
    for (const t of ['12', 'twelve', '12 days', 'Twelve days later']) expect(is(days, t), t).toBe('right'); expect(is(q('What did he make?', ['a soap dish']), 'a dish for soap')).toBe('right'); expect(is(job, 'She is a hair dresser')).toBe('right');
    expect(is(q('Who taught him?', ['an old neighbour', 'neighbour']), 'His neighbor')).toBe('right'); expect(is(q('Where?', ['at a cinema']), 'in the cinéma')).toBe('right'); expect(is(q('What did the aunt plant?', ['beans']), 'she planted beans')).toBe('right'); expect(is(q('Why?', ["the pilot's back hurt"]), 'the pilot’s back hurt')).toBe('right');
  });
  it('may have one wrong letter in one long word, and the page shows the word', () => {
    expect(verdictOf(job, 'a hairdreser')).toEqual({ is: 'slip', spelled: 'hairdresser' }); expect(verdictOf(q('Since which day?', ['Thursday']), 'since thrusday')).toEqual({ is: 'slip', spelled: 'Thursday' });
    expect(is(roof, 'a rooff')).toBe('wrong'); expect(is(job, 'a hairdrser')).toBe('wrong'); expect(is(days, 'twelwe')).toBe('wrong'); expect(is(q('What?', ['a garage roof']), 'a garagge rooff')).toBe('wrong');
  });
  it('is wrong as another word, a part, a choice of two, or its opposite', () => {
    for (const t of ['money', 'gloves', 'jam', 'honey or jam', 'not honey', 'honey, jam', 'jar']) expect(is(jar, t), t).toBe('wrong'); for (const t of ['13', '112', '22', 'twenty']) expect(is(days, t), t).toBe('wrong'); expect(is(roof, 'a hospital roof')).toBe('wrong'); expect(is(q('What is his job?', ['bus driver', 'driver']), 'taxi driver')).toBe('wrong');
  });
  it('can be nothing, very long or full of signs, and is never more than words to compare', () => { for (const t of ['', '   ', '...', '?!', '\u0000', '$&', '(((']) expect(is(jar, t)).toBe('none'); for (const t of ['a', 'it was', '<img src=x onerror=alert(1)>', '__proto__', `${'x'.repeat(5000)} honey`]) expect(is(jar, t), t.slice(0, 20)).toBe('wrong'); });
  it('gives points, which the learner does not give', () => { expect(pointsFor(one(), ['marble', '', 'hairdreser'])).toEqual([2, 3]); expect(pointsFor(one(), [])).toEqual([0, 3]); expect(answersTo(one().asks[0]!)).toEqual({ best: 'a marble', more: ['marble stone', 'small marble', 'round marble'] }); });
});

describe('what is stored of a story', () => {
  const round = (n: number): Turn[] => turnsOf(exam, 'hear-answer', n, none), kept = (p: NonNullable<ReturnType<typeof practiceOfTalk>>) => { const s = addPractice({ ...newState(1), exam: exam.id, examAt: 1 } as never, exam.id as never, p); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(s.v).toBe(5); };
  it('is one tick for each question, also in the longest round', () => {
    const ts = round(10), told = Object.fromEntries(ts.map(({ item }): [string, Told] => [item.id, { secs: 9, ...hadEach(item as Story, [true, false, true]) }])), p = practiceOfTalk('hear-answer', ts, told)!; expect([ts.length, p.ticked.length, p.missed.length, p.turns, 'score' in p]).toEqual([10, 20, 10, 10, false]); kept(p); expect(hadEach(one(), [null, true, null])).toMatchObject({ ticked: [expect.any(String)], missed: [] });
    const all = Object.fromEntries(ts.map(({ item }): [string, Told] => [item.id, { secs: 9, ...hadEach(item as Story, [true, true, true]) }])); kept(practiceOfTalk('hear-answer', ts, all)!);
  });
  it('is points and no ticks for what was typed, and never the words', () => {
    const ts = round(3), told = Object.fromEntries(ts.map(({ item }): [string, Told] => [item.id, { secs: 20, ticked: [], missed: [], score: [2, 3] }])), p = practiceOfTalk('hear-answer', ts, told, null, 7)!; expect(p).toEqual({ id: p.id, at: 7, phase: 'hear-answer', about: ts.map(t => t.item.id), secs: 60, turns: 3, ticked: [], missed: [], markedAt: 0, score: [6, 9] }); kept(p);
    expect(practiceOfTalk('hear-answer', ts, Object.fromEntries(Object.entries(told).slice(1)))).toBeNull();
  });
  it('comes in rounds of its own, and makes no mix', () => { expect(hasSaidMix(exam)).toBe(false); expect(turnsOf(exam, 'speaking', 5, none).every(t => t.item.kind === 'repeat')).toBe(true); expect(round(99)).toHaveLength(10); });
});

describe('the sounds and the check of a story', () => {
  const says = (f: (i: ItemOf<'hear-answer'>) => void) => { const i = one(); f(i); return checkItems({ ...exam, course: undefined, bank: [i] }).join('\n'); };
  it('have the story first, and then each question', () => { expect(recordingsIn(one()).map(r => r.id)).toEqual(['qh-9001', 'qh-9001-1', 'qh-9001-2', 'qh-9001-3']); const lines = linesOf(exam).map(l => l.id); expect(lines).toHaveLength(new Set(lines).size); expect(lines).toContain('qh-9012-3'); });
  it('takes it as it is', () => expect(says(() => {})).toBe(''));
  it.each<[string, (i: ItemOf<'hear-answer'>) => void]>([
    ['questions: 2', i => i.asks.pop()], ['must be called qh-9001-2', i => { i.asks[1]!.recording.id = 'other'; }], ['must sound different', i => { i.asks[0]!.recording.speakers[0]!.sex = 'f'; }], ['has no question mark', i => { i.asks[0]!.recording.turns[0]!.text = 'Say what the first thing is.'; }], ['“pebble” is not in the story', i => { i.asks[0]!.accept = ['a pebble']; i.asks[0]!.not = []; }],
    ['gives “marble” away', i => { i.title = 'The marble'; }], ['gives “marble” away', i => { i.asks[2]!.recording.turns[0]!.text = 'Who has the marble last?'; }], ['“it was” would not be marked as right', i => i.asks[0]!.accept.push('it was')], ['and would be right', i => { i.asks[0]!.not = ['marble']; }], ['need not be in `not`', i => { i.asks[0]!.not = ['stone']; }], ['one person asks', i => i.asks[0]!.recording.turns.push({ by: 0, text: 'Well?' })],
    ['asks[0].accept must be a list', i => { (i.asks[0] as { accept: unknown }).accept = 'marble'; }], ['unknown field “why”', i => Object.assign(i.asks[0]!, { why: 'x' })], ['“asks” is missing', i => { delete (i as Partial<typeof i>).asks; }], ['asks[0].recording: “turns” is missing', i => { delete (i.asks[0]!.recording as Partial<Question['recording']>).turns; }],
  ])('says: %s', (what, spoil) => expect(says(spoil)).toContain(what));
  it('knows which answers a machine that listens did not hear', () => { const text = one().recording.turns[0]!.text; expect(unheardIn(one(), text)).toEqual([]); expect(unheardIn(one(), text.replace('marble', 'table'))).toEqual(['a marble']); expect(unheardIn(one(), text.replace('twelve', '12'))).toEqual([]); });
  it('takes a draft, with a voice for the story and for each question', () => {
    const { course: _, ...bare } = exam, { asks, recording, ...rest } = one(), draft = { ...rest, id: 'ha-x', recording: { turns: [{ who: 'woman-1' as const, text: recording.turns[0]!.text }] }, asks: asks.map(a => ({ ...a, recording: { turns: [{ who: 'man-1' as const, text: a.recording.turns[0]!.text }] } })) }, { exam: e, made } = added({ ...bare, bank: [] }, SETTINGS, [draft]);
    expect(checkItems(e)).toEqual([]); expect(made.casts).toEqual({ 'ha-x': ['bf_lily'], 'ha-x-1': ['bm_george'], 'ha-x-2': ['bm_george'], 'ha-x-3': ['bm_george'] }); expect(made.bitrates).toEqual({ 'ha-x': 40, 'ha-x-1': 40, 'ha-x-2': 40, 'ha-x-3': 40 }); expect(unready(e, made)).toEqual([]); expect(examClips(e, made)).toHaveLength(4);
  });
});
