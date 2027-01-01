import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BANKED, checkItems } from '../scripts/check-items.ts';
import { asText } from '../scripts/drawings.ts';
import { partlyFrom, skillsFrom } from '../scripts/skills.ts';
import { EASY, easyDo, easyDoor, easyHow, easyMock, easyTimes } from '../src/app/items/easy.ts';
import { FORMS, formOf, isOurs, often, placeOf } from '../src/app/items/forms.ts';
import { KINDS, skillsOfBank, touchedIn } from '../src/app/items/kinds.ts';
import { FRONTS, isBanked, mockNameOf } from '../src/app/items/names.ts';
import { KIND_IDS, SCENES, type Item, type Kind } from '../src/app/items/types.ts';
import { hasSaidMix, turnsOf } from '../src/app/items/say.ts';
import { headOf, nounOf } from '../src/app/items/story.ts';
import { WHOLE } from '../src/app/lib/phases.ts';
import { allFour, isHere, missing, notHere } from '../src/app/lib/skills.ts';
import type { Exam } from '../src/app/lib/types.ts';
import { banked } from './fixture/bank.ts';
import { DRAWINGS } from '../src/app/ui/scenes/index.ts';
import { homelyA1 } from './fixture/pte-home-a1.ts';
import { homelyA2 } from './fixture/pte-home-a2.ts';
import { homely } from './fixture/pte-home-b1.ts';

/** What the app said of PTE Academic before it knew a second exam of many short items, written down by hand. Each line: name, official name, section, what it counts for, what is not whole without it, how it is marked, its clock in seconds (to prepare and to speak, one number of its own, or none), seconds to look, how often it comes, the least in the bank, and what it needs. */
const [S, R, H] = ['speaking-writing', 'reading', 'listening'], WAS: Record<Exclude<Kind, 'hear-answer' | 'picture'>, unknown[]> = {
  intro: ['Introduce yourself', 'Personal Introduction', S, '', '', 'self', [25, 30], 0, [1, 1], 1, 'mic'],
  'read-aloud': ['Read a text aloud', 'Read Aloud', S, 'speaking', 'speaking', 'self', [35, 40], 0, [6, 7], 7, 'mic'],
  repeat: ['Say it again', 'Repeat Sentence', S, 'listening speaking', 'speaking', 'self', [0, 15], 3, [10, 12], 12, 'sound mic'],
  figure: ['Describe a figure', 'Describe Image', S, 'speaking', 'speaking', 'self', [25, 40], 0, [5, 6], 6, 'mic'],
  retell: ['Say what you heard', 'Retell Lecture', S, 'listening speaking', 'speaking', 'self', [10, 40], 3, [2, 3], 3, 'sound mic'],
  'short-answer': ['Answer in a word or two', 'Answer Short Question', S, 'listening', 'speaking', 'self', [0, 10], 3, [5, 6], 6, 'sound mic'],
  discussion: ['Sum up a discussion', 'Summarize Group Discussion', S, 'listening speaking', 'speaking', 'self', [10, 120], 3, [2, 3], 3, 'sound mic'],
  situation: ['Say what you would say', 'Respond to a Situation', S, 'speaking', 'speaking', 'self', [10, 40], 5, [2, 3], 3, 'sound mic'],
  'sum-text': ['Sum up a text in one sentence', 'Summarize Written Text', S, 'reading writing', 'writing', 'length', 600, 0, [2, 2], 2, ''],
  essay: ['Write an essay', 'Write Essay', S, 'writing', 'writing', 'length', 1200, 0, [1, 1], 1, ''],
  'gap-list': ['Choose the word for each gap', 'Fill in the Blanks (Dropdown)', R, 'reading', 'reading', 'exact', null, 0, [5, 6], 6, ''],
  'all-right': ['Choose all the right answers', 'Multiple Choice, Multiple Answers', R, 'reading', 'reading', 'exact minus', null, 0, [2, 3], 3, ''],
  order: ['Put the text in order', 'Reorder Paragraph', R, 'reading', 'reading', 'exact', null, 0, [2, 3], 3, ''],
  'gap-bank': ['Fill the gaps from a list of words', 'Fill in the Blanks (Drag and Drop)', R, 'reading', 'reading', 'exact', null, 0, [4, 5], 5, ''],
  'one-right': ['Choose one answer', 'Multiple Choice, Single Answer', R, 'reading', 'reading', 'exact', null, 0, [2, 3], 3, ''],
  'sum-heard': ['Sum up a talk in writing', 'Summarize Spoken Text', H, 'listening writing', 'listening writing', 'length', 600, 7, [1, 1], 2, 'sound'],
  'hear-all': ['Listen and choose all the right answers', 'Multiple Choice, Multiple Answers', H, 'listening', 'listening', 'exact minus', null, 7, [2, 3], 3, 'sound'],
  'hear-gaps': ['Write the missing words', 'Fill in the Blanks (Type In)', H, 'listening', 'listening', 'exact', null, 7, [2, 3], 3, 'sound'],
  'hear-summary': ['Choose the best summary', 'Highlight Correct Summary', H, 'listening reading', 'listening', 'exact', null, 10, [2, 3], 3, 'sound'],
  'hear-one': ['Listen and choose', 'Multiple Choice, Single Answer', H, 'listening', 'listening', 'exact', null, 5, [2, 3], 3, 'sound'],
  'hear-end': ['Choose how it ends', 'Select Missing Word', H, 'listening', 'listening', 'exact', null, 7, [1, 2], 3, 'sound'],
  spot: ['Find the wrong words', 'Highlight Incorrect Words', H, 'listening reading', 'listening', 'exact minus', null, 10, [2, 3], 3, 'sound'],
  dictation: ['Write what you hear', 'Write from Dictation', H, 'listening writing', 'listening', 'exact', null, 7, [3, 4], 4, 'sound'],
};

const P = { id: 'pte-academic' }, SECTIONS = FRONTS[P.id]!.sections;
describe('PTE Academic', () => {
  it.each(KIND_IDS.filter(k => k !== 'hear-answer' && k !== 'picture'))('has of “%s” what it always had', k => {
    const { name, needs, marked, minus } = KINDS[k], { official, section, counts, tags, clock, look = 0, inTest, least, ours } = placeOf(formOf(P), k);
    expect([name, official, section, counts.join(' '), tags.join(' '), `${marked}${minus ? ' minus' : ''}`, clock.is === 'spoken' ? [clock.prepare, clock.speak] : clock.is === 'own' ? clock.secs : null, look, inTest, least, Object.keys(needs).join(' ')]).toEqual(WAS[k]); expect(ours).toBe(undefined);
  });
  it('has no story with questions and no picture', () => expect([formOf(P).kinds['hear-answer'], formOf(P).kinds.picture]).toEqual([undefined, undefined]));
  it('has its three sections, and the names of its mock exams', () => {
    expect(SECTIONS).toEqual([{ id: 'speaking-writing', name: 'Speaking and writing', minutes: '76 to 84' }, { id: 'reading', name: 'Reading', minutes: '23 to 30' }, { id: 'listening', name: 'Listening', minutes: '31 to 39' }]);
    expect((['all', ...SECTIONS.map(s => s.id)] as const).map(x => mockNameOf(P, x))).toEqual(['Mock exam: all four skills', 'Mock exam: speaking and writing', 'Mock exam: reading', 'Mock exam: listening']); expect(mockNameOf(P, 'all')).toBe(WHOLE);
  });
});

describe('the forms of the tests', () => {
  it('are one for each exam with a bank, and no exam falls back on another', () => {
    expect(Object.keys(FORMS)).toEqual(Object.keys(FRONTS)); expect(BANKED).toEqual(Object.keys(FORMS)); expect(['pte-academic', 'gese-7', 'toString'].map(isBanked)).toEqual([true, false, false]);
    for (const id of ['gese-7', 'toString', '']) expect(() => formOf({ id })).toThrow('not an exam of many short items'); expect(() => placeOf({ ...formOf(P), kinds: {} }, 'repeat')).toThrow('not in this test');
  });
  it('hold together', () => { for (const [id, f] of Object.entries(FORMS)) { expect(f.sections, id).toEqual(FRONTS[id]!.sections.map(s => s.id)); const at = Object.keys(f.kinds).map(k => KIND_IDS.indexOf(k as Kind)); expect(at, id).toEqual([...at].sort((a, b) => a - b)); for (const p of Object.values(f.kinds)) { expect(f.sections).toContain(p.section); expect(p.tags.every(s => f.tests.includes(s))).toBe(true); expect(p.least).toBeGreaterThanOrEqual(p.inTest[1]); } } });
  it('say how often a kind comes', () => expect(([[1, 1], [17, 17], [4, 5]] as const).map(inTest => often({ inTest }))).toEqual(['once', '17 times', '4 to 5 times']));
});

describe('PTE Home B1', () => {
  const H = { id: 'pte-home-b1' }, form = formOf(H), all = homely().bank, bank = all.filter(i => i.kind === 'repeat');
  it('has its own counts and clocks, and says which of them are ours', () => {
    const row = (k: Kind) => { const { official, counts, tags, clock, look, inTest, least, ours } = placeOf(form, k); return [official, counts.join(' '), tags.join(' '), clock, look, often({ inTest }), least, ours]; };
    expect(Object.keys(form.kinds)).toEqual(['repeat', 'picture', 'retell', 'hear-answer']); expect(row('picture')).toEqual(['Describe Image', 'speaking', 'speaking', { is: 'spoken', prepare: 25, speak: 40 }, undefined, '4 to 5 times', 5, ['speak']]); expect(row('repeat')).toEqual(['Repeat Sentence', 'speaking listening', 'speaking listening', { is: 'spoken', prepare: 0, speak: 15 }, 3, '17 times', 17, ['speak', 'look']].map(x => (x === 'speaking listening' ? 'listening speaking' : x)));
    expect(row('retell')).toEqual(['Retell Story', 'listening speaking', 'listening speaking', { is: 'spoken', prepare: 10, speak: 30 }, 3, '4 to 5 times', 5, ['prepare', 'look']]); expect(row('hear-answer')).toEqual(['Story: Listen and Answer', 'listening speaking', 'listening speaking', { is: 'spoken', prepare: 0, speak: 10 }, 3, '4 to 5 times', 5, ['speak', 'look']]); expect((['repeat', 'retell', 'hear-answer'] as const).map(k => !!placeOf(form, k).story)).toEqual([false, true, true]); expect(placeOf(formOf(P), 'retell').story).toBe(undefined);
    expect([isOurs(form, 'repeat'), isOurs(form, 'retell'), isOurs(formOf(P), 'repeat')]).toEqual([true, true, false]); expect(form.silence).toBe(undefined);
  });
  it('is complete with enough of each kind', () => {
    const few = all.filter(i => i.kind !== 'picture'); expect([skillsOfBank({ ...H, bank }), touchedIn({ ...H, bank })]).toEqual([[], ['speaking', 'listening']]); expect(skillsOfBank({ ...H, bank: few })).toEqual(['listening']); expect(touchedIn({ ...H, bank: bank.slice(0, 16) })).toEqual([]); expect(skillsOfBank({ ...H, bank: all })).toEqual(['speaking', 'listening']);
    expect(skillsFrom([{ ...homely(), bank: few }])).toEqual({ [H.id]: ['listening'] }); expect(partlyFrom([{ ...homely(), bank: few }], { [H.id]: ['listening'] })).toEqual({ [H.id]: ['speaking'] }); // a picture to describe is speaking only
  });
  it('has a drawing for every picture, each of its own, and uses them all', () => {
    expect(Object.keys(DRAWINGS)).toEqual([...SCENES]); const as = Object.values(DRAWINGS).map(d => asText(d())); expect(new Set(as).size).toBe(as.length); for (const a of as) { expect(a.match(/NaN|undefined/)).toBe(null); expect(a).not.toContain('<text'); }
    const real = JSON.parse(readFileSync(new URL('../content/pte-home-b1.json', import.meta.url), 'utf8')) as { bank: Item[] }; expect(real.bank.flatMap(i => (i.kind === 'picture' ? [i.scene] : [])).sort()).toEqual([...SCENES].sort());
  });
  it('gives a round of each short kind, one picture, one story to tell again, and no mix', () => { const e = { ...H, bank: all }; expect([hasSaidMix(e), ...(['repeat', 'picture', 'retell', 'hear-answer'] as const).map(k => turnsOf(e, k, 5, () => 0).length)]).toEqual([false, 5, 1, 1, 5]); });
  it('is checked by its own rules', () => {
    const says = (x: object) => checkItems({ ...homely(), ...('bank' in x && { course: undefined }), ...x }).join('\n'), long = (words: number) => ({ bank: [{ ...bank[0]!, recording: { id: bank[0]!.id, speakers: [{ sex: 'f' }], turns: [{ by: 0, text: `${Array.from({ length: words }, () => 'word').join(' ')}.` }] } }] });
    expect(says({})).toBe(''); expect(says(long(13))).toBe(''); expect(says(long(14))).toContain('14, but it must be 6 to 13'); expect(says({ level: 'B2' })).toContain('“level” must be "B1"'); expect(says({ bank: [{ ...bank[0]!, level: 'B2' }] })).not.toBe(''); expect(says({ bank: [banked().bank.find(i => i.kind === 'essay')] })).not.toBe(''); expect(says({ course: { sections: [] } })).toContain('must have the sections speaking-listening');
    const pic = all.find(i => i.kind === 'picture')!, as = (x: object) => says({ bank: [{ ...pic, ...x }] }); expect(as({})).toBe(''); expect(as({ scene: 'moon' })).toContain('there is no picture “moon”'); expect(as({ place: 'Kitchen' })).toContain('must be like'); expect(as({ model: pic.kind === 'picture' ? pic.model.replace('maybe', 'now') : '' })).toContain('a guess'); expect(says({ bank: [pic, { ...pic, id: 'pi-9other', title: 'Another' }] })).toContain('a picture is there twice');
  });
});

describe('PTE Home A2', () => {
  const H = { id: 'pte-home-a2' }, form = formOf(H), all = homelyA2().bank, real = JSON.parse(readFileSync(new URL('../content/pte-home-a2.json', import.meta.url), 'utf8')) as Exam & { bank: Item[] };
  it('has three kinds, and every time is ours', () => {
    expect(Object.keys(form.kinds)).toEqual(['repeat', 'picture', 'retell']); expect(Object.keys(form.kinds).map(k => [placeOf(form, k as Kind).official, often(placeOf(form, k as Kind)), placeOf(form, k as Kind).ours])).toEqual([['Repeat Sentence', '22 to 23 times', ['speak', 'look']], ['Describe Image', '4 to 5 times', ['prepare', 'speak']], ['Retell Story', '4 to 5 times', ['prepare', 'speak', 'look']]]);
    expect(skillsOfBank({ ...H, bank: all })).toEqual(['speaking', 'listening']); expect(form.easy).toBe(true); expect([formOf({ id: 'pte-home-b1' }).easy, formOf(P).easy]).toEqual([undefined, undefined]);
  });
  it('is checked by its own rules', () => {
    const says = (x: object) => checkItems({ ...homelyA2(), ...('bank' in x && { course: undefined }), ...x }).join('\n'), say = all.find(i => i.kind === 'repeat')!, tell = all.find(i => i.kind === 'retell')!, long = (i: Item, words: number) => says({ bank: [{ ...i, recording: { id: i.id, speakers: [{ sex: 'f' }], turns: [{ by: 0, text: `${Array.from({ length: words }, () => 'word').join(' ')}.` }] } }] });
    expect(says({})).toBe(''); expect(long(say, 10)).toBe(''); expect(long(say, 11)).toContain('11, but it must be 5 to 10'); expect(long(tell, 61)).toContain('61, but it must be 45 to 60'); expect(says({ bank: [{ ...say, level: 'B1' }] })).not.toBe(''); expect(says({ bank: [homely().bank.find(i => i.kind === 'hear-answer')] })).not.toBe('');
  });
  it('has each drawing once, and nothing that is at B1 too', () => {
    expect(real.bank.flatMap(i => (i.kind === 'picture' ? [i.scene] : [])).sort()).toEqual([...SCENES].sort()); const b1 = JSON.parse(readFileSync(new URL('../content/pte-home-b1.json', import.meta.url), 'utf8')) as { bank: Item[] }, said = (b: Item[]) => b.flatMap(i => ('recording' in i ? i.recording.turns.map(t => t.text.toLowerCase()) : 'model' in i ? [i.model] : [])), before = new Set(said(b1.bank)), ids = new Set(b1.bank.map(i => i.id)); expect(said(real.bank).filter(x => before.has(x))).toEqual([]); expect(real.bank.filter(i => ids.has(i.id))).toEqual([]);
  });
});

describe('PTE Home A1', () => {
  const H = { id: 'pte-home-a1' }, form = formOf(H), all = homelyA1().bank, file = (l: string) => (JSON.parse(readFileSync(new URL(`../content/pte-home-${l}.json`, import.meta.url), 'utf8')) as { bank: Item[] }).bank, real = file('a1');
  it('has three kinds, and one time of the test itself', () => {
    expect(Object.keys(form.kinds).map(k => [k, placeOf(form, k as Kind).official, often(placeOf(form, k as Kind)), placeOf(form, k as Kind).ours])).toEqual([['repeat', 'Repeat Sentence', '22 times', ['speak', 'look']], ['picture', 'Describe Image', '5 times', ['speak']], ['hear-answer', 'Conversation: Listen and Answer', '5 times', ['speak', 'look']]]); expect(skillsOfBank({ ...H, bank: all })).toEqual(['speaking', 'listening']); expect(form.easy).toBe(true);
  });
  it('is checked by its own rules: two people, and one question', () => {
    const says = (x: object) => checkItems({ ...homelyA1(), ...('bank' in x && { course: undefined }), ...x }).join('\n'), talk = all.find(i => i.kind === 'hear-answer')!, pic = all.find(i => i.kind === 'picture')!; if (talk.kind !== 'hear-answer' || pic.kind !== 'picture') throw new Error();
    expect(says({})).toBe(''); const as = (x: object) => says({ bank: [{ ...talk, ...x }] }), { recording: r } = talk; expect(as({})).toBe(''); expect(as({ asks: [...talk.asks, ...talk.asks] })).toContain('questions'); expect(as({ recording: { ...r, speakers: [{ sex: 'f' }, { sex: 'f' }] } })).toContain('a woman and a man talk here'); expect(as({ recording: { ...r, speakers: [{ sex: 'f' }], turns: [{ by: 0, text: r.turns.map(t => t.text).join(' ') }] } })).toContain('a woman and a man talk here');
    const draw = (model: string) => says({ bank: [{ ...pic, model }] }); expect(draw(pic.model.replace('There is a test here. ', 'This is a test for us. '))).toContain('“There is”'); expect(draw('There is a man here, and he is reading all of the long words.')).toContain('sentences in the model');
  });
  it('has each drawing once, four voices, and nothing that is at another level too', () => {
    expect(real.flatMap(i => (i.kind === 'picture' ? [i.scene] : [])).sort()).toEqual([...SCENES].sort()); const said = (b: Item[]) => b.flatMap(i => ('recording' in i ? i.recording.turns.map(t => t.text.toLowerCase()) : 'model' in i ? [i.model] : [])), others = ['a2', 'b1'].flatMap(file), before = new Set(said(others)), ids = new Set(others.map(i => i.id)); expect(said(real).filter(x => before.has(x))).toEqual([]); expect(real.filter(i => ids.has(i.id))).toEqual([]);
    const { casts } = JSON.parse(readFileSync(new URL('../scripts/audio-pte-home-a1.json', import.meta.url), 'utf8')) as { casts: Record<string, string[]> }; for (const i of real) if (i.kind === 'hear-answer') expect(new Set([...casts[i.id]!, ...casts[`${i.id}-1`]!]).size, `${i.id}: three people, three voices`).toBe(3);
  });
  it('calls two people a conversation, and one question by its name', () => { const one = all.find(i => i.kind === 'hear-answer')!, three = homely().bank.find(i => i.kind === 'hear-answer')!; if (one.kind !== 'hear-answer' || three.kind !== 'hear-answer') throw new Error(); expect([nounOf(one), nounOf(three), headOf(one, 0), headOf(three, 1)]).toEqual(['conversation', 'story', 'The question', 'Question 2 of 3']); });
});

describe('the easy words of the pages', () => {
  const src = readFileSync(new URL('../src/app/items/easy.ts', import.meta.url), 'utf8'), kinds = ['repeat', 'picture', 'retell', 'hear-answer'] as const, all = [...kinds.flatMap(k => [...easyHow(k)!, easyDo(k)!, easyDoor(k)!]), ...Object.values(EASY).flatMap(x => (typeof x === 'string' ? [x] : Object.values(x))), easyMock('25'), easyTimes('25 seconds', '40 seconds', false, { prepare: true, speak: true })];
  it('have short sentences', () => { for (const s of all.flatMap(x => x.split(/(?<=[.?!]) /))) expect(s.split(' ').length, s).toBeLessThanOrEqual(17); expect(src).not.toMatch(/judge how|experimental|publish|afterwards|once\b/i); });
  it('give the times, and say whose they are', () => {
    expect(easyTimes('', '15 seconds', false, { prepare: false, speak: true })).toBe('You have 15 seconds to speak. We chose the time. Pearson does not say how long it is in the test. The microphone starts by itself.');
    expect(easyTimes('25 seconds', '40 seconds', false, { prepare: true, speak: true })).toMatch(/^You have 25 seconds to get ready\. Then you have 40 seconds to speak\. We chose the times\. Pearson does not say how long they are/); expect(easyTimes('25 seconds', '40 seconds', false, { prepare: false, speak: true })).toContain('The time to get ready is the same as in the test. We chose the time to speak.');
    expect([easyHow('essay'), easyDo('figure'), easyDoor('said')]).toEqual([null, null, null]);
  });
});

describe('an exam that tests only two skills', () => {
  const two = ['speaking', 'listening'] as const, all = { x: two, y: ['speaking', 'listening', 'reading', 'writing'] } as const;
  it('has nothing missing when it has both, and is still not one with four', () => {
    expect(missing('x', all, two)).toEqual([]); expect(missing('x', all)).toEqual(['reading', 'writing']); expect(missing('x', { x: [] }, two)).toEqual(['speaking', 'listening']); expect([allFour({ x: two }), allFour(all), allFour({})]).toEqual([false, true, false]);
    expect(notHere(two, [], two)).toBe(''); expect(notHere([], two, two)).toBe('Speaking and listening are not complete yet.'); expect(notHere(['speaking'], [], two)).toBe('Listening is not here yet.'); expect(isHere(two, [], two)).toBe('This app has exercises for both skills of this exam: speaking and listening.');
  });
});
