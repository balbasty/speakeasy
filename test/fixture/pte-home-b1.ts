import { SCENES, type Course, type Item, type SceneId } from '../../src/app/items/types.ts';
import type { Exam, Recording } from '../../src/app/lib/types.ts';
import { banked } from './bank.ts';

const pad = (n: number) => String(n).padStart(3, '0'), list = <T>(of: number, f: (n: number) => T): T[] => Array.from({ length: of }, (_, k) => f(k + 1)), says = (id: string, text: string, sex: 'f' | 'm' = 'f'): Recording => ({ id, speakers: [{ sex }], turns: [{ by: 0, text }] });
const fake = 'These made-up words are only here for the tests, and they tell nobody anything.', story = (n: number) => `${list(5, () => fake).join(' ')} This is number ${'ten '.repeat(n)}here.`;
const sentence = (n: number): Item => { const id = `rh-9${pad(n)}`; return { kind: 'repeat', id, title: `Fake words ${n}`, level: 'B1', recording: says(id, `These made-up words are only here${' and there'.repeat((n - 1) % 3)} for the tests.`, n % 2 ? 'f' : 'm') }; };
const tell = (n: number): Item => { const id = `th-9${pad(n)}`; return { kind: 'retell', id, title: `Fake tale ${n}`, level: 'B1', recording: says(id, story(n)), points: ['This is the made-up point 1.', 'This is the made-up point 2.', 'This is the made-up point 3.', 'This is the made-up point 4.'], model: list(4, () => fake).join(' ') }; };
/** The drawings are the real ones, and what is said about them is made up. */
const draw = (scene: SceneId): Item => ({ kind: 'picture', id: `pi-9${scene}`, title: `Fake picture of ${scene}`, level: 'B1', scene, place: 'a place for tests', shows: list(3, () => fake).join(' '), points: ['This is the made-up point 1.', 'This is the made-up point 2.', 'This is the made-up point 3.'], model: `I can see made-up words. Somebody is reading, and maybe they are laughing. ${list(3, () => fake).join(' ')}` });
/** The same three answers in each, so that a test can type them. */
const ask = (n: number): Item => { const id = `qh-9${pad(n)}`; return { kind: 'hear-answer', id, title: `Fake questions ${n}`, level: 'B1', recording: says(id, `${story(n)} Then come a marble, twelve lanterns and a hairdresser.`), asks: [
  { recording: says(`${id}-1`, 'What is the first thing?', 'm'), accept: ['a marble', 'marble stone', 'small marble', 'round marble', 'glass marble'], not: ['warble'] }, { recording: says(`${id}-2`, 'How many lamps come after it?', 'm'), accept: ['twelve', 'twelve lanterns'] }, { recording: says(`${id}-3`, 'Who comes last of all?', 'm'), accept: ['a hairdresser'] }] }; };
const courseOf = (sentences: number, others: number): Course => ({ sections: [{ id: 'speaking-listening', minutes: 22, blocks: [{ kind: 'repeat', count: sentences }, { kind: 'picture', count: others }, { kind: 'retell', count: others }, { kind: 'hear-answer', count: others }] }] }), COURSE = courseOf(17, 4);
/** An exam of many short items that tests only speaking and listening, each in its four kinds. */
export const homely = (): Exam & Required<Pick<Exam, 'bank'>> => { const rest = banked(); return { ...rest, course: COURSE, id: 'pte-home-b1', name: 'PTE Home B1', level: 'B1', source: 'https://www.pearsonpte.com/pte-home/pte-home-b1/', bank: [...list(20, sentence), ...SCENES.map(draw), ...list(8, tell), ...list(12, ask)] }; };
/** In the browser, a mock exam is short. */
export const SHORT: Course = courseOf(2, 1);
export default { ...homely(), course: SHORT };
