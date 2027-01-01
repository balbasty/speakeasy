import { inWords } from '../../trial-chat/piper/numbers.ts';
import { oneOff, wordCount } from '../lib/paper.ts';
import { oneSpelling } from './heard.ts';
import { bareWord, wordsOf } from './mark.ts';
import type { ItemOf } from './types.ts';

/** A story with questions: the story once, then each question once, and an answer after each. Nothing here knows about sounds, the microphone or the page. */
export type Story = ItemOf<'hear-answer'>;
export type Question = Story['asks'][number];
/** What the page calls it: two people have a conversation. */
export const nounOf = ({ recording }: Pick<Story, 'recording'>): 'story' | 'conversation' => (recording.speakers.length > 1 ? 'conversation' : 'story');
/** What stands over a question while it is heard, counted from 0. */
export const headOf = (s: Pick<Story, 'asks'>, k: number): string => (s.asks.length > 1 ? `Question ${k + 1} of ${s.asks.length}` : 'The question');
export const questionIn = (q: Question): string => q.recording.turns[0]!.text;

/* ---------- The order of the exercise ---------- */
/**
 * `at`: -1 is the story, then the number of the question, counted from 0. After the last one the exercise is over.
 * `turn` counts how often it was begun, and whoever gives something names the turn and the place it is for. So what comes late changes nothing.
 * `cut`: something came between while somebody was to answer. Then it can only begin again, with the story, because nobody hears a part of it twice.
 */
export interface Telling<X> { turn: number; at: number; of: number; cut: boolean; given: readonly X[] }
export const begin = <X>(of: number): Telling<X> => ({ turn: 0, at: -1, of, cut: false, given: [] });
const isNow = <X>(c: Telling<X>, turn: number, at: number): boolean => !c.cut && c.turn === turn && c.at === at;
/** The story was heard to its end. */
export const told = <X>(c: Telling<X>, turn: number): Telling<X> => (isNow(c, turn, -1) ? { ...c, at: 0 } : c);
/** An answer to question `at`, or what came in its place. */
export const answered = <X>(c: Telling<X>, turn: number, at: number, x: X): Telling<X> => (at >= 0 && !isOver(c) && isNow(c, turn, at) ? { ...c, at: at + 1, given: [...c.given, x] } : c);
/** While the story is heard, once.ts looks after this. */
export const cut = <X>(c: Telling<X>, turn = c.turn, at = c.at): Telling<X> => (at < 0 || isOver(c) || !isNow(c, turn, at) ? c : { ...c, cut: true });
/** From the story on, without the answers so far. */
export const anew = <X>(c: Telling<X>): Telling<X> => (isOver(c) ? c : { ...begin<X>(c.of), turn: c.turn + 1 });
export const isOver = <X>(c: Telling<X>): boolean => c.at >= c.of;

/* ---------- Typed answers ---------- */
/** The longest answer that is looked at. */
export const TYPED_MAX = 80;
/** Words that say nothing in a short answer. Those of the question say nothing either: “he gave it cheese” is “cheese”. “Or” and “not” are not here, because they change an answer. */
const FILL = new Set(`a an the this that some of to in on at by for from with into out up off i my me you your he his him she her it its we our us they their them and is was were are be been has have had do does did got get gave give made make took take brought bring brings put met there then just very really also because so im theyre`.split(' '));
const NUMBERS = new Set('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million'.split(' '));
interface Word { is: string; as: string }
const wordsIn = (text: string): Word[] => wordsOf(inWords(text.slice(0, TYPED_MAX).normalize('NFKC').replace(/[’‘`´]/g, "'")).replace(/[-–—/,;:]+/g, ' ')).map(bareWord).filter(Boolean).map(as => ({ as, is: as.toLowerCase().normalize('NFD').replace(/\p{M}|'s$|'/gu, '') }));
/** Whether the question has the word, perhaps with another ending: “planted” says nothing after “What did she plant?”. */
const isAsked = (w: string, asked: readonly string[]): boolean => asked.some(a => { const [short, long] = a.length < w.length ? [a, w] : [w, a]; return short === long || (short.length > 3 && long.startsWith(short) && /^(?:e?s|e?d|ing)$/.test(long.slice(short.length))); });
/** What is left of an answer without the small words and those of the question, in one spelling. */
const core = (text: string, asked: readonly string[]): Word[] => wordsIn(text).filter(w => !FILL.has(w.is) && !isAsked(w.is, asked)).map(w => ({ ...w, is: oneSpelling(w.is) }));
/** `slip`: right, but for one letter of one long word. `spelled`: how that word is written. */
export type Verdict = { is: 'right' | 'wrong' | 'none' } | { is: 'slip'; spelled: string };
const LONG = 5; // letters. In a shorter word, another letter makes another word
export function verdictOf(q: Question, typed: string): Verdict {
  if (!wordCount(typed)) return { is: 'none' };
  const asked = wordsIn(questionIn(q)).map(w => w.is), mine = core(typed, asked), keys = q.accept.map(a => core(a, asked)).filter(k => k.length > 0), glued = (ws: readonly Word[]) => ws.map(w => w.is).join(''), inOrder = (ws: readonly Word[]) => ws.map(w => w.is).sort().join(' ');
  if (keys.some(k => inOrder(k) === inOrder(mine) || glued(k) === glued(mine))) return { is: 'right' }; // “a dish for soap” is “a soap dish”, and “hair dresser” is “hairdresser”
  for (const k of keys) {
    const rest = [...mine], lost = k.filter(w => { const i = rest.findIndex(m => m.is === w.is); if (i >= 0) rest.splice(i, 1); return i < 0; }), [want] = lost, [has] = rest;
    if (want && has && lost.length === 1 && rest.length === 1 && want.is.length >= LONG && !NUMBERS.has(want.is) && !q.not?.includes(has.as.toLowerCase()) && oneOff(has.is, want.is)) return { is: 'slip', spelled: want.as };
  }
  return { is: 'wrong' };
}
export const isGood = (v: Verdict): boolean => v.is === 'right' || v.is === 'slip';
/** The answers for the page: the best one, and a few others. */
export const answersTo = (q: Question): { best: string; more: string[] } => ({ best: q.accept[0]!, more: q.accept.slice(1, 4) });

/** Points for what was typed, because the app marks that itself. */
export const pointsFor = (s: Story, typed: readonly string[]): [right: number, of: number] => [s.asks.filter((q, k) => isGood(verdictOf(q, typed[k] ?? ''))).length, s.asks.length];
