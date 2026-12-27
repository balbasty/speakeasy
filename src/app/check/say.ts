import { general } from '../general/content.ts';
import { soundOf } from '../general/types.ts';
import { phraseWith } from '../../sounds/words.ts';
import { TRUSTED, trustedIn } from '../../check/sounds.ts';
import type { Level } from '../../sounds/single.ts';
import { otherWord } from '../general/swaps.ts';
import { askedOf, levelIn, slipOf } from './asked.ts';
import { advice, difficulty } from '../../sounds/difficulty.ts';
import { triesOf, type Tried, type Tries } from '../lib/tries.ts';

const PLACE: Record<string, string> = { 'h-start': 'the h at the start, as in house', 'no-h': 'a vowel at the start without an h, as in orange', 's-end': 'the s at the end, as in cats' };
const named = (id: string, name: string) => PLACE[id] ?? name;

/** “again”: the mistake was understood. “fine”: the word itself. “unclear”: neither well enough to say. */
export type Verdict = 'again' | 'fine' | 'unclear';
/** `way`: the spelling with the mistake that fitted best. */
export function verdictOf(t: Tried, way?: string): Verdict {
  const asked = askedOf(t.word);
  return !t.clear || !asked ? 'unclear' : t.margin <= slipOf(t.word, way).strong ? 'again' : t.margin > asked.sure ? 'fine' : 'unclear';
}
/** How far what is said about one recording can be trusted: a mistake as far as its own comparison, everything else as far as the word. Only what is reliable changes what comes back. */
export const levelOf = (t: Tried, way?: string): Level => (verdictOf(t, way) === 'again' ? slipOf(t.word, way).level : levelIn(t.word));

/** Whether a try says something about a reliable sound, so that its number is kept: also where the word as a whole is less sure, because of another sound in it. */
export const countsFor = (t: Tried, way?: string): boolean => (verdictOf(t, way) === 'again' ? slipOf(t.word, way) : slipOf(t.word, undefined)).level === 'reliable';

/** What to say about a mistake. `name`: the other word, or null if there is no such word: then `as` says what was different. `hear`: a word to compare with, if there is a clip. */
export interface Mistake { name: string | null; as: string; what: string; right: string; tip: string; hear: { word: string; clip: string } | null }
export function mistakeIn(word: string, way: string | undefined): Mistake {
  const slip = slipOf(word, way), { swap, sound } = slip, of = swap ? general.swaps[swap.swap]! : general.slips.find(x => x.sound === sound!.id)!;
  const h = 'heard' in of ? of.heard.find(({ as }) => !as || (way !== undefined && phraseWith(sound!, word, as).includes(way)))! : of;
  const name = h.words?.[word] ?? (swap ? otherWord(general, word, swap) : null), like = name ?? h.like;
  const hear = [name, h.like].flatMap(w => { const clip = w && soundOf(general, w); return clip ? [{ word: w!, clip }] : []; })[0] ?? null;
  return { name, as: h.with, what: h.what.replace('{like}', like ?? ''), right: of.right.replace('{word}', word), tip: h.tip, hear };
}

/**
 * At most one sentence after a round: about the sound, among those just practised, that most likely goes wrong. It looks at all the saved tries,
 * because one means little. There is no number in it.
 */
export function remarkOn(saved: Tries, now: readonly Tried[]): string | null {
  const practised = new Set(now.flatMap(t => (t.clear ? [trustedIn(t.word)?.id] : [])));
  const [first] = TRUSTED.filter(s => practised.has(s.id) && advice(s.phrase, triesOf(saved, s.id)) === 'practise')
    .sort((a, b) => difficulty(b.phrase, triesOf(saved, b.id)) - difficulty(a.phrase, triesOf(saved, a.id)));
  return first ? `In your last rounds, we often misunderstood this sound: ${named(first.id, first.name)}.` : null;
}
