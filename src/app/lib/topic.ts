import type { ExamId } from './types.ts';

/** Words that place a topic in one of the subject areas of an exam. The start of a word is enough: “school” also finds “schools”. */
export const SIGNS: Partial<Record<ExamId, Record<string, { name: string; words: string }>>> = { 'gese-7': {
  education: { name: 'Education', words: 'school|universit|education|teacher|teaching|student|college|homework|exam' },
  customs: { name: 'National customs', words: 'custom|tradition|wedding|festival|christmas|national day|bastille' },
  places: { name: 'Village and city life', words: 'village|city|cities|town|countryside|urban|rural' },
  produce: { name: 'National and local produce and products', words: 'produce|product|cheese|wine|local food|french food|regional food' },
  memories: { name: 'Early memories', words: 'childhood|memor|when i was (?:a child|young|little)|my first school' },
  pollution: { name: 'Pollution and recycling', words: 'pollut|recycl|plastic|rubbish|litter' },
}, 'gese-5': {
  festivals: { name: 'Festivals', words: 'festival|carnival|christmas|easter(?![\\p{L}])|new year|eid|diwali|ramadan|halloween' },
  transport: { name: 'Means of transport', words: 'transport|trains?(?![\\p{L}])|bus(?:es)?(?![\\p{L}])|planes?(?![\\p{L}])|airport|travelling by|underground|cars?(?![\\p{L}])|cycling to work' },
  occasions: { name: 'Special occasions', words: 'birthday|wedding|anniversar|special occasion|party|parties|celebrat' },
  entertainment: { name: 'Entertainment', words: 'entertainment|cinema|film|movie|tv(?![\\p{L}])|television|series|nightclub|theatre' },
  songs: { name: 'Music', words: 'music|song|singer|singing|concert|band(?![\\p{L}])|guitar|piano' },
  experiences: { name: 'Recent personal experiences', words: 'last (?:week|weekend|month)|yesterday|recent' },
} };
/** The name of the subject area a title seems to belong to, or null. It only looks at words, so it can be wrong. */
export function areaOf(title: string, exam: ExamId): string | null {
  for (const { name, words } of Object.values(SIGNS[exam] ?? {})) if (new RegExp(`(?:^|[^\\p{L}])(?:${words})`, 'iu').test(title)) return name;
  return null;
}
/** A point should be a few words. Whole sentences end up being read out or recited, which lowers the mark. */
export function looksLikeScript(point: string): boolean {
  const words = point.trim().split(/\s+/).filter(Boolean).length;
  return words > 12 || (words > 6 && /[.!?](?:\s|$)/.test(point));
}
