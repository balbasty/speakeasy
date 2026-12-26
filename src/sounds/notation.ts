/** Turns a short British spelling of sounds, such as “b _ɪ ɡ”, into what the sound model may write. “_” marks the sound that is checked. */

/** Sounds beside the checked one: any usual way of writing them will do. */
const WAYS: Record<string, string[]> = {
  'iː': ['iː', 'i'], e: ['ɛ', 'e'], æ: ['æ', 'a'], ʌ: ['ʌ', 'ɐ'], ɒ: ['ɑː', 'ɔ', 'ɑ', 'ɔː'], 'uː': ['uː', 'u'], 'ɔː': ['ɔː', 'ɔ', 'oː', 'ɑː'], 'ɔːr': ['ɔːɹ', 'ɔː', 'oːɹ', 'ɔ'], 'ɜː': ['ɜː', 'ɜ', 'ɚ', 'əː1'],
  'ɑː': ['ɑː', 'æ', 'a', 'ɑ'], 'ɑːr': ['ɑːɹ', 'ɑː', 'ɑ'], əʊ: ['oʊ', 'əʊ', 'o'], ɪə: ['ɪɹ', 'iə', 'ɪ ə', 'iː ə'], eə: ['ɛɹ', 'ɛ ə', 'eə', 'ɛː'], ə: ['ə', 'ɐ', 'ᵻ'], r: ['ɹ'], eɪ: ['eɪ', 'e'],
};

/** The checked sound against the one it is confused with. What the model really writes for British speech is not always the dictionary symbol,
 *  so these lists were chosen by measuring which symbols keep the two sounds furthest apart: see docs/PLAN.md. */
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

/** For the check in the phrase, where the learner may put more than one sound in place of the right one: every likely mistake together, so the nearest counts.
 *  `neither`: what the model also writes when British people say the sound well. It cannot be told from a mistake, so it says nothing. */
export interface Apart { right: string[]; wrong: string[]; neither: string[] }
const EXTRA = [...ED, 'ɪ t', 'ə t', 'ɛ t', 'ᵻ t']; // “work-ed” in two syllables
const IN_PHRASE: Record<string, Apart> = {
  'θ s': { right: ['θ'], wrong: ['s', 'z', 't', 'tʃ', 'd'], neither: ['f', 'v'] },
  'tʃ ʃ': { right: ['tʃ', 't ʃ', 'tɕ', 'tʃʰ'], wrong: ['ʃ', 's'], neither: ['t', 'ts', 't s'] },
  't ': { right: ['t', 'd'], wrong: ['', ...EXTRA], neither: [] },
  'd ': { right: ['d', 't'], wrong: ['', ...EXTRA], neither: [] },
  // The model writes “a” for most British people, both in “hat” and in “cup”, so an “a” is never a mistake in either.
  'æ ʌ': { right: ['æ', 'a', 'aː'], wrong: ['ʌ', 'ɐ', 'ɑː', 'ɑ', 'ɔ', 'ɛ', 'e'], neither: [] },
  'ʌ æ': { right: ['ʌ', 'ɐ', 'a', 'aː', 'ɑ', 'ɑː', 'ɔ'], wrong: ['æ', 'ɛ', 'uː', 'u', 'ʉ', 'y', 'yː'], neither: [] },
  'əʊ ɔː': { right: ['oʊ', 'əʊ', 'ɐ ʊ', 'ə ʊ', 'ʌ ʊ', 'ɛ ʊ', 'əɨ', 'aʊ', 'ʌ', 'a', 'ə', 'ɛ'], wrong: [...AW, 'o'], neither: [] },
  'dʒ ʒ': { right: ['dʒ', 'd ʒ', 'dʑ'], wrong: ['ʒ', 'ʃ', 'ʑ', 'tʃ', 'tɕ'], neither: [] },
  'ð z': { right: ['ð', 'θ'], wrong: ['z', 's', 'd', 't'], neither: ['v', 'f'] },
};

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
  const [a, b] = apart(right, wrong), put = placed(spelling, right, written);
  return [put(a), put(b)];
}
/** Puts sounds in the marked place of a word. */
export function placed(spelling: string, right: string, written = false) {
  const parts = spelling.split(' ').filter(Boolean);
  const near = (p: string) => (written ? [strip(p)] : usual(strip(p)));
  // With no right sound, the mark is on the sound before which the wrong one is added.
  return (ways: string[]) => join(parts.map(p => (p[0] !== '_' ? near(p) : right ? ways : join([ways, near(p)])) ));
}
/** What the model may write in the phrase: the word said right, said with any likely mistake, and in a way that says nothing. */
export function inPhrase(spelling: string, right: string, wrong: string): Apart {
  const [a, b] = apart(right, wrong), { right: r, wrong: w, neither } = IN_PHRASE[`${right} ${wrong}`] ?? { right: a, wrong: b, neither: [] }, put = placed(spelling, right);
  return { right: put(r), wrong: put(w), neither: neither.length ? put(neither) : [] };
}
