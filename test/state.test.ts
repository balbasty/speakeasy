import { describe, expect, it } from 'vitest';
import { PREFIX as REAL_TRIAL_PREFIX, MODEL_CACHE } from '../src/config.ts';
import { exportState, openFile } from '../src/app/lib/backup.ts';
import { nextStep, oftenMissed, spoken } from '../src/app/lib/next.ts';
import {
  MAX_PRACTICES, NewerVersionError, StateError, addPractice, changeSettings, changeTopic, combineWith, dayKey, daysUntil, erase, isBlank, isDate, joinPractices, keyOf, mark, mergeStates, newState, parseState, replaceWith,
  type Practice, type State,
} from '../src/app/lib/state.ts';
import { KEY, RESCUE_KEY, Store, TRIAL_PREFIX } from '../src/app/lib/store.ts';
import { fixture } from './fixture/content.ts';

const practice = (id: string, at: number, more: Partial<Practice> = {}): Practice => ({ id, at, phase: 'topic', about: [], secs: 60, turns: 2, ticked: [], missed: [], markedAt: 0, ...more });
const withs = (s: State, ...ps: Practice[]) => ps.reduce(addPractice, s);
const base = (at: number) => newState(at);
const shared = ({ practices, topic, resetAt, prefsAt, settings, createdAt, updatedAt }: State) => ({ practices, topic, resetAt, prefsAt, examDate: settings.examDate, createdAt, updatedAt });

describe('reading saved data', () => {
  const full = changeSettings(changeTopic(withs(base(1), practice('a', 5, { about: ['task-1', 'education'], ticked: ['0011aabb'], missed: ['ffffffff'], markedAt: 9 })), 'Bees', ['hives', '']), { examDate: '2027-05-01', theme: 'dark' });
  it('gives back what was saved, and drops unknown fields', () => {
    expect(parseState(JSON.parse(JSON.stringify({ ...full, extra: 1 })))).toEqual(full);
    expect(openFile(exportState(full))).toEqual(full);
  });
  const broken: [string, (s: any) => void][] = [
    ['version', s => { s.v = 0; }], ['practices', s => { s.practices = {}; }], ['phase', s => { s.practices[0].phase = 'mock'; }], ['time', s => { s.practices[0].secs = -1; }], ['not a number', s => { s.practices[0].secs = '60'; }],
    ['key', s => { s.practices[0].ticked = ['<img>']; }], ['ticked and missed', s => { s.practices[0].missed = ['0011aabb']; }], ['id', s => { s.practices[0].id = '__proto__'; }], ['twice', s => { s.practices.push(s.practices[0]); }],
    ['about', s => { s.practices[0].about = ['../x']; }], ['topic', s => { s.topic.title = 'x'.repeat(101); }], ['points', s => { s.topic.points = Array(11).fill(''); }], ['date', s => { s.settings.examDate = '2027-02-31'; }], ['theme', s => { s.settings.theme = 'x'; }], ['mark', s => { s.resetAt = 9e15; }],
    ['too many', s => { s.practices = Array.from({ length: MAX_PRACTICES + 1 }, (_, i) => practice(`p${i}`, i)); }],
  ];
  it.each(broken)('refuses a wrong %s', (_, change) => { const s = structuredClone(full); change(s); expect(() => parseState(s)).toThrow(StateError); });
  it('refuses other files, and says when one is newer', () => {
    for (const t of ['', '[]', 'null', '{"app":"other"}', '{"app":"speakeasy-progress","format":1}']) expect(() => openFile(t)).toThrow(StateError);
    expect(() => openFile(' '.repeat(3e6))).toThrow('too large');
    expect(() => parseState({ ...full, v: 5 })).toThrow(NewerVersionError);
    expect(() => openFile('{"app":"speakeasy-progress","format":2}')).toThrow(NewerVersionError);
  });
  it('knows real dates', () => { expect(isDate('2028-02-29')).toBe(true); for (const d of ['2027-02-29', '2027-2-1', '', 'x']) expect(isDate(d)).toBe(false); });
});

describe('merging', () => {
  const a = changeTopic(withs(base(100), practice('one', 1), practice('two', 2)), 'Bees', ['hives']);
  const b = changeSettings(withs(base(50), practice('two', 2, { ticked: ['0000000a'], markedAt: 7 }), practice('three', 3)), { examDate: '2027-06-01' });
  const c = changeTopic(withs(base(70), practice('four', 4)), 'Boats', []);
  it('gives the same result in any order and however often, and never adds up', () => {
    const ab = mergeStates(a, b);
    expect(shared(mergeStates(b, a))).toEqual(shared(ab));
    expect(mergeStates(ab, b)).toEqual(ab); expect(mergeStates(ab, ab)).toEqual(ab);
    expect(shared(mergeStates(mergeStates(a, b), c))).toEqual(shared(mergeStates(a, mergeStates(b, c))));
    expect(ab.practices.map(p => p.id)).toEqual(['one', 'two', 'three']); expect(spoken(ab.practices)).toBe(180);
    expect(ab.practices[1]!.markedAt).toBe(7); expect(ab.settings.examDate).toBe('2027-06-01'); expect(ab.topic.title).toBe('Bees');
  });
  it('keeps the look of this device', () => { expect(mergeStates(changeSettings(a, { theme: 'dark' }), changeSettings(b, { theme: 'light' })).settings.theme).toBe('dark'); });
  it('lets a deletion win over older copies, but not over what came after it', () => {
    const gone = erase(a);
    expect(isBlank(gone)).toBe(true); expect(gone.settings).toEqual(newState().settings);
    for (const m of [mergeStates(gone, a), mergeStates(a, gone)]) { expect(isBlank(m)).toBe(true); expect(m.settings.examDate).toBe(null); }
    expect(mergeStates(a, withs(gone, practice('new', 9))).practices.map(p => p.id)).toEqual(['new']);
    expect(erase(gone).resetAt).toBeGreaterThan(gone.resetAt);
  });
  it('drops the oldest when full', () => { const many = Array.from({ length: MAX_PRACTICES }, (_, i) => practice(`p${i}`, i + 1)); expect(joinPractices(many, [practice('late', 1e6)]).at(0)!.id).toBe('p1'); });
  it('loads a file by joining or replacing, and leaves its marks out', () => {
    const file = { ...withs(base(1), practice('filed', 8)), resetAt: 5e12 };
    expect(combineWith(a, file).practices.map(p => p.id)).toEqual(['one', 'two', 'filed']); expect(combineWith(a, file).resetAt).toBe(a.resetAt);
    const r = replaceWith(a, file); expect(r.practices.map(p => p.id)).toEqual(['filed']); expect(r.resetAt).toBeLessThan(5e12); expect(isBlank(mergeStates(r, a))).toBe(false); expect(mergeStates(r, a).practices.map(p => p.id)).toEqual(['filed']);
  });
});

describe('the store', () => {
  class Disk { [k: string]: any; getItem(k: string) { return Object.hasOwn(this, k) ? this[k] : null; } setItem(k: string, v: string) { if (full) throw new DOMException('x', 'QuotaExceededError'); this[k] = v; } removeItem(k: string) { delete this[k]; } }
  let full = false;
  const disk = () => new Disk() as unknown as Storage;
  it('saves at once, and adds to what another tab wrote', () => {
    const d = disk(), one = new Store(() => d), two = new Store(() => d);
    one.update(s => addPractice(s, practice('one', 1))); two.update(s => addPractice(s, practice('two', 2)));
    expect(parseState(JSON.parse(d.getItem(KEY)!)).practices.map(p => p.id)).toEqual(['one', 'two']);
    one.external(); expect(one.state.practices).toHaveLength(2);
  });
  it('sets aside what it cannot read, and never writes over a newer version', () => {
    const d = disk(); d.setItem(KEY, '{broken'); const s = new Store(() => d);
    expect(s.rescued).toBe(true); s.update(x => x); expect(d.getItem(RESCUE_KEY)).toBe('{broken'); expect(new Store(() => d).rescued).toBe(false);
    const newer = JSON.stringify({ v: 99 }); d.setItem(KEY, newer); const t = new Store(() => d); t.update(x => addPractice(x, practice('x', 1))); expect([t.status, d.getItem(KEY)]).toEqual(['newer', newer]);
  });
  it('does not make a change that could not be read back', () => { const s = new Store(disk); s.update(x => addPractice(x, practice('Bad id', 1))); expect(s.refused).toBe(true); expect(s.state.practices).toEqual([]); });
  it('says when there is no room or no storage, and catches up later', () => {
    const d = disk(), s = new Store(() => d); full = true; s.update(x => addPractice(x, practice('one', 1))); expect(s.status).toBe('full'); expect(s.state.practices).toHaveLength(1);
    full = false; new Store(() => d).update(x => addPractice(x, practice('two', 2))); s.update(x => x); expect(s.status).toBe('ok'); expect(s.state.practices).toHaveLength(2);
    const none = new Store(() => { throw new Error('blocked'); }); none.update(x => addPractice(x, practice('one', 1))); expect([none.status, none.state.practices.length]).toEqual(['unavailable', 1]);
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
