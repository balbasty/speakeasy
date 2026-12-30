import type { Skill } from '../../config.ts'; // the type only: scripts/skills.ts reads this file, and src/config.ts must not run before scripts/switch.ts
import { KIND_IDS, type Course, type Item, type Kind, type KindInfo, type Section, type SectionId, type Timing } from './types.ts';

const kind = (name: string, official: string, section: SectionId, counts: readonly Skill[], tags: readonly Skill[], marked: KindInfo['marked'], clock: Timing, inTest: readonly [number, number], least: number, more: Partial<KindInfo> = {}): KindInfo => ({ name, official, section, counts, tags, marked, clock, inTest, least, needs: {}, ...more });
const SHARED: Timing = { is: 'shared' }, own = (secs: number): Timing => ({ is: 'own', secs }), spoken = (prepare: number, speak: number): Timing => ({ is: 'spoken', prepare, speak });
const L: readonly Skill[] = ['listening'], S: readonly Skill[] = ['speaking'], R: readonly Skill[] = ['reading'], W: readonly Skill[] = ['writing'], LS: readonly Skill[] = ['listening', 'speaking'], LR: readonly Skill[] = ['listening', 'reading'], LW: readonly Skill[] = ['listening', 'writing'], RW: readonly Skill[] = ['reading', 'writing'];
const HEARD: Partial<KindInfo> = { needs: { sound: true } }, SAID: Partial<KindInfo> = { needs: { mic: true } }, BOTH: Partial<KindInfo> = { needs: { sound: true, mic: true } }, MINUS: Partial<KindInfo> = { minus: true };

/** Every kind of item in the test. Which skill it counts for, and how often it comes, is as Pearson's score guide says, in the file of 19 October 2026: many websites still teach older rules. */
export const KINDS: Record<Kind, KindInfo> = {
  intro: kind('Introduce yourself', 'Personal Introduction', 'speaking-writing', [], [], 'self', spoken(25, 30), [1, 1], 1, SAID),
  'read-aloud': kind('Read a text aloud', 'Read Aloud', 'speaking-writing', S, S, 'self', spoken(35, 40), [6, 7], 7, SAID),
  repeat: kind('Say it again', 'Repeat Sentence', 'speaking-writing', LS, S, 'self', spoken(0, 15), [10, 12], 12, { ...BOTH, look: 3 }),
  figure: kind('Describe a figure', 'Describe Image', 'speaking-writing', S, S, 'self', spoken(25, 40), [5, 6], 6, SAID),
  retell: kind('Say what you heard', 'Retell Lecture', 'speaking-writing', LS, S, 'self', spoken(10, 40), [2, 3], 3, { ...BOTH, look: 3 }),
  'short-answer': kind('Answer in a word or two', 'Answer Short Question', 'speaking-writing', L, S, 'self', spoken(0, 10), [5, 6], 6, { ...BOTH, look: 3 }),
  discussion: kind('Sum up a discussion', 'Summarize Group Discussion', 'speaking-writing', LS, S, 'self', spoken(10, 120), [2, 3], 3, { ...BOTH, look: 3 }),
  situation: kind('Say what you would say', 'Respond to a Situation', 'speaking-writing', S, S, 'self', spoken(10, 40), [2, 3], 3, { ...BOTH, look: 5 }),
  'sum-text': kind('Sum up a text in one sentence', 'Summarize Written Text', 'speaking-writing', RW, W, 'length', own(600), [2, 2], 2),
  essay: kind('Write an essay', 'Write Essay', 'speaking-writing', W, W, 'length', own(1200), [1, 1], 1),
  'gap-list': kind('Choose the word for each gap', 'Fill in the Blanks (Dropdown)', 'reading', R, R, 'exact', SHARED, [5, 6], 6),
  'all-right': kind('Choose all the right answers', 'Multiple Choice, Multiple Answers', 'reading', R, R, 'exact', SHARED, [2, 3], 3, MINUS),
  order: kind('Put the text in order', 'Reorder Paragraph', 'reading', R, R, 'exact', SHARED, [2, 3], 3),
  'gap-bank': kind('Fill the gaps from a list of words', 'Fill in the Blanks (Drag and Drop)', 'reading', R, R, 'exact', SHARED, [4, 5], 5),
  'one-right': kind('Choose one answer', 'Multiple Choice, Single Answer', 'reading', R, R, 'exact', SHARED, [2, 3], 3),
  'sum-heard': kind('Sum up a talk in writing', 'Summarize Spoken Text', 'listening', LW, LW, 'length', own(600), [1, 1], 2, { ...HEARD, look: 7 }),
  'hear-all': kind('Listen and choose all the right answers', 'Multiple Choice, Multiple Answers', 'listening', L, L, 'exact', SHARED, [2, 3], 3, { ...HEARD, ...MINUS, look: 7 }),
  'hear-gaps': kind('Write the missing words', 'Fill in the Blanks (Type In)', 'listening', L, L, 'exact', SHARED, [2, 3], 3, { ...HEARD, look: 7 }),
  'hear-summary': kind('Choose the best summary', 'Highlight Correct Summary', 'listening', LR, L, 'exact', SHARED, [2, 3], 3, { ...HEARD, look: 10 }),
  'hear-one': kind('Listen and choose', 'Multiple Choice, Single Answer', 'listening', L, L, 'exact', SHARED, [2, 3], 3, { ...HEARD, look: 5 }),
  'hear-end': kind('Choose how it ends', 'Select Missing Word', 'listening', L, L, 'exact', SHARED, [1, 2], 3, { ...HEARD, look: 7 }),
  spot: kind('Find the wrong words', 'Highlight Incorrect Words', 'listening', LR, L, 'exact', SHARED, [2, 3], 3, { ...HEARD, ...MINUS, look: 10 }),
  dictation: kind('Write what you hear', 'Write from Dictation', 'listening', LW, L, 'exact', SHARED, [3, 4], 4, { ...HEARD, look: 7 }),
};

/** The kinds that a bank holds enough of, in the order of the test. */
export const kindsIn = (bank: readonly Item[]): Kind[] => KIND_IDS.filter(k => bank.filter(i => i.kind === k).length >= KINDS[k].least);
const ALL = ['speaking', 'listening', 'reading', 'writing'] as const, ofSkill = (s: Skill) => KIND_IDS.filter(k => KINDS[k].tags.includes(s));
/** The skills that are here: every kind that belongs to one must be. */
export function skillsOfBank(bank: readonly Item[]): Skill[] { const here = kindsIn(bank); return ALL.filter(s => ofSkill(s).every(k => here.includes(k))); }
/** The skills that have something here, whether they are whole or not. */
export function touchedIn(bank: readonly Item[]): Skill[] { const here = kindsIn(bank); return ALL.filter(s => ofSkill(s).some(k => here.includes(k))); }
/** The sections of the test that can be done here: the bank holds enough of every kind. */
export const sectionsHere = ({ course, bank = [] }: { course?: Course; bank?: readonly Item[] }): Section[] => (course?.sections ?? []).filter(s => s.blocks.length > 0 && s.blocks.every(b => bank.filter(i => i.kind === b.kind).length >= b.count));
/** Whether a section can be done here, or all of the test. */
export const isTimed = (e: { course?: Course; bank?: readonly Item[] }, of: SectionId | 'all'): boolean => { const here = sectionsHere(e); return of === 'all' ? here.length === 3 : here.some(s => s.id === of); };
