/** Turns a short British spelling of sounds, such as “b _ɪ ɡ”, into what the sound model may write. “_” marks the sound that is checked. */

/** Sounds beside the checked one: any usual way of writing them will do. */
const WAYS: Record<string, string[]> = {
  'iː': ['iː', 'i'], e: ['ɛ', 'e'], æ: ['æ', 'a'], ʌ: ['ʌ', 'ɐ'], ɒ: ['ɑː', 'ɔ', 'ɑ', 'ɔː'], 'uː': ['uː', 'u'], 'ɔː': ['ɔː', 'ɔ', 'oː', 'ɑː'], 'ɔːr': ['ɔːɹ', 'ɔː', 'oːɹ', 'ɔ'], 'ɜː': ['ɜː', 'ɜ', 'ɚ', 'əː1'],
  'ɑː': ['ɑː', 'æ', 'a', 'ɑ'], 'ɑːr': ['ɑːɹ', 'ɑː', 'ɑ'], əʊ: ['oʊ', 'əʊ', 'o'], ɪə: ['ɪɹ', 'iə', 'ɪ ə', 'iː ə'], eə: ['ɛɹ', 'ɛ ə', 'eə', 'ɛː'], ə: ['ə', 'ɐ', 'ᵻ'], r: ['ɹ'], eɪ: ['eɪ', 'e'],
};

/** The checked sound against the one it is confused with. What the model really writes for British speech is not always the dictionary symbol,
 *  so these lists were chosen by measuring which symbols keep the two sounds furthest apart: see docs/PRONUNCIATION.md. */
const AW = ['ɔː', 'ɔ', 'oː', 'ɔːɹ', 'oːɹ'], ED = ['ᵻ d', 'ɪ d', 'ə d', 'ɛ d'];
const APART: [right: string, wrong: string, writesRight: string[], writesWrong: string[]][] = [
  ['ɪ', 'iː', ['ɪ', 'e', 'ɛ'], ['iː', 'i']],
  ['ʊ', 'uː', ['ʊ', 'ə', 'ɔ', 'o', 'ʌ'], ['uː', 'u', 'ʉ', 'y', 'yː']],
  ['æ', 'ʌ', ['æ'], ['ʌ', 'ɐ']],
  ['æ', 'e', ['æ', 'a'], ['ɛ', 'e']],
  ['ɜː', 'ɔː', ['ɜː', 'ɜ', 'ɚ', 'əː1', 'ə', 'ɛ'], AW], ['ɜː', 'ɔːr', ['ɜː', 'ɜ', 'ɚ', 'əː1', 'ə', 'ɛ'], AW],
  ['əʊ', 'ɔː', ['oʊ', 'əʊ', 'ɐ ʊ', 'əɨ'], [...AW, 'o']],
  ['θ', 's', ['θ', 'f'], ['s', 'z']], ['θ', 't', ['θ', 'f'], ['t', 'tʃ']], ['θ', 'f', ['θ'], ['f']],
  ['ð', 'z', ['ð'], ['z', 's']], ['ð', 'd', ['ð', 'v', 'z'], ['d']],
  ['h', '', ['h', 'x', 'ç'], ['']],
  ['ŋ', 'n', ['ŋ'], ['n']],
  ['tʃ', 'ʃ', ['tʃ', 't ʃ', 'tɕ', 'tʃʰ'], ['ʃ']], ['dʒ', 'ʒ', ['dʒ', 'd ʒ', 'tʃ'], ['ʒ', 'ʃ']],
  ['t', '', ['t', 'd'], ['']], ['d', '', ['d', 't'], ['']], ['s', '', ['s', 'z'], ['']], ['ɪ d', '', ED, ['']], ['t', 'ɪ d', ['t', 'd'], ED], ['d', 'ɪ d', ['d', 't'], ED],
  ['z', 's', ['z'], ['s']], ['ɡ', 'k', ['ɡ'], ['k']],
];

const strip = (part: string) => part.replace(/['_]/g, '');
const join = (parts: string[][]) => parts.reduce<string[]>((made, ways) => made.flatMap(m => ways.map(w => (m && w ? `${m} ${w}` : m || w))), ['']);
const usual = (sounds: string) => join(sounds.split(' ').map(s => WAYS[s] ?? [s]));

export function apart(right: string, wrong: string): [right: string[], wrong: string[]] {
  const known = APART.find(([a, b]) => a === right && b === wrong), turned = APART.find(([a, b]) => a === wrong && b === right);
  return known ? [known[2], known[3]] : turned ? [turned[3], turned[2]] : [usual(right), usual(wrong)];
}

/** What the model may write for the word said right, and said with the other sound in the marked place. An empty sound means nothing at all.
 *  With “written”, the other sounds are the model's own symbols already, as in the sentences. */
export function waysOf(spelling: string, right: string, wrong: string, written = false): [right: string[], wrong: string[]] {
  const [a, b] = apart(right, wrong);
  const parts = spelling.split(' ').filter(Boolean);
  const near = (p: string) => (written ? [strip(p)] : usual(strip(p)));
  // With no right sound, the mark is on the sound before which the wrong one is added.
  const put = (ways: string[]) => join(parts.map(p => (p[0] !== '_' ? near(p) : right ? ways : join([ways, near(p)])) ));
  return [put(a), put(b)];
}
