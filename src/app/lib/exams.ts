import type { Exam, ExamId, Level } from './types.ts';

/** The exams that the app offers. Each has its content in a file of its own, which is loaded only when it is needed and is stored with the app. */
export interface Offered { id: ExamId; provider: string; name: string; level: Level; load: () => Promise<Exam> }
export const EXAMS: readonly Offered[] = [
  { id: 'gese-7', provider: 'Trinity', name: 'GESE Grade 7', level: 'B2', load: () => import('#content/gese-7').then(m => m.default as Exam) },
];
export const DEFAULT = EXAMS[0]!;
export const offered = (id: ExamId): Offered => EXAMS.find(e => e.id === id) ?? DEFAULT;
/** Which exam the screens are about: the chosen one, or the first while none is chosen. `null` if this version of the app does not have it. */
export const inUse = (chosen: ExamId | null): ExamId | null => (chosen === null ? DEFAULT.id : EXAMS.some(e => e.id === chosen) ? chosen : null);
/** The content of an exam, or null if it could not be loaded. */
export const loadExam = (id: ExamId): Promise<Exam | null> => offered(id).load().catch(() => null);

export const soundsOf = (exam: Exam) => `./audio/${exam.id}/`;
/** What a practice was about, in words, from the ids stored with it. Ids that no longer exist are left out. */
export function aboutNames(exam: Exam | null, ids: readonly string[]): string[] {
  if (!exam) return [];
  const names = new Map([...(exam.interactive?.tasks ?? []), ...exam.conversation.areas].map(x => [x.id, x.title]));
  return ids.flatMap(id => names.get(id) ?? []);
}
