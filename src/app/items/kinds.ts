import type { Skill } from '../../config.ts'; // the type only: scripts/skills.ts reads this file, and src/config.ts must not run before scripts/switch.ts
import { formOf, type Form } from './forms.ts';
import { KIND_IDS, type Course, type Item, type Kind, type KindInfo, type Section, type SectionId } from './types.ts';

const kind = (name: string, marked: KindInfo['marked'], needs: KindInfo['needs'] = {}): KindInfo => ({ name, marked, needs }), minus = (k: KindInfo): KindInfo => ({ ...k, minus: true });
const HEARD = { sound: true } as const, SAID = { mic: true } as const, BOTH = { sound: true, mic: true } as const;

/** Every kind of item that the app knows, whichever exam has it. */
export const KINDS: Record<Kind, KindInfo> = {
  intro: kind('Introduce yourself', 'self', SAID),
  'read-aloud': kind('Read a text aloud', 'self', SAID),
  repeat: kind('Say it again', 'self', BOTH),
  figure: kind('Describe a figure', 'self', SAID),
  retell: kind('Say what you heard', 'self', BOTH),
  'hear-answer': kind('Listen and answer', 'self', BOTH),
  'short-answer': kind('Answer in a word or two', 'self', BOTH),
  discussion: kind('Sum up a discussion', 'self', BOTH),
  situation: kind('Say what you would say', 'self', BOTH),
  'sum-text': kind('Sum up a text in one sentence', 'length'),
  essay: kind('Write an essay', 'length'),
  'gap-list': kind('Choose the word for each gap', 'exact'),
  'all-right': minus(kind('Choose all the right answers', 'exact')),
  order: kind('Put the text in order', 'exact'),
  'gap-bank': kind('Fill the gaps from a list of words', 'exact'),
  'one-right': kind('Choose one answer', 'exact'),
  'sum-heard': kind('Sum up a talk in writing', 'length', HEARD),
  'hear-all': minus(kind('Listen and choose all the right answers', 'exact', HEARD)),
  'hear-gaps': kind('Write the missing words', 'exact', HEARD),
  'hear-summary': kind('Choose the best summary', 'exact', HEARD),
  'hear-one': kind('Listen and choose', 'exact', HEARD),
  'hear-end': kind('Choose how it ends', 'exact', HEARD),
  spot: minus(kind('Find the wrong words', 'exact', HEARD)),
  dictation: kind('Write what you hear', 'exact', HEARD),
};

/** An exam of many short items, or as much of it as a question needs. */
export interface Banked { id: string; bank?: readonly Item[]; course?: Course }
/** The kinds that a bank holds enough of for its test, in the order of the test. */
export const kindsIn = (e: Banked): Kind[] => { const { kinds } = formOf(e), bank = e.bank ?? []; return KIND_IDS.filter(k => bank.filter(i => i.kind === k).length >= (kinds[k]?.least ?? Infinity)); };
const ofSkill = ({ kinds }: Form, s: Skill) => KIND_IDS.filter(k => kinds[k]?.tags.includes(s));
/** The skills that are here: every kind of the test that belongs to one must be, also those that the app does not know yet. */
export function skillsOfBank(e: Banked): Skill[] { const here = kindsIn(e), form = formOf(e); return form.tests.filter(s => ofSkill(form, s).every(k => here.includes(k)) && !form.coming?.some(c => c.tags.includes(s))); }
/** The skills that have something here, whether they are whole or not. */
export function touchedIn(e: Banked): Skill[] { const here = kindsIn(e), form = formOf(e); return form.tests.filter(s => ofSkill(form, s).some(k => here.includes(k))); }
/** The sections of the test that can be done here: the bank holds enough of every kind. */
export const sectionsHere = ({ course, bank = [] }: Banked): Section[] => (course?.sections ?? []).filter(s => s.blocks.length > 0 && s.blocks.every(b => bank.filter(i => i.kind === b.kind).length >= b.count));
/** Whether a section can be done here, or all of the test. */
export const isTimed = (e: Banked, of: SectionId | 'all'): boolean => { const here = sectionsHere(e); return of === 'all' ? here.length === formOf(e).sections.length : here.some(s => s.id === of); };
