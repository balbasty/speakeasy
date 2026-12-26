import { describe, expect, it } from 'vitest';
import { everything, opening, type Bare } from '../src/app/general/choose.ts';
import { general } from '../src/app/general/content.ts';
import { apart, choose, everythingRound, hardTopics, mixRound, topicsRound, type Group, type Way } from '../src/app/general/mix.ts';
import { isQuiet, type Memory } from '../src/app/general/schedule.ts';
import { clipsOf, wordsOf } from '../src/app/general/types.ts';

const dice = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const seeds = Array.from({ length: 60 }, (_, i) => i + 1), NOW = 1e6;
const m = (id: string, more: Partial<Memory> = {}): Memory => ({ id, at: 1, times: 1, missed: 0, step: 0, due: 0, ...more }), due = (id: string, at = 5) => m(id, { missed: 1, step: 1, due: at });
/** Made-up topics: a0, a1 …, b0, b1 … */
const groups = (...sizes: number[]): Group[] => sizes.map((n, i) => { const t = 'abcdefgh'[i]!; return { topic: t, items: Array.from({ length: n }, (_, j) => ({ id: `${t}${j}`, kind: 'say', word: t, again: false }) as Bare) }; });
const pick = (from: Group[], size: number, all: Memory[] = [], seed = 1) => choose([{ from, size }], all, NOW, dice(seed));
const ids = (xs: { item: Bare }[]) => xs.map(x => x.item.id), turns = (xs: { topic: string }[]) => { const n: Record<string, number> = {}; for (const { topic } of xs) n[topic] = (n[topic] ?? 0) + 1; return n; };
const neighbours = (xs: { topic: string }[]) => xs.filter((x, i) => i && xs[i - 1]!.topic === x.topic).length;
/** The topics that hold one exercise. Some words are in two. */
const topicsOf = (id: string) => [...general.sounds.filter(t => t.pairs.some(p => `hear/${p.join('-')}` === id) || wordsOf(t).some(w => `say/${w}` === id)), ...general.sentences.filter(t => t.items.some(s => `sentence/${s.id}` === id)), ...general.phrases.filter(t => t.items.some(c => `phrase/${c.id}` === id))].map(t => t.id);

describe('the choice for a mix', () => {
  it('gives every topic a turn before any comes twice', () => { for (const s of seeds) { const n = Object.values(turns(pick(groups(9, 9, 9, 2), 10, [], s))).sort(); expect(n).toEqual([2, 2, 3, 3]); expect(new Set(pick(groups(9, 9, 9, 9, 9, 9), 5, [], s).map(x => x.topic)).size).toBe(5); } });
  it('takes what is due first, longest waiting first, and leaves about half for the rest', () => {
    const from = groups(5, 5, 5, 5, 5, 5), all = from.map((g, i) => due(`${g.topic}0`, 10 - i));
    for (const s of seeds) { const got = ids(pick(from, 6, all, s)), back = got.filter(id => id.endsWith('0')); expect(back).toEqual(['f0', 'e0', 'd0']); expect(got.slice(0, 3)).toEqual(back); }
    for (const s of seeds) expect(ids(pick(from, 6, [due('c3')], s))[0]).toBe('c3');
  });
  it('does not give one topic more turns because all of it is due', () => { const from = groups(6, 6, 6); for (const s of seeds) expect(turns(pick(from, 6, from[0]!.items.map(x => due(x.id)), s))).toEqual({ a: 2, b: 2, c: 2 }); });
  it('takes more of what is due when there is nothing else', () => { const from = groups(3, 3); expect(pick(from, 6, from.flatMap(g => g.items.map(x => due(x.id))))).toHaveLength(6); });
  it('then takes what was practised least, and longest ago', () => {
    const from = groups(3, 3, 3), all = [m('a0', { times: 4 }), m('a1', { times: 2, at: 9 }), m('a2', { times: 2, at: 3 }), m('b0')];
    for (const s of seeds) { const got = pick(from, 3, all, s); expect(got.map(x => x.topic)).toEqual(['c', 'b', 'a']); expect(ids(got)[2]).toBe('a2'); expect(ids(got)[1]).not.toBe('b0'); }
  });
  it('leaves the rest to chance', () => { const first = new Set(seeds.map(s => ids(pick(groups(4, 4, 4), 3, [], s)).join())); expect(first.size).toBeGreaterThan(20); });
  it('copes with few things, and with none', () => { expect(ids(pick(groups(1, 2), 10)).sort()).toEqual(['a0', 'b0', 'b1']); expect(pick(groups(0, 0), 10)).toEqual([]); expect(choose([], [], NOW, dice())).toEqual([]); });
  it('shares the turns between the kinds, and takes nothing twice', () => { const from = groups(4, 4, 4, 4); for (const s of seeds) { const got = choose([{ from, size: 2 }, { from, size: 2 }], [], NOW, dice(s)); expect(new Set(got.map(x => x.topic)).size).toBe(4); } const same = groups(2); expect(new Set(ids(choose([{ from: same, size: 2 }, { from: same, size: 2 }], [], NOW, dice()))).size).toBe(2); });
});

describe('the order of a mix', () => {
  const of = (x: string) => [...x].map(topic => ({ topic }));
  it('never lets a topic follow itself if that can be helped', () => { for (const s of seeds) for (const x of ['aabbcc', 'aaab', 'aaabb', 'aaaabbc', 'aabb', 'aaaaabbbbcd', 'abc']) { const got = apart(of(x), dice(s)); expect(got.map(y => y.topic).sort().join('')).toBe(x); expect(neighbours(got), x).toBe(x === 'aaab' ? 1 : 0); } });
  it('copes with one topic, one thing and nothing', () => { expect(apart(of('aaa'), dice())).toHaveLength(3); expect(apart(of('a'), dice())).toHaveLength(1); expect(apart([], dice())).toEqual([]); });
});

describe('the mixes of the real content', () => {
  const clips = new Set(clipsOf(general).map(c => c.id)), known = everything(general);
  const spread = (round: Bare[]) => round.map((x, i) => i > 0 && topicsOf(x.id)[0] !== undefined && topicsOf(x.id)[0] === topicsOf(round[i - 1]!.id)[0]).filter(Boolean).length;
  it('go across all the topics of a page', () => {
    for (const [way, size, kind] of [['hear', 10, 'hear'], ['say', 10, 'say'], ['sentences', 6, 'sentence'], ['phrases', 6, 'phrase']] as [Way, number, string][]) for (const s of seeds) {
      const round = topicsRound(general, way, [], NOW, dice(s)); expect(round).toHaveLength(size); expect(round.every(x => x.kind === kind)).toBe(true); expect(new Set(round.map(x => topicsOf(x.id)[0])).size).toBe(size); for (const x of round) expect(clips).toContain(opening(x));
      round.forEach((x, i) => { const y = round[i - 1]; if (x.kind === 'hear' && y?.kind === 'hear') expect(x.voice).not.toBe(y.voice); });
    }
  });
  it('hold a bit of everything, or only what is heard', () => {
    for (const s of seeds) for (const speak of [true, false]) {
      const round = everythingRound(general, speak, [], NOW, dice(s)), n = (k: string) => round.filter(x => x.kind === k).length; expect(round).toHaveLength(10); expect(new Set(round.map(x => x.id)).size).toBe(10); expect(spread(round)).toBe(0); for (const x of round) expect(clips).toContain(opening(x));
      if (speak) expect([n('hear'), n('say'), n('sentence'), n('phrase')]).toEqual([3, 3, 2, 2]); else { expect(round.every(x => isQuiet(x.id))).toBe(true); expect([n('hear'), n('gap'), n('point'), n('text')]).toEqual([4, 4, 2, 0]); }
    }
  });
  it('bring back what is due, half of the round at most, and then something else', () => {
    const all = [...known.keys()].map((id, i) => due(id, i + 1)).filter((_, i) => i % 3 === 0), back = new Set(all.map(x => x.id));
    for (const s of seeds) for (const round of [everythingRound(general, true, all, NOW, dice(s)), everythingRound(general, false, all, NOW, dice(s)), topicsRound(general, 'hear', all, NOW, dice(s)), topicsRound(general, 'say', all, NOW, dice(s))]) { const n = round.filter(x => back.has(x.id)).length; expect(n).toBeGreaterThan(2); expect(n).toBeLessThanOrEqual(5); }
    // Another round, after everything went well, holds nothing of the first.
    const one = topicsRound(general, 'sentences', [], NOW, dice(3)), two = topicsRound(general, 'sentences', one.map(x => m(x.id)), NOW, dice(3)); expect(two.filter(x => one.some(y => y.id === x.id))).toEqual([]);
  });
  it('reach everything in time', () => { const all = new Map<string, Memory>(), r = dice(7); for (let i = 0; i < 60; i++) for (const x of topicsRound(general, 'say', [...all.values()], NOW, r)) { const o = all.get(x.id); all.set(x.id, m(x.id, { at: i + 1, times: (o?.times ?? 0) + 1 })); } expect(all.size).toBe(new Set(general.sounds.flatMap(wordsOf)).size); });
  it('without speaking, stay a mix of four kinds', () => { for (const s of seeds) { const round = mixRound(general, true, [], NOW, dice(s)); expect(round).toHaveLength(11); expect(round.some((x, i) => i > 0 && x.kind === 'gap' && round[i - 1]!.kind === 'gap')).toBe(false); expect(mixRound(general, false, [], NOW, dice(s))).toHaveLength(12); } });
});

describe('the topics that were hard', () => {
  const x = (id: string) => everything(general).get(id)!, did = ['say/think', 'sentence/tea-not-coffee', 'phrase/ask-why', `gap/${general.gaps[0]!.id}`].map(x);
  it('are named once each, those with most of it first', () => { const pair = general.sounds[0]!.pairs[0]!, more = [...did, x(`hear/${pair.join('-')}`), x(`say/${pair[0]}`)]; expect(hardTopics(general, more, more).map(t => `${t.kind}/${t.id}`)[0]).toBe(`sounds/${general.sounds[0]!.id}`); expect(hardTopics(general, more, more)).toHaveLength(4); });
  it('are none when nothing was hard, and none after a round about one topic', () => { expect(hardTopics(general, did, [])).toEqual([]); for (const t of general.sounds) { const all = wordsOf(t).map(w => x(`say/${w}`)); expect(hardTopics(general, all, all), t.id).toEqual([]); } });
  it('leave out what has no page', () => { const gap = did[3]!; expect(hardTopics(general, did, [gap])).toEqual([]); });
});
