import { GENERAL, isGeneral } from '../general/names.ts';

export interface Place { path: string; name: string }
const HOME: Place = { path: 'home', name: 'Home' }, PRACTISE: Place = { path: 'practise', name: 'Practise' }, SETTINGS: Place = { path: 'settings', name: 'Settings' };
/** The pages that lead to the choice of exam. It goes back to the one that the learner came from. */
const ASKING = [HOME, PRACTISE, SETTINGS, { path: 'my-topic', name: 'My topic' }, { path: 'progress', name: 'Progress' }, { path: 'exam', name: 'About the exam' }];
/** The one page above another, wherever the learner came from, except for the choice of exam. It is always under the tab that is marked. Null for the five main pages. */
export function parentOf([page, a, b]: string[], from: string | null = null): Place | null {
  if (page === 'practise' && a) return b && isGeneral(a) ? { path: `practise/${a}`, name: GENERAL[a].name } : PRACTISE;
  if (page === 'choose') return ASKING.find(p => p.path === from) ?? HOME;
  return page === 'exam' ? HOME : page === 'privacy' || page === 'credits' ? SETTINGS : null;
}
