import type { Turn } from '../screens/Talk.tsx';
import type { Area, Line, Question, Task } from './types.ts';

/** What the examiner says next. Everything here is plain logic, with the chance passed in, so that it can be tested. */
export type Chance = () => number;
export function shuffled<T>(xs: readonly T[], random: Chance = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
/** Picks `n` of those used least, in random order. */
export const leastUsed = <T>(xs: readonly T[], uses: (x: T) => number, n: number, random: Chance = Math.random): T[] => shuffled(xs, random).sort((a, b) => uses(a) - uses(b)).slice(0, n);

/** A line that has not been said, or, once all have, one that was not said last. `said` holds line ids, oldest first. */
export function freshLine(lines: readonly Line[], said: readonly string[], random: Chance = Math.random): Line | null {
  const times = (l: Line) => said.filter(id => id === l.id).length, least = Math.min(...lines.map(times));
  const fresh = lines.filter(l => times(l) === least), other = fresh.filter(l => l.id !== said.at(-1));
  return shuffled(other.length ? other : fresh, random)[0] ?? null;
}

/** The examiner's reply in the Interactive part. A thing asked about twice gets a general reply the second time. */
export function reply(task: Task, about: string | null, said: readonly string[], random: Chance = Math.random): Line | null {
  const own = task.replies.find(r => r.about === about)?.line;
  return own && !said.includes(own.id) ? own : freshLine(task.other, said, random);
}

/** Where a conversation has got to. */
export interface Course {
  areas: readonly Area[]; asked: readonly string[]; now: Question | null; left: readonly Line[]; back: Line | null;
  unclear: { line: Line; after: number } | null; // the examiner will not understand this long answer, counted from now, and says this
  neutral: Line | null; short: readonly Line[]; more: boolean; // `neutral`: said once in place of an answer of the examiner's own. `short`: what is left to say after very short answers. `more`: one of them was said last
}
/** An answer of a sentence or more, in seconds. The app cannot tell what was said, and after “no” nothing needs explaining. */
export const LONG = 8;
/** A very short answer, in seconds. Where the exam has lines for that, the examiner first asks for a little more, so often in one part and never twice in a row. */
export const SHORT = 5, SHORT_MOST = 2;
/** `clarify`: what an examiner says who did not understand. That happens once in every other conversation, after one of the first long answers. */
export const newCourse = (areas: readonly Area[], clarify: readonly Line[] = [], random: Chance = Math.random, { short = [], neutral }: { short?: readonly Line[] | undefined; neutral?: Line | undefined } = {}): Course =>
  ({ neutral: neutral ?? null, short: short.length ? shuffled(short, random).slice(0, SHORT_MOST) : [], more: false, areas, asked: [], now: null, left: [], back: null, unclear: clarify.length && random() < 0.5 ? { line: shuffled(clarify, random)[0]!, after: 1 + Math.floor(random() * 4) } : null });
/** How long the learner has spoken since the examiner's last words. */
export const answerSecs = (turns: readonly Turn[]): number => turns.slice(turns.findLastIndex(t => t.who === 'examiner') + 1).reduce((n, t) => n + (t.who === 'you' ? t.secs : 0), 0);
/** The same, for whether it was a very short one: without the silence that ended it, where the app has measured that. 0 if there was nothing to hear, because then the learner needs no question but a microphone. */
export function spokeSecs(turns: readonly Turn[]): number {
  const mine = turns.slice(turns.findLastIndex(t => t.who === 'examiner') + 1).flatMap(t => (t.who === 'you' ? [t] : []));
  return mine.some(t => t.take?.silent) ? 0 : mine.reduce((n, t) => n + (t.spoke ?? t.secs), 0);
}
export const isShort = (spoke: number): boolean => spoke > 0 && spoke < SHORT;
/** A discussion that goes on from a card: each of its questions is a theme, and gets its share of the time like a subject of its own. */
export const themesOf = (areas: readonly Area[]): Area[] => areas.flatMap(a => (a.after ? a.questions.map(q => ({ ...a, title: q.title ?? a.title, ...(q.intro && { intro: q.intro }), questions: [q] })) : [a]));
/** `secs`: how long the answer was that has just ended. `share` is how much of the time has gone, from 0 to 1. Each area gets an equal part of it. `lines` can begin with one that names a new subject. Null when there is nothing left to ask. `spoke`: the same as `secs` without the silence at the end. */
export function nextAsk(c: Course, share: number, random: Chance = Math.random, secs = 0, spoke = secs): { course: Course; lines: Line[] } | null {
  if (c.short.length && c.now && !c.more && isShort(spoke)) return { course: { ...c, short: c.short.slice(1), more: true }, lines: [c.short[0]!] };
  if (c.more) c = { ...c, more: false };
  if (c.unclear && c.now && secs >= LONG) {
    const { line, after } = c.unclear;
    if (after <= 1) return { course: { ...c, unclear: null }, lines: [line] }; // the learner explains, and then the questions go on
    c = { ...c, unclear: { line, after: after - 1 } };
  }
  if (c.left.length) return { course: { ...c, left: c.left.slice(1) }, lines: [c.left[0]!] };
  const turn = Math.min(c.areas.length - 1, Math.floor(Math.max(0, share) * c.areas.length));
  const rest = (a: Area | undefined) => (a?.questions ?? []).filter(q => !c.asked.includes(q.id));
  const pool = [c.areas[turn], ...c.areas.filter((_, i) => i > turn), ...c.areas.filter((_, i) => i < turn)].map(rest).find(qs => qs.length);
  const q = pool && shuffled(pool, random)[0];
  if (!q) return null;
  const { intro } = subjectOf(c.areas, q)!, same = subjectOf(c.areas, c.now) === subjectOf(c.areas, q);
  return { course: { ...c, asked: [...c.asked, q.id], now: q, left: q.followUps, back: q.back ?? null }, lines: intro && !same ? [intro, q.ask] : [q.ask] };
}
/** The subject that a question belongs to. */
export const subjectOf = (areas: readonly Area[], q: Question | null): Area | undefined => areas.find(a => a.questions.some(x => x.id === q?.id));
/** The learner asked the question back. The examiner answers once for each question. */
export const askBack = (c: Course): { course: Course; line: Line } | null => (c.back ? { course: { ...c, back: null }, line: c.back } : c.neutral ? { course: { ...c, neutral: null }, line: c.neutral } : null);
/** What a practice of a conversation was about: its areas, then its questions. */
export const aboutOf = (areas: readonly Area[], asked: readonly string[]): string[] => [...new Set<string>(areas.filter(a => a.questions.some(q => asked.includes(q.id))).map(a => a.id)), ...asked].slice(0, 40);
