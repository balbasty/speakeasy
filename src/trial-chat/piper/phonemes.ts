import type { Sounds } from './espeak.ts';
import { inWords } from './numbers.ts';

const LETTER = /\p{L}/u;
/** Sentences, with numbers as words and with the full stops of “Mr.” and “e.g.” gone. Each is made into sound by itself. */
export function split(text: string): string[] {
  const plain = text.normalize('NFC').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/[‘’`´]/g, "'").replace(/\b(e)\.g\.|\b(i)\.e\./gi, (_, e) => (e ? 'for example' : 'that is')).replace(/\b(Mrs?|Ms|Dr|St|etc|vs)\.(?= )/gi, '$1').replace(/\b([A-Z])\.(?=[A-Z]\b)/g, '$1');
  return (inWords(plain).match(/[^.!?]+(?:[.!?]+["”')]*|$)/g) ?? []).map(s => s.trim()).filter(s => LETTER.test(s));
}

/**
 * The v of “I’ve”, “we’ve”, “you’ve”, “they’ve” and “who’ve” is often too weak to hear, most of all before p, h and s: “they’ve set” becomes “they set”. A short sound before it helps. Some of them
 * then sound like “they have”, which means the same. Of 108 (six people, sentences that are right without the v too), Whisper small missed 26 without that sound, and 7 with it.
 */
const HAVE = /(?<=^|[ \n])((?:[ˈˌ]?aɪ|w[ˈˌ]?iː|j[ˈˌ]?uː|ð[ˈˌ]?eɪ|h[ˈˌ]?uː))v(?=[ ,.!?;:\n]|$)/g;
/** The sounds of one sentence, for ids.ts. eSpeak NG puts the name of a language in brackets where it changes to it, and starts a new line where it hears a new sentence. */
export function soundsOf(sentence: string, espeak: Sounds): string {
  const said = espeak(sentence).replace(/\([^)]+\)/g, '').replace(/\n+$/, '').replace(/\n/g, ' ').normalize('NFD');
  return /'ve\b/i.test(sentence) ? said.replace(HAVE, '$1əv') : said;
}
