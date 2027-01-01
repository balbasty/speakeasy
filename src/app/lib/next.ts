import { keyOf, hasTopic, prepOf, type Practice, type State, type Topic } from './state.ts';
import { PHASES, helpOf, isHeard, isPaper, isSpoken, isTapped, partsHere, phasesOf, pointsOf, type Exam, type ExamId, type Phase } from './types.ts';

/** A practice of a part that the screens can show. */
export type Shown = Practice & { phase: Phase };
/** What was done for one exam, oldest first. Parts that this exam does not have here are left out: a newer version of the app may have more. */
export function doneIn(s: State, id: ExamId, exam: Exam | null): Shown[] {
  const parts = new Set<string>(exam ? phasesOf(exam) : PHASES);
  return prepOf(s, id).practices.filter((p): p is Shown => parts.has(p.phase));
}
/** Whether a topic is ready to be practised: for some exams it needs a certain number of points. */
export const isPrepared = (t: Topic, exam: Exam) => hasTopic(t) && t.points.filter(p => p.trim()).length >= pointsOf(exam);
/** The one thing to do next: a topic first, then a part not yet practised, then the one practised longest ago. */
export function nextStep(s: State, exam: Exam): Phase | 'prepare' {
  const done = doneIn(s, exam.id, exam);
  if (exam.topic && !done.length && !isPrepared(prepOf(s, exam.id).topic, exam)) return 'prepare';
  const last = (p: Phase) => Math.max(0, ...done.filter(x => x.phase === p).map(x => x.at));
  return partsHere(exam).map(p => p.phase).toSorted((a, b) => last(a) - last(b))[0]!; // keeps the order of the exam when two are equal
}
/** Seconds of speaking. The time of a practice on paper, or with recordings, is something else: see `onPaper` and `withSound`. */
export const spoken = (ps: readonly Practice[]) => ps.reduce((t, p) => t + (isSpoken(p.phase as Phase) ? p.secs : 0), 0);
export const withSound = (ps: readonly Practice[]) => ps.filter(p => isHeard(p.phase as Phase) || isTapped(p.phase as Phase));
export const onPaper = (ps: readonly Practice[]) => ps.filter(p => isPaper(p.phase as Phase));
export const uses = (s: State, exam: Exam, id: string) => doneIn(s, exam.id, exam).filter(p => p.about.includes(id)).length;

export interface Miss { phase: Phase; item: string; missed: number; of: number }
/** Checklist items left unticked at least twice, most often first. Items whose words have changed since are left out. */
export function oftenMissed(s: State, exam: Exam, most = 6): Miss[] {
  const done = doneIn(s, exam.id, exam);
  return phasesOf(exam).flatMap(phase => helpOf(exam, phase).checklist.map(item => {
    const key = keyOf(phase, item), missed = done.filter(p => p.missed.includes(key)).length;
    return { phase, item, missed, of: missed + done.filter(p => p.ticked.includes(key)).length };
  })).filter(m => m.missed >= 2).sort((a, b) => b.missed / b.of - a.missed / a.of || b.missed - a.missed).slice(0, most);
}
