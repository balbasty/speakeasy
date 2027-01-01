import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkItems } from '../scripts/check-items.ts';
import { isPlayed, markOf } from '../src/app/items/mark.ts';
import * as once from '../src/app/items/once.ts';
import { FORMS, placeOf } from '../src/app/items/forms.ts';
import { isWhole } from '../src/app/items/names.ts';
import type { Story } from '../src/app/items/story.ts';
import { isTimed } from '../src/app/items/kinds.ts';
import { usesIn } from '../src/app/items/run.ts';
import * as say from '../src/app/items/say.ts';
import { RUN, begin, countIn, cut, done, dropRun, goingOn, isUp, itemOf, leftIn, looks, lostOf, noteOf, partsOf, past, practiceWith, readRun, resultsOf, sectionOf, sectionsHere, sit, stop, testOf, up, withHad, without, writeRun, type RunNote, type Sit } from '../src/app/items/sit.ts';
import type { Item, Kind, SectionId } from '../src/app/items/types.ts';
import { addPractice, newState, parseState, type Practice, type State } from '../src/app/lib/state.ts';
import type { Exam } from '../src/app/lib/types.ts';
import { fixture } from './fixture/content.ts';
import { SHORT, banked } from './fixture/bank.ts';
import { homelyA1 } from './fixture/pte-home-a1.ts';
import { homelyA2 } from './fixture/pte-home-a2.ts';
import { homely } from './fixture/pte-home-b1.ts';

const real = JSON.parse(readFileSync(new URL('../content/pte-academic.json', import.meta.url), 'utf8')) as Exam, exam = banked(), short: Exam = { ...exam, course: SHORT };
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, none = () => 0, F = FORMS['pte-academic']!, T = 1_800_000_000_000, MIN = 60_000;
const ofKind = (items: readonly Item[], k: Kind) => items.findIndex(i => i.kind === k), SECTIONS: SectionId[] = ['speaking-writing', 'reading', 'listening'];
/** On to the item at a place, one second for each. */
const at = (s: Sit, to: number, now = T): Sit => { let x = begin(s, now); while (x.at < to) { x = done(x, x.at, now); if (x.is === 'break') x = begin(x, now); } return x; };

describe('what a sitting holds', () => {
  it('is the test, in its order, and nothing comes twice', () => {
    for (const e of [real, exam]) {
      const all = testOf(e, none, chance(3)); expect(all).toHaveLength(67); /* the introduction, and 66 that count */ expect(new Set(all.map(i => i.id)).size).toBe(67); expect(partsOf(F, all).map(p => [p.id, p.to - p.from])).toEqual([['speaking-writing', 36], ['reading', 15], ['listening', 16]]);
      expect(isTimed(e, 'all')).toBe(true); expect(sectionsHere(e).map(countIn)).toEqual([36, 15, 16]); for (const id of SECTIONS) expect(sectionOf(e, id, none, chance(4)).length).toBe(e.course!.sections.find(s => s.id === id)!.blocks.reduce((n, b) => n + b.count, 0));
    }
  });
  it('is another one the next time, as long as the content allows', () => {
    // How many sittings have nothing in them that came before, but for the introduction, which is always the same.
    const fresh = (id: SectionId | null) => { const n = new Map<string, number>(), random = chance(9); for (let k = 0; ; k++) { const got = (id ? sectionOf(real, id, i => n.get(i) ?? 0, random) : testOf(real, i => n.get(i) ?? 0, random)).filter(i => i.kind !== 'intro'); if (got.some(i => n.get(i.id))) return k; for (const i of got) n.set(i.id, 1); } };
    expect([fresh(null), ...SECTIONS.map(fresh)]).toEqual([2, 2, 3, 2]);
  });
  it('begins with what was used least, also in rounds', () => { const bank = real.bank!, had = bank.filter(i => i.kind === 'discussion').slice(0, 2).map(i => i.id), uses = usesIn([{ id: 'x', at: T, phase: 'discussion', about: had, secs: 1, turns: 2, ticked: [], missed: [], markedAt: 0 }]); for (let n = 0; n < 20; n++) expect(testOf(real, uses, chance(n)).some(i => had.includes(i.id))).toBe(false); });
  it('is not there without enough of a kind, or without a plan', () => { const less = { ...exam, bank: exam.bank.filter(i => i.kind !== 'order') }; expect(sectionsHere(less).map(s => s.id)).toEqual(['speaking-writing', 'listening']); expect(['all', ...SECTIONS].map(x => isTimed(less, x as SectionId))).toEqual([false, true, false, true]); expect(isTimed({ ...exam, course: undefined }, 'reading')).toBe(false); expect(begin(sit(less, 'section', sectionOf(less, 'reading', none), T), T)).toMatchObject({ is: 'over', items: [] }); expect(sectionOf(less, 'reading', none)).toEqual([]); expect(sectionsHere(fixture())).toEqual([]); });
  it('is checked with the content', () => {
    const says = (f: (s: NonNullable<Exam['course']>['sections']) => unknown) => { const e = structuredClone(exam) as Exam; f(e.course!.sections); return checkItems(e).join('\n'); }; expect(says(() => 0)).toBe(''); expect(checkItems(real)).toEqual([]);
    expect(says(s => { s[1]!.minutes = 40; })).toMatch(/course reading: 40 minutes are outside 23 to 30/); expect(says(s => { s[0]!.clock = 5; })).toMatch(/must be left out/); expect(says(s => { delete s[2]!.clock; })).toMatch(/listening: the clock must be whole minutes/); expect(says(s => { s[1]!.blocks.reverse(); })).toMatch(/the kinds must be gap-list, all-right/);
    expect(says(s => { s[0]!.blocks[1]!.count = 9; })).toMatch(/read-aloud: 9 is not 6 to 7/); expect(says(s => { s.pop(); })).toMatch(/must have the sections/); expect(checkItems({ ...exam, bank: exam.bank.filter(i => i.kind !== 'essay') }).join()).toMatch(/course essay: the bank has only 0/); expect(checkItems({ ...exam, course: 7 }).join()).toMatch(/must have the sections/);
  });
});

describe('the way through', () => {
  const all = testOf(short, none, chance(1)), one = (id: SectionId) => sit(short, 'section', sectionOf(short, id, none, chance(1)), T);
  it('goes only forwards, with a break before each new section', () => {
    let s = begin(sit(short, 'test', all, T), T); expect(itemOf(s)?.kind).toBe('intro'); expect(done(s, 3, T)).toBe(s); s = done(s, 0, T); expect([s.at, s.is]).toEqual([1, 'item']); expect(done(s, 0, T)).toBe(s); // a second tap, or a late answer
    const first = partsOf(F, all)[1]!.from; s = at(s, first - 1); expect(itemOf(s)?.kind).toBe('essay'); s = done(s, first - 1, T + MIN); expect([s.at, s.is, s.ended]).toEqual([first, 'break', T + MIN]); expect(itemOf(s)).toBe(null); expect(done(s, first, T)).toBe(s);
    s = begin(s, T + 6 * MIN); expect([s.is, s.rest, s.ended]).toEqual(['item', 5 * MIN, 0]); s = at(s, all.length - 1, T + 7 * MIN); s = done(s, all.length - 1, T + 9 * MIN); expect([s.is, s.ended]).toEqual(['over', T + 9 * MIN]); expect(begin(s, T)).toBe(s); expect(stop(s, T)).toBe(s);
  });
  it('has one clock for the reading, and it ends the section', () => {
    let s = begin(one('reading'), T); expect(leftIn(s, T + MIN)).toBe(26 * MIN); s = done(s, 0, T + 10 * MIN); expect(leftIn(s, T + 11 * MIN)).toBe(16 * MIN); expect(isUp(s, T + 26 * MIN)).toBe(false); expect(up(s, T + 26 * MIN)).toBe(s); expect(isUp(s, T + 27 * MIN)).toBe(true); const x = up(s, T + 27 * MIN); expect(x.is).toBe('over'); expect(done(x, 1, T + 27 * MIN)).toBe(x);
  });
  it('gives the first text of the listening its own time, and then one clock to all the rest', () => {
    const items = sectionOf(short, 'listening', none, chance(1)); let s = begin(sit(short, 'section', items, T), T); expect(items[0]!.kind).toBe('sum-heard'); expect(leftIn(s, T + 50 * MIN)).toBe(null); expect(isUp(s, T + 50 * MIN)).toBe(false); s = done(s, 0, T + 11 * MIN); expect(leftIn(s, T + 12 * MIN)).toBe(22 * MIN); expect(up(s, T + 34 * MIN).is).toBe('over');
  });
  it('in the whole test, a section that has no time left leads to the break, and the next one has all of its own', () => { const [, reading, listening] = partsOf(F, all); let s = at(sit(short, 'test', all, T), reading!.from); s = up(s, T + 30 * MIN); expect([s.is, s.at]).toEqual(['break', listening!.from]); s = begin(s, T + 40 * MIN); s = done(s, s.at, T + 41 * MIN); expect(leftIn(s, T + 41 * MIN)).toBe(23 * MIN); });
  it('waits while nobody looks, but only between two exercises', () => {
    let s = done(begin(one('speaking-writing'), T), 0, T + MIN, false); expect([s.is, s.at]).toEqual(['held', 1]); expect(itemOf(s)).toBe(null); expect(done(s, 1, T)).toBe(s); expect(leftIn(s, T)).toBe(null); s = looks(s, T + 9 * MIN); expect([s.is, s.from]).toEqual(['item', T + 9 * MIN]); expect(looks(s, T)).toBe(s);
    const items = sectionOf(short, 'listening', none, chance(1)), held = done(begin(sit(short, 'section', items, T), T), 0, T, false); expect(leftIn(looks(held, T + 5 * MIN), T + 5 * MIN)).toBe(23 * MIN);
  });
  it('goes on without what has no sound', () => { const s = without(sit(short, 'test', all, T), new Set(all.flatMap(i => ('recording' in i ? [i.id] : []))), T); expect(partsOf(F, s.items).map(p => p.id)).toEqual(['speaking-writing', 'reading']); expect(s.items.some(i => i.kind === 'repeat')).toBe(false); expect(without(one('listening'), new Set(one('listening').items.map(i => i.id)), T).is).toBe('over'); });
  it('takes a break when no sound is left in a section, also after an interruption', () => {
    const { from } = partsOf(F, all)[2]!, gone = (ids: Item[]) => new Set(ids.map(i => i.id)), mixed = [...all.slice(0, 3), ...all.slice(partsOf(F, all)[1]!.from)], x = past({ ...sit(short, 'test', mixed, T), at: 1 }, T); expect([x.is, x.at]).toEqual(['ready', 2]);
    const y = without(x, gone([mixed[2]!]), T + MIN); expect([y.is, y.at, y.ended, y.pid]).toEqual(['break', 2, T + MIN, null]); expect(begin(y, T + 3 * MIN)).toMatchObject({ is: 'item', rest: 2 * MIN }); expect(readRun(short, T + MIN, () => ({ getItem: () => JSON.stringify(noteOf(y, 'pte-academic', T + MIN)), setItem: () => {}, removeItem: () => {} }))?.is).toBe('break');
    expect(without(x, gone([mixed[3]!]), T).is).toBe('ready'); const b = { ...sit(short, 'test', all, T), at: from, is: 'break' as const, ended: T }; expect(without(b, gone(all.slice(from, from + 1)), T + MIN)).toMatchObject({ is: 'break', ended: T }); const i = begin(b, T); expect(without(i, gone(all), T)).toBe(i);
  });
});

describe('when time is over in the middle of something', () => {
  const ready = (s: ReturnType<typeof say.ready>, now: number) => say.speaks(say.open(s), 1, 40, now);
  it('of a sound: the section ends, and the sound can change nothing any more', () => {
    const items = sectionOf(short, 'listening', none, chance(1)), k = ofKind(items, 'hear-all'); let s = at(sit(short, 'section', items, T), k), o = once.ask(once.look(7000, T)); o = once.saidOnce(o, 'playing'); expect(o.is).toBe('playing'); s = up(s, T + 23 * MIN); expect(s.is).toBe('over'); o = once.ended(o, 1); expect(done(s, k, T + 23 * MIN)).toBe(s);
  });
  it('of a recording: it ends by itself, and what comes of it later is passed over', () => {
    const items = sectionOf(short, 'speaking-writing', none, chance(1)); let s = begin(sit(short, 'section', items, T), T), x = ready(say.ready(25, T), T + 25_000); expect(say.isDue(x, T + 64_999)).toBe(false); expect(say.isDue(x, T + 65_000)).toBe(true); x = say.over(x); expect(x.is).toBe('over'); expect(say.speaks(x, 1, 40, T)).toBe(x);
    s = done(s, 0, T + 65_000); expect(done(s, 0, T + 65_100)).toBe(s); expect(s.at).toBe(1); expect(say.lapse(say.ready(25, T)).is).toBe('over'); expect(say.lapse(ready(say.ready(25, T), T)).is).toBe('speaking');
  });
  it('of typing: what stands there counts', () => { const items = sectionOf(short, 'listening', none, chance(1)), k = ofKind(items, 'dictation'), i = items[k]!, s = at(sit(short, 'section', items, T), k); if (!isPlayed(i) || i.kind !== 'dictation') throw new Error(); const half = i.text.split(' ').slice(0, 4).join(' '), p = practiceWith(null, i, { mark: markOf(i, { [i.id]: half }), secs: 9 }, T)!; expect(p.score![0]).toBe(4); expect(p.score![1]).toBeGreaterThan(4); expect(up(s, T + 23 * MIN).is).toBe('over'); });
});

describe('a sound of the test', () => {
  const playing = once.saidOnce(once.ask(once.look(3000, T)), 'playing');
  it('counts as heard when something cuts it, and is never played again', () => { expect(once.lost(playing).is).toBe('over'); expect(once.ask(once.lost(playing)).is).toBe('over'); expect(once.saidOnce(playing, 'missing').is).toBe('over'); expect(once.ended(once.lost(playing), 1).is).toBe('over'); });
  it('can still be started by a tap when nothing was heard', () => { const o = once.lost(once.ask(once.look(3000, T))); expect(o.is).toBe('blocked'); expect(once.ask(o).is).toBe('start'); expect(once.lost(once.look(3000, T)).is).toBe('look'); });
});

describe('the note', () => {
  const all = testOf(short, none, chance(1)), [, reading] = partsOf(F, all), disk = (text: string | null = null) => { const m = new Map(text === null ? [] : [[RUN, text]]); return () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); };
  const s = at(sit(short, 'test', all, T), reading!.from + 1, T), note = noteOf(s, 'pte-academic', T + 5 * MIN), read = (n: unknown, now = T + 60 * MIN, e: Exam = short) => readRun(e, now, disk(JSON.stringify(n)));
  it('has numbers and ids only, and brings the clock back as it was', () => {
    expect(Object.keys(note).sort()).toEqual(['at', 'block', 'cuts', 'ended', 'exam', 'held', 'ids', 'left', 'mode', 'rest', 'since']); expect(note.left).toEqual([0, 22 * MIN, 23 * MIN]); const d = disk(); writeRun(note, d); const x = readRun(short, T + 60 * MIN, d)!; expect([x.is, x.at, x.items.length]).toEqual(['ready', s.at, all.length]);
    const y = past(x, T + 60 * MIN); expect([y.is, y.at, y.cuts]).toEqual(['ready', s.at + 1, 1]); expect(leftIn(begin(y, T + 60 * MIN), T + 61 * MIN)).toBe(21 * MIN); dropRun(d); expect(readRun(short, T, d)).toBe(null);
  });
  it('is refused when it is not whole, too old, of another exam, or of something that is gone', () => {
    const bad: Partial<Record<keyof RunNote, unknown>>[] = [{ exam: 'gese-7' }, { mode: 'all' }, { since: T + 99 * MIN }, { since: '1' }, { since: 1.5 }, { ids: [] }, { ids: 'x' }, { ids: [...note.ids, note.ids[0]] }, { ids: [...note.ids.slice(1), 'gone-1'] }, { ids: note.ids.toReversed() }, { ids: note.ids.map(() => '<b>') }, { ids: Array.from({ length: 81 }, (_, i) => `a${i}`) }, { at: -1 }, { at: 99 }, { at: 1.5 }, { at: null },
      { left: [0, 1] }, { left: [0, 28 * MIN, 0] }, { left: [1, 0, 0] }, { left: [0, -1, 0] }, { left: null }, { ended: T + 99 * MIN }, { ended: 5 }, { ended: T }, { rest: -1 }, { rest: 5 * 3600e3 }, { cuts: 1001 }, { cuts: 'x' }, { block: 5 }, { block: '../x' }, { block: undefined }, { held: 'x' }, { held: undefined }, { held: true, at: 0 }, { held: true, at: reading!.from }, { held: true, at: reading!.from, ended: T }, { mode: 'section' }];
    expect(read(note)).not.toBe(null); for (const b of bad) expect(read({ ...note, ...b }), JSON.stringify(b)).toBe(null);
    expect(read(note, T + 4 * 60 * MIN)).not.toBe(null); expect(read(note, T + 4 * 60 * MIN + 1)).toBe(null); expect(read(note, T + MIN, { ...short, bank: short.bank!.slice(9) })).toBe(null); for (const x of [null, 5, [], 'x', {}]) expect(read(x)).toBe(null); expect(readRun(short, T, disk('{'))).toBe(null); expect(readRun(short, T, () => { throw new Error('no storage'); })).toBe(null); expect(() => { writeRun(note, () => { throw new Error('no storage'); }); }).not.toThrow();
  });
  it('knows a break from an interruption', () => { const b = done(at(sit(short, 'test', all, T), reading!.from - 1), reading!.from - 1, T + MIN), x = read(noteOf(b, 'pte-academic', T + 9 * MIN))!; expect([x.is, x.at, x.ended]).toEqual(['break', reading!.from, T + MIN]); expect(past(x, T)).toBe(x); expect(begin(x, T + 11 * MIN).rest).toBe(10 * MIN); });
  it('knows that nothing is lost while the next one waits', () => {
    const h = cut(done(at(sit(short, 'test', all, T), 2), 2, T, false)), n = noteOf(h, 'pte-academic', T), x = read(n)!; expect([h.is, n.at, n.held, n.cuts]).toEqual(['held', 3, true, 1]); expect([x.is, x.at, x.cuts]).toEqual(['held', 3, 1]); expect(past(x, T)).toBe(x); // the interruption is counted already
    const y = begin(x, T + MIN); expect([y.is, y.at, y.cuts, y.from]).toEqual(['item', 3, 1, T + MIN]); expect(noteOf(y, 'pte-academic', T).held).toBe(false);
  });
  it('leads over the end of a section, and out of one that has no time left', () => {
    const last = at(sit(short, 'test', all, T), reading!.to - 1), x = past(read(noteOf(last, 'pte-academic', T + MIN))!, T + 2 * MIN); expect([x.is, x.at]).toEqual(['break', reading!.to]);
    const empty = past(read({ ...note, left: [0, 0, 0] })!, T + 60 * MIN); expect([empty.is, empty.at]).toEqual(['break', reading!.to]); const end = past(read(noteOf(at(sit(short, 'test', all, T), all.length - 1), 'pte-academic', T))!, T); expect(end.is).toBe('over');
  });
});

describe('what is stored', () => {
  /** After a reload nobody knows if there was a recording or a text: both were only in the memory of the page. To count it would say that somebody practised who perhaps did nothing. */
  it('has nothing of a lost exercise that was spoken or written, and no points for one that the app marks', () => {
    const kinds = new Set<Kind>(); for (const i of testOf(exam, none, chance(2))) { const p = practiceWith(null, i, lostOf(i), T); kinds.add(i.kind); if (isPlayed(i)) expect(p, i.kind).toMatchObject({ about: [i.id], score: [0, expect.any(Number)] }); else expect(p, i.kind).toBe(null); } expect(kinds.size).toBe(23);
    for (const k of ['repeat', 'sum-text'] as const) { const [a, b] = testOf(exam, none, chance(2)).filter(i => i.kind === k), p = practiceWith(null, a!, { secs: 30, words: 30 }, T); expect(practiceWith(p, b!, lostOf(b!), T)).toBe(p); }
  });
  const all = testOf(exam, none, chance(2)), item = (k: Kind, n = 0) => all.filter(i => i.kind === k)[n]!, mark = (points: number, of: number) => ({ points, of, right: points, wrong: 0 });
  it('is one practice for each kind, which grows', () => {
    const a = practiceWith(null, item('order'), { mark: mark(2, 4), secs: 0.2 }, T)!, b = practiceWith(a, item('order', 1), { mark: mark(1, 4), secs: 30.4 }, T + MIN)!; expect(b).toEqual({ ...a, about: [item('order').id, item('order', 1).id], secs: 31, score: [3, 8] }); expect(practiceWith(b, item('order', 1), { mark: mark(4, 4), secs: 9 }, T)).toBe(b); // the same item again, after a reload
    const t = practiceWith(practiceWith(null, item('sum-text'), { secs: 400, words: 30 }, T), item('sum-text', 1), { secs: 200, words: 20 }, T)!; expect([t.words, t.secs, t.score]).toEqual([50, 600, undefined]); expect(practiceWith(t, item('sum-text', 1), { secs: 9, words: 2 }, T)).toBe(t); expect(practiceWith(null, item('essay'), { secs: 1200, words: 3 }, T)).toBe(null); expect(practiceWith(null, item('essay'), { secs: 1200, words: null }, T)!.words).toBe(undefined);
    expect(practiceWith(null, item('repeat'), { secs: 0 }, T)).toBe(null); expect(practiceWith(null, item('repeat'), { secs: 4.4 }, T)).toMatchObject({ secs: 4, turns: 1, phase: 'repeat', ticked: [], markedAt: 0 });
  });
  it('fits into the state as it is, also with every exercise of the largest test', () => { let s = newState(); const by = new Map<Kind, Practice | null>(); for (const i of testOf(real, none, chance(5))) by.set(i.kind, practiceWith(by.get(i.kind) ?? null, i, isPlayed(i) ? { mark: markOf(i, {}), secs: 60 } : { secs: 40, words: 200 }, T)); for (const p of by.values()) s = addPractice(s, 'pte-academic', p!); expect(parseState(JSON.parse(JSON.stringify(s))).exams['pte-academic']!.practices).toHaveLength(23); });
  it('is only continued when it is one of this sitting', () => {
    const s: Sit = { ...at(sit(exam, 'test', all, T), ofKind(all, 'order') + 1), pid: 'p1' }, p: Practice = { id: 'p1', at: T, phase: 'order', about: [item('order').id], secs: 1, turns: 0, ticked: [], missed: [], markedAt: 0 };
    expect(goingOn([p], s)).toBe(p); for (const x of [{ id: 'p2' }, { phase: 'spot' }, { at: T - 1 }, { about: ['or-9999'] }]) expect(goingOn([{ ...p, ...x }], s)).toBe(null); expect(goingOn([p], { ...s, pid: null })).toBe(null);
  });
  it('is told section by section, and nothing is added up over them', () => {
    const ps = [practiceWith(null, item('repeat'), { secs: 65 }, T)!, practiceWith(null, item('essay'), { secs: 900, words: 210 }, T)!, practiceWith(null, item('one-right'), { mark: mark(1, 1), secs: 5 }, T)!, practiceWith(null, item('one-right', 1), { mark: mark(0, 1), secs: 5 }, T)!, { ...practiceWith(null, item('order'), { mark: mark(4, 4), secs: 5 }, T)!, at: T - 1 }], r = resultsOf(ps, { form: F, items: all, since: T }), line = (k: Kind) => r.flatMap(x => x.lines).find(l => l.kind === k)!.text;
    expect(r.map(x => [x.id, x.lines.length, x.unseen])).toEqual([['speaking-writing', 10, 0], ['reading', 5, 13], ['listening', 8, 15]]); expect([line('repeat'), line('essay'), line('one-right'), line('order'), line('intro')]).toEqual(['1 minute 5 seconds of speaking, in 1 of 10', '210 words', '1 of 2 points', null, null]);
    expect(resultsOf([{ ...ps[1]!, words: undefined }], { form: F, items: all, since: T })[0]!.lines.at(-1)!.text).toBe('By hand');
  });
  it('counts how often something came between', () => { expect(cut(cut(sit(exam, 'test', all, T))).cuts).toBe(2); });
});

describe('the whole of PTE Home', () => {
  const H = homely(), G = FORMS['pte-home-b1']!, home = JSON.parse(readFileSync(new URL('../content/pte-home-b1.json', import.meta.url), 'utf8')) as Exam, story = (x: Sit) => x.items.find(i => i.kind === 'hear-answer') as Story;
  const spoke = (s: Sit, ps: Practice[], secs = 9): [Sit, Practice[]] => { const before = goingOn(ps, s), p = practiceWith(before, s.items[s.at]!, { secs }, T)!; return [done({ ...s, pid: p.id }, s.at, T), [...ps.filter(x => x.id !== p.id), p]]; };
  it('has one part, 29 exercises in the order of the page, and three sittings without the same one', () => {
    expect(isWhole(home)).toBe(true); expect(isWhole({ id: 'pte-academic' })).toBe(false); const uses = new Map<string, number>(), seen: string[] = [];
    for (const n of [1, 2, 3]) { const items = testOf(home, id => uses.get(id) ?? 0, chance(n)); expect(items.map(i => i.kind)).toEqual([...Array(17).fill('repeat'), ...Array(4).fill('picture'), ...Array(4).fill('retell'), ...Array(4).fill('hear-answer')]); for (const i of items) { uses.set(i.id, 1); seen.push(i.id); } }
    expect(new Set(seen).size).toBe(87); expect(home.course!.sections.map(s => s.minutes)).toEqual([22]);
  });
  it('takes about 22 minutes, if nobody hurries', () => { // a sentence is 3 seconds long, and a story 37, in the real sounds
    const secs = home.course!.sections[0]!.blocks.reduce((n, { kind, count }) => { const { clock, look = 0 } = placeOf(G, kind); if (clock.is !== 'spoken') return n; const one = kind === 'hear-answer' ? look + 37 + 3 * (1 + 3 + clock.speak) : look + (kind === 'repeat' ? 3 : kind === 'retell' ? 37 : 0) + clock.prepare + clock.speak; return n + count * (one + 1); }, 0); expect(secs / 60).toBeGreaterThan(20); expect(secs / 60).toBeLessThan(24);
  });
  it('keeps what somebody says of each story, beside that of the others', () => {
    let s = begin(sit(H, 'test', testOf(H, none, chance(1)), T), T), ps: Practice[] = []; for (let n = 0; n < 29; n++) [s, ps] = spoke(s, ps); expect(s.is).toBe('over'); expect(ps.map(p => [p.phase, p.about.length])).toEqual([['repeat', 17], ['picture', 4], ['retell', 4], ['hear-answer', 4]]);
    const line = () => resultsOf(ps, s)[0]!.lines.at(-1)!.text; expect(line()).toBe('36 seconds of speaking'); const [a, b] = s.items.filter(i => i.kind === 'hear-answer') as [Story, Story], say_ = (i: Story, had: (boolean | null)[]) => { const x = withHad(ps, s, i, had)!; ps = ps.map(p => (p.id === x.id ? { ...p, ticked: x.ticked, missed: x.missed, markedAt: T } : p)); };
    say_(a, [true, null, null]); say_(a, [true, false, true]); say_(b, [false, false, true]); expect(line()).toBe('36 seconds of speaking. By your own check, 3 of 6 right'); say_(a, [true, true, true]); expect(line()).toContain('4 of 6 right'); expect(ps.at(-1)!.ticked).toHaveLength(4);
    const kept = ps.reduce<State>((x, p) => addPractice(x, H.id, p), { ...newState(1), exam: H.id, examAt: 1 }); expect(parseState(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });
  it('asks nothing of a story that was not counted, and an older practice stays as it was', () => { const s = begin(sit(H, 'test', testOf(H, none, chance(1)), T), T), i = story(s); expect(withHad([], s, i, [true, true, true])).toBeNull(); const old = { ...practiceWith(null, i, { secs: 5 }, T - 9)! }; expect(withHad([old], s, i, [true, true, true])).toBeNull(); });
  it('goes on after a reload, also in a story, which is lost', () => { const disk = (() => { const m = new Map<string, string>(); return () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }); })(); let s = at(sit(H, 'test', testOf(H, none, chance(1)), T), 25); writeRun(noteOf(s, 'pte-home-b1', T), disk); const back = readRun(H, T, disk)!; expect([back.is, back.at, back.mode]).toEqual(['ready', 25, 'test']); expect(past(back, T)).toMatchObject({ is: 'ready', at: 26, cuts: 1 }); s = past({ ...back, at: 28 }, T); expect(s.is).toBe('over'); });
});

describe('the whole of PTE Home A1', () => {
  const H = homelyA1(), G = FORMS['pte-home-a1']!, home = JSON.parse(readFileSync(new URL('../content/pte-home-a1.json', import.meta.url), 'utf8')) as Exam;
  it('has 32 exercises, and three sittings without the same one', () => {
    expect(isWhole(home)).toBe(true); const uses = new Map<string, number>(), seen: string[] = []; for (const n of [1, 2, 3]) { const items = testOf(home, id => uses.get(id) ?? 0, chance(n)); expect(items.map(i => i.kind)).toEqual([...Array(22).fill('repeat'), ...Array(5).fill('picture'), ...Array(5).fill('hear-answer')]); for (const i of items) { uses.set(i.id, 1); seen.push(i.id); } } expect(new Set(seen).size).toBe(96);
  });
  it('takes as long as the page says, if nobody hurries', () => { // in the real sounds a sentence and a question are about 3 seconds long, and a conversation 14
    const [part] = home.course!.sections, secs = part!.blocks.reduce((n, { kind, count }) => { const { clock, look = 0 } = placeOf(G, kind); return clock.is === 'spoken' ? n + count * (look + (kind === 'repeat' ? 3 : kind === 'hear-answer' ? 14 + 1 + 3 : 0) + clock.prepare + clock.speak + 1) : n; }, 0); expect(Math.abs(secs / 60 - part!.minutes)).toBeLessThan(1);
  });
  it('counts the one question of a conversation by what the learner says', () => { const s = begin(sit(H, 'test', testOf(H, none, chance(1)), T), T), i = s.items.find(x => x.kind === 'hear-answer') as Story, p = { ...practiceWith(null, i, { secs: 5 }, T)! }, x = withHad([p], s, i, [true])!; expect([x.ticked.length, x.missed.length]).toEqual([1, 0]); });
});

describe('the whole of PTE Home A2', () => {
  const H = homelyA2(), G = FORMS['pte-home-a2']!, home = JSON.parse(readFileSync(new URL('../content/pte-home-a2.json', import.meta.url), 'utf8')) as Exam;
  it('has 32 exercises, and three sittings without the same one', () => {
    expect(isWhole(home)).toBe(true); const uses = new Map<string, number>(), seen: string[] = []; for (const n of [1, 2, 3]) { const items = testOf(home, id => uses.get(id) ?? 0, chance(n)); expect(items.map(i => i.kind)).toEqual([...Array(22).fill('repeat'), ...Array(5).fill('picture'), ...Array(5).fill('retell')]); for (const i of items) { uses.set(i.id, 1); seen.push(i.id); } } expect(new Set(seen).size).toBe(96);
  });
  it('takes as long as the page says, if nobody hurries', () => { // in the real sounds a sentence is about 3 seconds long, and a story 23
    const [part] = home.course!.sections, secs = part!.blocks.reduce((n, { kind, count }) => { const { clock, look = 0 } = placeOf(G, kind); return clock.is === 'spoken' ? n + count * (look + (kind === 'repeat' ? 3 : kind === 'retell' ? 23 : 0) + clock.prepare + clock.speak + 1) : n; }, 0); expect(Math.abs(secs / 60 - part!.minutes)).toBeLessThan(1);
  });
  it('speaks of no right answers at the end', () => { let s = begin(sit(H, 'test', testOf(H, none, chance(1)), T), T), ps: Practice[] = []; for (let n = 0; n < 32; n++) { const before = goingOn(ps, s), p = practiceWith(before, s.items[s.at]!, { secs: 9 }, T)!; s = done({ ...s, pid: p.id }, s.at, T); ps = [...ps.filter(x => x.id !== p.id), p]; } expect(s.is).toBe('over'); expect(resultsOf(ps, s)[0]!.lines.map(l => l.text).join(' ')).not.toMatch(/right|points/); });
});
