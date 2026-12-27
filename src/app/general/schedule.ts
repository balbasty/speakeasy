/**
 * When something comes back. The rule is short enough to tell the learner:
 *
 * - What was wrong, misunderstood by the check at the last try, or brought back by the learner, comes back the next day.
 * - Each time it then goes well, it comes back later: after 3 days, 7 days and 21 days. After that it is done.
 * - Whenever it is wrong again, it starts from the next day.
 *
 * A word that the check has heard moves on more slowly: if it was understood, its next day is later too, but it never leaves, because the check misses many mistakes.
 *
 * Practising something before its day changes nothing when it goes well. Something that went well from the start never comes back.
 * Days are those of the calendar, so what was hard in the evening is there again in the morning.
 */
export const STEPS = [1, 3, 7, 21] as const;
/** The longest time that something can wait, with some room for the change to summer time. */
export const LONGEST_WAIT = 22 * 86400e3;

/** The kinds of exercise: hear a word of a pair, say a word, say a sentence, find a phrase, understand somebody, hear missing words, read. */
export const KINDS = ['hear', 'say', 'sentence', 'phrase', 'point', 'gap', 'text'] as const;
export type Kind = (typeof KINDS)[number];
/** Whether something can be practised where one cannot speak. These exercises never ask for the microphone. */
export const isQuiet = (id: string) => /^(?:hear|point|gap|text)\//.test(id);
/** Whether it needs no sound either. */
export const isTextOnly = (id: string) => id.startsWith('text/');
/**
 * What is remembered of one thing, such as “say/ship”. The part after the slash is an id in the content; for a word, it is the word itself.
 * `at`: when it was last practised. `step`: its place in STEPS, counted from 1, or 0 if it does not come back. `due`: from when it is back, or 0.
 */
export interface Memory { id: string; at: number; times: number; missed: number; step: number; due: number }

/** The start of a day, some days from now, by the clock of this device. */
export function dayFrom(now: number, days: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}
/** The latest time that can be noted down. */
export const LAST = Date.UTC(2100, 0, 1);
/** A day further away than anything can wait was set by a clock that was wrong. Without this, it would not come back for years. */
export const isDue = (m: Memory, now: number) => m.step > 0 && (m.due <= now || m.due > now + LONGEST_WAIT);

/** What to remember after one more try. */
export function after(old: Memory | undefined, id: string, good: boolean, now: number): Memory {
  const m = old ?? { id, at: 0, times: 0, missed: 0, step: 0, due: 0 };
  const at = Math.min(Math.max(now, m.at + 1), LAST), times = m.times + 1; // a later try always counts as later, even when the clock is slow
  const put = (step: number): Memory => ({ id, at, times, missed: m.missed + (good ? 0 : 1), step, due: step ? dayFrom(now, STEPS[step - 1]!) : 0 });
  if (!good) return put(1);
  if (!m.step) return put(0);
  if (!isDue(m, now)) return { ...m, at, times };
  return put(m.step < STEPS.length ? m.step + 1 : 0);
}
/** Practised, and nobody has said how it went. That is noted at once, so that nothing is lost whatever happens next. What is due stays due. */
export function practised(old: Memory | undefined, id: string, now: number): Memory {
  const m = old ?? { id, at: 0, times: 0, missed: 0, step: 0, due: 0 };
  return { ...m, at: Math.min(Math.max(now, m.at + 1), LAST), times: m.times + 1 };
}
/** What the check says about it afterwards. The try itself is counted already. */
export function judged(m: Memory, again: boolean, now: number): Memory {
  if (!again && !isDue(m, now)) return m;
  const step = again ? 1 : Math.min(m.step + 1, STEPS.length);
  return { ...m, at: Math.min(Math.max(now, m.at + 1), LAST), missed: Math.min(m.missed + (again ? 1 : 0), m.times), step, due: dayFrom(now, STEPS[step - 1]!) };
}
