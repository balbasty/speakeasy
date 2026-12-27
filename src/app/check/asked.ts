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
/** `sure`: above this margin, the word itself was understood. `level`: how far that can be trusted. `slips`: the first one is what the word is practised for. */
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

const all = <T>(xs: T[][]) => [...new Set(xs.flat())];
function make(word: string): Asked {
  const { sounds } = general.words[word]!, swaps = swapsOf(general, word), known = isAgain(general, word) ? knownIn(word) : undefined;
  const parts = swaps.map(s => ({ s, ...apartIn(sounds, s) }));
  if (known) {
    const main = phraseWays(known, word), more = parts.filter(({ s }) => !ALONE_ONLY.includes(s.swap) && !coversIn(known, word, s)).map(p => ({ ...p, right: inPhraseToo(p.right), wrong: inPhraseToo(p.wrong) })), right = all([main.right, ...more.map(m => m.right)]), taken = new Set(right), poor = known.strong === null || known.listen.includes(word);
    const slips: Slip[] = [{ ways: new Set(main.wrong), strong: poor ? FARTHEST : known.strong!, level: poor ? 'weak' : known.experimental ? 'experimental' : 'reliable', sound: known, topic: general.sounds.find(t => t.again?.includes(word))!.id }, ...more.map(({ s, wrong }): Slip => ({ ways: new Set(wrong.filter(w => !taken.has(w))), strong: Math.min(FAR, LIMITS[s.swap]!.strong), level: 'weak', swap: s, topic: s.topic }))];
    return { sounds: [right, all(slips.map(s => [...s.ways])), main.neither.filter(w => !taken.has(w))], sure: LOWER[known.id] ?? SURE, level: slips[0]!.level, slips };
  }
  const right = all(parts.map(p => p.right)), taken = new Set(right), slips = parts.map(({ s, wrong }): Slip => ({ ways: new Set(wrong.filter(w => !taken.has(w))), strong: LIMITS[s.swap]!.strong, level: worst([LIMITS[s.swap]!.level, WORSE[word] ?? 'reliable']), swap: s, topic: s.topic })), wrong = all(slips.map(s => [...s.ways]));
  return { sounds: [right, wrong, all(parts.map(p => p.neither)).filter(w => !taken.has(w) && !wrong.includes(w))], sure: Math.max(...swaps.map(s => LIMITS[s.swap]!.sure)), level: worst(slips.map(s => s.level)), slips };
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
