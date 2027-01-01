import type { Exam } from '../../src/app/lib/types.ts';
import { banked } from './bank.ts';

/** An exam of many short items that tests only speaking and listening, and has one kind of them yet. */
export const homely = (): Exam & Required<Pick<Exam, 'bank'>> => { const { course: _, ...rest } = banked(); return { ...rest, id: 'pte-home-b1', name: 'PTE Home B1', level: 'B1', source: 'https://www.pearsonpte.com/pte-home/pte-home-b1/',
  bank: Array.from({ length: 20 }, (_, n) => ({ kind: 'repeat', id: `rh-9${String(n + 1).padStart(3, '0')}`, title: `Fake words ${n + 1}`, level: 'B1', recording: { id: `rh-9${String(n + 1).padStart(3, '0')}`, speakers: [{ sex: n % 2 ? 'm' : 'f' }], turns: [{ by: 0, text: `These made-up words are only here${' and there'.repeat(n % 3)} for the tests.` }] } })) }; };
export default homely();
