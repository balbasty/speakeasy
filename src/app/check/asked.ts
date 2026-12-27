/** What the check compares each word of the general practice with, alone or in “Say … again.”, and how far each answer can be trusted. Every word has something: where the model is weak, the app says so instead of leaving the word out. */
import { knownIn } from '../../check/sounds.ts';
import type { Spoken } from '../../check/protocol.ts';
import { apartIn, LIMITS, type Level, type Swap } from '../../sounds/single.ts';
import data from '../../sounds/single.json';
import { inPhraseToo, phraseWays, type Sound } from '../../sounds/words.ts';
import { general } from '../general/content.ts';
import { swapsOf } from '../general/swaps.ts';
import { isAgain } from '../general/types.ts';

/** One thing that may go wrong. `strong`: at this margin or below, it is named. `sound`: as measured in the phrase; `swap`: one sound for another. `topic`: where to practise it. */
export interface Slip { ways: ReadonlySet<string>; strong: number; level: Level; sound?: Sound; swap?: Swap; topic: string }
/** `sure`: above this margin, the word itself was understood. `level`: how far that can be trusted, never more than any topic with the word allows. `slips`: the first one is what the word is practised for. */
export interface Asked { sounds: Spoken; sure: number; level: Level; slips: Slip[] }

/** So much better must the right word fit in the phrase than a mistake. Of the mistakes made on purpose, about 1 in 100 still gets past this for the reliable sounds, and 1 in 5 for the experimental ones. See docs/PRONUNCIATION.md. */
const SURE = 1;
/** For the short oo, the model is so careful that good words would mostly be “not sure”. */
const LOWER: Record<string, number> = { 'short-u': 0 };
const ORDER: Level[] = ['reliable', 'experimental', 'weak'], worst = (levels: Level[]) => ORDER[Math.max(...levels.map(l => ORDER.indexOf(l)))]!;
/** Words that the model hears worse than others with the same sounds. */
const WORSE = data.words as Record<string, Level>;
/** Other swaps than the main one were hardly measured in the phrase. So they need more, and are never more than weak. */
const FAR = -3;
/** In the phrase, the model writes these so freely that good words became “not sure”, or were named. */
const ALONE_ONLY: readonly string[] = ['ɔː>əʊ', 'ɪ>iː', 'ŋ>n', 'θ>s', 'θ>t'];
/** What the model often mishears in the phrase needs still more. */
const FARTHEST = -5;

/** Everything together. What is a mistake for one comparison may be a usual way to write the same sound for another: there, the mistake counts. */
function together(parts: { right: string[]; wrong: string[]; neither: string[]; slip: Omit<Slip, 'ways'> }[]): { sounds: Spoken; slips: Slip[] } {
  const wrong = new Set(parts.flatMap(p => p.wrong)), right = new Set(parts.flatMap(p => p.right.filter(w => !wrong.has(w))));
  return { sounds: [[...right], [...wrong], [...new Set(parts.flatMap(p => p.neither))].filter(w => !right.has(w) && !wrong.has(w))], slips: parts.map(p => ({ ...p.slip, ways: new Set(p.wrong) })) };
}
function make(word: string): Asked {
  const { sounds } = general.words[word]!, swaps = swapsOf(general, word), known = isAgain(general, word) ? knownIn(word) : undefined;
  if (known) {
    const main = phraseWays(known, word), poor = known.strong === null || known.listen.includes(word), home = general.sounds.find(t => t.again?.includes(word))!.id, others = swaps.filter(s => !coversIn(known, word, s)), more = others.filter(s => !ALONE_ONLY.includes(s.swap));
    const all = together([{ ...main, slip: { strong: poor ? FARTHEST : known.strong!, level: poor ? 'weak' : known.experimental ? 'experimental' : 'reliable', sound: known, topic: home } },
      ...more.map(s => { const { right, wrong, neither } = apartIn(sounds, s); return { right: inPhraseToo(right), wrong: inPhraseToo(wrong), neither: inPhraseToo(neither), slip: { strong: Math.min(FAR, LIMITS[s.swap]!.strong), level: 'weak' as const, swap: s, topic: s.topic } }; })]);
    // “Uncle” is practised for its start without an h, and in another topic for its vowel. There the check is weak, or does not look at all: so nothing better is said of the whole word.
    return { ...all, sure: LOWER[known.id] ?? SURE, level: others.some(s => s.topic !== home) ? 'weak' : all.slips[0]!.level };
  }
  const all = together(swaps.map(s => ({ ...apartIn(sounds, s), slip: { strong: LIMITS[s.swap]!.strong, level: worst([LIMITS[s.swap]!.level, WORSE[word] ?? 'reliable']), swap: s, topic: s.topic } })));
  return { ...all, sure: Math.max(...swaps.map(s => LIMITS[s.swap]!.sure)), level: worst(all.slips.map(s => s.level)) };
}
/** Whether the sound that is measured in the phrase takes care of this swap already. */
const coversIn = (known: Sound, word: string, s: Swap) => { const x = known.words[word]!.split(' ').filter(Boolean), at = x.findIndex(p => p.startsWith('_')); return s.at === at && (s.long > 0) === !!known.right; };

const made = new Map<string, Asked>();
/** Null for what is no word of the general practice. */
export function askedOf(word: string): Asked | null {
  if (!Object.hasOwn(general.words, word)) return null;
  if (!made.has(word)) made.set(word, make(word));
  return made.get(word)!;
}
/** The mistake to which a spelling belongs. Without one, the first. */
export const slipOf = (word: string, way: string | undefined): Slip => { const { slips } = askedOf(word)!; return (way !== undefined && slips.find(s => s.ways.has(way))) || slips[0]!; };
export const levelIn = (word: string): Level => askedOf(word)?.level ?? 'weak';
