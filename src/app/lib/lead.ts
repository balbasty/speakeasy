import { freshLine, shuffled, type Chance } from './talk.ts';
import type { Exam, Line } from './types.ts';

type Topic = NonNullable<Exam['topic']>;

/**
 * A topic that the examiner leads. The learner has a form with some points, and the examiner picks them in any order, asks more about each, and gives
 * the learner time to ask something too. Everything here is plain logic, with the chance passed in, so that it can be tested.
 */
export interface Lead {
  points: readonly string[]; // the learner's own words. They are shown, and never spoken
  order: readonly number[]; // in which the examiner picks them
  at: number; // the place in `order` of the point that is talked about, -1 before the first
  more: number; // how many questions came after that point was picked
  asked: boolean; // the learner has asked something
  hint: boolean; // whether this examiner will ask for a question. Not every one does, and then nobody says that it is missing until afterwards
  invited: boolean; // that has been done
  unsure?: boolean; // the time was up before the app could ask whether there was a question in the last turn
}
/** How many questions there are about a point before the next one, if there is time. */
const MORE = 2;
/** From this share of the time on, the examiner asks for the learner's question, in this share of all topics. */
const LATE = 0.75, HINTS = 0.5;
export const YOURS = 'your question';

/** Null where the learner leads, or without any point to ask about. */
export function newLead(topic: Topic, points: readonly string[], random: Chance = Math.random): Lead | null {
  const own = points.map(p => p.trim()).filter(Boolean).slice(0, topic.openers?.length ?? 0);
  return own.length ? { points: own, order: shuffled(own.map((_, i) => i), random), at: -1, more: 0, asked: false, hint: random() < HINTS, invited: false } : null;
}
/** Which point is talked about, by its place on the form. */
export const pointNow = (l: Lead): number | null => l.order[l.at] ?? null;
/** How many points the examiner has asked about. */
export const covered = (l: Lead): number => l.at + 1;

/** What the examiner says next. `share` is how much of the time has gone, from 0 to 1: each point gets an equal part of it. `about` is for the list of what was said. */
export function nextLead(topic: Topic, l: Lead, share: number, said: readonly string[], random: Chance = Math.random): { lead: Lead; line: Line; about?: string } {
  const { openers = [], interruptions, invite, least = 1 } = topic, last = l.order.length - 1, due = Math.min(last, Math.floor(Math.max(0, share) * l.order.length));
  const ask = interruptions.find(x => x.id === invite), enough = covered(l) >= Math.min(least, l.order.length);
  if (ask && l.hint && !l.asked && !l.invited && enough && share >= LATE) return { lead: { ...l, invited: true }, line: ask };
  if (l.at < last && (l.at < 0 || due > l.at || l.more >= MORE)) { const at = l.at + 1; return { lead: { ...l, at, more: 0 }, line: openers[at]!, about: `“${l.points[l.order[at]!]}”` }; }
  return { lead: { ...l, more: l.more + 1 }, line: freshLine(interruptions.filter(x => x !== ask), said, random)! };
}
/** Whether the examiner's last words asked for a question. */
export const invites = (topic: Topic, line: Line | undefined): boolean => !!line && line.id === topic.invite;
/** The examiner's answer to the learner's question. The same thing asked twice gets another answer. */
export function answerTo(topic: Topic, about: string | null, said: readonly string[], random: Chance = Math.random): Line | null {
  const { answers = [] } = topic, own = answers.find(a => a.about === about)?.line;
  return own && !said.includes(own.id) ? own : freshLine(answers.map(a => a.line), said, random);
}
/** What the exam asks for, beside what was done. Shown afterwards, without a mark. */
export function ledNotes(topic: Topic, l: Lead): string[] {
  const n = covered(l), { least = 0 } = topic;
  return [
    `The examiner asked about ${n} of your ${l.points.length} points.${n < least ? ` In the real exam it is at least ${least}. Shorter answers leave time for more points.` : ''}`,
    ...(l.asked ? ['You asked the examiner a question.'] : l.unsure ? [] : [NO_QUESTION]),
  ];
}
export const NO_QUESTION = 'You did not ask the examiner a question. In this exam, you must ask at least one in each part.';
