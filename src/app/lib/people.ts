import people from '../../people.json';

/** Somebody who can be the examiner. The app shows `label`, an invented first name, and `accent`. The rest is for scripts/make-audio.mjs and the credits. */
export interface Person {
  id: string; label: string; accent: string; engine: 'kokoro' | 'piper'; voice: string; /** One of several people in the same model. */ speaker?: string;
  /** 1 is as fast as the voice talks by itself, less is slower. */ speed: number; /** Which entry of src/credits.ts covers it. */ credit: string;
  /** Other voices for whoever would otherwise sound like this person: the usual voice, and the one in its place. */ instead?: Record<string, string>;
}
export const PEOPLE: readonly Person[] = people as readonly Person[];
/** The voice that everybody hears who has chosen nothing. Its sounds are those of the exam itself, and the others have a folder each. */
export const USUAL: Person = PEOPLE[0]!;
