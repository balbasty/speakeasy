import type { Heard } from './ctc.ts';
import type { Word } from './pairs.ts';

export const normalise = (text: string): string[] =>
  text.normalize('NFKC').toLowerCase().replace(/[’']/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Which word of the pair is in the text. Both, or none, counts as neither. */
export function chooseByText(text: string, words: [Word, Word]): Heard {
  const heard = new Set(normalise(text));
  const has = (word: Word) => [word.text, ...(word.same ?? [])].some(s => heard.has(s));
  const [a, b] = [has(words[0]), has(words[1])];
  return a === b ? null : a ? 0 : 1;
}
