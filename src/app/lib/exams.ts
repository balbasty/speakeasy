import type { Skill } from '../../config.ts';
import { bringDrawings } from '../items/drawn.ts';
import { FOUR, academicIn, isIn, skillsOf } from './skills.ts';
import { preparing, type State } from './state.ts';
import { LEVELS, SECTIONS, STUDIES, TIERS, listensOf, type Exam, type ExamId, type Level } from './types.ts';

/** The exams that the app offers. Each has its content in a file of its own, which is loaded only when it is needed and is stored with the app. */
export interface Offered {
  id: ExamId; provider: string; level: Level;
  name: string; // the short one, without the provider, the level or the skills where the tags say them. The full one, which people need for booking, is in the content
  skills: readonly Skill[]; minutes: number; // of the whole real exam, also where the app has only some of the skills
  listed: boolean; // whether it is on the list of tests that GOV.UK approves for visas: see LIST. The app only says what the list says
  /** For one that is not on the list, but that its provider offers for visas or settlement: what the provider says, and where. The tag then says “not yet”. That rests on the provider's words, and is no promise by GOV.UK. */
  awaited?: { says: string; url: string };
  /** For one test that covers several levels: which ones. `level` is then the one that the app practises. */
  levels?: string;
  /** For the same: what the level that the app practises asks for. The list does not say it, only the pages of the chosen exam. */
  scores?: string;
  computer?: true; // a computer asks, and no examiner: as in the content, for the pages that do not have that
  where?: string; // where it can be taken, if that is not everywhere: a tag of its own
  hidden?: true; // not finished: nothing offers it, but its content and its parts work for a device that has it chosen
  load: () => Promise<Exam>;
}
/** The list of approved tests, and the day somebody last read it. Read it again, and change this, before every release. */
export const LIST = { url: 'https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt', checked: '2026-12-31', /** When the rules for visas and settling were read. */ rules: '2026-12-28' };
const SPOKEN: readonly Skill[] = ['speaking', 'listening'];
export const ALL: readonly Offered[] = [
  { id: 'gese-2', provider: 'Trinity', name: 'GESE Grade 2', level: 'A1', skills: SPOKEN, minutes: 6, listed: true, load: () => Promise.all([import('#content/gese-2'), bringDrawings()]).then(([m]) => m.default as unknown as Exam) },
  { id: 'gese-3', provider: 'Trinity', name: 'GESE Grade 3', level: 'A2', skills: SPOKEN, minutes: 7, listed: true, load: () => Promise.all([import('#content/gese-3'), bringDrawings()]).then(([m]) => m.default as unknown as Exam) },
  { id: 'gese-5', provider: 'Trinity', name: 'GESE Grade 5', level: 'B1', skills: SPOKEN, minutes: 10, listed: true, load: () => import('#content/gese-5').then(m => m.default as Exam) },
  { id: 'languagecert-b1', provider: 'LanguageCert', name: 'International ESOL SELT B1', level: 'B1', skills: SPOKEN, minutes: 13, listed: true, load: () => import('#content/languagecert-b1').then(m => m.default as Exam) },
  { id: 'ielts-life-b1', provider: 'IELTS', name: 'Life Skills B1', level: 'B1', skills: SPOKEN, minutes: 22, listed: true, load: () => import('#content/ielts-life-b1').then(m => m.default as Exam) },
  { id: 'ise-2', provider: 'Trinity', name: 'ISE II', level: 'B2', skills: FOUR, minutes: 140, listed: true, load: () => import('#content/ise-2').then(m => m.default as Exam) },
  { id: 'languagecert-general', provider: 'LanguageCert', name: 'General SELT', level: 'B2', levels: 'A2 to C1', scores: 'For B2 you need 60 or more in each skill.', skills: FOUR, minutes: 142, listed: true, load: () => import('#content/languagecert-general').then(m => m.default as unknown as Exam) },
  ...(skillsOf('languagecert-academic').length ? [{ id: 'languagecert-academic', provider: 'LanguageCert', name: 'Academic SELT', level: 'B2', levels: 'B1 to C2', scores: 'For B2 you need 60 or more in each skill.', skills: FOUR, minutes: 154, listed: true, load: () => import('#content/languagecert-academic').then(m => m.default as Exam) } satisfies Offered] : []),
  ...(skillsOf('ielts-ukvi').length ? [{ id: 'ielts-ukvi', provider: 'IELTS', name: academicIn('ielts-ukvi').length ? 'General Training or Academic (for UKVI)' : 'General Training (for UKVI)', level: 'B2', levels: 'B1 to C2', scores: 'For B2 you need 5.5 in each skill.', skills: FOUR, minutes: 165, listed: true, load: () => import('#content/ielts-ukvi').then(m => m.default as unknown as Exam) } satisfies Offered] : []),
  ...(isIn('pte-academic') ? [{ id: 'pte-academic', provider: 'Pearson', name: 'PTE Academic UKVI', level: 'B2', levels: 'B1 to C2', scores: 'For B2 you need 59 or more in each skill.', skills: FOUR, minutes: 120, listed: true, load: () => import('#content/pte-academic').then(m => m.default as Exam) } satisfies Offered] : []),
  ...(isIn('pte-home-a1') ? [{ id: 'pte-home-a1', provider: 'Pearson', name: 'PTE Home', level: 'A1', skills: SPOKEN, minutes: 22, listed: true, computer: true, load: () => Promise.all([import('#content/pte-home-a1'), bringDrawings()]).then(([m]) => m.default as Exam) } satisfies Offered] : []),
  ...(isIn('pte-home-a2') ? [{ id: 'pte-home-a2', provider: 'Pearson', name: 'PTE Home', level: 'A2', skills: SPOKEN, minutes: 25, listed: true, computer: true, load: () => Promise.all([import('#content/pte-home-a2'), bringDrawings()]).then(([m]) => m.default as Exam) } satisfies Offered] : []),
  ...(isIn('pte-home-b1') ? [{ id: 'pte-home-b1', provider: 'Pearson', name: 'PTE Home', level: 'B1', skills: SPOKEN, minutes: 22, listed: true, computer: true, load: () => Promise.all([import('#content/pte-home-b1'), bringDrawings()]).then(([m]) => m.default as Exam) } satisfies Offered] : []),
  ...(skillsOf('skills-b1').length ? [{ id: 'skills-b1', provider: 'PSI', name: 'Skills for English UKVI', level: 'B1', skills: FOUR, minutes: 174, listed: true, computer: true, where: 'Only outside the UK', load: () => import('#content/skills-b1').then(m => m.default as Exam) } satisfies Offered] : []),
  ...(skillsOf('skills-b2').length ? [{ id: 'skills-b2', provider: 'PSI', name: 'Skills for English UKVI', level: 'B2', skills: FOUR, minutes: 190, listed: true, computer: true, where: 'Only outside the UK', load: () => import('#content/skills-b2').then(m => m.default as Exam) } satisfies Offered] : []),
  { id: 'gese-7', provider: 'Trinity', name: 'GESE Grade 7', level: 'B2', skills: SPOKEN, minutes: 15, listed: false,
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
/** The list in the order of a chooser: by who gives the exam, and then by level, the easiest first. */
export const byProvider = (all: readonly Offered[] = EXAMS): { provider: string; exams: Offered[] }[] => [...new Set(all.map(e => e.provider))].sort((a, b) => a.localeCompare(b, 'en')).map(provider => ({ provider, exams: all.filter(e => e.provider === provider).sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)) }));

/** The exams of one provider as the entries of a chooser. One exam that comes at several levels has the same name at each of them, and is one entry. */
export const byName = (exams: readonly Offered[]): Offered[][] => [...new Set(exams.map(e => e.name))].map(name => exams.filter(e => e.name === name));
/** The same exam at its other levels. For most exams there are none. */
export const otherLevels = (of: Offered, all: readonly Offered[] = EXAMS): Offered[] => all.filter(e => e.id !== of.id && e.provider === of.provider && e.name === of.name);

export const soundsOf = (exam: Pick<Exam, 'id'>) => `./audio/${exam.id}/`;
/** What a practice was about, in words, from the ids stored with it. Ids that no longer exist are left out. */
export function aboutNames(exam: Exam | null, ids: readonly string[]): string[] {
  if (!exam) return [];
  const names = new Map([...(exam.interactive?.tasks ?? []), ...(exam.conversation?.areas ?? []), ...(exam.personal?.areas ?? []).flatMap(a => a.questions.map(q => ({ id: q.id, title: a.title }))),
    ...(exam.roleplay?.plays ?? []), ...(exam.decide?.tasks ?? []), ...(exam.listening?.texts ?? []), ...(exam.talk?.topics ?? []), ...(exam.aloud?.passages ?? []), ...(exam.report?.recordings ?? []), ...(exam.personal?.together ?? []), ...(exam.ask?.talks ?? []), ...(exam.recordings?.pairs ?? []), ...(exam.discuss?.talks ?? []), ...(exam.show?.sets ?? []), ...(exam.look?.pictures ?? []), ...(exam.question?.chats ?? []), ...listensOf(exam), ...(exam.words?.papers ?? []), ...(exam.missing?.papers ?? []), ...(exam.reading?.papers ?? []), ...(exam.texts?.papers ?? []), ...[...SECTIONS, ...STUDIES, ...TIERS].flatMap(p => exam[p]?.papers ?? []), ...(exam.sources?.tasks ?? []), ...(exam.writing?.tasks ?? []), ...(exam.chart?.tasks ?? []), ...(exam.bank ?? [])].map(x => [x.id, x.title]));
  return [...new Set(ids.flatMap(id => names.get(id) ?? []))];
}
