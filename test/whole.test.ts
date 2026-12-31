import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { only } from '../scripts/skills.ts';
import { inSet, pickSet } from '../src/app/lib/listen.ts';
import { areaOf, planOf } from '../src/app/lib/mock.ts';
import { chosenFor } from '../src/app/lib/paper.ts';
import { legsOf } from '../src/app/lib/phases.ts';
import type { Practice } from '../src/app/lib/state.ts';
import { inModule, linesOf, type Exam } from '../src/app/lib/types.ts';
import { NOTE, asModule, avoiding, dropNote, inHours, moduleOf, readNote, summaryOf, wholeTime, writeNote, type Note } from '../src/app/lib/whole.ts';
import { ABOUT } from '../src/app/screens/abouts.tsx';
import { doubled, fixture, led, scripted, skilled, twofold, writer } from './fixture/content.ts';

const content = (id: string) => JSON.parse(readFileSync(new URL(`../content/${id}.json`, import.meta.url), 'utf8')) as Exam, general = content('languagecert-general'), ielts = content('ielts-ukvi'), tiered = content('skills-b2');
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

describe('the skills of a whole exam', () => {
  it('come in their order, with the minutes of the real test', () => {
    for (const e of [general, writer()]) expect(legsOf(e).map(s => [s.skill, s.minutes])).toEqual([['listening', 35], ['reading', 50], ['writing', 45], ['speaking', 12]]);
    for (const m of ['general', 'academic'] as const) for (const e of [ielts, twofold()]) expect(legsOf(inModule(e, m)).map(s => [s.skill, s.minutes, !!s.sitting?.academic])).toEqual([['listening', 30, false], ['reading', 60, m === 'academic'], ['writing', 60, m === 'academic'], ['speaking', 13, false]]);
    expect([general, ielts].map(e => wholeTime(legsOf(e)))).toEqual(['2 hours 25 minutes', '2 hours 45 minutes']);
    for (const e of [tiered, doubled()]) expect(legsOf(e).map(s => [s.skill, s.minutes])).toEqual([['speaking', 15], ['listening', 40], ['reading', 75], ['writing', 60]]); expect(wholeTime(legsOf(doubled()))).toBe('3 hours 15 minutes'); expect([0, 1, 60, 61, 142].map(inHours)).toEqual(['0 minutes', '1 minute', '1 hour', '1 hour 1 minute', '2 hours 22 minutes']);
  });
  it('are those of the module that is chosen, whatever the page was opened with', () => { for (const e of [ielts, twofold()]) { const a = asModule(e, 'academic'); expect(a).toEqual(inModule(e, 'academic')); expect([moduleOf(e), moduleOf(a), moduleOf(asModule(a, 'general'))]).toEqual(['general', 'academic', 'general']); expect(legsOf(asModule(a, 'general'))).toEqual(legsOf(e)); expect(asModule(a, 'academic')).toBe(a); } expect(asModule(general, 'general')).toBe(general); });
  it('are none where the exam is taken in another way, or one skill is missing', () => {
    for (const e of [fixture(), led(), scripted(), skilled(), content('gese-7'), content('ise-2')]) expect(legsOf(e)).toEqual([]);
    for (const gone of ['listening', 'reading', 'writing'] as const) for (const e of [writer(), twofold()]) expect(legsOf(only(e, (['speaking', 'listening', 'reading', 'writing'] as const).filter(s => s !== gone), 142))).toEqual([]);
  });
});

describe('what the app says about the breaks of the real test', () => { it('is there for every exam that has all four skills', () => { for (const e of [general, ielts, doubled()]) expect(ABOUT[e.id]?.breaks).toMatch(/\.$/); expect(ABOUT[general.id]?.breaks).toMatch(/within 14 days\. We do not know which comes first\.$/); }); });

describe('what the skills draw together', () => {
  /** A whole exam as it is drawn, one skill after the other. */
  const drawn = (e: Exam, random: () => number, uses: (id: string) => number = () => 0) => {
    const taken: string[] = [], often = () => avoiding(e, uses, [...taken]);
    for (const { skill, sitting } of legsOf(e)) { if (sitting) { const c = chosenFor(e, often(), random); taken.push(...sitting.parts.map(p => c[p.phase]!)); } else taken.push(...(skill === 'listening' ? inSet(e, pickSet(e, often(), [], random)).map(t => t.item.id) : planOf(e, often(), random).parts.flatMap(p => p.script?.ids ?? []))); }
    return taken;
  };
  it('is never about the same thing twice, across all skills', () => {
    const e = writer(), sets = e.heard!.sets.map(s => s.id), other = { reading: e.reading!.papers.map(p => p.id), writing: e.writing!.tasks.map(t => t.id), talk: e.talk!.topics.map(t => t.id) };
    expect(sets.length).toBeGreaterThan(1); for (const xs of Object.values(other)) expect(xs.length).toBeGreaterThan(1);
    // The first set goes badly with a text, that text with a task, and an area of the questions with the first set too.
    const own = inSet(e, sets[0]!)[0]!.item.id, area = e.personal!.areas[0]!.id, apart = [...(e.apart ?? []), [own, other.reading[0]!, other.talk[0]!, area], [other.reading[1]!, other.writing[1]!]], x = { ...e, apart }; let near = 0;
    for (let seed = 1; seed <= 200; seed++) { const ids = drawn(x, chance(seed)), all = new Set([...ids, ...ids.flatMap(id => areaOf(x, id) ?? [])]); near += Number(ids.includes(own)); for (const g of apart) expect(g.filter(id => all.has(id)).length, `${seed}: ${g.join(', ')}`).toBeLessThan(2); }
    expect(near).toBeGreaterThan(50);
  });
  it('is never about the same thing twice either, where the speaking comes first', () => {
    const e = doubled(), sets = e.heard!.sets.map(s => s.id), role = e.talk!.topics[0]!.id, [own, second] = sets.map(s => inSet(e, s)[0]!.item.id) as [string, string], apart = [...(e.apart ?? []), [own, role], [second, e.writing!.tasks[0]!.id]], x = { ...e, apart }; let near = 0;
    for (let seed = 1; seed <= 200; seed++) { const ids = drawn(x, chance(seed)); expect(ids.findIndex(id => id === own || id === second)).toBeGreaterThan(0); near += Number(ids.includes(role)); for (const g of apart) expect(g.filter(id => ids.includes(id)).length, `${seed}: ${g.join(', ')}`).toBeLessThan(2); }
    expect(near).toBeGreaterThan(20);
  });
  it('is the least practised, and comes all the same where nothing else is left', () => {
    const e = writer(), [a, b] = e.reading!.papers.map(p => p.id) as [string, string], uses = (id: string) => (id === a ? 3 : 0); expect(chosenFor(e, avoiding(e, uses, []), chance(1)).reading).not.toBe(a); expect(chosenFor(e, avoiding(e, uses, [b]), chance(1)).reading).toBe(e.reading!.papers.length > 2 ? expect.any(String) : a);
    expect(chosenFor(e, avoiding(e, uses, e.reading!.papers.map(p => p.id)), chance(1)).reading).toBeTruthy();
  });
  it('is never about the same thing in the real exams either', () => { for (const e of [general, ielts, inModule(ielts, 'academic'), tiered]) for (let seed = 1; seed <= 200; seed++) { const ids = drawn(e, chance(seed)), all = new Set([...ids, ...ids.flatMap(id => areaOf(e, id) ?? [])]); for (const g of e.apart!) expect(g.filter(id => all.has(id)).length, `${e.id} ${seed}: ${g.join(', ')}`).toBeLessThan(2); } });
});

describe('the note', () => {
  const disk = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  const now = 1_800_000_000_000, note: Note = { exam: 'ielts-ukvi', module: 'academic', since: now - 3600e3, at: 2, taken: ['long-1', 'set_a'], ended: now - 60e3, rest: 90e3, cuts: 1 };
  it('is read again as it was, and holds numbers, ids and nothing else', () => {
    const d = disk(), of = () => d; writeNote(note, of); expect([...d.m.keys()]).toEqual([NOTE]); expect(NOTE).toMatch(/^speakeasy:/); expect(readNote('ielts-ukvi', 'academic', now, of)).toEqual(note);
    expect(Object.entries(JSON.parse(d.m.get(NOTE)!)).map(([k, v]) => [k, Array.isArray(v) ? 'ids' : typeof v])).toEqual([['exam', 'string'], ['module', 'string'], ['since', 'number'], ['at', 'number'], ['taken', 'ids'], ['ended', 'number'], ['rest', 'number'], ['cuts', 'number']]);
    dropNote(of); expect(d.m.size).toBe(0); expect(readNote('ielts-ukvi', 'academic', now, of)).toBeNull();
  });
  it('counts for this exam and four hours only', () => {
    const d = disk(), of = () => d; writeNote(note, of); expect(readNote('languagecert-general', 'academic', now, of)).toBeNull(); expect(readNote('ielts-ukvi', 'general', now, of)).toBeNull(); expect(readNote('ielts-ukvi', 'academic', now + 3 * 3600e3 + 1, of)).toBeNull(); expect(readNote('ielts-ukvi', 'academic', note.since - 1, of)).toBeNull();
  });
  it.each<[string, unknown]>([['nothing', null], ['a list', []], ['a word', 'x'], ['no such skill', { ...note, at: 5 }], ['half a skill', { ...note, at: 1.5 }], ['a missing number', { ...note, rest: undefined }], ['an end that is still to come', { ...note, ended: now + 1 }], ['a text among the ids', { ...note, taken: ['my <b>text</b>'] }], ['no ids', { ...note, taken: 'x' }], ['too many', { ...note, taken: Array(401).fill('x') }]])('is nothing where it holds %s', (_, x) => { const d = disk(); d.m.set(NOTE, JSON.stringify(x)); expect(readNote('ielts-ukvi', 'academic', now, () => d)).toBeNull(); });
  it('does no harm where it is broken, or where the device keeps nothing', () => { const d = disk(); d.m.set(NOTE, '{"exam"'); expect(readNote('ielts-ukvi', 'academic', now, () => d)).toBeNull(); const no = () => { throw new Error('no'); }; expect(readNote('ielts-ukvi', 'academic', now, no)).toBeNull(); expect(() => { writeNote(note, no); dropNote(no); }).not.toThrow(); });
  it('can hold the ids of every exercise', () => { for (const e of [general, ielts]) { const ids = JSON.stringify(e).match(/(?<="id":")[^"]+/g)!; expect(linesOf(e).length).toBeGreaterThan(0); expect(ids.filter(id => !/^[\w-]{1,80}$/.test(id))).toEqual([]); } });
});

describe('the numbers at the end', () => {
  const stops = legsOf(writer()), P = (at: number, phase: string, more: Partial<Practice> = {}): Practice => ({ id: `p-${at}-${phase}`, at, phase, about: [`${phase}-1`], secs: 60, turns: 0, ticked: [], missed: [], markedAt: 0, ...more }), taken = stops.flatMap(s => s.phases.map(p => `${p}-1`)), of = (ps: Practice[]) => summaryOf(ps, stops, { since: 100, taken }).map(x => x.text);
  const all = [P(101, 'finish', { score: [5, 7] }), P(102, 'dialogues', { score: [6, 10] }), P(103, 'notes', { score: [3, 7] }), P(104, 'debate', { score: [5, 6] }), P(110, 'words', { score: [9, 11] }), P(111, 'missing', { score: [6, 6] }), P(112, 'texts', { score: [7, 7] }), P(113, 'reading', { score: [0, 6] }), P(120, 'sources', { words: 164 }), P(121, 'writing', { words: 212 }), ...['personal', 'roleplay', 'aloud', 'talk'].map((p, i) => P(130 + i, p, { turns: 3, secs: 105 }))];
  it('are those of the practices', () => { expect(of(all)).toEqual(['19 of 30 right', '22 of 30 right', 'Two texts: 164 words and 212 words', 'You spoke for 7 minutes, in four parts']); });
  it('say what is missing', () => {
    expect(of(all.filter(p => p.at < 110 && p.phase !== 'debate' || p.phase === 'writing' || p.phase === 'talk'))).toEqual(['14 of 24 right, in 3 of 4 parts', null, '1 of 2 texts: 212 words', 'You spoke for 1 minute 45 seconds, in 1 of 4 parts']); expect(of([])).toEqual([null, null, null, null]);
    expect(of([P(120, 'sources'), P(121, 'writing', { words: 200 })])[2]).toBe('Two texts: by hand and 200 words'); expect(of([P(120, 'sources'), P(121, 'writing')])[2]).toBe('Two texts: by hand'); expect(of([P(120, 'sources', { words: 64 }), P(121, 'writing', { words: 64 })])[2]).toBe('Two texts: 64 words and 64 words');
  });
  it('leave out what was done before, and what this exam has not drawn, and take the last time of two', () => { expect(of([P(99, 'words', { score: [1, 11] }), P(105, 'missing', { score: [1, 6], about: ['another'] })])[1]).toBeNull(); expect(of([P(105, 'missing', { score: [1, 6] }), P(106, 'missing', { score: [4, 6] })])[1]).toBe('4 of 6 right, in 1 of 4 parts'); });
});
