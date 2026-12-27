import { general } from '../general/content.ts';
import { soundOf } from '../general/types.ts';
import { phraseWith } from '../../sounds/words.ts';
import { limitedIn, TRUSTED, trustedIn } from '../../check/sounds.ts';
import { advice, difficulty } from '../../sounds/difficulty.ts';
import { triesOf, type Tried, type Tries } from '../lib/tries.ts';

const PLACE: Record<string, string> = { 'h-start': 'the h at the start, as in house', 'no-h': 'a vowel at the start without an h, as in orange', 's-end': 'the s at the end, as in cats' };
const named = (id: string, name: string) => PLACE[id] ?? name;

/** “again”: the mistake was understood. “fine”: the word itself. “unclear”: neither well enough to say. */
export type Verdict = 'again' | 'fine' | 'unclear';
/** So much better must the right word fit than the mistake before the app says that it was understood. Of the mistakes made on purpose, about 1 in 100 still gets past this for the reliable sounds, and 1 in 5 for the experimental ones. See docs/PRONUNCIATION.md. */
const SURE = 1;
/** For the short oo, the model is so careful that good words would mostly be “not sure”. */
const LOWER: Record<string, number> = { 'short-u': 0 };
export function verdictOf(t: Tried): Verdict {
  const s = limitedIn(t.word);
  return !t.clear || !s ? 'unclear' : t.margin <= s.strong ? 'again' : t.margin > (LOWER[s.id] ?? SURE) ? 'fine' : 'unclear';
}

/** What to say about a mistake. `name`: the other word, or null if there is no such word: then `as` says what was different. `hear`: a word to compare with, if there is a clip. */
export interface Mistake { name: string | null; as: string; what: string; right: string; tip: string; hear: { word: string; clip: string } | null }
/** `way`: the spelling with the mistake that fitted best. */
export function mistakeIn(word: string, way: string | undefined): Mistake {
  const s = limitedIn(word)!, { right, heard } = general.slips.find(x => x.sound === s.id)!;
  const h = heard.find(({ as }) => !as || (way !== undefined && phraseWith(s, word, as).includes(way)))!, name = h.words?.[word] ?? null, like = name ?? h.like;
  const hear = [name, h.like].flatMap(w => { const clip = w && soundOf(general, w); return clip ? [{ word: w!, clip }] : []; })[0] ?? null;
  return { name, as: h.with, what: h.what.replace('{like}', like ?? ''), right: right.replace('{word}', word), tip: h.tip, hear };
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
