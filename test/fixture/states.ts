import { addPractice as addFor, changeDate, changeTopic as changeFor, mark as markFor, prepOf, type Practice, type Prep, type State } from '../../src/app/lib/state.ts';

/** Most tests are about one exam. These say it once. */
export const G7 = 'gese-7';
export const of = (s: State): Prep => prepOf(s, G7);
export const addPractice = (s: State, p: Practice): State => addFor(s, G7, p);
export const changeTopic = (s: State, title: string, points: string[]): State => changeFor(s, G7, title, points);
export const setDate = (s: State, date: string | null): State => changeDate(s, G7, date);
export const mark = (s: State, id: string, ticked: string[], missed: string[]): State => markFor(s, G7, id, ticked, missed);
/** A state with exactly this for an exam. */
export const put = (s: State, change: Partial<Prep>, exam = G7): State => ({ ...s, exams: { ...s.exams, [exam]: { ...prepOf(s, exam), ...change } } });
