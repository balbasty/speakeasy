import { finish, inGaps, inPhrases, inPoints, inSentences, inSounds, inTexts, shuffle, type Bare, type Chance, type Item, type Memories } from './choose.ts';
import type { GeneralKind } from './names.ts';
import { isDue } from './schedule.ts';
import type { General } from './types.ts';

/** Rounds across topics. Each thing belongs to one topic, and the choice takes the topics in turn. */
export interface Group { topic: string; items: Bare[] }
/** So many exercises from these topics. */
export interface Part { from: Group[]; size: number }
export const MIX = 10, SENTENCES_MIX = 6;

/** Some words are in two topics. Here each counts for the first. */
const once = (groups: Group[]): Group[] => { const seen = new Set<string>(); return groups.map(g => ({ ...g, items: g.items.filter(x => !seen.has(x.id) && seen.add(x.id)) })); };
const sounds = (g: General, kind: 'hear' | 'say') => once(g.sounds.map(t => ({ topic: `sounds/${t.id}`, items: inSounds(g)(t).filter(x => x.kind === kind) })));
const sentences = (g: General) => g.sentences.map(t => ({ topic: `sentences/${t.id}`, items: inSentences(t) }));
const phrases = (g: General) => g.phrases.map(t => ({ topic: `phrases/${t.id}`, items: inPhrases(t) }));
const texts = (g: General) => g.texts.map(t => ({ topic: `texts/${t.id}`, items: inTexts(t) }));
const points = (g: General) => [{ topic: 'points', items: inPoints(g) }], gaps = (g: General) => [{ topic: 'gaps', items: inGaps(g) }];

/**
 * Chooses the exercises of a round:
 * - No topic comes twice until every other one has had its turn.
 * - Within that, first what is due for review, longest waiting first, for about half the round at most. More only if there is nothing else.
 * - Then from the topics that were practised least, what was practised least and longest ago. The rest is up to chance.
 */
export function choose(parts: readonly Part[], memories: Memories, now: number, chance: Chance): { topic: string; item: Bare }[] {
  const known = new Map(memories.map(m => [m.id, m])), times = (x: Bare) => known.get(x.id)?.times ?? 0, turns = new Map<string, number>(), used = new Set<string>(), out: { topic: string; item: Bare }[] = [];
  let review = Math.ceil(parts.reduce((n, p) => n + p.size, 0) / 2);
  for (const { from, size } of shuffle(parts, chance)) {
    const load = new Map(from.map(g => [g.topic, g.items.reduce((n, x) => n + times(x), 0) / Math.max(1, g.items.length)]));
    let own = Math.ceil(size / 2);
    for (let n = 0; n < size; n++) {
      const left = shuffle(from, chance).map(g => ({ topic: g.topic, items: g.items.filter(x => !used.has(x.id)) })).filter(g => g.items.length), least = Math.min(...left.map(g => turns.get(g.topic) ?? 0));
      const all = left.filter(g => (turns.get(g.topic) ?? 0) === least).flatMap(({ topic, items }) => shuffle(items, chance).map(item => { const m = known.get(item.id), due = !!m && isDue(m, now); return { topic, item, due, rank: !due ? [1, load.get(topic)!, times(item), m?.at ?? 0] : review > 0 && own > 0 ? [0, m.due] : [2, m.due] }; }));
      const next = all.sort((a, b) => { const i = a.rank.findIndex((x, i) => x !== b.rank[i]); return i < 0 ? 0 : a.rank[i]! - b.rank[i]!; })[0];
      if (!next) break;
      if (next.due) { review--; own--; }
      used.add(next.item.id); turns.set(next.topic, least + 1); out.push({ topic: next.topic, item: next.item });
    }
  }
  return out;
}
/** Puts them in an order of chance in which no topic follows itself, unless more than half are of one topic. */
export function apart<T extends { topic: string }>(xs: readonly T[], chance: Chance): T[] {
  const rest = shuffle(xs, chance), out: T[] = [];
  while (rest.length) {
    const last = out.at(-1)?.topic, count = (t: string) => rest.filter(x => x.topic === t).length, open = rest.filter(x => x.topic !== last);
    const next = open.find(x => count(x.topic) * 2 > rest.length) ?? open[0] ?? rest[0]!; // a topic with half of what is left cannot wait
    rest.splice(rest.indexOf(next), 1); out.push(next);
  }
  return out;
}
const round = (g: General, parts: Part[], memories: Memories, now: number, chance: Chance): Item[] => finish(g, apart(choose(parts, memories, now, chance), chance).map(x => x.item), chance);

export type Way = 'hear' | 'say' | 'sentences' | 'phrases';
/** All the topics of one page. */
export const topicsRound = (g: General, way: Way, memories: Memories, now: number, chance: Chance): Item[] =>
  round(g, [way === 'sentences' ? { from: sentences(g), size: SENTENCES_MIX } : way === 'phrases' ? { from: phrases(g), size: SENTENCES_MIX } : { from: sounds(g, way), size: MIX }], memories, now, chance);
/** A bit of everything. Without speaking, what is said gives way to what is heard. */
export const everythingRound = (g: General, speak: boolean, memories: Memories, now: number, chance: Chance): Item[] =>
  round(g, speak ? [{ from: sounds(g, 'hear'), size: 3 }, { from: sounds(g, 'say'), size: 3 }, { from: sentences(g), size: 2 }, { from: phrases(g), size: 2 }] : [{ from: sounds(g, 'hear'), size: 4 }, { from: gaps(g), size: 4 }, { from: points(g), size: 2 }], memories, now, chance);
/** Without speaking, for about four minutes. */
export const mixRound = (g: General, sound: boolean, memories: Memories, now: number, chance: Chance): Item[] =>
  round(g, sound ? [{ from: points(g), size: 2 }, { from: gaps(g), size: 3 }, { from: sounds(g, 'hear'), size: 3 }, { from: texts(g), size: 3 }] : [{ from: texts(g), size: 12 }], memories, now, chance);

export interface Hard { kind: GeneralKind; id: string; name: string }
/** The topics of what was hard in a round, those with most of it first. None if the whole round was about one topic: the learner knows that already. Missing words and texts have no page of their own. */
export function hardTopics(g: General, did: readonly Bare[], hard: readonly Bare[], /** Words that the check marked. It hears only the sound of the topic that has them in “Say … again.”, so they count for that one. */ marked: readonly Bare[] = []): Hard[] {
  const all = [...g.sounds.map(t => ({ kind: 'sounds' as const, id: t.id, name: t.name, items: inSounds(g)(t) })), ...g.sentences.map(t => ({ kind: 'sentences' as const, id: t.id, name: t.name, items: inSentences(t) })), ...g.phrases.map(t => ({ kind: 'phrases' as const, id: t.id, name: t.name, items: inPhrases(t) }))].map(({ items, ...t }) => ({ ...t, ids: new Set(items.map(x => x.id)) }));
  if (all.some(t => did.every(x => t.ids.has(x.id)))) return [];
  const count = new Map<(typeof all)[number], number>();
  for (const x of hard) { const t = all.find(t => t.ids.has(x.id)); if (t) count.set(t, (count.get(t) ?? 0) + 1); }
  for (const x of marked) { const own = x.kind === 'say' && g.sounds.find(t => t.again?.includes(x.word)), t = own && all.find(t => t.kind === 'sounds' && t.id === own.id); if (t) count.set(t, (count.get(t) ?? 0) + 1); }
  return [...count].sort((a, b) => b[1] - a[1]).map(([{ kind, id, name }]) => ({ kind, id, name }));
}
