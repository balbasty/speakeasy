import { describe, expect, it } from 'vitest';
import { heardMarks, isBegun, limitIn, placed, proofsOf } from '../src/app/lib/paper.ts';
import type { Block, Stretch } from '../src/app/lib/types.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { hearing, writer } from './fixture/content.ts';

const because = (proof: string) => ({ why: 'Because.', proof }), item = (n: number, answer: string) => ({ id: `q-${n}`, n, text: `place ${n}`, answer, ...because(`said ${n}`) });
const match: Extract<Block, { type: 'match' }> = { type: 'match', ask: 'What is said about each place?', once: true, options: ['A', 'B', 'C', 'D'].map(letter => ({ letter, text: `thing ${letter}` })), items: [item(1, 'C'), item(2, 'A')], unused: [{ letter: 'B', why: 'No.' }, { letter: 'D', why: 'No.' }] };
const some: Extract<Block, { type: 'truths' }> = { type: 'truths', id: 'q-3-4', ask: 'Which two?', numbers: [3, 4], options: ['A', 'B', 'C', 'D', 'E'].map((letter, i) => ({ letter, text: letter, correct: i === 1 || i === 4, ...because(`words ${letter}`) })) };
const gaps: Extract<Block, { type: 'gaps' }> = { type: 'gaps', limit: { words: 1, number: true }, groups: [{ text: 'Day: [5]\nFor: [6] weeks', items: [{ id: 'q-5', n: 5, sentence: 'Day: ___', answer: 'Thursday', accept: ['Thursday'], ...because('on Thursday') }, { id: 'q-6', n: 6, sentence: 'For: ___ weeks', answer: 'six', accept: ['six', '6'], ...because('six weeks') }] }] };

describe('the questions of something that is heard once', () => {
  it('have a mark for each right letter', () => { expect(heardMarks(match, { 'q-1': 'C', 'q-2': 'B' })).toEqual({ right: 1, of: 2 }); expect(heardMarks(match, {})).toEqual({ right: 0, of: 2 }); });
  it('have a mark for each of several right ones, in any order', () => { expect(['BE', 'AB', 'B', '', 'CD'].map(x => heardMarks(some, { 'q-3-4': x }).right)).toEqual([2, 1, 1, 0, 0]); expect(heardMarks(some, {}).of).toBe(2); });
  it('take typed words in every form that counts, and none with a wrong letter or a word too many', () => { expect(['thursday', 'Thurzday', 'on Thursday', 'the thursday.'].map(x => heardMarks(gaps, { 'q-5': x }).right)).toEqual([1, 0, 0, 1]); expect(heardMarks(gaps, { 'q-5': 'Thursday', 'q-6': '6' })).toEqual({ right: 2, of: 2 }); });
  it('say what an answer may be made of', () => { expect(([[1], [1, true], [2], [2, true], [3, false]] as const).map(([words, number]) => limitIn({ words, ...(number !== undefined && { number }) }))).toEqual(['One word only.', 'One word, a number, or both.', 'At most two words.', 'At most two words, and a number if needed.', 'At most three words.']); });
  it('give a letter to one question only', () => { expect(placed(match, { 'q-1': 'C', x: 'y' }, 'q-2', 'C')).toEqual({ 'q-1': '', 'q-2': 'C', x: 'y' }); });
  it('are begun with the first answer', () => { for (const [q, id] of [[match, 'q-2'], [some, 'q-3-4'], [gaps, 'q-6']] as const) { expect(isBegun(q, { [id]: 'A' })).toBe(true); expect(isBegun(q, { [id]: ' ', other: 'A' })).toBe(false); } });
  it('show the words for every right answer, and for no wrong one', () => { expect(proofsOf({ id: 'a', title: 'A', subject: 'a', recording: { id: 'r', speakers: [], turns: [] }, questions: [match, some, gaps] } as Stretch)).toEqual([{ n: 1, proof: 'said 1' }, { n: 2, proof: 'said 2' }, { n: 'B', proof: 'words B' }, { n: 'E', proof: 'words E' }, { n: 5, proof: 'on Thursday' }, { n: 6, proof: 'six weeks' }]); });
  it('are not for LanguageCert General, neither to hear nor to read', () => {
    const heard = structuredClone(hearing()), read = structuredClone(writer()); (heard.dialogues!.items[0] as unknown as { questions: Block }).questions = match; read.texts!.papers[0]!.questions[0] = match;
    expect(checkExam(heard).join('\n')).toContain('must be “choose”'); expect(checkExam(read).join('\n')).toContain('must be “which”');
  });
});
