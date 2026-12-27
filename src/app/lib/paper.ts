import { plainly } from '../general/answers.ts';
import type { Practice } from './state.ts';
import { leastUsed, type Chance } from './talk.ts';
import { minutesOf, type Exam, type PaperPhase, type Passage, type Phase, type Questions, type ReadingPaper, type WritingTask } from './types.ts';

/** What the learner has answered, by the id of the question. A set of true statements is the letters together: “ACDFG”. Kept in memory only. */
export type Answers = Readonly<Record<string, string>>;
/** The most that one gap, and one written text, can hold. The exam wants up to three words, and 180. */
export const GAP_MAX = 60, TEXT_MAX = 6000;
export const isReading = (p: Phase): p is 'reading' | 'texts' => p === 'reading' || p === 'texts';

/** The words of a text as a person would count them: a dash alone is not one. */
export const wordCount = (text: string): number => text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
/** Is this the word or words for the gap? Capitals, spaces and full stops do not matter, and spelling does. */
export const fits = (typed: string, accept: readonly string[]): boolean => plainly(typed) !== '' && accept.some(a => plainly(a) === plainly(typed));

/** Adds a letter to a set of statements or takes it out. A full set takes no more. */
export function toggled(now: string, letter: string, most: number): string {
  if (now.includes(letter)) return now.replace(letter, '');
  return now.length < most ? [...now, letter].sort().join('') : now;
}

/** Points for one kind of question: how many are right, and how many there are. Each true statement counts one, wherever it stands. */
export function marksOf(q: Questions, answers: Answers): { right: number; of: number } {
  switch (q.type) {
    case 'titles': case 'which': return { right: q.items.filter(i => answers[i.id] === i.answer).length, of: q.items.length };
    case 'truths': { const chosen = answers[q.id] ?? ''; return { right: q.options.filter(o => o.correct && chosen.includes(o.letter)).length, of: q.numbers.length }; }
    case 'gaps': { const items = q.groups.flatMap(g => g.items); return { right: items.filter(i => fits(answers[i.id] ?? '', i.accept)).length, of: items.length }; }
  }
}
export function scoreOf(p: ReadingPaper, answers: Answers): [right: number, of: number] {
  const all = p.questions.map(q => marksOf(q, answers));
  return [all.reduce((n, m) => n + m.right, 0), all.reduce((n, m) => n + m.of, 0)];
}
/** How many questions have an answer, right or wrong. */
export const answered = (p: ReadingPaper, answers: Answers): number => p.questions.reduce((n, q) => n + (q.type === 'truths' ? (answers[q.id] ?? '').length : (q.type === 'gaps' ? q.groups.flatMap(g => g.items) : q.items).filter(i => (answers[i.id] ?? '').trim()).length), 0);

/** The tasks of one sitting: what is chosen for each part. The writing from texts uses the texts of the reading before it. */
export type Chosen = Partial<Record<PaperPhase, string>>;
type Uses = (id: string) => number;
/** What the learner has done least, for all four parts. Two parts share their texts, so they are chosen together. */
export function chosenFor(exam: Exam, uses: Uses, random: Chance = Math.random): Chosen {
  const one = <T extends { id: string }>(xs: readonly T[], n: (x: T) => number = x => uses(x.id)): T | undefined => leastUsed(xs, n, 1, random)[0];
  const source = one(exam.sources?.tasks ?? [], t => uses(t.id) + uses(t.set ?? ''));
  return { reading: one(exam.reading?.papers ?? [])?.id, texts: source?.set ?? one(exam.texts?.papers ?? [])?.id, sources: source?.id, writing: one(exam.writing?.tasks ?? [])?.id };
}
/** One part as it lies on the desk: questions about texts, or something to write, with or without texts. */
export interface Sheet { phase: PaperPhase; minutes: number; paper?: ReadingPaper; task?: WritingTask; texts: Passage[] }
export function sheetOf(exam: Exam, phase: PaperPhase, id: string | undefined): Sheet | null {
  const minutes = minutesOf(exam, phase);
  if (isReading(phase)) { const paper = exam[phase]?.papers.find(p => p.id === id); return paper ? { phase, minutes, paper, texts: paper.texts } : null; }
  const task = exam[phase]?.tasks.find(t => t.id === id);
  return task ? { phase, minutes, task, texts: exam.texts?.papers.find(p => p.id === task.set)?.texts ?? [] } : null;
}

/** Everything that was done at the desk. It lives in memory only. `hand`: the text is on real paper, so the app knows nothing about it. */
export interface Work { answers: Answers; written: Readonly<Record<string, string>>; hand: Readonly<Record<string, boolean>>; used: Partial<Record<PaperPhase, number>> } // used: milliseconds
export const noWork = (): Work => ({ answers: {}, written: {}, hand: {}, used: {} });
/** Less than this is not a text yet. */
const FEW_WORDS = 10;
export const isDone = (s: Sheet, w: Work): boolean => (s.paper ? answered(s.paper, w.answers) > 0 : !!w.hand[s.task!.id] || wordCount(w.written[s.task!.id] ?? '') >= FEW_WORDS);
/** What is saved of a part: how long it took, and how many answers were right or how many words were written. Never an answer and never the text. Null when there is nothing to count. */
export function practiceOn(s: Sheet, w: Work, now = Date.now()): Practice | null {
  if (!isDone(s, w)) return null;
  const secs = Math.min(4 * 3600, Math.max(1, Math.round((w.used[s.phase] ?? 0) / 1000)));
  return { id: crypto.randomUUID(), at: now, phase: s.phase, about: [(s.paper ?? s.task)!.id], secs, turns: 0, ticked: [], missed: [], markedAt: 0,
    ...(s.paper ? { score: scoreOf(s.paper, w.answers) } : w.hand[s.task!.id] ? {} : { words: wordCount(w.written[s.task!.id] ?? '') }) };
}
