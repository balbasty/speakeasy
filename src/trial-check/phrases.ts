/** Which phrases are tried, and what they are compared with. */
import { CHECKED, checkedWords, soundIn } from '../check/sounds.ts';
import { PHRASE } from '../sounds/words.ts';
export { soundsFor } from '../check/sounds.ts';

/** What each mistake sounds like, in plain words. */
const MISTAKE: Record<string, string> = {
  'short-i': 'long ee', 'long-ee': 'short i', 'short-u': 'long oo', 'er-work': 'or', 'th-think': 's or t', 'th-this': 'z, s, d or t', 'h-start': 'no h', 'no-h': 'an h', 'ed-t': 'no ending, or one syllable more', 'ed-d': 'no ending, or one syllable more', 's-end': 'no s', 'ch-chair': 'sh or s',
};
export interface Phrase { word: string; sound: string }
const words = CHECKED.map(checkedWords);
/** All words that can be checked in the phrase, one sound after the other, so that any ten in a row hold many sounds. */
export const PHRASES: readonly Phrase[] = Array.from({ length: Math.max(...words.map(w => w.length)) }, (_, i) => CHECKED.flatMap((s, n) => (words[n]![i] ? [{ word: words[n]![i]!, sound: s.id }] : []))).flat();
export const TEN = 10, MOST_ROUNDS = 10;
/** The ten phrases of a round, counted from 0. */
export const phrasesFor = (round: number): Phrase[] => { const all = Math.floor(PHRASES.length / TEN); return PHRASES.slice((round % all) * TEN, (round % all) * TEN + TEN); };
export const isPhrase = (word: unknown): word is string => PHRASES.some(p => p.word === word);

/** “Say fish again.” without the inner quotes: here it is read aloud, not taught. */
export const phraseOf = (word: string) => PHRASE(word).replace(/[“”]/g, '');
/** What the two sides of the margin mean for a word. */
export const sides = (word: string) => { const s = soundIn(word)!; return { right: s.name, mistake: MISTAKE[s.id]! }; };

/** Only these have no recording by the second voice. */
const ONE_VOICE = ['arm', 'nurse', 'wood'];
export const clipOf = (word: string, round: number) => `./audio/general/again/${round % 2 && !ONE_VOICE.includes(word) ? 'lewis' : 'emma'}/${word}.mp3`;
