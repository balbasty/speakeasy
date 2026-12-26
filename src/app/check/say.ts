import { phraseWith } from '../../sounds/words.ts';
import { experimentalIn, TRUSTED, trustedIn } from '../../check/sounds.ts';
import { advice, difficulty } from '../../sounds/difficulty.ts';
import { triesOf, type Tried, type Tries } from '../lib/tries.ts';

/** Never named as a sound that may need practice, until there are recordings of real learners: see docs/PLAN.md. */
export const CAREFUL: readonly string[] = ['short-i'];
const PLACE: Record<string, string> = { 'h-start': 'H at the start, as in house', 'no-h': 'Words that start without an h, such as orange', 'ed-t': 'The ending -ed said t, as in worked', 'ed-d': 'The ending -ed said d, as in played', 's-end': 'The s at the end, as in cats' };
const named = (id: string, name: string) => PLACE[id] ?? name[0]!.toUpperCase() + name.slice(1);

export type Verdict = 'again' | 'fine' | 'unclear';
/** What to do with one word. “fine” only means that nothing stood out: the evidence for a mistake has to be strong before a word is named. */
export const verdictOf = (t: Tried): Verdict => (!t.clear ? 'unclear' : t.margin <= (trustedIn(t.word)?.strong ?? experimentalIn(t.word)?.experimental.limit ?? -Infinity) ? 'again' : 'fine');

const LONGER = ['ᵻ d', 'ɪ d', 'ə d', 'ɛ d', 'ɪ t', 'ə t', 'ɛ t', 'ᵻ t'];
/** What the model heard in place of the right sound, in words. The first that fits is taken; without a list of sounds, it always fits. */
const NEARER: Record<string, [text: string, sounds?: string[]][]> = {
  'short-i': [['long ee, as in green']], 'long-ee': [['short i, as in big']], 'short-u': [['long oo, as in food']], 'er-work': [['or, as in door']],
  'h-start': [['the word without its h']], 'no-h': [['the word with an h at the start']], 's-end': [['the word without its s']],
  'ed-t': [['the word with one syllable more', LONGER], ['the word without its ending']], 'ed-d': [['the word with one syllable more', LONGER], ['the word without its ending']],
  'a-hat': [['e, as in bed', ['ɛ', 'e']], ['ar, as in car', ['ɑː', 'ɑ']], ['u, as in cup']], 'u-cup': [['oo, as in food', ['uː', 'u', 'ʉ', 'y', 'yː']], ['a, as in hat']], 'o-boat': [['or, as in door']],
  'th-think': [['t, as in ten', ['t', 'tʃ', 'd']], ['s, as in sun']], 'th-this': [['d, as in day', ['d', 't']], ['z, as in zoo']],
  'ch-chair': [['s, as in sun', ['s']], ['sh, as in shop']],
};
/** “It sounded nearer to …”. `way`: the spelling with the mistake that fitted best. */
export function nearerTo(word: string, way: string | undefined): string {
  const s = (trustedIn(word) ?? experimentalIn(word))!;
  return NEARER[s.id]!.find(([, sounds]) => !sounds || (way !== undefined && phraseWith(s, word, sounds).includes(way)))![0];
}

/**
 * At most one sentence after a round: about the sound, among those just practised, that most likely goes wrong. It looks at all the saved tries,
 * because one means little. There is no number in it.
 */
export function remarkOn(saved: Tries, now: readonly Tried[]): string | null {
  const practised = new Set(now.flatMap(t => (t.clear ? [trustedIn(t.word)?.id] : [])));
  const [first] = TRUSTED.filter(s => practised.has(s.id) && !CAREFUL.includes(s.id) && advice(s.phrase, triesOf(saved, s.id)) === 'practise')
    .sort((a, b) => difficulty(b.phrase, triesOf(saved, b.id)) - difficulty(a.phrase, triesOf(saved, a.id)));
  return first ? `${named(first.id, first.name)}: this sound may need practice.` : null;
}
