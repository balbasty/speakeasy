import type { Skill } from '../../config.ts';
import { quietly } from '../../untrusted.ts';
import { inWords } from './clock.ts';
import { NEVER, areaOf } from './mock.ts';
import { inLetters, inList } from './phases.ts';
import { spoken } from './next.ts';
import type { Practice } from './state.ts';
import { first as upper } from './skills.ts';
import { PREFIX } from './store.ts';
import { inModule, sittingsOf, type Exam, type ExamId, type Module, type Phase, type Sitting } from './types.ts';

/**
 * A mock exam of all four skills: the three mock exams that there are, one after the other. Each keeps its own check, its clock, its saving and its result page. What is new
 * is only the way from one to the next, what they draw together, and a note of how far somebody got. The pages are in screens/Whole.tsx.
 */
export const WHOLE = 'Mock exam: all four skills';

/** What a mock exam needs to be one skill of a whole one. Without it, it is an exam of its own. */
export interface Leg {
  /** How often an exercise was done, and very often if it goes badly with one that this exam had before. */ often: (id: string) => number;
  /** Which exercises it has taken. */ drawn: (ids: readonly string[]) => void;
  /** It is over and saved. The result page shows now. */ over: () => void;
  /** To what comes after it. `text`: what that is, as a heading. `soon`: what happens then. */ onward: { name: string; text: string; soon: string; go: () => void };
  /** Back from the check of the sound, to the page between two skills. */ back: () => void;
}

/** One skill of the exam. */
export interface Stop { skill: Skill; minutes: number; phases: Phase[]; sitting?: Sitting }
/** The skills in their order. None unless the exam has all four, each with a mock exam of its own. */
export function legsOf(e: Exam): Stop[] {
  const own = sittingsOf(e), all = (['reading', 'writing'] as const).flatMap(skill => { const sitting = own.find(s => s.skill === skill); return sitting ? [{ skill, minutes: sitting.minutes, phases: sitting.parts.map(p => p.phase), sitting }] : []; });
  if (!e.heard || all.length < 2) return [];
  return [{ skill: 'listening', minutes: e.heard.minutes, phases: e.heard.parts.map(p => p.phase) }, ...all, { skill: 'speaking', minutes: e.mock.minutes, phases: e.mock.parts.map(p => p.phase) }];
}
/** Which module the exam that a page was given is in, and the exam in another one: the page keeps what it was opened with, also when somebody chooses on it. */
export const moduleOf = (e: Exam): Module => (sittingsOf(e).some(s => s.academic) ? 'academic' : 'general');
export const asModule = (e: Exam, module: Module): Exam => (moduleOf(e) === module ? e : inModule(e, 'academic')); // it changes places, so it leads both ways
/** Minutes in words that somebody plans with: 142 are “2 hours 22 minutes”. */
export const inHours = (minutes: number): string => { const n = Math.round(minutes), h = Math.floor(n / 60), m = n % 60; return [h && `${h} ${h === 1 ? 'hour' : 'hours'}`, (m || !h) && `${m} ${m === 1 ? 'minute' : 'minutes'}`].filter(Boolean).join(' '); };
/** How long all of it takes here, to five minutes. Long answers make the speaking a little longer: see `mockTime`. */
export const wholeTime = (stops: readonly Stop[]): string => inHours(Math.round((stops.reduce((n, s) => n + s.minutes, 0) + 3) / 5) * 5);

/** So that no subject comes twice, where the content says which exercises go together badly (`apart`). They are not forbidden: if there is nothing else, one of them comes all the same. */
export function avoiding(exam: Exam, often: (id: string) => number, taken: Iterable<string>): (id: string) => number {
  const wide = (id: string) => [id, areaOf(exam, id) ?? id], had = new Set([...taken].flatMap(wide)), near = new Set([...had, ...(exam.apart ?? []).filter(g => g.some(x => had.has(x))).flat()]);
  return id => often(id) + (wide(id).some(x => near.has(x)) ? NEVER : 0);
}

/**
 * How far somebody got, so that a reload does not end the exam. In the memory of the tab only, and never in the state: “Delete everything” takes it, and nothing exports or syncs it.
 * Numbers and the ids of exercises. Never an answer, a text or a sound.
 * `at`: the skill that is next, or that is going on. `ended`: when the last one was over, or 0 while one is going on. `rest`: the milliseconds between the skills. `cuts`: how often it was interrupted.
 */
export interface Note { exam: ExamId; module: Module; since: number; at: number; taken: string[]; ended: number; rest: number; cuts: number }
export const NOTE = `${PREFIX}whole`;
const OLDEST = 4 * 3600e3, MOST = 400;
type Disk = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const count = (x: unknown, most: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= most;
/** The note, if it is one of this exam, whole, and not too old. */
export function readNote(exam: ExamId, module: Module, now: number, disk: () => Disk = () => sessionStorage): Note | null {
  const x = quietly(() => JSON.parse(disk().getItem(NOTE) ?? 'null') as Partial<Record<keyof Note, unknown>> | null);
  if (!x || typeof x !== 'object' || x.exam !== exam || x.module !== module) return null;
  const { since, at, taken, ended, rest, cuts } = x;
  if (!count(since, now) || now - since > OLDEST || !count(at, 4) || !count(ended, now) || !count(rest, OLDEST) || !count(cuts, 1000)) return null;
  if (!Array.isArray(taken) || taken.length > MOST || !taken.every((t): t is string => typeof t === 'string' && /^[\w-]{1,80}$/.test(t))) return null;
  return { exam, module, since, at, taken, ended, rest, cuts };
}
/** Where nothing can be saved, the exam goes on, and only a reload begins again. */
export const writeNote = (n: Note, disk: () => Disk = () => sessionStorage): void => { quietly(() => disk().setItem(NOTE, JSON.stringify(n))); };
export const dropNote = (disk: () => Disk = () => sessionStorage): void => { quietly(() => disk().removeItem(NOTE)); };

/** What became of each skill, from the practices that were saved, or null for one of which nothing counts. Only what this exam has drawn: not what came from another device meanwhile. If a skill was done again, its last time counts. */
export function summaryOf(practices: readonly Practice[], stops: readonly Stop[], { since, taken }: Pick<Note, 'since' | 'taken'>): { skill: Skill; text: string | null }[] {
  const own = practices.filter(p => p.at >= since && p.about.some(id => taken.includes(id)));
  return stops.map(({ skill, phases }) => {
    const done = phases.flatMap(phase => own.findLast(p => p.phase === phase) ?? []), n = done.length, some = n < phases.length ? `${n} of ${phases.length}` : inLetters(n), parts = n < phases.length || skill === 'speaking' ? `, in ${some} parts` : '';
    if (!n) return { skill, text: null };
    if (skill === 'speaking') return { skill, text: `You spoke for ${inWords(spoken(done))}${parts}` };
    if (skill === 'writing') return { skill, text: `${n < phases.length ? some : upper(some)} texts: ${done.every(p => p.words === undefined) ? 'by hand' : inList(done.map(p => (p.words === undefined ? 'by hand' : `${p.words} words`)))}` };
    const [right, of] = done.reduce(([a, b], p) => [a + (p.score?.[0] ?? 0), b + (p.score?.[1] ?? 0)], [0, 0]); return { skill, text: `${right} of ${of} right${parts}` };
  });
}
