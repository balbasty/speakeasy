/** The content of the general exercises, which suit any exam. The format is described in docs/PLAN.md. */
export const VOICES = ['emma', 'isabella', 'lewis', 'fable'] as const;
export type Voice = (typeof VOICES)[number];
const CLEAREST: Voice[] = ['lewis', 'emma', 'fable', 'isabella']; // by how often the sound model of the trial heard their words right
export const AGAIN_VOICES: Voice[] = ['emma', 'lewis'];
/** What the check says about a mistake that it can hear. `sound`: its id in src/sounds/words.json. `right`: what the word needs. In the texts, {word} is the word itself and {like} an example. */
export interface Slip { sound: string; right: string; heard: Misheard[] }
/** One thing that is said in place of the right sound. `as`: how the model writes it; the last one has none and takes the rest. `with`: how to name what was understood when it is no word, as in “milk” with a long ee.
 *  `like`: a word that has this sound. `words`: words that become another real word by this mistake; that one is then named, and stands for {like}. */
export interface Misheard { as?: string[]; with: string; what: string; like?: string; tip: string; words?: Record<string, string> }
/** The same for words said alone, one sound for another: by what is in place of what, as in src/sounds/single.ts. */
export type SwapText = Omit<Misheard, 'as'> & { right: string };
/** Its sounds in British symbols, with a space between two sounds and ˈ before the stressed syllable. `without`: voices whose clip was not good enough; `withoutAgain`: the same for “Say … again.” */
export interface Word { sounds: string; without?: Voice[]; withoutAgain?: Voice[] }
/** The words of `say` are said alone, those of `again` in “Say … again.” */
export interface SoundTopic { id: string; name: string; example: string; tip: string; pairs: [string, string][]; say: string[]; again?: string[] }
/** `marked` is the sentence with [strong] syllables, the {main stress}, words_joined and a | where the voice pauses. */
export interface Sentence { id: string; marked: string }
export interface SentenceTopic { id: string; name: string; tip: string; items: Sentence[] }
export interface Way { level: 'B1' | 'B2'; text: string }
export interface Cue { id: string; cue: string; task: string; ways: Way[] }
export interface PhraseTopic { id: string; name: string; about: string; items: Cue[] }
/** A question with one best answer. Each of the others comes with the reason why it is weaker. */
export interface Ask { right: string; wrong: [text: string, why: string][] }
/** Somebody speaks. What is the point, and what is best to say next? */
export interface Point { id: string; name: string; kind: 'situation' | 'opinion'; text: string; point: Ask; next: Ask }
/** `text` has one or two [missing pieces]. `also`: other right answers for each. `wrong`: choices, each with a text for every gap. */
export interface Gap { id: string; text: string; also?: string[][]; wrong: string[][]; about: string }
/** Exercises that need no sound. In `choose`, ___ is the gap, if there is one. In `order`, the parts are in the right order. */
export type Text = { id: string; situation?: string } & (
  | { type: 'choose'; text: string } & Ask
  | { type: 'order'; situation: string; start: string; parts: string[]; about: string }
  | { type: 'write'; hint: string } & Gap);
export interface TextTopic { id: string; name: string; about: string; items: Text[] }
export interface General { id: 'general'; voices: Voice[]; sounds: SoundTopic[]; words: Record<string, Word>; slips: Slip[]; swaps: Record<string, SwapText>; sentences: SentenceTopic[]; phrases: PhraseTopic[]; points: Point[]; gaps: Gap[]; texts: TextTopic[] }

export const pairId = ([a, b]: readonly [string, string]) => `${a}-${b}`;
/** Every word of one topic, each once. */
export const wordsOf = (t: SoundTopic): string[] => [...new Set([...t.pairs.flat(), ...t.say, ...(t.again ?? [])])];
const compared = new WeakMap<General, Set<string>>(), phrased = new WeakMap<General, Set<string>>();
/** The voices that say a word. Close words are said by all, because hearing many speakers trains the ear. For the others, the two clearest are enough. */
export function voicesOf(g: General, word: string): Voice[] {
  if (!compared.has(g)) compared.set(g, new Set(g.sounds.flatMap(t => t.pairs.flat())));
  const good = (all: readonly Voice[]) => all.filter(v => !g.words[word]?.without?.includes(v));
  return compared.get(g)!.has(word) ? good(g.voices) : good(CLEAREST).slice(0, 2);
}

/** Whether a word is said in “Say … again.” It then always is, in every topic, because what is remembered of it is one thing. */
export function isAgain(g: General, word: string): boolean {
  if (!phrased.has(g)) phrased.set(g, new Set(g.sounds.flatMap(t => t.again ?? [])));
  return phrased.get(g)!.has(word);
}
export const againVoicesOf = (g: General, word: string): Voice[] => AGAIN_VOICES.filter(v => !g.words[word]?.withoutAgain?.includes(v));
/** One clip of a word, if there is one: alone, or else in “Say … again.” */
export const soundOf = (g: General, word: string): string | null => {
  const alone = g.sounds.some(t => t.say.includes(word) || t.pairs.some(p => p.includes(word)));
  return alone ? clip.word(voicesOf(g, word).at(-1)!, word) : isAgain(g, word) ? clip.again(againVoicesOf(g, word)[0]!, word) : null;
};
export const againText = (word: string) => `Say ${word} again.`;

export interface Part { text: string; stress: '' | 'strong' | 'main' }
/** Cuts a marked sentence into the groups said in one breath, and each group into parts. Null if the marks do not fit together. */
export function groupsOf(marked: string): Part[][] | null {
  const groups = marked.split(' | ').map(group => {
    const parts: Part[] = [];
    let rest = group;
    while (rest) {
      const m = /^(?:\[([^[\]{}|]+)\]|\{([^[\]{}|]+)\}|([^[\]{}|]+))/.exec(rest);
      if (!m) return null;
      parts.push({ text: (m[1] ?? m[2] ?? m[3])!, stress: m[1] ? 'strong' : m[2] ? 'main' : '' });
      rest = rest.slice(m[0].length);
    }
    return parts;
  });
  return groups.every(g => g !== null) ? groups : null;
}
export const plain = (marked: string) => marked.replace(/ \| /g, ' ').replace(/[[\]{}]/g, '').replace(/_/g, ' ');

const GAP = /\[([^[\]]+)\]/g;
/** The right words for each gap, the text around the gaps, and the whole sentence. */
export const gapsOf = (text: string): string[] => [...text.matchAll(GAP)].map(m => m[1]!);
export const around = (text: string): string[] => text.split(/\[[^[\]]+\]/);
export const filled = (text: string) => text.replace(GAP, '$1');

export const clip = {
  word: (voice: Voice, word: string) => `words/${voice}/${word}`, again: (voice: Voice, word: string) => `again/${voice}/${word}`, sentence: (id: string, slow = false) => `sentences/${id}${slow ? '-slow' : ''}`, cue: (id: string) => `cues/${id}`, way: (id: string, i: number) => `ways/${id}-${i + 1}`, point: (id: string) => `points/${id}`, gap: (id: string) => `gaps/${id}`,
};
export type ClipKind = 'word' | 'again' | 'sentence' | 'slow' | 'cue' | 'way' | 'point' | 'gap';
/** Every sound file, without its ending. Only words, alone or in “Say … again.”, are always said by a certain voice. */
export interface Clip { id: string; kind: ClipKind; text: string; voice?: Voice; sounds?: string }
export const clipsOf = (g: General): Clip[] => [
  ...Object.entries(g.words).filter(([w]) => g.sounds.some(t => t.say.includes(w) || t.pairs.some(p => p.includes(w)))).flatMap(([w, { sounds }]) => voicesOf(g, w).map(voice => ({ id: clip.word(voice, w), kind: 'word' as const, text: w, voice, sounds }))),
  ...[...new Set(g.sounds.flatMap(t => t.again ?? []))].flatMap(w => againVoicesOf(g, w).map(voice => ({ id: clip.again(voice, w), kind: 'again' as const, text: againText(w), voice, sounds: g.words[w]!.sounds }))),
  ...g.sentences.flatMap(t => t.items.flatMap(s => [{ id: clip.sentence(s.id), kind: 'sentence' as const, text: plain(s.marked) }, { id: clip.sentence(s.id, true), kind: 'slow' as const, text: plain(s.marked) }])),
  ...g.phrases.flatMap(t => t.items.flatMap(c => [{ id: clip.cue(c.id), kind: 'cue' as const, text: c.cue }, ...c.ways.map((w, i) => ({ id: clip.way(c.id, i), kind: 'way' as const, text: w.text }))])),
  ...g.points.map(p => ({ id: clip.point(p.id), kind: 'point' as const, text: p.text })), ...g.gaps.map(x => ({ id: clip.gap(x.id), kind: 'gap' as const, text: filled(x.text) })),
];
