import { SCENES, type Course, type Item, type SceneId } from '../../src/app/items/types.ts';
import type { Exam, Recording } from '../../src/app/lib/types.ts';
import { banked } from './bank.ts';

const pad = (n: number) => String(n).padStart(3, '0'), list = <T>(of: number, f: (n: number) => T): T[] => Array.from({ length: of }, (_, k) => f(k + 1)), says = (id: string, text: string, sex: 'f' | 'm' = 'f'): Recording => ({ id, speakers: [{ sex }], turns: [{ by: 0, text }] });
const sentence = (n: number): Item => { const id = `rs-7${pad(n)}`; return { kind: 'repeat', id, title: `Short words ${n}`, level: 'A1', recording: says(id, 'These words are for tests.', n % 2 ? 'f' : 'm') }; };
const draw = (scene: SceneId): Item => ({ kind: 'picture', id: `ps-7${scene}`, title: `Short picture of ${scene}`, level: 'A1', scene, place: 'a place for tests', shows: list(3, () => 'These made-up words are only here for the tests, and they tell nobody anything.').join(' '), points: ['This is the short point 1.', 'This is the short point 2.', 'This is the short point 3.'], model: 'I can see made-up words. There is a test here. A man is reading the words.' });
/** Two people, and one question. The answer is the same in each, so that a test can type it. */
const talk = (n: number): Item => { const id = `qt-7${pad(n)}`; return { kind: 'hear-answer', id, title: `Short talk ${n}`, level: 'A1', recording: { id, speakers: [{ sex: 'f' }, { sex: 'm' }], turns: [{ by: 0, text: 'Hello. What is in the big box?' }, { by: 1, text: 'There is an old marble in the box.' }, { by: 0, text: 'Is it nice?' }, { by: 1, text: 'Yes, it is.' }] }, asks: [{ recording: says(`${id}-1`, 'What does the man have?'), accept: ['a marble', 'an old marble'] }] }; };
const courseOf = (sentences: number, others: number): Course => ({ sections: [{ id: 'speaking-listening', minutes: 16, blocks: [{ kind: 'repeat', count: sentences }, { kind: 'picture', count: others }, { kind: 'hear-answer', count: others }] }] });
/** PTE Home at A1: three kinds, and two people talk before one question. */
export const homelyA1 = (): Exam & Required<Pick<Exam, 'bank'>> => ({ ...banked(), course: courseOf(22, 5), id: 'pte-home-a1', name: 'PTE Home A1', level: 'A1', source: 'https://www.pearsonpte.com/pte-home/pte-home-a1/', bank: [...list(25, sentence), ...SCENES.map(draw), ...list(8, talk)] });
/** In the browser, a mock exam is short. */
export default { ...homelyA1(), course: courseOf(2, 1) };
