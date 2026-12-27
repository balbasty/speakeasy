/** What the check listens for in “Say … again.”: some sounds, each in some words. How well that works was measured: see src/sounds/words.json. For words said alone, see src/sounds/single.ts. */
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
const WORDS = new Map(SOUNDS.flatMap(s => Object.keys(s.words).map(w => [w, s] as const)));
/** The sound for which a word is on the lists, also where the model often mishears it. */
export const knownIn = (word: string): Sound | undefined => WORDS.get(word);
/** What the app checks: every sound with a limit. For some of them the model is often wrong. The app calls those experimental wherever it speaks of them, and nothing follows from them by itself. */
export type Limited = Sound & { strong: number };
const LIMITED = SOUNDS.filter((s): s is Limited => s.strong !== null), KNOWN = new Map(LIMITED.flatMap(s => Object.keys(s.words).filter(w => !s.listen.includes(w)).map(w => [w, s] as const)));
export const limitedIn = (word: string): Limited | undefined => KNOWN.get(word);
export const EXPERIMENTAL = LIMITED.filter(s => s.experimental);
export const experimentalIn = (word: string): Limited | undefined => { const s = limitedIn(word); return s?.experimental && s; };
/** The other ones, whose mistakes can be named with few false alarms. Only these change what comes back, and only their numbers are saved. */
export type Trusted = Checked & Limited;
export const TRUSTED = CHECKED.filter((s): s is Trusted => s.strong !== null && !s.experimental);
export const trustedIn = (word: string): Trusted | undefined => TRUSTED.find(s => s === soundIn(word));
/** The phrase said right, with each likely mistake, and in ways that say nothing about it, as the model may write them. */
export const soundsFor = (word: string): Spoken => { const s = soundIn(word) ?? limitedIn(word); if (!s) throw new Error(`“${word}” is not checked`); const { right, wrong, neither } = phraseWays(s, word); return [right, wrong, neither]; };
