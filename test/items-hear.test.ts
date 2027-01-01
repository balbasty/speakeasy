import { describe, expect, it } from 'vitest';
import { added, converted, SETTINGS } from '../scripts/add-items.ts';
import { examClips, hashOf, outdated, unready } from '../scripts/audio-lines.ts';
import { checkItems, unheardIn } from '../scripts/check-items.ts';
import { othersFor } from '../scripts/spellings.ts';
import { chosenIn, dictationOf, emptyIn, markOf, sumIn, tap, tapped, typedIn, wordsOf, type Played } from '../src/app/items/mark.ts';
import * as once from '../src/app/items/once.ts';
import { answer, anew, begin, check, checkedIn, next, pass, practiceOfRun, roundOf, stepOf } from '../src/app/items/run.ts';
import type { Item, ItemOf } from '../src/app/items/types.ts';
import { linesOf } from '../src/app/lib/types.ts';
import { EXAMPLES, banked } from './fixture/bank.ts';

const of = <K extends Played['kind']>(kind: K) => structuredClone(EXAMPLES.find(i => i.kind === kind)) as ItemOf<K>, none = () => 0, E = (bank: readonly Item[]) => ({ id: 'pte-academic', bank });
/** Each word of the sentence with what became of it, and the words too many. */
const told = (key: string, typed: string, accept?: Record<string, string[]>) => { const d = dictationOf(key, typed, accept); return [`${d.points} of ${d.of}`, d.words.filter(w => w.state !== 'right').map(w => `${w.word} ${w.state}${w.typed ? ` ${w.typed}` : ''}`).join(', '), d.extra.join(' ')]; };

describe('a sentence that was heard and written', () => {
  it.each<[string, string, string, Record<string, string[]> | undefined, string, string, string]>([
    ['a slip and a word that moved', 'the library closes early on fridays', 'The libary closes on Fridays early.', undefined, '4 of 6', 'library spelling libary, early moved', ''],
    ['the other spelling, and a word too many', 'students must return the colour charts', 'Students must return the color charts today', { colour: ['color'] }, '6 of 6', '', 'today'],
    ['another number and another tense', 'the results were published last year', 'the result was published', undefined, '2 of 6', 'results spelling result, were missing, last missing, year missing', 'was'],
    ['one of two equal words', 'the the', 'the', undefined, '1 of 2', 'the missing', ''],
    ['nothing', 'one more time', '', undefined, '0 of 3', 'one missing, more missing, time missing', ''],
    ['only signs', 'one more time', ' … – !! ', undefined, '0 of 3', 'one missing, more missing, time missing', ''],
    ['capitals, signs, lines and spaces', 'Is it late, or not?', '  IS\n it   “late” or not', undefined, '5 of 5', '', ''],
    ['a curly apostrophe', "We don't know.", 'we don’t know', undefined, '3 of 3', '', ''],
    ['a curly apostrophe in the sentence', 'We don’t know.', "we don't know", undefined, '3 of 3', '', ''],
    ['no apostrophe', "We don't know.", 'we dont know', undefined, '2 of 3', "don't spelling dont", ''],
    ['a slip in a short word', 'they left late', 'they lift late', undefined, '2 of 3', 'left missing', 'lift'],
    ['the same word again and again', 'the man saw the dog and the cat', 'the the the the', undefined, '3 of 8', 'man missing, saw missing, dog missing, and missing, cat missing', 'the'],
    ['two neighbours that changed places', 'read the long text first', 'read the text long first', undefined, '4 of 5', 'text moved', ''],
    ['a word joined to the next', 'a small room', 'a smallroom', undefined, '1 of 3', 'small missing, room missing', 'smallroom'],
    ['the other spelling in another place', 'the centre is open', 'is open the center', { centre: ['center'] }, '2 of 4', 'is moved, open moved', ''],
  ])('%s', (_, key, typed, accept, points, words, extra) => { const [a, b, c] = told(key, typed, accept); expect([a, b, c]).toEqual([points, words, extra]); });
  it('takes the first typed word that fits, and never counts a typed word twice', () => {
    expect(dictationOf('the the', 'the').words.map(w => w.state)).toEqual(['right', 'missing']); expect(told('go home now', 'now now home')).toEqual(['1 of 3', 'go missing, now moved', 'now']);
    for (const [k, t] of [['a b c d', 'd c b a'], ['the cat the cat', 'cat the cat the'], ['one two', 'two one two one']] as const) { const d = dictationOf(k, t), used = d.words.filter(w => w.state !== 'missing').length; expect(used + d.extra.length).toBe(wordsOf(t).length); expect(d.points).toBe(d.words.filter(w => w.state === 'right').length); }
  });
  it('reads no more than 300 letters and 40 words, and nothing that an object knows by itself', () => {
    const long = Array.from({ length: 60 }, () => 'no').join(' '); expect(dictationOf('yes no', long)).toMatchObject({ points: 1 }); expect(dictationOf('yes no', long).extra).toHaveLength(39); expect(dictationOf('the end', `${'x'.repeat(301)} the end`).points).toBe(0);
    const t = Date.now(); dictationOf('a sentence with quite a few words in it to look at', 'a '.repeat(5000)); expect(Date.now() - t).toBeLessThan(200);
    expect(told('the constructor stops', 'the tostring stops')).toEqual(['2 of 3', 'constructor missing', 'tostring']); expect(dictationOf('a <b>bold</b> word', '<img src=x onerror=alert(1)> word').points).toBe(1);
  });
});

describe('what an item with a recording earns', () => {
  it('is a point for each found word, and one less for each wrong tap', () => {
    const i = of('spot'); expect(markOf(i, {})).toMatchObject({ points: 0, of: 4 }); expect(markOf(i, { 'sp-001': '8,37,50,58' })).toMatchObject({ points: 4, of: 4 });
    const m = markOf(i, { 'sp-001': '0,8,37' }); expect(sumIn(m, true)).toBe('2 right, 1 wrong: 1 of 4'); expect(markOf(i, { 'sp-001': wordsOf(i.text).map((_, k) => k).join() }).points).toBe(0);
    expect(tapped(i, {})).toEqual([]); expect(tap([3, 17], 9)).toBe('3,9,17'); expect(tap([3, 17], 3)).toBe('17'); expect(tap([3], 3)).toBe(''); expect(emptyIn(i, { 'sp-001': '' })).toBe(1); expect(emptyIn(i, { 'sp-001': '0' })).toBe(0);
  });
  it('is a point for each gap with its word in one of its spellings, and none for a slip', () => {
    const i = of('hear-gaps'); i.gaps[3]!.accept = ['doze']; const a = { 'hg-001.1': ' Soup. ', 'hg-001.2': 'bakerys', 'hg-001.3': 'noize', 'hg-001.4': 'doze' };
    expect(typedIn(i, a)).toEqual(['right', 'wrong', 'almost', 'right']); expect(markOf(i, a)).toEqual({ points: 2, of: 4, right: 2, wrong: 2 }); expect(emptyIn(i, { 'hg-001.1': '  ' })).toBe(4);
  });
  it('is one or none for the end', () => { const i = of('hear-end'); expect(markOf(i, { 'he-001': 'A' })).toMatchObject({ points: 1, of: 1 }); expect(markOf(i, { 'he-001': 'B' })).toMatchObject({ points: 0, of: 1 }); expect(chosenIn(i, { 'he-001': 'C' })).toEqual([false, false, true]); });
  it('is a point for each word of a sentence', () => { const i = of('dictation'); expect(markOf(i, { 'wd-001': 'our neighbors don’t clap until the lights are on' })).toEqual({ points: 9, of: 9, right: 9, wrong: 0 }); expect(emptyIn(i, { 'wd-001': ' \n' })).toBe(1); });
});

describe('something heard once', () => {
  const start = once.look(7000, 0), asked = once.ask(start), playing = once.said(asked, 'playing');
  it('begins by itself after the time to look, and only once', () => {
    expect(once.lookLeft(start, 2000)).toBe(5000); expect(once.isDue(start, 6999)).toBe(false); expect(once.isDue(start, 7000)).toBe(true); expect(asked).toMatchObject({ is: 'start', turn: 1 }); expect(once.isDue(asked, 9999)).toBe(false);
    for (const o of [asked, playing, once.ended(playing, 1)]) expect(once.ask(o)).toBe(o); expect(once.ended(playing, 1).is).toBe('over'); expect(once.lookLeft(playing, 1)).toBeNull();
  });
  it('stands still while the page is hidden, and loses nothing', () => { const o = once.away(start, 3000); expect(o.is).toBe('look'); expect(once.isDue(o, 99_999)).toBe(false); const b = once.back(o, 50_000); expect(once.lookLeft(b, 50_000)).toBe(4000); expect(once.isDue(b, 54_000)).toBe(true); });
  it.each(['blocked', 'missing'] as const)('waits for a tap when the sound is %s, and can be asked again', is => { const o = once.said(asked, is); expect(o.is).toBe(is); expect(once.ended(o, 1)).toBe(o); expect(once.cut(o)).toBe(o); const b = once.ask(o); expect(b).toMatchObject({ is: 'start', turn: 2 }); expect(once.said(b, 'playing').is).toBe('playing'); });
  it('is cut by a call or a hidden page, and never over afterwards', () => {
    for (const o of [once.cut(playing), once.away(playing, 5), once.cut(asked), once.said(playing, 'missing')]) { expect(o.is).toBe('cut'); expect(once.ended(o, 1)).toBe(o); expect(once.said(o, 'playing')).toBe(o); expect(once.said(o, 'idle')).toBe(o); expect(once.ask(o)).toBe(o); expect(once.back(o, 9)).toBe(o); }
    const b = once.again(once.cut(playing), 100); expect(b).toMatchObject({ is: 'look', turn: 1 }); expect(once.lookLeft(b, 100)).toBe(7000); const second = once.said(once.ask(b), 'playing'); expect(second.turn).toBe(2); expect(once.ended(second, 1), 'the end of the first time comes late').toBe(second); expect(once.ended(second, 2).is).toBe('over'); expect(once.again(playing, 1)).toBe(playing);
  });
  it('waits eight seconds for its beginning, and then for a tap', () => {
    const o = once.waits(asked, 7900); expect(o.is).toBe('start'); const late = once.waits(o, 100); expect(late.is).toBe('blocked'); for (const s of ['playing', 'idle', 'missing'] as const) expect(once.said(late, s)).toBe(late); expect(once.ended(late, 1)).toBe(late); expect(once.saidOnce(late, 'playing')).toBe(late);
    const next = once.ask(late); expect(next).toMatchObject({ is: 'start', turn: 2, waited: 0 }); expect(once.waits(next, 7900).is).toBe('start'); expect(once.ended(next, 1), 'the end of the first time comes late').toBe(next); for (const x of [start, playing, once.cut(asked)]) expect(once.waits(x, 99_999)).toBe(x);
  });
  it('wants a tap when it was stopped before it began', () => { expect(once.ended(asked, 1).is).toBe('blocked'); expect(once.ended(asked, 0)).toBe(asked); });
  it('is not over because the player is quiet', () => { expect(once.said(playing, 'idle')).toBe(playing); expect(once.said(asked, 'loading')).toBe(asked); expect(once.said(start, 'playing')).toBe(start); });
});

describe('a round with recordings', () => {
  const { bank } = banked(), run = roundOf(E(bank), 'dictation', 3, none), typed = (g: ReturnType<typeof begin>, text?: string) => { const i = stepOf(g)!.item as ItemOf<'dictation'>; return answer(g, { [i.id]: text ?? i.text }); };
  it('begins an item again with nothing in it, and counts it once', () => { let g = typed(begin(run, 0), 'half of it'); g = anew(g); expect(g.answers).toEqual({}); expect(g.at).toBe(0); g = check(typed(g), 9); expect(checkedIn(g)).toHaveLength(1); expect(anew(g)).toBe(g); expect(g.run.steps).toHaveLength(3); });
  it('leaves out an item without a sound: no points, and it does not come back', () => {
    let g = pass(begin(run, 0), 5); expect(g.at).toBe(1); expect(g.run.steps).toHaveLength(3); g = next(check(typed(g), 9), 9); g = next(check(typed(g), 20), 20); expect(g.stage).toBe('end'); expect(checkedIn(g)).toHaveLength(2); expect(practiceOfRun(g)).toBeNull();
    const marked = check(begin(run, 0), 1); expect(pass(marked, 2)).toBe(marked); let all = begin(run, 0); for (let n = 0; n < 3; n++) all = pass(all, n); expect(all.stage).toBe('end'); expect(checkedIn(all)).toEqual([]);
  });
});

describe('the check of the items with a recording', () => {
  const says = (i: unknown) => checkItems({ ...banked(), course: undefined, bank: [i] }).join('\n'), spoil = <K extends Played['kind']>(kind: K, f: (i: ItemOf<K>) => unknown) => { const i = of(kind); f(i); return says(i); }, both = (f: (t: string) => string) => (i: ItemOf<'dictation'>) => { i.text = i.recording.turns[0]!.text = f(i.text); };
  it.each<[string, string]>([
    ['“recording” is missing', spoil('dictation', i => delete (i as Partial<typeof i>).recording)], ['unknown field “who”', spoil('spot', i => Object.assign(i.recording.turns[0]!, { who: 'x' }))], ['by is not one of the speakers', spoil('spot', i => { i.recording.turns[0]!.by = 1; })], ['must have the id of its item', spoil('spot', i => { i.recording.id = 'sp-002'; })], ['must be “f” or “m”', spoil('spot', i => { i.recording.speakers[0]!.sex = 'x' as never; })],
    ['nobody can say them', spoil('dictation', both(t => t.replace('Our', '2')))], ['is not what is said', spoil('dictation', i => { i.text = i.text.replace('lights', 'light'); })], ['words: 14', spoil('dictation', both(t => t.replace('on.', 'on in all of the rooms.')))], ['also spelled “neighbors”', spoil('dictation', i => { delete i.accept; })], ['also spelled “neighbours”', spoil('dictation', both(t => t.replace('neighbours', 'neighbors')))],
    ['spelled in two ways?', spoil('dictation', both(t => t.replace('clap', 'socialise')))], ['which is not in the sentence', spoil('dictation', i => { i.accept!.clap = ['klap']; i.accept!.clop = ['clap']; })], ['is a number', spoil('dictation', both(t => t.replace('Our', 'Seven')))], ['a capital letter', spoil('dictation', both(t => t.toLowerCase()))], ['is not a plain word', spoil('dictation', both(t => t.replace('clap', 'e-mail')))],
    ['differ in other places', spoil('spot', i => { i.wrong[0]!.at = 7; })], ['differ in other places', spoil('spot', i => { i.recording.turns[0]!.text += ' End.'; })], ['wrong words: 3', spoil('spot', i => { i.wrong.pop(); })], ['never side by side', spoil('spot', i => { i.wrong[1]!.at = 9; })], ['is the same word', spoil('spot', i => { i.wrong[0]!.said = 'twelve'; })], ['the recording has “twenty” at 8, and not “thirty”', spoil('spot', i => { i.wrong[0]!.said = 'thirty'; })],
    ['is not what is said', spoil('hear-gaps', i => { i.gaps[0]!.answer = 'tea'; })], ['is said 2 times', spoil('hear-gaps', i => { i.text = i.text.replace('ten years', 'soup years'); i.recording.turns[0]!.text = i.recording.turns[0]!.text.replace('ten years', 'soup years'); })], ['must have 1 to 4', spoil('hear-gaps', i => { i.text = i.text.replace('[2]', '[5]'); })], ['the title gives “noise” away', spoil('hear-gaps', i => { i.title = 'The noise at night'; })],
    ['nothing is missing', spoil('hear-end', i => { i.recording.turns[2]!.text += ' it.'; })], ['it must be left out', spoil('hear-end', i => { i.recording.turns[0]!.text += ' Take a warm coat.'; })], ['not in the recording', spoil('hear-end', i => { i.options[0]!.proof = 'very cold'.toUpperCase(); })], ['a woman and a man', spoil('hear-end', i => { i.recording.speakers[1]!.sex = 'f'; })], ['the same speaker', spoil('hear-end', i => { i.recording.turns[1]!.by = 0; })], ['says nothing', spoil('hear-end', i => { i.recording.turns[1]!.by = 0; })], ['only that one', spoil('hear-end', i => { i.options[1]!.proof = 'at noon on Saturday'; })],
  ])('says: %s', (what, found) => { expect(found).toContain(what); });
  it('takes the other spelling of a word, and one without its accent, as heard', () => { const spot = { ...of('spot'), wrong: [{ at: 0, said: 'café' }, { at: 2, said: 'apologised' }] } as Played; expect(unheardIn(spot, 'The cafe apologized')).toEqual([]); expect(unheardIn(spot, 'The coffee apologises')).toEqual(['café', 'apologised']); });
  it('knows what somebody had to hear', () => { expect(unheardIn(of('dictation'), 'Our neighbours don’t clap until the light is on')).toEqual(['lights', 'are']); expect(unheardIn(of('spot'), 'twenty baker winter')).toEqual(['short']); expect(unheardIn(of('hear-gaps'), 'soup bakeries noise')).toEqual(['sleep']); expect(unheardIn(of('hear-end'), 'it gets very cold after dark')).toEqual([]); expect(unheardIn(undefined, '')).toEqual([]); expect(othersFor('color')).toEqual(['colour']); });
});

describe('the sounds of the items', () => {
  const exam = banked(), casts = Object.fromEntries(exam.bank.flatMap(i => ('recording' in i ? [[i.id, i.recording.speakers.map((s, k) => `b${s.sex}_${k}`)]] : []))), made = { ...SETTINGS, casts };
  it('are one for each recording, and only an item without its end has the tone', () => {
    const clips = examClips(exam, made); expect(clips.map(c => c.id)).toEqual(linesOf(exam).map(l => l.id)); expect(clips).toHaveLength(104); expect(clips.filter(c => c.end).every(c => c.id.startsWith('he-'))).toBe(true); expect(clips.filter(c => c.end)).toHaveLength(10); expect(unready(exam, made)).toEqual([]);
    expect(unready(exam, { ...made, end: undefined } as never)[0]).toContain('no tone'); expect(unready(exam, { ...made, casts: { ...casts, 'wd-001': [] } })).toEqual(['wd-001 has 1 speakers and 0 voices in `casts`']);
    const lines = Object.fromEntries(clips.map(c => [c.id, hashOf(c, made)])), later = { ...made, lines, end: { ...made.end!, hz: 600 } }; expect(outdated(examClips(exam, later), later).every(id => id.startsWith('he-'))).toBe(true); expect(outdated(clips, { ...made, lines })).toEqual([]);
  });
  it('get their speakers and voices from a draft, and the tone is taken out of the words', () => {
    const draft = { id: 'he-x', kind: 'hear-end', recording: { turns: [{ who: 'man-2' as const, text: 'Yes?' }, { who: 'woman-1' as const, text: 'I would like a [beep]' }] } }, { item, casts } = converted(draft); expect(item).toMatchObject({ recording: { id: 'he-x', speakers: [{ sex: 'm' }, { sex: 'f' }], turns: [{ by: 0, text: 'Yes?' }, { by: 1, text: 'I would like a' }] } }); expect(casts).toEqual({ 'he-x': ['bm_lewis', 'bf_lily'] });
    const a = added(exam, made, [draft]), b = added(a.exam, a.made, [draft]); expect(a.exam.bank).toHaveLength(exam.bank.length + 1); expect(b).toEqual(a); expect(() => converted({ ...draft, recording: { turns: [{ who: 'child' as never, text: 'x' }] } })).toThrow('nobody is called');
  });
});
