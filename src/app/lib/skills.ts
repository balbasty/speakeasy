import { ACADEMIC, PARTLY, SKILLS, type Skill } from '../../config.ts';
import { inList } from './phases.ts';

/** What the app says about an exam of which it has only some skills, in any order: see SKILLS in config.ts. `have`: those that are here. */
export const FOUR: readonly Skill[] = ['speaking', 'listening', 'reading', 'writing'], first = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
export const skillsOf = (id: string): readonly Skill[] => SKILLS[id] ?? [];
/** Whether the app has anything of an exam that comes skill by skill. One of many short items can be here before any of its skills is whole. */
export const isIn = (id: string): boolean => Object.hasOwn(SKILLS, id);
/** In which skills the app has Academic of an exam, beside General Training. Only the reading and the writing are not the same in both. */
export const academicIn = (id: string): readonly Skill[] => ACADEMIC[id] ?? [];
/** The skills of which the app has some exercises, but not all kinds of them. */
export const partlyOf = (id: string): readonly Skill[] => PARTLY[id] ?? [];
export const has = (id: string, skill: Skill): boolean => skillsOf(id).includes(skill);
/** Whether any exam has it as a sitting of its own. */
export const anyHas = (skill: Skill): boolean => Object.keys(SKILLS).some(id => has(id, skill));
/** The skills of an exam that are not here yet. None for an exam that is taken as a whole. */
export const missing = (id: string, all = SKILLS): readonly Skill[] => { const have = all[id]; return have ? FOUR.filter(s => !have.includes(s)) : []; };
/** Whether any exam that comes skill by skill is here with all of them, so that they can be done in one go. */
export const allFour = (all = SKILLS): boolean => Object.keys(all).some(id => !missing(id, all).length);
/** “Reading and writing are not here yet.” Nothing where all four are here. `partly`: “Listening is not complete yet.” */
export const notHere = (have: readonly Skill[], partly: readonly Skill[] = []): string => { const says = (of: readonly Skill[], what: string) => (of.length ? [`${first(inList(of))} ${of.length > 1 ? 'are' : 'is'} not ${what} yet.`] : []), gone = FOUR.filter(s => !have.includes(s)); return [...says(gone.filter(s => partly.includes(s)), 'complete'), ...says(gone.filter(s => !partly.includes(s)), 'here')].join(' '); };
/** What is here, as a whole sentence for the pages about the exam. */
export const isHere = (have: readonly Skill[], partly: readonly Skill[] = []): string => (!have.length ? 'This app has only a few exercises for this exam. No skill is complete yet.' : !notHere(have) ? `This app has exercises for all four skills of this exam: ${inList(have)}.` : `${have.length > 1 ? `This app has ${inList(have.map(s => `the ${s}`))} of this exam.` : `This app has only the ${inList(have)} part of this exam.`} ${notHere(have, partly)}`);
