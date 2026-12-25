/** The word pairs. Each word lists the ways the sound model may write it, in the espeak symbols of its vocab.json. British first, then close alternatives. */

export const GROUPS = {
  'i-length': 'Short and long “i”',
  'u-length': 'Short and long “u”',
  vowels: 'Other vowels',
  th: '“th” sounds',
  h: '“h” at the start',
  consonants: 'Other consonants',
  endings: 'Word endings',
} as const;
export type Group = keyof typeof GROUPS;

export interface Word {
  text: string;
  /** Other spellings that sound the same, so they count as this word. */
  same?: string[];
  /** Symbols separated by spaces. */
  sounds: string[];
}
export interface Pair { id: string; group: Group; words: [Word, Word] }

const w = (text: string, sounds: string[], same?: string[]): Word => ({ text, sounds, ...(same && { same }) });
const pair = (group: Group, a: Word, b: Word): Pair => ({ id: `${a.text}-${b.text}`, group, words: [a, b] });

export const PAIRS: Pair[] = [
  pair('i-length', w('ship', ['ʃ ɪ p']), w('sheep', ['ʃ iː p', 'ʃ i p'])),
  pair('i-length', w('sit', ['s ɪ t']), w('seat', ['s iː t', 's i t'])),
  pair('i-length', w('fill', ['f ɪ l', 'f ɪ ə l'], ['phil', 'fil']), w('feel', ['f iː l', 'f i l', 'f iː ə l'])),
  pair('u-length', w('full', ['f ʊ l', 'f ə l', 'f əl']), w('fool', ['f uː l', 'f u l', 'f uː ə l'])),
  pair('u-length', w('pull', ['p ʊ l', 'p ə l', 'p əl']), w('pool', ['p uː l', 'p u l', 'p uː ə l'])),
  pair('vowels', w('hat', ['h æ t', 'h a t']), w('hut', ['h ʌ t', 'h ɐ t', 'h ɑ t'])),
  pair('vowels', w('cat', ['k æ t', 'k a t'], ['kat']), w('cut', ['k ʌ t', 'k ɐ t', 'k ɑ t'])),
  pair('vowels', w('bad', ['b æ d', 'b a d'], ['bade']), w('bed', ['b ɛ d', 'b e d'])),
  pair('vowels', w('walk', ['w ɔː k', 'w ɔ k', 'w oː k', 'w ɑː k'], ['wok']), w('work', ['w ɜː k', 'w ɜ k', 'w əː1 k', 'w ɚ k'])),
  pair('th', w('think', ['θ ɪ ŋ k']), w('sink', ['s ɪ ŋ k'], ['sync', 'zinc'])),
  pair('th', w('then', ['ð ɛ n', 'ð e n']), w('zen', ['z ɛ n', 'z e n'], ['xen'])),
  pair('th', w('three', ['θ ɹ iː', 'θ ɹ i', 'θ r iː', 'θ ʁ iː', 'θ ʁ i'], ['3']), w('tree', ['t ɹ iː', 't ɹ i', 'tʃ ɹ iː', 't r iː', 't ʁ iː', 't ʁ i'])),
  pair('th', w('mouth', ['m aʊ θ']), w('mouse', ['m aʊ s'])),
  pair('h', w('hear', ['h ɪɹ', 'h iə', 'h ɪ ə', 'h iː ə', 'h i ə'], ['here']), w('ear', ['ɪɹ', 'iə', 'ɪ ə', 'iː ə', 'i ə'])),
  pair('h', w('hold', ['h oʊ l d', 'h əʊ l d', 'h ɔ l d', 'h o l d'], ['holed']), w('old', ['oʊ l d', 'əʊ l d', 'ɔ l d', 'o l d'])),
  pair('h', w('heat', ['h iː t', 'h i t']), w('eat', ['iː t', 'i t'])),
  pair('consonants', w('chip', ['tʃ ɪ p']), w('ship', ['ʃ ɪ p'])),
  pair('consonants', w('thin', ['θ ɪ n']), w('thing', ['θ ɪ ŋ'])),
  pair('endings', w('work', ['w ɜː k', 'w ɜ k', 'w əː1 k', 'w ɚ k']), w('worked', ['w ɜː k t', 'w ɜ k t', 'w əː1 k t', 'w ɚ k t'])),
  pair('endings', w('ask', ['ɑː s k', 'æ s k', 'a s k', 'ɑ s k']), w('asks', ['ɑː s k s', 'æ s k s', 'a s k s', 'ɑ s k s'])),
  pair('endings', w('play', ['p l eɪ', 'p l e']), w('played', ['p l eɪ d', 'p l e d'])),
  pair('endings', w('need', ['n iː d', 'n i d'], ['knead', 'kneed']), w('needed', ['n iː d ᵻ d', 'n iː d ɪ d', 'n iː d ə d', 'n i d ɪ d', 'n iː ɾ ᵻ d', 'n iː ɾ ɪ d'], ['kneaded'])),
];

export interface Target { pair: Pair; index: 0 | 1 }
export const targetId = (t: Target) => `${t.pair.id}/${t.index}`;
export const TARGETS: Target[] = PAIRS.flatMap(p => [{ pair: p, index: 0 as const }, { pair: p, index: 1 as const }]);
