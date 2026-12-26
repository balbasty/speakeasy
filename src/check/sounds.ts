/** What the check listens for: twelve sounds, each in some words, and only in “Say … again.” How well that works was measured: see src/sounds/words.json. */
import { phraseWays, SOUNDS } from '../sounds/words.ts';
import type { Sound } from '../sounds/words.ts';
import type { Spoken } from './protocol.ts';

export type Checked = Sound & { phrase: NonNullable<Sound['phrase']> };
/** The sounds that the model can tell apart well enough in the phrase. */
export const CHECKED = SOUNDS.filter((s): s is Checked => !!s.phrase);
/** The words of a sound, without those that the model often mishears. */
export const checkedWords = (s: Checked): string[] => Object.keys(s.words).filter(w => !s.listen.includes(w));
const BY_WORD = new Map(CHECKED.flatMap(s => checkedWords(s).map(w => [w, s] as const)));
/** The sound that is checked in a word, if there is one. */
export const soundIn = (word: string): Checked | undefined => BY_WORD.get(word);
/** Sounds that the model often gets wrong. The app calls them experimental wherever it speaks of them, and nothing follows from them by itself. */
export type Experimental = Sound & { experimental: NonNullable<Sound['experimental']> };
export const EXPERIMENTAL = SOUNDS.filter((s): s is Experimental => !!s.experimental);
const TRIED = new Map(EXPERIMENTAL.flatMap(s => Object.keys(s.words).filter(w => !s.listen.includes(w)).map(w => [w, s] as const)));
export const experimentalIn = (word: string): Experimental | undefined => TRIED.get(word);
/** The sounds that the app checks: those whose mistakes can be named with few false alarms. */
export type Trusted = Checked & { strong: number };
export const TRUSTED = CHECKED.filter((s): s is Trusted => s.strong !== null);
export const trustedIn = (word: string): Trusted | undefined => TRUSTED.find(s => s === soundIn(word));
/** The phrase said right, with each likely mistake, and in ways that say nothing about it, as the model may write them. */
export const soundsFor = (word: string): Spoken => { const s = soundIn(word) ?? experimentalIn(word); if (!s) throw new Error(`“${word}” is not checked`); const { right, wrong, neither } = phraseWays(s, word); return [right, wrong, neither]; };
