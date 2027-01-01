import { SCENES, type Course, type Item, type SceneId } from '../../src/app/items/types.ts';
import type { Exam, Recording } from '../../src/app/lib/types.ts';
import { banked } from './bank.ts';

const pad = (n: number) => String(n).padStart(3, '0'), list = <T>(of: number, f: (n: number) => T): T[] => Array.from({ length: of }, (_, k) => f(k + 1)), says = (id: string, text: string, sex: 'f' | 'm' = 'f'): Recording => ({ id, speakers: [{ sex }], turns: [{ by: 0, text }] });
const fake = 'These made-up words are only here for the tests, and they tell nobody anything.';
const sentence = (n: number): Item => { const id = `rl-8${pad(n)}`; return { kind: 'repeat', id, title: `Easy words ${n}`, level: 'A2', recording: says(id, 'These made-up words are only for the tests.', n % 2 ? 'f' : 'm') }; };
const tell = (n: number): Item => { const id = `tl-8${pad(n)}`; return { kind: 'retell', id, title: `Easy tale ${n}`, level: 'A2', recording: says(id, `${list(3, () => fake).join(' ')} This is number ${'ten '.repeat(n)}here.`), points: ['This is the easy point 1.', 'This is the easy point 2.', 'This is the easy point 3.'], model: list(3, () => fake).join(' ') }; };
const draw = (scene: SceneId): Item => ({ kind: 'picture', id: `pl-8${scene}`, title: `Easy picture of ${scene}`, level: 'A2', scene, place: 'a place for tests', shows: list(3, () => fake).join(' '), points: ['This is the easy point 1.', 'This is the easy point 2.', 'This is the easy point 3.'], model: `I can see made-up words. Somebody is reading, and maybe they are laughing. ${list(2, () => fake).join(' ')}` });
const courseOf = (sentences: number, others: number): Course => ({ sections: [{ id: 'speaking-listening', minutes: 20, blocks: [{ kind: 'repeat', count: sentences }, { kind: 'picture', count: others }, { kind: 'retell', count: others }] }] });
/** PTE Home at A2: three kinds, and easy words on the pages. */
export const homelyA2 = (): Exam & Required<Pick<Exam, 'bank'>> => ({ ...banked(), course: courseOf(22, 5), id: 'pte-home-a2', name: 'PTE Home A2', level: 'A2', source: 'https://www.pearsonpte.com/pte-home/pte-home-a2/', bank: [...list(25, sentence), ...SCENES.map(draw), ...list(8, tell)] });
/** In the browser, a mock exam is short. */
export default { ...homelyA2(), course: courseOf(2, 1) };
