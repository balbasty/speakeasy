import { CHECKED, soundIn } from '../../check/sounds.ts';
import { advice, difficulty } from '../../sounds/difficulty.ts';
import { triesOf, type Tried, type Tries } from '../lib/tries.ts';

export interface Remark { id: string; text: string }
/** Fewer clear tries than this, or only one word, and nothing is said at all, not even that we are not sure. */
export const LEAST = { tries: 3, words: 2 };
/** Never more than “We are not sure” for these, until there are recordings of real learners: see docs/PLAN.md. */
export const CAREFUL: readonly string[] = ['short-i', 'th-think', 'th-this'];
export const UNSURE = 'We are not sure. Try again, with other words.';
const PLACE: Record<string, string> = { 'h-start': 'H at the start, as in house', 'no-h': 'Words that start without an h, such as orange', 'ed-t': 'The ending -ed said t, as in worked', 'ed-d': 'The ending -ed said d, as in played', 's-end': 'The s at the end, as in cats' };
const named = (id: string, name: string) => PLACE[id] ?? name[0]!.toUpperCase() + name.slice(1);

/**
 * At most one sentence after a round: about the sound, among those just practised, that most likely goes wrong. It looks at all the saved tries,
 * because one means little. There is no number in it, and nothing about a single word.
 */
export function remarkOn(saved: Tries, now: readonly Tried[]): Remark | null {
  const practised = new Set(now.flatMap(t => (t.clear ? [soundIn(t.word)?.id] : [])));
  const all = CHECKED.filter(s => practised.has(s.id)).flatMap(s => {
    const tries = triesOf(saved, s.id), clear = tries.filter(t => t.clear);
    if (clear.length < LEAST.tries || new Set(clear.map(t => t.word)).size < LEAST.words) return [];
    const says = advice(s.phrase, tries);
    return says === 'quiet' ? [] : [{ id: s.id, sure: says === 'practise' && !CAREFUL.includes(s.id), chance: difficulty(s.phrase, tries), name: named(s.id, s.name) }];
  }).sort((a, b) => Number(b.sure) - Number(a.sure) || b.chance - a.chance);
  const first = all[0];
  return first ? { id: first.id, text: first.sure ? `${first.name}: this sound may need practice.` : UNSURE } : null;
}
