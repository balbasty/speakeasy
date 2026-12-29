import { IELTS_UKVI, MARKED_LISTENING, MARKED_READING, MARKED_WRITING } from '../../config.ts';
import { preparing, type State } from './state.ts';
import { LEVELS, listensOf, type Exam, type ExamId, type Level } from './types.ts';

/** The exams that the app offers. Each has its content in a file of its own, which is loaded only when it is needed and is stored with the app. */
export interface Offered {
  id: ExamId; provider: string; name: string; level: Level; skills: string; minutes: number;
  listed: boolean; // whether it is on the list of tests that GOV.UK approves for visas: see LIST. The app only says what the list says
  /** For one that is not on the list, but that its provider offers for visas or settlement: what the provider says, and where. The label then says “not yet”. That rests on the provider's words, and is no promise by GOV.UK. */
  awaited?: { says: string; url: string };
  /** For one test that covers several levels: which ones. `level` is then the one that the app practises. */
  levels?: string;
  /** What nobody may miss before choosing it. The chooser says it first. */
  notes?: string[];
  hidden?: true; // not finished: nothing offers it, but its content and its parts work for a device that has it chosen
  load: () => Promise<Exam>;
}
/** The list of approved tests, and the day somebody last read it. Read it again, and change this, before every release. */
export const LIST = { url: 'https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt', checked: '2026-12-28' };
export const ALL: readonly Offered[] = [
  { id: 'gese-5', provider: 'Trinity', name: 'GESE Grade 5', level: 'B1', skills: 'Speaking and listening', minutes: 10, listed: true, load: () => import('#content/gese-5').then(m => m.default as Exam) },
  { id: 'languagecert-b1', provider: 'LanguageCert', name: 'International ESOL SELT B1 (Speaking & Listening)', level: 'B1', skills: 'Speaking and listening', minutes: 13, listed: true, load: () => import('#content/languagecert-b1').then(m => m.default as Exam) },
  { id: 'ielts-life-b1', provider: 'IELTS', name: 'Life Skills B1 (Speaking and Listening)', level: 'B1', skills: 'Speaking and listening', minutes: 22, listed: true, load: () => import('#content/ielts-life-b1').then(m => m.default as Exam) },
  { id: 'ise-2', provider: 'Trinity', name: 'ISE II (Integrated Skills in English)', level: 'B2', skills: 'Speaking, listening, reading and writing', minutes: 140, listed: true, load: () => import('#content/ise-2').then(m => m.default as Exam) },
  { id: 'languagecert-general', provider: 'LanguageCert', name: 'General SELT', level: 'B2', levels: 'A2 to C1', ...(MARKED_WRITING ? { skills: 'Speaking, listening, reading and writing', minutes: 142 } : MARKED_READING ? { skills: 'Speaking, listening and reading', minutes: 97 } : MARKED_LISTENING ? { skills: 'Speaking and listening', minutes: 47 } : { skills: 'Speaking', minutes: 12 }), listed: true,
    notes: [...(MARKED_WRITING ? [] : [MARKED_READING ? 'Speaking, listening and reading for now. Writing is not here yet.' : MARKED_LISTENING ? 'Speaking and listening for now. Reading and writing are not here yet.' : 'Only speaking for now. Listening, reading and writing are not here yet.']), 'One test for levels A2 to C1. For B2 you need 60 or more in each skill.'], load: () => import('#content/languagecert-general').then(m => m.default as unknown as Exam) },
  ...(IELTS_UKVI ? [{ id: 'ielts-ukvi', provider: 'IELTS', name: 'General Training (for UKVI)', level: 'B2', levels: 'B1 to C2', skills: 'Speaking', minutes: 13, listed: true,
    notes: ['Only speaking for now. Listening, reading and writing are not here yet.', 'The speaking is the same in Academic.', 'One test for levels B1 to C2. For B2 you need 5.5 in each skill.'], load: () => import('#content/ielts-ukvi').then(m => m.default as unknown as Exam) } satisfies Offered] : []),
  { id: 'gese-7', provider: 'Trinity', name: 'GESE Grade 7', level: 'B2', skills: 'Speaking and listening', minutes: 15, listed: false,
    awaited: { says: 'Trinity offers it for settlement applications from 26 March 2027', url: 'https://www.trinitycollege.com/qualifications/SELT/ukvi' }, load: () => import('#content/gese-7').then(m => m.default as Exam) },
];
/** Those that a learner can choose. */
export const EXAMS = ALL.filter(e => !e.hidden);
/** One of the list. Only for an id that comes from `inUse` or from the content of an exam. */
export const offered = (id: ExamId): Offered => ALL.find(e => e.id === id)!;
/** “level B2”, or “levels A2 to C1” */
export const levelOf = (e: Offered): string => (e.levels ? `levels ${e.levels}` : `level ${e.level}`);
/** Which exam the screens are about: the one that the learner prepares for, or null for none, and for one that this version of the app does not have. */
export const inUse = (s: Pick<State, 'exam' | 'exams'>): ExamId | null => ALL.find(e => e.id === preparing(s))?.id ?? null;
/** The content of an exam, or null if it could not be loaded. */
export const loadExam = (id: ExamId): Promise<Exam | null> => offered(id).load().catch(() => null);
/** The list in the order of a chooser: by level, the easiest first, and then by who gives the exam. */
export const byLevel = (all: readonly Offered[] = EXAMS): { level: Level; providers: { provider: string; exams: Offered[] }[] }[] => LEVELS.flatMap(level => {
  const of = all.filter(e => e.level === level), names = [...new Set(of.map(e => e.provider))].sort();
  return of.length ? [{ level, providers: names.map(provider => ({ provider, exams: of.filter(e => e.provider === provider) })) }] : [];
});

export const soundsOf = (exam: Exam) => `./audio/${exam.id}/`;
/** What a practice was about, in words, from the ids stored with it. Ids that no longer exist are left out. */
export function aboutNames(exam: Exam | null, ids: readonly string[]): string[] {
  if (!exam) return [];
  const names = new Map([...(exam.interactive?.tasks ?? []), ...(exam.conversation?.areas ?? []), ...(exam.personal?.areas ?? []).flatMap(a => a.questions.map(q => ({ id: q.id, title: a.title }))),
    ...(exam.roleplay?.plays ?? []), ...(exam.decide?.tasks ?? []), ...(exam.listening?.texts ?? []), ...(exam.talk?.topics ?? []), ...(exam.aloud?.passages ?? []), ...(exam.report?.recordings ?? []), ...(exam.personal?.together ?? []), ...(exam.ask?.talks ?? []), ...(exam.recordings?.pairs ?? []), ...(exam.discuss?.talks ?? []), ...listensOf(exam), ...(exam.words?.papers ?? []), ...(exam.missing?.papers ?? []), ...(exam.reading?.papers ?? []), ...(exam.texts?.papers ?? []), ...(exam.sources?.tasks ?? []), ...(exam.writing?.tasks ?? [])].map(x => [x.id, x.title]));
  return [...new Set(ids.flatMap(id => names.get(id) ?? []))];
}
