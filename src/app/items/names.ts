import type { SectionId } from './types.ts';

/** The little that the home page needs of an exam of many short items. Only types are imported here: scripts/skills.ts reads this file through kinds.ts, and src/config.ts must not run before scripts/switch.ts. */
export const QUICK = { name: 'Reading mix', short: 'Short reading exercises, one after the other. It starts with what you have practised least.' };
/** The mixes with sound. */
export const HEARD_MIX = { name: 'Listening mix', short: 'Short recordings of every kind. You hear each one once.' }, BOTH_MIX = { name: 'Reading and listening mix', short: 'Read, or listen, and answer.' };
/** The mix with the microphone: only what is short. */
export const SAID_MIX = { name: 'Speaking mix', short: 'Read aloud, repeat and answer.' };
/** What stands at the front of such an exam. `first`: the exercise of its first card on the home page, and the address. `sections`: the parts of the test, with the official minutes. `whole`: the name of a mock exam with all of them. */
export interface Front { first: { name: string; short: string; path: string }; sections: readonly { id: SectionId; name: string; minutes: string }[]; whole: string }
/** One for each of these exams. The rest of what differs between them is in forms.ts. */
export const FRONTS: Readonly<Record<string, Front>> = {
  'pte-academic': { first: { ...QUICK, path: 'quick' }, sections: [{ id: 'speaking-writing', name: 'Speaking and writing', minutes: '76 to 84' }, { id: 'reading', name: 'Reading', minutes: '23 to 30' }, { id: 'listening', name: 'Listening', minutes: '31 to 39' }], whole: 'Mock exam: all four skills' },
  'pte-home-b1': { first: { name: 'Say it again', short: 'You hear a sentence once, and say it word for word.', path: 'quick/repeat' }, sections: [{ id: 'speaking-listening', name: 'Speaking and listening', minutes: '22' }], whole: 'Mock exam' },
  'pte-home-a1': { first: { name: 'Say it again', short: 'You hear a sentence. Then you say it.', path: 'quick/repeat' }, sections: [{ id: 'speaking-listening', name: 'Speaking and listening', minutes: '22' }], whole: 'Mock exam' },
  'pte-home-a2': { first: { name: 'Say it again', short: 'You hear a sentence. Then you say it.', path: 'quick/repeat' }, sections: [{ id: 'speaking-listening', name: 'Speaking and listening', minutes: '25' }], whole: 'Mock exam' },
};
/** Whether an exam is one of many short items. Its content says so too, but this is known before that is loaded. */
export const isBanked = (id: string): boolean => Object.hasOwn(FRONTS, id);
/** Only for an exam with a bank. */
export const frontOf = ({ id }: { id: string }): Front => { const f = isBanked(id) ? FRONTS[id] : undefined; if (!f) throw new Error(`“${id}” is not an exam of many short items`); return f; };
/** Whether the test is one piece, so that a mock exam is always all of it. */
export const isWhole = (exam: { id: string }): boolean => frontOf(exam).sections.length === 1;
/** A section, or all of the test, with the clocks of the test. */
export type Mock = SectionId | 'all';
export const sectionName = (exam: { id: string }, id: SectionId): string => frontOf(exam).sections.find(s => s.id === id)!.name;
export const mockNameOf = (exam: { id: string }, of: Mock): string => (of === 'all' ? frontOf(exam).whole : `Mock exam: ${sectionName(exam, of).toLowerCase()}`);
