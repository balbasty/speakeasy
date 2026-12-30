import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { general } from '../src/app/general/content.ts';
import { outcomeOf } from '../src/app/items/ear.ts';
import { againstOf, answerIn, compared, soundsFor, wordsIn } from '../src/app/items/heard.ts';
import { isSpoken, type Spoken } from '../src/app/items/say.ts';
import type { Item } from '../src/app/items/types.ts';

const bank = (JSON.parse(readFileSync(new URL('../content/pte-academic.json', import.meta.url), 'utf8')) as { bank: Item[] }).bank, spoken = bank.filter(isSpoken), FINE = { none: false, lost: [], more: [] };

describe('what the app heard, beside the words that were to be said', () => {
  const TEXT = 'Many of the world’s largest cities grew up beside a river, and boats carried goods.';
  it.each([['the same words', TEXT], ['other signs and capitals', 'many of the worlds largest cities grew up beside a river and boats carried goods'], ['small words lost, changed and added', 'Many the world’s largest cities, they grew beside the river. And a boats carried some goods'],
    ['-s and -ed lost', 'Many of the world largest city grew up beside a river and boat carry goods'], ['a word that is said twice', 'Many of the world’s largest largest cities grew up beside a river river and boats carried goods.'], ['“um”', 'Um, many of the world’s largest cities, uh, grew up beside a river and boats carried goods.']])('says nothing about %s', (_, heard) => { expect(compared(TEXT, heard)).toEqual(FINE); });
  it.each([['The programme begins in the centre at twenty-five past eight', 'The program begins in the center at 25 past ate'], ['It was built in 1995 for £2,000', 'It was built in nineteen ninety-five for two thousand pounds'], ['We organise the weekend', 'We organize the week end'], ['Whose neighbour labelled the grey tyres?', 'Whose neighbor labeled the gray tires'], ['I would write to the whole café next week', 'I wood right to the hole cafe next weak'], ['The doctor practises here', 'The Dr practices here']])('takes “%s” and “%s” as the same', (a, b) => { expect(compared(a, b)).toEqual(FINE); expect(compared(b, a)).toEqual(FINE); });
  it('names a word that is lost, with what was heard in its place', () => {
    expect(compared(TEXT, TEXT.replace('largest ', ''))).toEqual({ ...FINE, lost: [{ text: 'largest', heard: '' }] });
    expect(compared(TEXT, TEXT.replace('river', 'forest'))).toEqual({ ...FINE, lost: [{ text: 'river', heard: 'forest' }] });
    expect(compared(TEXT, TEXT.replace('boats carried goods', 'both scary'))).toEqual({ ...FINE, lost: [{ text: 'boats carried goods', heard: 'both scary' }] });
    expect(compared(TEXT, 'Many of the world’s largest cities')).toEqual({ ...FINE, lost: [{ text: 'grew up beside a river, and boats carried goods'.replace(',', ''), heard: '' }] });
  });
  it('puts a changed word beside the right one, whatever small words are around', () => { expect(compared('They grew up beside a river. The water was clean.', 'They grew up beside the sea. The water was clean.')).toEqual({ ...FINE, lost: [{ text: 'river', heard: 'sea' }] }); expect(compared('It ends in March, and not before.', 'It ends in May and not before.')).toEqual({ ...FINE, lost: [{ text: 'March', heard: 'May' }] }); expect(compared('Today it rains', 'To day it rains')).toEqual(FINE); });
  it('names an added word', () => { expect(compared('Your card opens this door.', 'Your student card also opens this door.')).toEqual({ ...FINE, more: ['student', 'also'].filter(w => !wordsIn(w)[0]!.small) }); });
  it('says that it recognised nothing, and copes with nothing', () => { expect(compared(TEXT, 'We like tea').none).toBe(true); expect(compared(TEXT, '').none).toBe(true); expect(compared('', '')).toMatchObject({ lost: [], more: [] }); expect(compared('Is it that?', 'Is it that?')).toEqual(FINE); });
  it('is bounded', () => { const long = compared('word '.repeat(9000), '<b>x</b> '.repeat(9000)); expect(JSON.stringify(long).length).toBeLessThan(3000); });
  it('finds every text of the exam in itself', () => { for (const i of spoken) { const a = againstOf(i); if (a.is === 'text') expect(compared(a.text, a.text), i.id).toEqual(FINE); } });
  // What Moonshine tiny really wrote for our own clips, each said right by a computer voice.
  it('leaves harmless differences of the model alone', () => { for (const [text, heard] of [['I’d like to realise it at once.', 'I like to realize it. At once.'], ['She’s forty and they’re eighteen.', 'She is 40 and they are 18.'], ['Have you got any opinions?', 'Have you got opinion?']] as const) expect(compared(text, heard)).toEqual(FINE); });
});

describe('a right answer among the words', () => {
  const answers = spoken.flatMap(i => (i.kind === 'short-answer' ? [i] : []));
  it('is found alone and in a sentence, for every question', () => { for (const i of answers) { const a = againstOf(i); if (a.is !== 'answer') throw new Error(); for (const x of i.accept) { expect(answerIn(a.accept, x), `${i.id} ${x}`).not.toBeNull(); expect(answerIn(a.accept, `Um, I think it’s ${x}.`), `${i.id} ${x}`).not.toBeNull(); } expect(answerIn(a.accept, 'I do not know, sorry.')).toBeNull(); expect(answerIn(a.accept, '')).toBeNull(); } });
  it('is not found where only the question is said again, unless it names the answers to choose from', () => { expect(answers.filter(i => { const a = againstOf(i); return a.is === 'answer' && !/ or /.test(i.recording.turns[0]!.text) && answerIn(a.accept, i.recording.turns[0]!.text) !== null; }).map(i => i.id)).toEqual([]); });
  it('needs all its words, in their order', () => { expect(answerIn(['bus stop'], 'at the bus stop')).toBe('bus stop'); expect(answerIn(['bus stop'], 'stop the bus')).toBeNull(); });
});

it('knows what each kind is compared with', () => { expect(new Set(spoken.map(i => `${i.kind} ${againstOf(i as Spoken).is}`))).toEqual(new Set(['read-aloud text', 'repeat text', 'short-answer answer', 'intro free', 'figure free', 'retell free', 'discussion free', 'situation free'])); });
it('names a sound to work on only where a close word was heard', () => {
  const of = (text: string, heard: string) => soundsFor([{ text, heard }], general.sounds);
  expect(of('ship', 'sheep')).toEqual([{ word: 'ship', topic: general.sounds.find(t => t.pairs.some(p => p.includes('ship')))!.name }]); expect(of('road', 'train')).toEqual([]); expect(of('end', '')).toEqual([]); expect(of('green fish', 'sheep')).toEqual([]); expect(of('xylophone', 'xylophon')).toEqual([]);
});

describe('words that no page should repeat', () => {
  it('leads to help, or to nothing', () => { expect(outcomeOf('I want to kill myself')).toEqual({ is: 'help', why: 'distress' }); expect(outcomeOf('I will kill my neighbour tomorrow')).toEqual({ is: 'help', why: 'threat' }); expect(outcomeOf('Send me nudes')).toEqual({ is: 'unsure' }); expect(outcomeOf('')).toEqual({ is: 'quiet' }); expect(outcomeOf('A river')).toEqual({ is: 'done', heard: 'A river' }); });
  it('does not stop for anything that the exam gives somebody to say', () => { for (const i of spoken) for (const t of ['text' in i ? i.text : '', 'model' in i ? i.model : '', 'prompt' in i ? i.prompt : '', ...('recording' in i ? i.recording.turns.map(x => x.text) : []), ...(i.kind === 'short-answer' ? i.accept : [])]) if (t) expect(outcomeOf(t).is, `${i.id}: ${t}`).toBe('done'); });
});
