import { plainly } from '../general/answers.ts';
import type { Practice } from './state.ts';
import { leastUsed, type Chance } from './talk.ts';
import { SECTIONS, STUDIES, TIERS, blocksOf, isRead, minutesOf, type Block, type Choosing, type Exam, type HeardPhase, type Limit, type Matched, type PaperPhase, type Passage, type Questions, type ReadingPaper, type ToHear, type WritingTask } from './types.ts';

/** What the learner has answered, by the id of the question. A set of true statements is the letters together: “ACDFG”. Kept in memory only. */
export type Answers = Readonly<Record<string, string>>;
/** The most that one gap, and one written text, can hold. The exam wants up to three words, and 180. */
export const GAP_MAX = 60, TEXT_MAX = 6000;

/** The words of a text as a person would count them: a dash alone is not one. */
export const wordCount = (text: string): number => text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
/** Is this the word or words for the gap? Capitals, spaces and full stops do not matter, and spelling does. */
export const fits = (typed: string, accept: readonly string[]): boolean => plainly(typed) !== '' && accept.some(a => plainly(a) === plainly(typed));

/** Adds a letter to a set of statements or takes it out. A full set takes no more. */
export function toggled(now: string, letter: string, most: number): string {
  if (now.includes(letter)) return now.replace(letter, '');
  return now.length < most ? [...now, letter].sort().join('') : now;
}

/** Whether typed words are right. With a limit, which only IELTS has, they are read like those of its listening: see `typedAs`. */
export const isTyped = (q: { limit?: Limit }, typed: string, accept: readonly string[]): boolean => (q.limit ? typedAs(typed, accept) === 'right' : fits(typed, accept));
/** The “a”, “an” or “the” that makes a typed answer longer than the task allows. It does not decide here, but in the real test it is a word like any other. */
export function spareIn({ words, number }: Limit, typed: string): string {
  const all = plainly(typed).split(' '), long = all.filter(w => !number || !/^[^\p{L}]*\d/u.test(w)).length > words;
  return long && /^(?:an?|the)$/.test(all[0]!) ? all[0]! : '';
}
/** Points for one kind of question: how many are right, and how many there are. Each true statement counts one, wherever it stands. */
export function marksOf(q: Questions, answers: Answers): { right: number; of: number } {
  switch (q.type) {
    case 'titles': case 'which': case 'choose': case 'swap': case 'fill': case 'insert': case 'match': case 'agree': return { right: q.items.filter(i => answers[i.id] === i.answer).length, of: q.items.length };
    case 'truths': { const chosen = answers[q.id] ?? ''; return { right: q.options.filter(o => o.correct && chosen.includes(o.letter)).length, of: q.numbers.length }; }
    case 'gaps': { const items = q.groups.flatMap(g => g.items); return { right: items.filter(i => isTyped(q, answers[i.id] ?? '', i.accept)).length, of: items.length }; }
  }
}
/** A text cut at its gaps: words, the number of a question, words, and so on. */
export const cutAt = (text: string): (string | number)[] => text.split(/\[(\d{1,2})\]/).map((x, i) => (i % 2 ? Number(x) : x));
/** The text with something in its gaps. */
export const inGaps = (text: string, say: (n: number) => string): string => cutAt(text).map(x => (typeof x === 'number' ? say(x) : x)).join('');
/** The words around the gap `n`, up to where a sentence begins and ends. `between`: the gap stands between whole sentences, so these are the one before and the one after. */
export function around(text: string, n: number, between = false): [before: string, after: string] {
  const [a = '', b = ''] = (text.split('\n\n').find(p => p.includes(`[${n}]`)) ?? '').split(`[${n}]`), say = (x: string) => inGaps(x, k => `(${k})`);
  return [say((between ? a.trimEnd() : a).replace(/^[\s\S]*[.!?]['"’”)]*\s+/, '')), say((between ? b.trimStart() : b).replace(/([.!?]['"’”)]*)\s[\s\S]*$/, '$1'))];
}
/** Puts a sentence into a gap, and takes it out of the gap where it was. The same sentence again, or none, leaves the gap empty. */
export function placed(q: { items: readonly { id: string }[] }, answers: Answers, id: string, letter: string): Answers {
  const empty = !letter || answers[id] === letter; return { ...answers, ...Object.fromEntries(q.items.filter(i => i.id !== id && letter && answers[i.id] === letter).map(i => [i.id, ''])), [id]: empty ? '' : letter };
}
/** The paragraphs of a text. One can begin with a heading in a line of its own. */
export const piecesOf = (text: string): { heading: string; text: string }[] => text.split('\n\n').map(p => { const [, heading = '', rest = p] = /^# (.+)\n([\s\S]*)$/.exec(p) ?? []; return { heading, text: rest }; });
/** Where some words stand: “Text 2”, “Paragraph C”, or both. Nothing where there is only one place. */
export function placeOf(p: ReadingPaper, words: string): string {
  const t = p.texts.find(x => x.text?.includes(words)), k = t?.lettered ? piecesOf(t.text!).findIndex(x => x.text.includes(words)) : -1, all = [...(t?.letter ? [`text ${t.letter}`] : []), ...(k < 0 ? [] : [`paragraph ${lettersOf(k + 1).at(-1)}`])].join(', ');
  return all.slice(0, 1).toUpperCase() + all.slice(1);
}
/** The first letters of the alphabet: A, B, C and so on. */
export const lettersOf = (n: number): string[] => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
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
  return { words: one(exam.words?.papers ?? [])?.id, missing: one(exam.missing?.papers ?? [])?.id, reading: one(exam.reading?.papers ?? [])?.id, texts: source?.set ?? one(exam.texts?.papers ?? [])?.id, sources: source?.id, writing: one(exam.writing?.tasks ?? [])?.id, chart: one(exam.chart?.tasks ?? [])?.id, ...Object.fromEntries([...SECTIONS, ...STUDIES, ...TIERS].map(p => [p, one(exam[p]?.papers ?? [])?.id])) };
}
/** One part as it lies on the desk: questions about texts, or something to write, with or without texts. */
export interface Sheet { phase: PaperPhase; minutes: number; paper?: ReadingPaper; task?: WritingTask; texts: Passage[] }
export function sheetOf(exam: Exam, phase: PaperPhase, id: string | undefined): Sheet | null {
  const minutes = minutesOf(exam, phase);
  if (isRead(phase)) { const paper = exam[phase]?.papers.find(p => p.id === id); return paper ? { phase, minutes, paper, texts: paper.texts } : null; }
  const task = exam[phase]?.tasks.find(t => t.id === id);
  return task ? { phase, minutes, task, texts: exam.texts?.papers.find(p => p.id === task.set)?.texts ?? [] } : null;
}

/** Everything that was done at the desk. It lives in memory only. `hand`: the text is on real paper, so the app knows nothing about it. */
export interface Work { answers: Answers; written: Readonly<Record<string, string>>; hand: Readonly<Record<string, boolean>>; used: Partial<Record<PaperPhase, number>> } // used: milliseconds
export const noWork = (): Work => ({ answers: {}, written: {}, hand: {}, used: {} });
/** Less than this is not a text yet. */
export const FEW_WORDS = 10;
export const isDone = (s: Sheet, w: Work): boolean => (s.paper ? answered(s.paper, w.answers) > 0 : !!w.hand[s.task!.id] || wordCount(w.written[s.task!.id] ?? '') >= FEW_WORDS);
/** What is saved of a part: how long it took, and how many answers were right or how many words were written. Never an answer and never the text. Null when there is nothing to count. */
export function practiceOn(s: Sheet, w: Work, now = Date.now()): Practice | null {
  if (!isDone(s, w)) return null;
  const secs = Math.min(4 * 3600, Math.max(1, Math.round((w.used[s.phase] ?? 0) / 1000)));
  return { id: crypto.randomUUID(), at: now, phase: s.phase, about: [(s.paper ?? s.task)!.id], secs, turns: 0, ticked: [], missed: [], markedAt: 0,
    ...(s.paper ? { score: scoreOf(s.paper, w.answers) } : w.hand[s.task!.id] ? {} : { words: wordCount(w.written[s.task!.id] ?? '') }) };
}

/* ---------- The listening with marked answers. Its typed answers are read a little more kindly than those of a reading paper, where the word stands in the text. ---------- */
/** Without a first “a”, “an” or “the”, which never decides. Everything else does. */
const bare = (x: string) => plainly(x).replace(/^(?:an?|the) (?=\S)/, '');
/** Whether one word becomes the other when one letter is changed, added or taken away, or two neighbours change places. */
export function oneOff(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j); return x.length <= 1 && y.length <= 1 || x.length === 2 && x[0] === y[1] && x[1] === y[0];
}
/** A long word, and no number: “15” for “16” is a wrong answer, and not a mistake in spelling. */
const SPELT = /^\p{L}{5,}$/u;
export type Typed = 'right' | 'almost' | 'wrong' | 'none';
/** What a typed answer is worth. “almost”: one letter of one long word is wrong. That counts as wrong, because we do not know what the real test does. */
export function typedAs(typed: string, accept: readonly string[]): Typed {
  const t = bare(typed), words = t.split(' ');
  if (!t) return 'none';
  if (accept.some(a => bare(a) === t)) return 'right';
  return accept.some(a => { const right = bare(a).split(' '), off = right.flatMap((w, i) => (w === words[i] ? [] : [i])); return right.length === words.length && off.length === 1 && SPELT.test(right[off[0]!]!) && oneOff(words[off[0]!]!, right[off[0]!]!); }) ? 'almost' : 'wrong';
}
type Gap = Extract<Questions, { type: 'gaps' }>['groups'][number]['items'][number];
export const gapsOf = (q: { groups: readonly { items: Gap[] }[] }): Gap[] => q.groups.flatMap(g => g.items);
/** The questions of a recording that are answered one by one. */
export const heardItems = (x: ToHear): (Choosing | Gap | Matched)[] => blocksOf(x).flatMap((q): (Choosing | Gap | Matched)[] => (q.type === 'gaps' ? gapsOf(q) : q.type === 'truths' ? [] : q.items));
/** The words of a recording that show its answers, each with the number of its question, or with the letter where several are right. */
export const proofsOf = (x: ToHear): { n: number | string; proof: string }[] => blocksOf(x).flatMap((q): { n: number | string; proof: string }[] => (q.type === 'truths' ? q.options.flatMap(o => (o.correct ? [{ n: o.letter, proof: o.proof }] : [])) : (q.type === 'gaps' ? gapsOf(q) : q.items).flatMap(i => (i.proof ? [{ n: i.n, proof: i.proof }] : []))));
/** What an answer may be made of, in words. */
export const limitIn = ({ words, number }: Limit): string => { const most = words === 1 ? 'One word' : `At most ${words === 2 ? 'two' : 'three'} words`; return `${most}${!number ? (words === 1 ? ' only' : '') : words === 1 ? ', a number, or both' : ', and a number if needed'}.`; };
/** Has it any answer? */
export const isBegun = (q: Block, answers: Answers): boolean => (q.type === 'truths' ? [q] : q.type === 'gaps' ? gapsOf(q) : q.items).some(i => !!(answers[i.id] ?? '').trim());
/** Points for one kind of question about something to hear. */
export const heardMarks = (q: Block, answers: Answers): { right: number; of: number } => (q.type === 'gaps' ? { right: gapsOf(q).filter(i => typedAs(answers[i.id] ?? '', i.accept) === 'right').length, of: gapsOf(q).length } : marksOf(q, answers));
/** How many of the questions of a recording are right, and how many there are. */
export const heardScore = (x: ToHear, answers: Answers): [right: number, of: number] => {
  const all = blocksOf(x).map(q => heardMarks(q, answers)); return [all.reduce((n, m) => n + m.right, 0), all.reduce((n, m) => n + m.of, 0)];
};
/** What is saved after recordings were heard and marked: which, how many answers were right, and how long it took. Never an answer. `before`: the same practice, saved after an earlier recording. With more seconds it takes its place on every device. Null when there is nothing to count. */
export function practiceHeard(phase: HeardPhase, done: readonly ToHear[], answers: Answers, ms: number, before: Practice | null = null, now = Date.now()): Practice | null {
  if (!done.length) return null;
  const score = done.map(x => heardScore(x, answers)).reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]);
  return { id: before?.id ?? crypto.randomUUID(), at: before?.at ?? now, phase, about: done.map(x => x.id), secs: Math.min(4 * 3600, Math.max((before?.secs ?? 0) + 1, Math.round(ms / 1000))), turns: 0, ticked: [], missed: [], markedAt: 0, score };
}
