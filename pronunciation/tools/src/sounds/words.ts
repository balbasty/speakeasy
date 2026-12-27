/** The words and sentences for sound practice, and which of them the sound model can check. Measured: see docs/PRONUNCIATION.md. */
import type { Word } from '../pairs.ts';
import type { Ear } from './difficulty.ts';
import { waysOf } from './notation.ts';
import data from './words.json';

export interface Sound {
  id: string;
  name: string;
  /** What is confused with what, in British symbols. Empty means no sound at all. */
  right: string;
  wrong: string;
  /** How the model hears it in a word said alone, and in a word inside a phrase. Null: too often wrong, so for listening only. */
  alone: Ear | null;
  phrase: Ear | null;
  /** Word → its sounds, with “_” before the one that is checked. */
  words: Record<string, string>;
  /** Words that the model often mishears: for listening only. */
  listen: string[];
}
export interface Sentence { text: string; target: string; sound: string; /** If it is not the usual other sound. */ wrong?: string; /** As the model writes the sentence, with “_” before the checked sound. */ written: string; /** Whether the target word may be checked at all. */ check?: boolean }
export type Check = 'alone' | 'phrase' | 'listen';

export const SOUNDS = data.sounds as unknown as Sound[];
export const SENTENCES = data.sentences as Sentence[];
/** What may be checked for each word pair: said alone, only inside a phrase, or not at all. */
export const PAIR_CHECKS = data.pairs as Record<string, Check>;

export const soundById = (id: string) => SOUNDS.find(s => s.id === id);
/** The phrase that makes a single word much easier for the model. */
export const PHRASE = (word: string) => `Say “${word}” again.`;
const around = (word: string) => ['ɐ', 'ə'].flatMap(a => ['ɛ', 'eɪ'].map(e => `s eɪ ${word} ${a} ɡ ${e} n`));

/** The words of the lists were measured inside the phrase only, so they are checked there or not at all. */
export const checkOf = (sound: Sound, word: string): Check => (sound.phrase && !sound.listen.includes(word) ? 'phrase' : 'listen');

/** The two things to compare with chooseBySound: the word said right, and with the other sound. A margin above 0 leans to right. */
export function choices(sound: Sound, word: string, inPhrase: boolean): [Word, Word] {
  const spelling = sound.words[word];
  if (!spelling) throw new Error(`“${word}” is not a word of ${sound.id}`);
  const [right, wrong] = waysOf(spelling, sound.right, sound.wrong).map(ways => ({ text: word, sounds: inPhrase ? ways.flatMap(around) : ways }));
  return [right!, wrong!];
}

/** The same for a word inside one of the sentences. */
export function sentenceChoices(sentence: Sentence): [Word, Word] {
  const sound = soundById(sentence.sound)!;
  const [right, wrong] = waysOf(sentence.written, sound.right, sentence.wrong ?? sound.wrong, true).map(sounds => ({ text: sentence.target, sounds }));
  return [right!, wrong!];
}
