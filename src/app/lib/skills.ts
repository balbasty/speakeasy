import { SKILLS, type Skill } from '../../config.ts';
import { inList } from './phases.ts';

/** What the app says about an exam of which it has only some skills, in any order: see SKILLS in config.ts. `have`: those that are here. */
const ALL: readonly Skill[] = ['speaking', 'listening', 'reading', 'writing'], first = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
export const skillsOf = (id: string): readonly Skill[] => SKILLS[id] ?? [];
export const has = (id: string, skill: Skill): boolean => skillsOf(id).includes(skill);
/** Whether any exam has it as a sitting of its own. */
export const anyHas = (skill: Skill): boolean => Object.keys(SKILLS).some(id => has(id, skill));
/** “Reading and writing are not here yet.” Nothing where all four are here. */
export const notHere = (have: readonly Skill[]): string => { const gone = ALL.filter(s => !have.includes(s)); return gone.length ? `${first(inList(gone))} ${gone.length > 1 ? 'are' : 'is'} not here yet.` : ''; };
/** For the list of exams: the skills, how long they take together, and first of all what is missing. */
export const inShort = (have: readonly Skill[], minutes: Record<Skill, number>): { skills: string; minutes: number; missing: string[] } => ({
  skills: first(inList(have)), minutes: have.reduce((n, s) => n + minutes[s], 0), missing: notHere(have) ? [`${have.length > 1 ? first(inList(have)) : `Only ${inList(have)}`} for now. ${notHere(have)}`] : [],
});
/** The same as a whole sentence, for the pages about the exam. */
export const isHere = (have: readonly Skill[]): string => (!notHere(have) ? `This app has exercises for all four skills of this exam: ${inList(have)}.` : `${have.length > 1 ? `This app has ${inList(have.map(s => `the ${s}`))} of this exam.` : `For now, this app has only the ${inList(have)} part of this exam.`} ${notHere(have)}`);
