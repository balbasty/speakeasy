import { GENERAL, isGeneral } from '../general/names.ts';

export interface Place { path: string; name: string }
const HOME: Place = { path: 'home', name: 'Home' }, PRACTISE: Place = { path: 'practise', name: 'Practise' }, SETTINGS: Place = { path: 'settings', name: 'Settings' };
/** The one page above another, wherever the learner came from. It is always under the tab that is marked. Null for the five main pages. */
export function parentOf([page, a, b]: string[]): Place | null {
  if (page === 'practise' && a) return b && isGeneral(a) ? { path: `practise/${a}`, name: GENERAL[a].name } : PRACTISE;
  return page === 'exam' || page === 'choose' ? HOME : page === 'privacy' || page === 'credits' ? SETTINGS : null;
}
