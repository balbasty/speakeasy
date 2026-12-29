import { describe, expect, it } from 'vitest';
import { KINDS, LONGEST_WAIT, STEPS, isDue, type Memory } from '../src/app/general/schedule.ts';
import { exportState, openFile } from '../src/app/lib/backup.ts';
import { MOST_TRIES, addTries, joinTries, noTries, type Tried, type Tries } from '../src/app/lib/tries.ts';
import { MAX_GENERAL, MAX_PRACTICES, addResult, allPractices, combineWith, erase, isBlank, mergeStates, newState, parseState, replaceWith, type Practice, type Prep, type State } from '../src/app/lib/state.ts';
import { G7, addPractice, of, put } from './fixture/states.ts';

const DAY = 86400e3, NOW = Date.UTC(2027, 2, 10, 12), END = Date.UTC(2100, 0, 1);
/** Chance that is the same every time. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const upTo = (r: () => number, n: number) => Math.floor(r() * (n + 1)), one = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
/** Few ids and few times, so that copies often meet with equal times and different contents. */
const practice = (r: () => number, id: string, most = 3): Practice => ({ id, at: upTo(r, most), phase: one(r, ['topic', 'interactive', 'constructor']), about: r() < 0.5 ? [] : ['a'], secs: upTo(r, 2), turns: upTo(r, 1), ticked: r() < 0.5 ? [] : ['0000000a'], missed: [], markedAt: upTo(r, 1), ...(r() < 0.3 && { score: one(r, [[0, 1], [1, 2], [2, 2]] as const) as [number, number] }), ...(r() < 0.3 && { words: upTo(r, 2) }) });
const memory = (r: () => number, id: string, most = 3): Memory => { const step = upTo(r, STEPS.length), times = 1 + upTo(r, 2); return { id, at: upTo(r, most), times, missed: upTo(r, times), step, due: step ? 1 + upTo(r, 3) : 0 }; };
const some = <T>(r: () => number, ids: string[], make: (r: () => number, id: string) => T): T[] => ids.filter(() => r() < 0.6).sort(() => r() - 0.5).map(id => make(r, id));
const attempt = (r: () => number, words: string[], most = 3): Tried => ({ word: one(r, words), at: upTo(r, most), margin: one(r, [-1.5, 0, 2]), clear: r() < 0.7 });
const heard = (r: () => number, most = 3, size = 4): Tries => joinTries({ forgotAt: upTo(r, 1), lists: [['long-ee', ['green', 'people']], ['h-start', ['house', 'help']]].filter(() => r() < 0.7).map(([id, words]) => ({ id: id as string, set: 1, tries: Array.from({ length: upTo(r, size) }, () => attempt(r, words as string[], most)) })) }, noTries());
/** Exams of three kinds: the one of today, one that this app does not know, and one whose name every object has. */
const EXAMS = [G7, 'tomorrows-exam', 'constructor'];
const prep = (r: () => number): Prep => ({ practices: some(r, ['a', 'b', 'c', 'd'], practice), topic: { title: one(r, ['', 'Bees', 'Boats']), points: r() < 0.5 ? [] : ['hives'], at: upTo(r, 1) }, examDate: one(r, [null, '2027-05-01', '2027-06-01']), dateAt: upTo(r, 1) });
const random = (r: () => number): State => parseState({
  ...newState(upTo(r, 3)), updatedAt: upTo(r, 3), resetAt: upTo(r, 1), exam: one(r, [null, ...EXAMS]), examAt: upTo(r, 1), exams: Object.fromEntries(EXAMS.filter(() => r() < 0.6).map(id => [id, prep(r)])), general: some(r, KINDS.map(k => `${k}/x`), memory), tries: heard(r),
});
/** Everything but the look and the backup date, which stay with each device. */
const shared = ({ settings: _, backupAt: __, ...s }: State) => s;

describe('merging any copies', { timeout: 60e3 }, () => { // a few seconds, and more on a busy machine
  it('gives the same in any order, in any groups and however often, also when the times are equal', () => {
    for (let seed = 1; seed <= 3000; seed++) {
      const r = dice(seed * 7919), [a, b, c] = [random(r), random(r), random(r)], ab = mergeStates(a, b), all = shared(mergeStates(ab, c));
      expect(shared(mergeStates(b, a)), `${seed}, order`).toEqual(shared(ab)); expect(shared(mergeStates(a, mergeStates(b, c))), `${seed}, groups`).toEqual(all); expect(shared(mergeStates(mergeStates(c, a), b)), `${seed}, both`).toEqual(all);
      const aa = mergeStates(a, a); for (const [x, y] of [[aa, a], [ab, a], [ab, b], [ab, ab]] as const) expect(shared(mergeStates(x, y)), `${seed}, again`).toEqual(shared(x));
      expect(parseState(JSON.parse(JSON.stringify(ab)))).toEqual(ab);
    }
  });
  it('does so when the lists are full, too', () => {
    const list = <T>(r: () => number, prefix: string, most: number, make: (r: () => number, id: string, most: number) => T) => Array.from({ length: most * 1.4 }, (_, i) => `${prefix}${i}`).filter(() => r() < 0.6).slice(0, most).map(id => make(r, id, 500));
    for (let seed = 1; seed <= 12; seed++) {
      const r = dice(seed * 104729), full = (): State => ({ ...newState(1), exams: Object.fromEntries(EXAMS.map((id, i) => [id, { ...prep(r), practices: list(r, `p${i}-`, [900, 700, 400][i]!, practice) }])), general: list(r, 'say/w', MAX_GENERAL, memory), tries: heard(r, 500, 60) }), [a, b, c] = [full(), full(), full()], ab = mergeStates(a, b);
      expect(allPractices(ab)).toHaveLength(MAX_PRACTICES); expect(Math.max(0, ...ab.tries.lists.map(l => l.tries.length))).toBeLessThanOrEqual(MOST_TRIES); expect(shared(mergeStates(b, a))).toEqual(shared(ab)); expect(shared(mergeStates(a, mergeStates(b, c)))).toEqual(shared(mergeStates(ab, c))); expect(shared(mergeStates(ab, a))).toEqual(shared(ab));
    }
  });
});

describe('a file with times that have not come yet', () => {
  const late = (at: number): State => parseState({ ...put(newState(at), { dateAt: Math.min(at, END), examDate: '2027-05-01', practices: [{ ...practice(dice(5), 'late'), at, markedAt: at }], topic: { title: 'Late', points: [], at: Math.min(at, END) } }), exam: G7, examAt: Math.min(at, END), general: [{ id: 'say/ship', at: Math.min(at, END), times: 1, missed: 1, step: 4, due: Math.min(at + 21 * DAY, END) }] });
  const open = (s: State) => openFile(exportState(s), NOW), times = (s: State) => [s.createdAt, s.updatedAt, s.examAt, of(s).dateAt, of(s).topic.at, ...of(s).practices.flatMap(p => [p.at, p.markedAt]), ...s.general.map(m => m.at)];
  it('is taken in as if it were from now, whatever they say', () => {
    for (const at of [NOW + 2 * DAY, NOW + 400 * DAY, END, 8.64e15]) for (const s of [open(late(at)), combineWith(newState(1), open(late(at))), replaceWith(newState(1), open(late(at)))]) {
      expect(of(s).practices).toHaveLength(1); expect(s.general).toHaveLength(1); if (s.updatedAt !== 1) expect(of(s).practices[0]!.at).toBe(NOW);
      expect(Math.max(...times({ ...put(s, { topic: { ...of(s).topic, at: 0 }, dateAt: 0 }), examAt: 0 }))).toBeLessThanOrEqual(NOW); expect(s.general[0]!.due).toBeLessThanOrEqual(NOW + LONGEST_WAIT); expect(isDue(s.general[0]!, NOW + LONGEST_WAIT)).toBe(true);
    }
    expect(Math.max(...times(open(late(END))))).toBe(NOW);
  });
  it('still waits as many days as it did', () => { const s = late(NOW + 400 * DAY); expect(open(s).general[0]!.due).toBe(NOW + 21 * DAY); expect(open({ ...s, general: [{ ...s.general[0]!, step: 1, due: 5 }] }).general[0]!.due).toBe(1); });
  it('is left alone when another clock is only a little ahead', () => { const s = late(NOW + 3600e3); expect(open(s)).toEqual(s); const past = late(NOW - 5 * DAY); expect(open(past)).toEqual(past); });
  it('does not win for ever: what is done later here counts', () => {
    const s = combineWith(newState(1), open(late(END))), next = addResult(s, 'say/ship', false, NOW + DAY); expect(next.general[0]).toMatchObject({ at: NOW + DAY, step: 1 }); expect(mergeStates(next, open(late(END))).general[0]).toEqual(next.general[0]); expect(parseState(next)).toEqual(next);
  });
  it('cannot crowd out what is practised later', () => {
    const file = put(newState(1), { practices: Array.from({ length: MAX_PRACTICES }, (_, i) => ({ ...practice(dice(5), `f${i}`), at: 8e15 })) }), s = addPractice(combineWith(newState(1), open(file)), { ...practice(dice(5), 'mine'), at: NOW + 1 }); expect(of(s).practices.map(p => p.id)).toContain('mine');
  });
  it('is gone after “Delete everything”, and does not come back from a copy that was open elsewhere', () => {
    const s = combineWith(newState(1), open({ ...late(END), resetAt: END })), gone = erase(s); expect(s.resetAt).toBe(0); expect(isBlank(gone)).toBe(true); for (const m of [mergeStates(gone, s), mergeStates(s, gone)]) expect(isBlank(m)).toBe(true); expect(erase(gone).resetAt).toBeGreaterThan(gone.resetAt);
  });
});

describe('progress that was saved here while the clock was wrong', () => {
  const stuck = (at: number): State => ({ ...newState(1), general: [{ id: 'say/ship', at, times: 1, missed: 1, step: 1, due: Math.min(at + DAY, END) }] });
  it('still loads, is ready for review now, and can be practised', () => {
    for (const at of [NOW + 400 * DAY, END - 1, END]) { const s = parseState(stuck(at)); expect(isDue(s.general[0]!, NOW)).toBe(true); let next = s; for (const good of [true, false, true]) next = parseState(addResult(next, 'say/ship', good, NOW)); expect(next.general[0]!.times).toBe(4); expect(next.general[0]!.due).toBeLessThan(NOW + LONGEST_WAIT); }
  });
  it('waits as usual when the day is near', () => { for (const days of STEPS) expect(isDue({ id: 'say/ship', at: NOW, times: 1, missed: 1, step: 1, due: NOW + days * DAY }, NOW)).toBe(false); });
});

describe('merging what the check heard', { timeout: 60e3 }, () => {
  const NONE = noTries(), t = (at: number, more: Partial<Tried> = {}): Tried => ({ word: 'green', at, margin: -1, clear: true, ...more }), of = (tries: Tried[], forgotAt = 0, set = 1): Tries => ({ forgotAt, lists: [{ id: 'long-ee', set, tries }] });
  it('gives the same in any order and any groups when the lists overflow and times are equal', () => {
    for (let seed = 1; seed <= 3000; seed++) {
      const r = dice(seed * 6007), [a, b, c] = [heard(r, 8, 40), heard(r, 8, 40), heard(r, 8, 40)], ab = joinTries(a, b);
      expect(joinTries(b, a)).toEqual(ab); expect(joinTries(a, joinTries(b, c))).toEqual(joinTries(ab, c)); expect(joinTries(ab, a)).toEqual(ab); expect(joinTries(ab, ab)).toEqual(ab);
    }
  });
  it('keeps the newest, and tries that differ in one value only', () => {
    const many = Array.from({ length: 30 }, (_, i) => t(i + 1)); expect(joinTries(of(many), NONE).lists[0]!.tries.map(x => x.at)).toEqual(many.slice(-MOST_TRIES).map(x => x.at));
    expect(joinTries(of([t(5)]), of([t(5), t(5, { margin: 2 }), t(5, { clear: false }), t(5, { word: 'people' })])).lists[0]!.tries).toHaveLength(4);
  });
  it('never mixes tries that were measured with other limits', () => { for (const set of [0, 2, 999]) { expect(joinTries(of([t(5)]), of([t(9)], 0, set)).lists[0]!.tries).toEqual([t(5)]); expect(joinTries(of([t(9)], 0, set), NONE).lists).toEqual([]); } });
  it('does not bring back what was forgotten, whichever copy forgot', () => {
    for (const [x, y] of [[of([t(3), t(8)]), { forgotAt: 5, lists: [] }], [{ forgotAt: 5, lists: [] }, of([t(3), t(8)])]] as [Tries, Tries][]) expect(joinTries(x, y)).toEqual(of([t(8)], 5));
    expect(joinTries(of([t(5)]), { forgotAt: 5, lists: [] }).lists).toEqual([]); // up to that moment
  });
  it('notes new tries down by sound, and lets those go that a wrong clock dated far ahead', () => {
    const full = of(Array.from({ length: MOST_TRIES }, (_, i) => t(END - i))), now = addTries(full, [t(NOW), t(NOW, { word: 'house' }), t(NOW, { word: 'nonsense' })], NOW + DAY);
    expect(now.lists.map(l => [l.id, l.tries.length])).toEqual([['long-ee', 1], ['h-start', 1]]);
  });
});
