import { GENERAL, isGeneral } from '../general/names.ts';

export interface Place { path: string; name: string }
const HOME: Place = { path: 'home', name: 'Home' }, PRACTISE: Place = { path: 'practise', name: 'Practise' }, SETTINGS: Place = { path: 'settings', name: 'Settings' };
/** The one page above another, wherever the learner came from, except for the choice of exam: Practise leads there too, and it goes back there. It is always under the tab that is marked. Null for the five main pages. */
export function parentOf([page, a, b]: string[], from: string | null = null): Place | null {
  if (page === 'practise' && a) return b && isGeneral(a) ? { path: `practise/${a}`, name: GENERAL[a].name } : PRACTISE;
  if (page === 'choose' && from === 'practise') return PRACTISE;
  return page === 'exam' || page === 'choose' ? HOME : page === 'privacy' || page === 'credits' ? SETTINGS : null;
}
