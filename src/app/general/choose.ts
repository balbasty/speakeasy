import { experimentalIn, trustedIn } from '../../check/sounds.ts';
import { isDue, type Memory } from './schedule.ts';
import { againVoicesOf, clip, isAgain, pairId, voicesOf, wordsOf, type Cue, type Gap, type General, type Point, type PhraseTopic, type Sentence, type SentenceTopic, type SoundTopic, type Text, type TextTopic, type Voice } from './types.ts';

/** One thing to do. `id` is what is remembered of it. */
export type HearItem = { id: string; kind: 'hear'; pair: [string, string]; target: 0 | 1; voice: Voice };
/** `again`: the word is heard and said in “Say … again.”, not alone. */
export type SayItem = { id: string; kind: 'say'; word: string; again: boolean; voice: Voice };
export type SentenceItem = { id: string; kind: 'sentence'; sentence: Sentence };
export type PhraseItem = { id: string; kind: 'phrase'; cue: Cue };
export type PointItem = { id: string; kind: 'point'; point: Point };
export type GapItem = { id: string; kind: 'gap'; gap: Gap };
export type TextItem = { id: string; kind: 'text'; of: Text };
type Ready = SentenceItem | PhraseItem | PointItem | GapItem | TextItem;
export type Item = HearItem | SayItem | Ready;
/** The same before a voice is chosen. */
export type Bare = Omit<HearItem, 'target' | 'voice'> | Omit<SayItem, 'voice'> | Ready;
export const SOUNDS_ROUND = 10, SPEAKING_ROUND = 6, REVIEW_ROUND = 10, POINTS_ROUND = 5, GAPS_ROUND = 10, TEXTS_ROUND = 6, ALONE = 3, FEW = 8;
/** A number from 0 up to 1, as from Math.random. */
export type Chance = () => number;
export type Memories = readonly Memory[];

const any = <T>(xs: readonly T[], chance: Chance): T => xs[Math.floor(chance() * xs.length)]!;
export function shuffle<T>(xs: readonly T[], chance: Chance): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(chance() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
/** What has come back first, then what is new, then what was practised longest ago. The rest is up to chance. */
export function inTurn<T extends { id: string }>(xs: readonly T[], memories: Memories, now: number, chance: Chance): T[] {
  const known = new Map(memories.map(m => [m.id, m])), rank = (x: T) => { const m = known.get(x.id); return !m ? 0 : isDue(m, now) ? -1 : m.at; };
  return shuffle(xs, chance).sort((a, b) => rank(a) - rank(b));
}

const hear = (pair: [string, string]): Bare => ({ id: `hear/${pairId(pair)}`, kind: 'hear', pair });
const say = (g: General) => (word: string) => ({ id: `say/${word}`, kind: 'say' as const, word, again: isAgain(g, word) });
const sentence = (s: Sentence): SentenceItem => ({ id: `sentence/${s.id}`, kind: 'sentence', sentence: s });
const phrase = (cue: Cue): PhraseItem => ({ id: `phrase/${cue.id}`, kind: 'phrase', cue });
const point = (p: Point): PointItem => ({ id: `point/${p.id}`, kind: 'point', point: p });
const gap = (g: Gap): GapItem => ({ id: `gap/${g.id}`, kind: 'gap', gap: g });
const text = (of: Text): TextItem => ({ id: `text/${of.id}`, kind: 'text', of });

/** Voices that say all of these words, so that only the sound differs between them. */
export const voicesFor = (g: General, words: readonly string[]): Voice[] => g.voices.filter(v => words.every(w => voicesOf(g, w).includes(v)));
/** Gives every question its voice, never the one before if there is another, and every pair the word to be said. */
export function finish(g: General, items: readonly Bare[], chance: Chance): Item[] {
  let last: Voice | undefined;
  const asked = new Map<string, 0 | 1>();
  return items.map(x => {
    if (x.kind !== 'hear' && x.kind !== 'say') return x;
    const all = x.kind === 'hear' ? voicesFor(g, x.pair) : x.again ? againVoicesOf(g, x.word) : voicesFor(g, [x.word]), others = all.filter(v => v !== last), voice = last = any(others.length ? others : all, chance);
    if (x.kind === 'say') return { id: x.id, kind: x.kind, word: x.word, again: x.again, voice };
    const before = asked.get(x.id), target = before === undefined ? (chance() < 0.5 ? 0 : 1) : before ? 0 : 1; // the second time, the other word
    asked.set(x.id, target);
    return { id: x.id, kind: x.kind, pair: x.pair, target, voice };
  });
}
export function hearRound(g: General, topic: SoundTopic, memories: Memories, now: number, chance: Chance): Item[] {
  const first = shuffle(inTurn(topic.pairs.map(hear), memories, now, chance).slice(0, SOUNDS_ROUND), chance), again = shuffle(first, chance).slice(0, SOUNDS_ROUND - first.length);
  if (again.length > 1 && again[0]!.id === first.at(-1)!.id) again.push(again.shift()!); // not the same pair twice running
  return finish(g, [...first, ...again], chance);
}
/** Whether the check can judge an exercise: only “Say … again.”, and only the sounds that it knows well. */
export const canCheck = (x: Bare): x is Omit<SayItem, 'voice'> => x.kind === 'say' && x.again && !!trustedIn(x.word);
/** Whether it can listen, but is often wrong. The learner decides about these, as without the check. */
export const canTry = (x: Bare): x is Omit<SayItem, 'voice'> => x.kind === 'say' && x.again && !!experimentalIn(x.word);
export const canHear = (x: Bare): x is Omit<SayItem, 'voice'> => canCheck(x) || canTry(x);
/** What it can listen to inside one topic: only its own phrases, because a word there from another topic would be checked for another sound. */
export const checksIn = (topic: SoundTopic) => (x: Bare): boolean => canHear(x) && !!topic.again?.includes(x.word);
/** First a few words alone, then the others in “Say … again.”, which is harder: the mouth has to go on. Without such words in the topic, all are said alone.
 *  With `check`, a topic that has phrases for the check brings only those, or first those if they are too few for a round. */
export function sayRound(g: General, topic: SoundTopic, memories: Memories, now: number, chance: Chance, check = false): Item[] {
  const all = inTurn(wordsOf(topic).map(say(g)), memories, now, chance), judged = check ? all.filter(checksIn(topic)) : [];
  if (judged.length) return finish(g, shuffle([...judged, ...(judged.length < FEW ? all.filter(x => !judged.includes(x)) : [])].slice(0, SOUNDS_ROUND), chance), chance);
  const alone = all.filter(x => !x.again), again = all.filter(x => x.again), first = Math.min(alone.length, Math.max(ALONE, SOUNDS_ROUND - again.length));
  return finish(g, [...shuffle(alone.slice(0, first), chance), ...shuffle(again.slice(0, SOUNDS_ROUND - first), chance)], chance);
}
export const sentenceRound = (topics: readonly SentenceTopic[], memories: Memories, now: number, chance: Chance): Item[] => inTurn(topics.flatMap(t => t.items.map(sentence)), memories, now, chance).slice(0, SPEAKING_ROUND);
export const phraseRound = (topics: readonly PhraseTopic[], memories: Memories, now: number, chance: Chance): Item[] => inTurn(topics.flatMap(t => t.items.map(phrase)), memories, now, chance).slice(0, SPEAKING_ROUND);

/** Exercises without speaking. Those of one kind and those of one subject. The mix is in mix.ts. */
export const inPairs = (g: General): Bare[] => g.sounds.flatMap(t => t.pairs.map(hear));
export const inPoints = (g: General): Bare[] => g.points.map(point);
export const inGaps = (g: General): Bare[] => g.gaps.map(gap);
export const inTexts = (t: TextTopic): Bare[] => t.items.map(text);
export const allTexts = (g: General): Bare[] => g.texts.flatMap(inTexts);
export const quietRound = (g: General, from: readonly Bare[], size: number, memories: Memories, now: number, chance: Chance): Item[] => finish(g, shuffle(inTurn(from, memories, now, chance).slice(0, size), chance), chance);

export const inSounds = (g: General) => (t: SoundTopic): Bare[] => [...t.pairs.map(hear), ...wordsOf(t).map(say(g))];
export const inSentences = (t: SentenceTopic): Bare[] => t.items.map(sentence);
export const inPhrases = (t: PhraseTopic): Bare[] => t.items.map(phrase);
export type Known = ReadonlyMap<string, Bare>;
/** Everything that can be practised, by id. What is remembered of something that is no longer in the content is left out everywhere. */
export const everything = (g: General): Known => new Map([...g.sounds.flatMap(inSounds(g)), ...g.sentences.flatMap(inSentences), ...g.phrases.flatMap(inPhrases), ...inPoints(g), ...inGaps(g), ...allTexts(g)].map(x => [x.id, x]));
/** What has come back, longest waiting first. */
export const dueOf = (known: Known, memories: Memories, now: number): Memory[] => memories.filter(m => known.has(m.id) && isDue(m, now)).sort((a, b) => a.due - b.due || a.at - b.at);
/** A short round of what has waited longest, with the kinds mixed. */
export const reviewRound = (g: General, known: Known, memories: Memories, now: number, chance: Chance): Item[] =>
  finish(g, shuffle(dueOf(known, memories, now).slice(0, REVIEW_ROUND).map(m => known.get(m.id)!), chance), chance);
/** Some of the same things once more, right after a round. */
export const repeat = (g: General, items: readonly Item[], chance: Chance): Item[] => finish(g, shuffle([...new Map(items.map(x => [x.id, x])).values()], chance), chance);

/** The sound with which an exercise opens, or null if it has none. */
export const opening = (x: Item): string | null => (x.kind === 'hear' ? clip.word(x.voice, x.pair[x.target]) : x.kind === 'say' ? (x.again ? clip.again : clip.word)(x.voice, x.word) : x.kind === 'sentence' ? clip.sentence(x.sentence.id) : x.kind === 'phrase' ? clip.cue(x.cue.id) : x.kind === 'point' ? clip.point(x.point.id) : x.kind === 'gap' ? clip.gap(x.gap.id) : null);
