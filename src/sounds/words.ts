/** The words and sentences for sound practice, and which of them the sound model can check. Measured: see docs/PRONUNCIATION.md. */
import type { Word } from '../pairs.ts';
import type { Ear } from './difficulty.ts';
import { inPhrase, placed, waysOf } from './notation.ts';
import type { Apart } from './notation.ts';
import data from './words.json';

export interface Sound {
  id: string;
  /** Names these limits. Whoever changes the limits, the words or what a word is compared with must add 1: saved margins then no longer count. */
  set: number;
  name: string;
  /** What is confused with what, in British symbols. Empty means no sound at all. */
  right: string;
  wrong: string;
  /** How the model hears it in a word said alone, and in a word inside a phrase. Null: too often wrong, so for listening only. */
  alone: Ear | null;
  phrase: Ear | null;
  /** At this margin or below, the evidence for the mistake is so strong that the word may be named: hardly any good ones landed there. See docs/PRONUNCIATION.md. Null: no such limit was found, so the app does not check it. */
  strong: number | null;
  /** The model misses many mistakes here, or too few British people were measured. The app then calls whatever it says experimental, and nothing follows from it. */
  experimental?: true;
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
export function choices(sound: Sound, word: string, phrase: boolean): [Word, Word] {
  const spelling = sound.words[word];
  if (!spelling) throw new Error(`“${word}” is not a word of ${sound.id}`);
  const [right, wrong] = waysOf(spelling, sound.right, sound.wrong).map(ways => ({ text: word, sounds: phrase ? ways.flatMap(around) : ways }));
  return [right!, wrong!];
}

/** What the check compares in “Say … again.”: said right, with any of the likely mistakes, or in a way that says nothing about it. */
export function phraseWays(sound: Sound, word: string): Apart {
  const spelling = sound.words[word];
  if (!spelling) throw new Error(`“${word}” is not a word of ${sound.id}`);
  const { right, wrong, neither } = inPhrase(spelling, sound.right, sound.wrong);
  return { right: right.flatMap(around), wrong: wrong.flatMap(around), neither: neither.flatMap(around) };
}

/** The same for spellings that are made elsewhere. */
export const inPhraseToo = (ways: string[]): string[] => ways.flatMap(around);

/** The phrase with one of these sounds, as the model writes them, in the marked place. */
export const phraseWith = (sound: Sound, word: string, sounds: string[]): string[] => placed(sound.words[word]!, sound.right)(sounds).flatMap(around);

/** The same for a word inside one of the sentences. */
export function sentenceChoices(sentence: Sentence): [Word, Word] {
  const sound = soundById(sentence.sound)!;
  const [right, wrong] = waysOf(sentence.written, sound.right, sentence.wrong ?? sound.wrong, true).map(sounds => ({ text: sentence.target, sounds }));
  return [right!, wrong!];
}
