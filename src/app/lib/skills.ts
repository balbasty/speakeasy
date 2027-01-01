import { ACADEMIC, PARTLY, SKILLS, type Skill } from '../../config.ts';
import { inList } from './phases.ts';

/** What the app says about an exam of which it has only some skills, in any order: see SKILLS in config.ts. `have`: those that are here. */
export const FOUR: readonly Skill[] = ['speaking', 'listening', 'reading', 'writing'], first = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
/** The skills that an exam tests, where it is taken skill by skill or has many short items, and does not test all four. */
const TESTS: Readonly<Record<string, readonly Skill[]>> = { 'pte-home-a1': ['speaking', 'listening'], 'pte-home-a2': ['speaking', 'listening'], 'pte-home-b1': ['speaking', 'listening'] };
export const testedIn = (id: string): readonly Skill[] => TESTS[id] ?? FOUR;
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
/** The skills that an exam tests and that are not here yet. None for an exam that is taken as a whole. */
export const missing = (id: string, all = SKILLS, tests = testedIn(id)): readonly Skill[] => { const have = all[id]; return have ? tests.filter(s => !have.includes(s)) : []; };
/** Whether any exam that comes skill by skill is here with all four skills, so that they can be done in one go. */
export const allFour = (all = SKILLS): boolean => Object.values(all).some(have => FOUR.every(s => have?.includes(s)));
/** “Reading and writing are not here yet.” Nothing where all that the exam tests are here. `partly`: “Listening is not complete yet.” */
export const notHere = (have: readonly Skill[], partly: readonly Skill[] = [], tests = FOUR): string => { const says = (of: readonly Skill[], what: string) => (of.length ? [`${first(inList(of))} ${of.length > 1 ? 'are' : 'is'} not ${what} yet.`] : []), gone = tests.filter(s => !have.includes(s)); return [...says(gone.filter(s => partly.includes(s)), 'complete'), ...says(gone.filter(s => !partly.includes(s)), 'here')].join(' '); };
/** What is here, as a whole sentence for the pages about the exam. */
export const isHere = (have: readonly Skill[], partly: readonly Skill[] = [], tests = FOUR): string => (!have.length ? 'This app has only a few exercises for this exam. No skill is complete yet.' : !notHere(have, [], tests) ? `This app has exercises for ${tests.length === 4 ? 'all four skills' : 'both skills'} of this exam: ${inList(have)}.` : `${have.length > 1 ? `This app has ${inList(have.map(s => `the ${s}`))} of this exam.` : `This app has only the ${inList(have)} part of this exam.`} ${notHere(have, partly, tests)}`);
