import people from '../../people.json';
import { usualAmong } from './usual.ts';
import type { ExamId } from './types.ts';

/** Somebody who can be the examiner. The app shows `label`, an invented first name, and `accent`. The rest is for scripts/make-audio.mjs and the credits. */
export interface Person {
  id: string; label: string; accent: string; engine: 'kokoro' | 'piper'; voice: string; /** One of several people in the same model. */ speaker?: string;
  /** 1 is as fast as the voice talks by itself, less is slower. */ speed: number; /** Which entry of src/credits.ts covers it. */ credit: string;
  /** Other voices for whoever would otherwise sound like this person: the usual voice, and the one in its place. */ instead?: Record<string, string>;
  /** The exams whose own sounds have this voice. All others have that of the first person. */ usualFor?: readonly string[];
}
export const PEOPLE: readonly Person[] = people as readonly Person[];
/** The voice of an exam that everybody hears who has chosen nothing. Its sounds are those of the exam itself, and the others have a folder each. */
export const usualOf = (exam: ExamId): Person => usualAmong(PEOPLE, exam);
