import type { Practice } from '../lib/state.ts';
import { FEW_WORDS } from '../lib/paper.ts';
import type { WritingTask } from '../lib/types.ts';
import { placeOf, type Form } from './forms.ts';
import { kindsIn, type Banked } from './kinds.ts';
import type { Item, ItemOf, Kind } from './types.ts';

/** The kinds where somebody writes a text. Nobody marks it: the app looks at its length, and at nothing that needs understanding. */
export const WRITTEN = ['sum-text', 'essay', 'sum-heard'] as const satisfies readonly Kind[];
export type Written = ItemOf<(typeof WRITTEN)[number]>;
export const isWritten = (i: Item): i is Written => (WRITTEN as readonly string[]).includes(i.kind);
export const writtenIn = (e: Banked): Written['kind'][] => { const here = kindsIn(e); return WRITTEN.filter(k => here.includes(k)); };

/** How many words the test asks for. Outside `counts`, the test gives a text no points at all. */
export const LENGTH: Record<Written['kind'], { words: [number, number]; counts: [number, number] }> = { 'sum-text': { words: [5, 75], counts: [5, 75] }, essay: { words: [200, 300], counts: [120, 380] }, 'sum-heard': { words: [50, 70], counts: [40, 100] } };
/** What the test gives for one, in seconds. */
export const secsOf = (form: Form, k: Written['kind']): number => { const { clock } = placeOf(form, k); return clock.is === 'own' ? clock.secs : 0; };
/** What to look for in one's own text, afterwards. */
export const listOf = (i: Written): string[] => (i.kind === 'essay' ? i.checklist : i.points);
/** In the form that the writing pad of the other exams knows. */
export const taskOf = (i: Written): WritingTask => ({ id: i.id, title: i.title, subject: '', genre: i.kind === 'essay' ? 'essay' : 'summary', prompt: i.kind === 'essay' ? i.prompt : '', words: LENGTH[i.kind].words, checklist: listOf(i), model: i.model });

/** Short forms whose full stop ends no sentence, and those that can stand at the end of one: then the next word tells. */
const NEVER = /(?:^|[\s(“"'‘])(?:dr|mrs?|ms|prof|st|vs|approx|e\.g|i\.e|cf|fig|pp?|ph\.d|\p{L})\.$/iu, MAYBE = /(?:^|[\s(“"'‘])(?:etc|a\.m|p\.m|u\.k|u\.s|jr|sr|ltd|inc)\.$/iu, NUMBER = /(?:^|[\s(“"'‘])nos?\.$/iu;
/**
 * How many sentences a text seems to have, and whether the last one has its sign. Nobody can be sure of that without understanding the text, so the app only says how it looks.
 * A sign ends a sentence when something follows it, and when it does not belong to a short form such as “Dr.” or “e.g.”. Three dots end none before a small letter.
 */
export function sentencesIn(text: string): { count: number; closed: boolean } {
  const t = text.trim(); if (!t) return { count: 0, closed: false };
  let count = 1;
  for (const m of t.matchAll(/([.!?]+|…)["'”’)\]]*\s+(?=\S)/gu)) {
    const upTo = t.slice(0, m.index + m[1]!.length), after = t.slice(m.index + m[0].length), capital = /^["'“‘(]*\p{Lu}/u.test(after); if (!/[\p{L}\p{N}]/u.test(after)) continue;
    const ends = m[1] === '.' ? !(NEVER.test(upTo) || (MAYBE.test(upTo) && !capital) || (NUMBER.test(upTo) && /^\d/.test(after))) : !/^(?:…|\.{2,})$/.test(m[1]!) || capital; if (ends) count++;
  }
  return { count, closed: /[.!?…]["'”’)\]]*$/u.test(t) };
}

/** Less than this is not a text yet. One sentence can be very short. */
export const fewestOf = (k: Written['kind']): number => (k === 'sum-text' ? LENGTH[k].words[0] : FEW_WORDS);
/**
 * What is stored of a text: how long it took and how many words it has. Never the text, and no points, because there are none. One text is enough, where a round of short items must have
 * three: it takes ten or twenty minutes, so nobody fills the room for practices with them. `words`: null for one on paper.
 */
export const practiceOfText = (i: Written, words: number | null, ms: number, now = Date.now()): Practice | null => (words !== null && words < fewestOf(i.kind) ? null
  : { id: crypto.randomUUID(), at: now, phase: i.kind, about: [i.id], secs: Math.min(4 * 3600, Math.max(1, Math.round(ms / 1000))), turns: 0, ticked: [], missed: [], markedAt: 0, ...(words !== null && { words: Math.min(20000, words) }) });
