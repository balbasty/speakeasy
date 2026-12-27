import { between, swapped, swapsIn, type Swap } from '../../sounds/single.ts';
import type { General } from './types.ts';

/** What may go wrong in the words of a topic that have no close word there. By the id of the topic. */
const LIKELY: Record<string, string[]> = {
  'i-ee': ['ɪ>iː', 'iː>ɪ'], 'a-u': ['æ>ʌ', 'ʌ>æ'], 'a-e': ['æ>e', 'e>æ'], 'u-oo': ['ʊ>uː', 'uː>ʊ'], 'or-er': ['ɔː>ɜː', 'ɜː>ɔː'], 'oh-aw': ['əʊ>ɔː', 'ɔː>əʊ'], 'th-s': ['θ>s', 'θ>t'], 'th-t-f': ['θ>s', 'θ>t'], 'th-voiced': ['ð>d', 'ð>z'],
  h: ['h>', '>h'], 'ch-sh': ['tʃ>ʃ', 'ʃ>tʃ'], j: ['dʒ>ʒ', 'dʒ>tʃ'], 'n-ng': ['ŋ>n', 'n>ŋ'], 'last-sounds': ['ɡ>k', 'z>s', 'd>t', 'b>p', 'v>f', 't>', 'd>'], ed: ['ɪ d>', 't>', 'd>'], 's-end': ['ɪ z>', 's>', 'z>'],
};
/** For these there is a second likely mistake besides the close word. */
const ALSO = ['θ>s', 'θ>t', 'ð>d', 'ð>z', 'dʒ>ʒ'];
const VOWEL = /^[aeiouæɑɒɔəɛɜɪʊʌ]/;
/** Everything that the check compares a word with: its close words in every topic, and the usual mistakes. */
export function swapsOf(g: General, word: string): (Swap & { topic: string })[] {
  const { sounds } = g.words[word]!, all = g.sounds.flatMap(t => {
    const others = t.pairs.filter(p => p.includes(word)).map(([a, b]) => between(sounds, g.words[a === word ? b : a]!.sounds));
    const more = others.length ? swapsIn(sounds, ALSO.filter(s => others.some(o => o.swap.split('>')[0] === s.split('>')[0]))) : t.say.includes(word) || t.again?.includes(word) ? swapsIn(sounds, LIKELY[t.id] ?? []) : [];
    return [...others, ...more].filter(s => s.swap !== '>h' || VOWEL.test(sounds.replace('ˈ', ''))).map(s => ({ ...s, topic: t.id }));
  });
  return all.filter((s, i) => all.findIndex(o => o.swap === s.swap && o.at === s.at) === i);
}
/** The other word that a mistake makes, if the general practice has it. */
export const wordWith = (g: General, sounds: string): string | null => Object.keys(g.words).find(w => g.words[w]!.sounds.replace(/ˈ/g, '') === sounds) ?? null;
export const otherWord = (g: General, word: string, s: Swap) => wordWith(g, swapped(g.words[word]!.sounds, s));
