import { keyOf, hasTopic, type Practice, type State } from './state.ts';
import { helpOf, phasesOf, type Exam, type Phase } from './types.ts';

/** The one thing to do next: a topic first, then a part not yet practised, then the one practised longest ago. */
export function nextStep(s: State, exam: Exam): Phase | 'prepare' {
  if (!hasTopic(s.topic) && !s.practices.length) return 'prepare';
  const last = (p: Phase) => Math.max(0, ...s.practices.filter(x => x.phase === p).map(x => x.at));
  return phasesOf(exam).toSorted((a, b) => last(a) - last(b))[0]!; // keeps the order of the exam when two are equal
}
export const spoken = (ps: readonly Practice[]) => ps.reduce((t, p) => t + p.secs, 0);
export const uses = (s: State, id: string) => s.practices.filter(p => p.about.includes(id)).length;

export interface Miss { phase: Phase; item: string; missed: number; of: number }
/** Checklist items left unticked at least twice, most often first. Items whose words have changed since are left out. */
export function oftenMissed(s: State, exam: Exam, most = 6): Miss[] {
  return phasesOf(exam).flatMap(phase => helpOf(exam, phase).checklist.map(item => {
    const key = keyOf(phase, item), missed = s.practices.filter(p => p.missed.includes(key)).length;
    return { phase, item, missed, of: missed + s.practices.filter(p => p.ticked.includes(key)).length };
  })).filter(m => m.missed >= 2).sort((a, b) => b.missed / b.of - a.missed / a.of || b.missed - a.missed).slice(0, most);
}
