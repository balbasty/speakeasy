import { WHOLE } from '../lib/phases.ts';
import type { SectionId } from './types.ts';

/** The little that the home page needs of an exam of many short items. */
export const QUICK = { name: 'Reading mix', short: 'Short reading exercises, one after the other. It starts with what you have practised least.' };
/** The mixes with sound. */
export const HEARD_MIX = { name: 'Listening mix', short: 'Short recordings of every kind. You hear each one once.' }, BOTH_MIX = { name: 'Reading and listening mix', short: 'Read, or listen, and answer.' };
/** The mix with the microphone: only what is short. */
export const SAID_MIX = { name: 'Speaking mix', short: 'Read aloud, repeat and answer.' };
/** The sections of PTE Academic. `minutes`: the official span. */
export const SECTIONS = [{ id: 'speaking-writing', name: 'Speaking and writing', minutes: '76 to 84' }, { id: 'reading', name: 'Reading', minutes: '23 to 30' }, { id: 'listening', name: 'Listening', minutes: '31 to 39' }] as const;
/** A section, or all of the test, with the clocks of the test. */
export type Mock = SectionId | 'all';
export const sectionName = (id: SectionId): string => SECTIONS.find(s => s.id === id)!.name;
export const mockNameOf = (of: Mock): string => (of === 'all' ? WHOLE : `Mock exam: ${sectionName(of).toLowerCase()}`);
