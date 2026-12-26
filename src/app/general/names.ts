export type GeneralKind = 'sounds' | 'sentences' | 'phrases';
export const GENERAL: Record<GeneralKind, { name: string; short: string }> = {
  sounds: { name: 'Sounds and words', short: 'Hear the difference between two close words, then say them.' },
  sentences: { name: 'Short sentences', short: 'Listen, repeat, and compare your rhythm with the example.' },
  phrases: { name: 'Useful phrases', short: 'React to what you hear with a good phrase, from memory.' },
};
export const isGeneral = (x: string): x is GeneralKind => Object.hasOwn(GENERAL, x);
/** All kinds together, on a page of its own. */
export const MIXED = { name: 'Mix of everything', short: 'Words, sentences and phrases from all the topics, in one short round.' };
