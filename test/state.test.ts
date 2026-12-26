import { describe, expect, it } from 'vitest';
import { PREFIX as REAL_TRIAL_PREFIX, MODEL_CACHE } from '../src/config.ts';
import { exportState, openFile } from '../src/app/lib/backup.ts';
import { nextStep, oftenMissed, spoken } from '../src/app/lib/next.ts';
import {
  MAX_EXAMS, MAX_FILE, MAX_GENERAL, MAX_PRACTICES, NewerVersionError, StateError, addPractice as addFor, allPractices, changeDate, changeSettings, changeTopic as changeFor, combineWith, dayKey, daysUntil, erase, fits, isBlank, isDate, keyOf, mark as markFor, mergeStates, newState, parseState, prepOf, replaceWith,
  type Practice, type State,
} from '../src/app/lib/state.ts';
import { KEY, RESCUE_KEY, Store, TRIAL_PREFIX } from '../src/app/lib/store.ts';
import { fixture } from './fixture/content.ts';
import { GOLDEN } from './fixture/golden.ts';
import { addPractice as add4, changeSettings as date4, erase as erase4, mergeStates as merge4, newState as new4, parseState as parse4, type State as State4 } from './fixture/state-4.ts';
import { G7, addPractice, changeTopic, mark, of, put, setDate } from './fixture/states.ts';

const practice = (id: string, at: number, more: Partial<Practice> = {}): Practice => ({ id, at, phase: 'topic', about: [], secs: 60, turns: 2, ticked: [], missed: [], markedAt: 0, ...more });
const withs = (s: State, ...ps: Practice[]) => ps.reduce(addPractice, s);
const base = (at: number) => newState(at);
const shared = ({ settings: _, backupAt: __, ...s }: State) => s;

describe('reading saved data', () => {
  const full = { ...changeSettings(setDate(changeTopic(withs(base(1), practice('a', 5, { about: ['task-1', 'education'], ticked: ['0011aabb'], missed: ['ffffffff'], markedAt: 9 })), 'Bees', ['hives', '']), '2027-05-01'), { theme: 'dark' }), exam: G7, examAt: 7 };
  it('gives back what was saved', () => {
    expect(JSON.stringify(parseState(JSON.parse(JSON.stringify(full))))).toBe(JSON.stringify(full));
    expect(openFile(exportState(full))).toEqual(full);
  });
  const broken: [string, (s: any, e: any) => void][] = [
    ['version', s => { s.v = 0; }], ['exams', s => { s.exams = [1]; }], ['exam', s => { s.exams['gese-7'] = null; }], ['practices', (_, e) => { e.practices = {}; }], ['phase', (_, e) => { e.practices[0].phase = 'Mock exam'; }], ['time', (_, e) => { e.practices[0].secs = -1; }], ['not a number', (_, e) => { e.practices[0].secs = '60'; }],
    ['key', (_, e) => { e.practices[0].ticked = ['<img>']; }], ['ticked and missed', (_, e) => { e.practices[0].missed = ['0011aabb']; }], ['id', (_, e) => { e.practices[0].id = '__proto__'; }], ['twice', (_, e) => { e.practices.push(e.practices[0]); }],
    ['about', (_, e) => { e.practices[0].about = ['../x']; }], ['topic', (_, e) => { e.topic.title = 'x'.repeat(101); }], ['no topic', (_, e) => { delete e.topic; }], ['points', (_, e) => { e.topic.points = Array(11).fill(''); }], ['date', (_, e) => { e.examDate = '2027-02-31'; }], ['date mark', (_, e) => { e.dateAt = 9e15; }], ['theme', s => { s.settings.theme = 'x'; }], ['mark', s => { s.resetAt = 9e15; }],
    ['chosen exam', s => { s.exam = 'GESE 7'; }], ['chosen exam, not a word', s => { s.exam = 7; }], ['mark of the choice', s => { s.examAt = -1; }],
    ['too many', (_, e) => { e.practices = Array.from({ length: MAX_PRACTICES + 1 }, (_, i) => practice(`p${i}`, i)); }],
    ['too many in all', (s, e) => { for (const [id, n] of [['gese-7', 1000], ['a', 1000], ['b', 1]] as const) s.exams[id] = { ...e, practices: Array.from({ length: n }, (_, i) => practice(`p${i}`, i)) }; }],
    ['too many exams', (s, e) => { for (let i = 0; i < MAX_EXAMS; i++) s.exams[`x${i}`] = e; }],
    ...['Gese-7', '7', 'a_b', 'a--b', '-a', 'a-', '', ' a', 'a'.repeat(33), 'a-b-c-d-e-f-g', '__proto__', 'a\n'].map((id): [string, (s: any, e: any) => void] => [`exam id ${JSON.stringify(id)}`, (s, e) => { s.exams = JSON.parse(`{${JSON.stringify(id)}:${JSON.stringify(e)}}`); }]),
    ...[null, 5, [], [1], [1, 2, 3], [3, 2], [0, 0], [-1, 5], [1.5, 5], [1, 5.5], [1, 201], ['1', 5], { 0: 1, 1: 5 }].map((score): [string, (s: any, e: any) => void] => [`score ${JSON.stringify(score)}`, (_, e) => { e.practices[0].score = score; }]),
    ...[null, -1, 1.5, 20001, '100', 'My holiday'].map((words): [string, (s: any, e: any) => void] => [`words ${JSON.stringify(words)}`, (_, e) => { e.practices[0].words = words; }]),
  ];
  it.each(broken)('refuses a wrong %s', (_, change) => { const s = structuredClone(full), was = JSON.stringify(s); change(s, s.exams[G7]); expect(JSON.stringify(s)).not.toBe(was); expect(() => parseState(s)).toThrow(StateError); expect(() => parseState(s)).not.toThrow(NewerVersionError); });
  it('refuses other files, and says when one is newer', () => {
    for (const t of ['', '[]', 'null', '{"app":"other"}', '{"app":"speakeasy-progress","format":1}']) expect(() => openFile(t)).toThrow(StateError);
    expect(() => openFile(' '.repeat(3e6))).toThrow('too large');
    expect(() => parseState({ ...full, v: 6 })).toThrow(NewerVersionError);
    expect(() => openFile('{"app":"speakeasy-progress","format":2}')).toThrow(NewerVersionError);
  });
  it('does not read on past a field that it does not know: a newer app has put it there', () => {
    const at: ((s: any) => any)[] = [s => s, s => s.exams[G7], s => s.exams[G7].topic, s => s.exams[G7].practices[0]];
    for (const to of at) for (const x of [1, null, 'x']) { const s = structuredClone(full); to(s).level = x; expect(() => parseState(s)).toThrow(NewerVersionError); expect(() => openFile(JSON.stringify({ app: 'speakeasy-progress', format: 1, state: s }))).toThrow(NewerVersionError); }
    const s = structuredClone(full) as any; s.settings.level = 1; expect(parseState(s)).toEqual(full); // the look belongs to a device
  });
  it('keeps what it does not know as an exam or a part, whole', () => {
    const e = { practices: [practice('r', 5, { phase: 'reading', score: [7, 10] }), practice('w', 6, { phase: 'constructor', score: [0, 1], words: 250 })], topic: { title: 'T', points: ['p'], at: 5 }, examDate: '2028-01-01', dateAt: 6 }, s = { ...full, exam: 'constructor', exams: { constructor: e, 'gese-7': full.exams[G7], 'ielts-ukvi': e } } as unknown as State;
    expect(JSON.stringify(parseState(JSON.parse(JSON.stringify(s))))).toBe(JSON.stringify(s)); expect(prepOf(newState(), 'constructor').practices).toEqual([]); expect(allPractices(s)).toHaveLength(5);
  });
  it('puts exams in order, and leaves out those with nothing in them', () => {
    const none = { practices: [], topic: { title: '', points: [], at: 0 }, examDate: null, dateAt: 0 }, s = { ...full, exams: { zz: { ...none, dateAt: 1 }, b: none, 'gese-7': full.exams[G7], aa: { ...none, topic: { ...none.topic, at: 1 } } } };
    expect(Object.keys(parseState(s).exams)).toEqual(['aa', 'gese-7', 'zz']); // a date or a topic that was taken away still counts
  });
  it('takes the longest score and text, and leaves both out when there is none', () => {
    for (const more of [{ score: [200, 200] }, { score: [0, 1], words: 0 }, { words: 20000 }] as Partial<Practice>[]) { const s = withs(base(1), practice('a', 5, more)); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); }
    expect(Object.keys(of(parseState(full)).practices[0]!)).toEqual(['id', 'at', 'phase', 'about', 'secs', 'turns', 'ticked', 'missed', 'markedAt']);
  });
  it.each([['of the check', (t: any) => { t.new = 1; }], ['of one sound', (t: any) => { t.lists[0].new = 1; }], ['of one try', (t: any) => { t.lists[0].tries[0].new = 1; }], ['of a list for other limits', (t: any) => { t.lists[0].set = 99; t.lists[0].new = 1; }]])('refuses an unknown field %s as newer, and drops one up to version 4', (_, change) => {
    const s = JSON.parse(JSON.stringify(parseState(JSON.parse(GOLDEN[4]!)))); expect(s.tries.lists).toHaveLength(1); change(s.tries); expect(() => parseState(s)).toThrow(NewerVersionError);
    const old = JSON.parse(GOLDEN[4]!); change(old.tries); expect(() => parseState(old)).not.toThrow();
  });
  it('knows real dates', () => { expect(isDate('2028-02-29')).toBe(true); for (const d of ['2027-02-29', '2027-2-1', '', 'x']) expect(isDate(d)).toBe(false); });
});

describe('what older versions saved', () => {
  const p = (id: string, at: number, phase: string, about: string[], ticked: string[] = [], missed: string[] = [], markedAt = 0) => ({ id, at, phase, about, secs: 61.5, turns: 3, ticked, missed, markedAt });
  const now = (v: number) => parseState(JSON.parse(GOLDEN[v]!));
  it.each([1, 2, 3, 4])('version %i becomes the current one, with everything under Grade 7', v => {
    const s = now(v); expect(s).toMatchObject({ v: 5, createdAt: 1800000001000, resetAt: 0, exam: 'gese-7', examAt: 0, settings: { palette: 'a', theme: 'dark', text: 'large', opening: 'short' } }); expect(Object.keys(s)).toEqual(Object.keys(newState())); expect(Object.keys(s.settings)).not.toContain('examDate');
    expect(s.exams).toEqual({ 'gese-7': {
      practices: [p('p-1', 1800000002000, 'topic', [], ['6fa249c3'], ['80908445'], 1800000005000), p('p-2', 1800000003000, 'interactive', ['task-1']), p('p-3', 1800000004000, 'conversation', ['education', 'memories'])],
      topic: { title: 'Bees', points: ['hives', 'honey “2”'], at: 1800000006000 }, examDate: '2027-05-01', dateAt: 1800000007000,
    } });
    expect(s.general.map(m => m.id)).toEqual(v > 1 ? ['say/Thursday', 'hear/ship-sheep'] : []); expect(s.tries.lists.flatMap(l => l.tries)).toHaveLength(v > 3 ? 1 : 0);
    expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(openFile(`{"app":"speakeasy-progress","format":1,"state":${GOLDEN[v]}}`, 1.9e12)).toEqual(s);
  });
  it('gives the same whether two copies meet before or after they are changed over', () => {
    const at = (x: State4, id: string) => add4(x, { ...p(id, 5, 'topic', []), phase: 'topic' }), old = parse4(JSON.parse(GOLDEN[4]!)), a = at(old, 'a'), b = date4(at(old, 'b'), { examDate: '2027-09-09' });
    for (const [x, y] of [[a, b], [b, a], [a, erase4(b)], [erase4(b), a]] as const) expect(shared(mergeStates(parseState(x), parseState(y)))).toEqual(shared(parseState(merge4(x, y))));
  });
  it('drops what it did not know, a score included, and does not take over a damaged one', () => {
    const s = JSON.parse(GOLDEN[4]!); s.extra = 1; s.topic.extra = 1; s.practices[0].score = [1, 2]; s.practices[0].words = 'x'; s.exams = { evil: 1 }; s.exam = 'evil'; expect(parseState(s)).toEqual(now(4));
    for (const spoil of [(x: any) => { x.practices[0].phase = '<b>'; }, (x: any) => { x.topic = null; }, (x: any) => { x.settings.examDate = 'soon'; }, (x: any) => { x.prefsAt = -1; }, (x: any) => { x.settings = null; }]) { const x = JSON.parse(GOLDEN[4]!); spoil(x); expect(() => parseState(x)).toThrow(StateError); }
  });
  it('a device where nothing was done does not decide the exam for others, not even with a date left behind by a deletion', () => {
    const empty = parseState(new4(5)); expect(empty.exams).toEqual({}); expect(empty.exam).toBe(null); expect(parseState(erase4({ ...parse4(JSON.parse(GOLDEN[4]!)), prefsAt: 7 })).exams).toEqual({});
    const old = erase4(parse4(JSON.parse(GOLDEN[4]!))); expect(parseState({ ...old, prefsAt: old.resetAt + 1 })).toMatchObject({ exams: {}, exam: null }); // the clock could go on by a moment between the two
    const chosen = { ...newState(1), exam: 'ielts-life-b1', examAt: 9 }; for (const m of [mergeStates(empty, chosen), mergeStates(chosen, empty), mergeStates(now(4), chosen), mergeStates(chosen, now(4))]) expect(m.exam).toBe('ielts-life-b1');
    for (const m of [mergeStates(newState(), now(4)), mergeStates(now(4), newState())]) expect(m.exam).toBe('gese-7');
    expect(parseState({ ...new4(5), prefsAt: 7 }).exams[G7]).toMatchObject({ examDate: null, dateAt: 7 }); // a date that somebody took away
  });
  it('a date from before a deletion that somebody agreed to does not come back, and one that is still in use stays', () => {
    const old = date4(parse4(JSON.parse(GOLDEN[4]!)), { examDate: '2027-09-09' }), gone = merge4(old, { ...new4(5), resetAt: old.prefsAt + 1000 }); expect(gone).toMatchObject({ settings: { examDate: '2027-09-09' }, practices: [], general: [] });
    expect(parseState(gone)).toMatchObject({ exams: {}, exam: null }); expect(mergeStates(parseState(gone), { ...newState(), resetAt: gone.resetAt }).exams).toEqual({});
    for (const s of [add4(gone, { ...practice('new', gone.resetAt + 5), phase: 'topic' }), { ...gone, general: old.general }, { ...gone, prefsAt: gone.resetAt }, { ...gone, prefsAt: gone.resetAt + 1 }]) expect(of(parseState(s)).examDate).toBe('2027-09-09');
  });
});

describe('a deletion', () => {
  const at = (s: State, dateAt: number) => put(s, { dateAt }), gone = { ...newState(1), resetAt: 100 };
  it('leaves an exam date that was set after it on another device, and nothing else', () => {
    const s = at(setDate(changeTopic(withs(base(1), practice('a', 200)), 'Bees', ['wax']), '2027-05-01'), 101), only = { [G7]: { practices: [], topic: { title: '', points: [], at: 0 }, examDate: '2027-05-01', dateAt: 101 } };
    for (const m of [mergeStates(s, gone), mergeStates(gone, s)]) { expect(m.exams).toEqual(only); expect(m.resetAt).toBe(100); expect(isBlank(m)).toBe(true); }
    for (const t of [99, 100]) expect(mergeStates(at(s, t), gone).exams).toEqual({});
    expect(mergeStates(put(s, { examDate: null, dateAt: 101 }), gone).exams[G7]).toMatchObject({ examDate: null, dateAt: 101 }); // one that was taken away after it
  });
  it('comes after every date that is here, also one from a clock that is a little fast, but not one that is far ahead', () => {
    const soon = Date.now() + 60e3, s = put(setDate(withs(base(1), practice('a', 5)), '2027-05-01'), { dateAt: soon });
    for (const g of [erase(s), replaceWith(s, newState())]) { expect(g.resetAt).toBe(soon + 1); expect(of(mergeStates(g, s))).toMatchObject({ examDate: null, practices: [] }); } expect(erase(put(s, { dateAt: Date.now() + 3600e3 })).resetAt).toBeLessThan(Date.now() + 1000);
  });
  it('gives the same in any order, with dates around several deletions', () => {
    const all = [0, 100, 200].flatMap(resetAt => [50, 100, 150, 201].map((t, i) => ({ ...at(setDate(newState(1), `2027-0${i + 1}-01`), t), resetAt })));
    for (const a of all) for (const b of all) { expect(shared(mergeStates(a, b))).toEqual(shared(mergeStates(b, a))); for (const c of all) expect(shared(mergeStates(mergeStates(a, b), c))).toEqual(shared(mergeStates(a, mergeStates(b, c)))); }
  });
  it('takes the choice of an exam away once, and never one that is made later, whatever the clocks say', () => {
    const chosen = { ...newState(1), exam: 'gese-5', examAt: Date.now() + 5000 }, a = erase(chosen); expect(a.exam).toBe(null); expect(a.examAt).toBeGreaterThan(chosen.examAt); let b = mergeStates(chosen, a); expect(b.exam).toBe(null); // the other device had a fast clock
    b = { ...b, exam: 'gese-7', examAt: Math.max(Date.now(), b.examAt + 1) }; for (let i = 0; i < 3; i++) for (const m of [mergeStates(a, b), mergeStates(b, a), mergeStates(mergeStates(a, b), chosen)]) expect(m.exam).toBe('gese-7');
  });
});

describe('merging', () => {
  const a = changeTopic(withs(base(100), practice('one', 1), practice('two', 2)), 'Bees', ['hives']);
  const b = setDate(withs(base(50), practice('two', 2, { ticked: ['0000000a'], markedAt: 7 }), practice('three', 3)), '2027-06-01');
  const c = changeTopic(withs(base(70), practice('four', 4)), 'Boats', []);
  it('gives the same result in any order and however often, and never adds up', () => {
    const ab = mergeStates(a, b);
    expect(shared(mergeStates(b, a))).toEqual(shared(ab));
    expect(mergeStates(ab, b)).toEqual(ab); expect(mergeStates(ab, ab)).toEqual(ab);
    expect(shared(mergeStates(mergeStates(a, b), c))).toEqual(shared(mergeStates(a, mergeStates(b, c))));
    expect(of(ab).practices.map(p => p.id)).toEqual(['one', 'two', 'three']); expect(spoken(of(ab).practices)).toBe(180);
    expect(of(ab).practices[1]!.markedAt).toBe(7); expect(of(ab).examDate).toBe('2027-06-01'); expect(of(ab).topic.title).toBe('Bees');
  });
  it('keeps the look of this device', () => { expect(mergeStates(changeSettings(a, { theme: 'dark' }), changeSettings(b, { theme: 'light' })).settings.theme).toBe('dark'); });
  it('lets a deletion win over older copies, but not over what came after it', () => {
    const gone = erase(a);
    expect(isBlank(gone)).toBe(true); expect(gone.settings).toEqual(newState().settings);
    for (const m of [mergeStates(gone, a), mergeStates(a, gone)]) { expect(isBlank(m)).toBe(true); expect(of(m).examDate).toBe(null); }
    expect(of(mergeStates(a, withs(gone, practice('new', 9)))).practices.map(p => p.id)).toEqual(['new']);
    expect(erase(gone).resetAt).toBeGreaterThan(gone.resetAt);
  });
  it('drops the oldest when full', () => { const many = Array.from({ length: MAX_PRACTICES }, (_, i) => practice(`p${i}`, i + 1)); expect(of(addPractice(put(newState(), { practices: many }), practice('late', 1e6))).practices.at(0)!.id).toBe('p1'); });
  it('loads a file by joining or replacing, and leaves its marks out', () => {
    const file = { ...withs(base(1), practice('filed', 8)), resetAt: 5e12 };
    expect(of(combineWith(a, file)).practices.map(p => p.id)).toEqual(['one', 'two', 'filed']); expect(combineWith(a, file).resetAt).toBe(a.resetAt);
    const r = replaceWith(a, file); expect(of(r).practices.map(p => p.id)).toEqual(['filed']); expect(r.resetAt).toBeLessThan(5e12); expect(isBlank(mergeStates(r, a))).toBe(false); expect(of(mergeStates(r, a)).practices.map(p => p.id)).toEqual(['filed']);
  });
});

describe('several exams', { timeout: 60e3 }, () => {
  const B = 'ielts-life-b1', C = 'constructor', orders = <T>(xs: T[]): T[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map(o => [x, ...o])));
  it('keeps topic, date and practices apart', () => {
    let s = changeDate(changeFor(changeTopic(newState(), 'Bees', []), B, 'Boats', []), C, '2028-01-01'); s = addFor(s, B, practice('same', 5)); s = addFor(s, C, practice('same', 6));
    expect(Object.fromEntries(Object.entries(s.exams).map(([id, e]) => [id, [e.topic.title, e.examDate, e.practices.map(p => p.at)]]))).toEqual({ [C]: ['', '2028-01-01', [6]], [G7]: ['Bees', null, []], [B]: ['Boats', null, [5]] });
    s = markFor(s, B, 'same', ['0000000a'], []); expect(prepOf(s, B).practices[0]!.ticked).toHaveLength(1); expect(prepOf(s, C).practices[0]!.ticked).toHaveLength(0); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(s.exam).toBe(null); // practising chooses nothing
  });
  it('drops the oldest of 2001 practices over three exams, in every order of merging', () => {
    const parts = [G7, B, C].map((id, i) => put(newState(1), { practices: Array.from({ length: 667 }, (_, n) => practice(`p${n}`, 1 + n * 3 + i)) }, id)); expect(parts.reduce((n, s) => n + allPractices(s).length, 0)).toBe(2001);
    for (const [a, b, c] of orders(parts) as [State, State, State][]) for (const m of [mergeStates(mergeStates(a, b), c), mergeStates(a, mergeStates(b, c))]) { expect(allPractices(m)).toHaveLength(MAX_PRACTICES); expect(prepOf(m, G7).practices).toHaveLength(666); expect(Math.min(...allPractices(m).map(p => p.at))).toBe(2); expect(parseState(m)).toEqual(m); }
    const tie = [G7, B, C].map(id => put(newState(1), { practices: Array.from({ length: 667 }, (_, n) => practice(`p${n}`, 5)) }, id)); // all at the same time: by exam, then by id
    for (const [a, b, c] of orders(tie) as [State, State, State][]) { const m = mergeStates(mergeStates(a, b), c); expect(allPractices(m)).toHaveLength(MAX_PRACTICES); expect(prepOf(m, C).practices.map(p => p.id)).not.toContain('p0'); expect(prepOf(m, C).practices).toHaveLength(666); }
  });
  it('still gives the same when a wrong clock was set right in one copy and the list is full', () => {
    const many = put(newState(1), { practices: Array.from({ length: MAX_PRACTICES }, (_, i) => practice(`m${i}`, 100 + i)) }), wrong = put(newState(1), { practices: [practice('x', 5000)] }, B), right = put(newState(1), { practices: [practice('x', 50, { markedAt: 9 })] }, B), more = put(newState(1), { practices: Array.from({ length: 5 }, (_, i) => practice(`n${i}`, 6000 + i)) }, C);
    const results = orders([many, wrong, right, more]).flatMap(([a, b, c, d]) => [mergeStates(mergeStates(mergeStates(a!, b!), c!), d!), mergeStates(mergeStates(a!, b!), mergeStates(c!, d!))]).map(s => JSON.stringify(shared(s))); expect(new Set(results).size).toBe(1);
  });
  it('decides by a fixed rule when two versions of a practice differ in the score or the words alone', () => {
    const all = [{}, { score: [3, 5] }, { score: [3, 6] }, { score: [4, 5] }, { words: 0 }, { words: 90 }, { score: [3, 5], words: 90 }].map(m => put(newState(1), { practices: [practice('a', 5, m as Partial<Practice>)] })), best = all.reduce(mergeStates);
    for (const a of all) for (const b of all) { const ab = mergeStates(a, b); expect(shared(mergeStates(b, a))).toEqual(shared(ab)); expect(shared(mergeStates(ab, a))).toEqual(shared(ab)); for (const c of all) expect(shared(mergeStates(ab, c))).toEqual(shared(mergeStates(a, mergeStates(b, c)))); }
    expect(of(best).practices).toEqual([practice('a', 5, { score: [4, 5] })]); expect(of(mergeStates(best, put(newState(1), { practices: [practice('a', 5, { score: [1, 9], markedAt: 6 })] }))).practices[0]!.score).toEqual([1, 9]); // whole, never a mixture
  });
  it('refuses what is too much together, although each side is sound, and changes nothing', () => {
    const side = (x: string, n: number) => ({ ...newState(1), exams: Object.fromEntries(Array.from({ length: n }, (_, i) => [`${x}${String(i).padStart(2, '0')}`, { practices: [], topic: { title: 'T', points: [], at: 1 }, examDate: null, dateAt: 0 }])) }), a = parseState(side('a', 33)), b = parseState(side('b', 32));
    expect(Object.keys(mergeStates(a, b).exams)).toHaveLength(65); expect(() => parseState(mergeStates(a, b))).toThrow(StateError); for (const f of [combineWith]) { expect(() => f(a, b)).toThrow(StateError); expect(() => f(b, a)).toThrow(StateError); } expect(Object.keys(combineWith(a, parseState(side('b', 31))).exams)).toHaveLength(64);
    const fat = (x: string) => put(newState(1), { practices: Array.from({ length: 700 }, (_, i) => practice(`${x}${i}`, i + 1, { about: Array.from({ length: 30 }, (_, n) => `${'long'.repeat(14)}${n}`) })) }), c = parseState(fat('c')), d = parseState(fat('d'));
    for (const s of [c, d]) expect(JSON.stringify(s).length).toBeLessThan(MAX_FILE); expect(() => parseState(mergeStates(c, d))).not.toThrow(); expect(() => combineWith(c, d)).toThrow('more than this app can keep');
    const disk: Record<string, string> = {}, store = new Store(() => ({ getItem: (k: string) => disk[k] ?? null, setItem: (k: string, v: string) => { disk[k] = v; }, removeItem: (k: string) => { delete disk[k]; } }) as unknown as Storage); store.update(() => c); const was = { ...disk }, state = store.state;
    expect(() => store.update(s => combineWith(s, d))).toThrow(StateError); expect(disk).toEqual(was); expect(store.state).toEqual(state);
  });
  it('fits into a file when it is full, for two exams with everything ticked', () => {
    const exam = fixture(), used = [['topic', []], ['interactive', ['task-1']], ['conversation', exam.conversation.areas.map(a => a.id).slice(0, 2)]] as const, list = (n: number): Practice[] => Array.from({ length: n }, (_, i) => { const [phase, about] = used[i % 3]!; return { ...practice(crypto.randomUUID(), 1.8e12 + i, { phase, about: [...about], secs: 1234.5, turns: 123, ticked: Array.from({ length: 12 }, (_, k) => keyOf(phase, `item ${k}`)), missed: [], markedAt: 1.8e12 + i }), score: [180, 200], words: 20000 }; });
    const topic = { title: 'x'.repeat(100), points: Array.from({ length: 10 }, () => 'é'.repeat(200)), at: 1.8e12 }, general = Array.from({ length: MAX_GENERAL }, (_, i) => ({ id: `phrase/${'w'.repeat(20)}-${i}`, at: 1.8e12 + i, times: 100, missed: 50, step: 3, due: 1.8e12 + i + 1000 }));
    const full = parseState({ ...put(put(newState(), { practices: list(1000), topic, examDate: '2027-05-01', dateAt: 1.8e12 }), { practices: list(1000), topic, examDate: '2027-06-01', dateAt: 1.8e12 }, B), general, exam: B, examAt: 1.8e12 }); expect(fits(full)).toBe(true); expect(openFile(exportState(full), 1.9e12)).toEqual(full);
  });
  it('“Delete everything” takes every exam and the choice, and an older copy brings none of it back', () => {
    const s = { ...changeDate(addFor(changeFor(newState(), B, 'Boats', []), C, practice('a', 5)), B, '2028-01-01'), exam: B, examAt: 9 }, gone = erase(s); expect(gone).toMatchObject({ exam: null, exams: {} }); expect(gone.examAt).toBeGreaterThan(9);
    for (const m of [mergeStates(s, gone), mergeStates(gone, s)]) { expect(isBlank(m)).toBe(true); expect(m).toMatchObject({ exam: null, exams: {} }); }
  });
  it('a file in place of everything wins for every exam, also over the copy it replaced', () => {
    const here = { ...changeDate(changeFor(newState(), C, 'Mine', []), C, '2028-01-01'), exam: C, examAt: 9 }, file = { ...addFor(changeFor(newState(), B, 'Boats', []), B, practice('a', 5)), exam: B, examAt: 3 }, r = replaceWith(here, file);
    for (const m of [r, mergeStates(r, here), mergeStates(here, r)]) { expect(m.exam).toBe(B); expect(prepOf(m, B).topic.title).toBe('Boats'); expect(prepOf(m, C)).toMatchObject({ topic: { title: '' }, examDate: null }); }
    expect(replaceWith(here, { ...file, exam: null }).exam).toBe(C);
  });
});

describe('the store', () => {
  class Disk { [k: string]: any; getItem(k: string) { return Object.hasOwn(this, k) ? this[k] : null; } setItem(k: string, v: string) { if (full) throw new DOMException('x', 'QuotaExceededError'); this[k] = v; } removeItem(k: string) { delete this[k]; } }
  let full = false;
  const disk = () => new Disk() as unknown as Storage;
  it('saves at once, and adds to what another tab wrote', () => {
    const d = disk(), one = new Store(() => d), two = new Store(() => d);
    one.update(s => addPractice(s, practice('one', 1))); two.update(s => addPractice(s, practice('two', 2)));
    expect(of(parseState(JSON.parse(d.getItem(KEY)!))).practices.map(p => p.id)).toEqual(['one', 'two']);
    one.external(); expect(of(one.state).practices).toHaveLength(2);
  });
  it('sets aside what it cannot read, and never writes over a newer version', () => {
    const d = disk(); d.setItem(KEY, '{broken'); const s = new Store(() => d);
    expect(s.rescued).toBe(true); s.update(x => x); expect(d.getItem(RESCUE_KEY)).toBe('{broken'); expect(new Store(() => d).rescued).toBe(false);
    const newer = JSON.stringify({ v: 99 }); d.setItem(KEY, newer); const t = new Store(() => d); t.update(x => addPractice(x, practice('x', 1))); expect([t.status, d.getItem(KEY)]).toEqual(['newer', newer]);
  });
  it('does not make a change that could not be read back', () => { const s = new Store(disk); s.update(x => addPractice(x, practice('Bad id', 1))); expect(s.refused).toBe(true); expect(of(s.state).practices).toEqual([]); });
  it('says when there is no room or no storage, and catches up later', () => {
    const d = disk(), s = new Store(() => d); full = true; s.update(x => addPractice(x, practice('one', 1))); expect(s.status).toBe('full'); expect(of(s.state).practices).toHaveLength(1);
    full = false; new Store(() => d).update(x => addPractice(x, practice('two', 2))); s.update(x => x); expect(s.status).toBe('ok'); expect(of(s.state).practices).toHaveLength(2);
    const none = new Store(() => { throw new Error('blocked'); }); none.update(x => addPractice(x, practice('one', 1))); expect([none.status, of(none.state).practices.length]).toEqual(['unavailable', 1]);
  });
  it('deletes everything of this app and the trial, and nothing else', () => {
    expect(TRIAL_PREFIX).toBe(REAL_TRIAL_PREFIX); expect(MODEL_CACHE.startsWith(TRIAL_PREFIX)).toBe(true);
    const d = disk(); for (const k of ['speakeasy-trial:results', 'speakeasy:install', RESCUE_KEY, 'life-in-the-uk:state', 'speakeasyother']) d.setItem(k, 'x');
    const s = new Store(() => d), other = new Store(() => d); s.update(x => changeTopic(x, 'Bees', ['private']));
    other.external(); s.wipe();
    expect(Object.keys(d).sort()).toEqual(['life-in-the-uk:state', 'speakeasy:state', 'speakeasyother']); expect(d.getItem(KEY)).not.toMatch(/Bees|private/);
    other.update(x => changeSettings(x, { theme: 'dark' })); expect(isBlank(other.state)).toBe(true); expect(d.getItem(KEY)).not.toMatch(/Bees/); // an open tab does not bring it back
    d.setItem(KEY, '{"v":99}'); const n = new Store(() => d); n.wipe(); expect(n.status).toBe('ok'); expect(isBlank(parseState(JSON.parse(d.getItem(KEY)!)))).toBe(true);
  });
});

describe('what the home and progress pages say', () => {
  const exam = fixture(), [first, second] = exam.topic.checklist as [string, string], key = (i: string) => keyOf('topic', i);
  it('starts with a topic, then the part that has waited longest', () => {
    const s = newState(); expect(nextStep(s, exam)).toBe('prepare');
    const t = changeTopic(s, 'Bees', []); expect(nextStep(t, exam)).toBe('topic');
    const u = withs(t, practice('a', 5)); expect(nextStep(u, exam)).toBe('interactive');
    expect(nextStep(withs(u, practice('b', 6, { phase: 'interactive' })), exam)).toBe('conversation');
    expect(nextStep(withs(u, practice('b', 6, { phase: 'interactive' }), practice('c', 7, { phase: 'conversation' })), exam)).toBe('topic');
  });
  it('lists checklist items missed at least twice, worst first', () => {
    let s = withs(newState(), practice('a', 1), practice('b', 2), practice('c', 3));
    s = mark(mark(s, 'a', [], [key(first), key(second)]), 'b', [], [key(first), key(second)]); s = mark(s, 'c', [key(second)], [key(first)]);
    expect(oftenMissed(s, exam)).toEqual([{ phase: 'topic', item: first, missed: 3, of: 3 }, { phase: 'topic', item: second, missed: 2, of: 3 }]);
    expect(keyOf('topic', first)).not.toBe(keyOf('interactive', first)); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('counts days by the calendar', () => { const now = new Date(2027, 2, 1, 23, 59).getTime(); expect(dayKey(now)).toBe('2027-03-01'); expect(daysUntil('2027-03-02', now)).toBe(1); expect(daysUntil('2027-02-28', now)).toBe(-1); });
});
