// The state of version 4 as commit 4b68b54 had it, for tests that let that version meet the current one. Only the paths are changed.
import { KINDS, LAST, LONGEST_WAIT, STEPS, after, judged, practised, type Memory } from '../../src/app/general/schedule.ts';
import { MARGIN } from '../../src/check/protocol.ts';
import { TRUSTED, trustedIn } from '../../src/check/sounds.ts';
import { MOST_TRIES, addTries, joinTries, noTries, triesUpTo, type Tried, type Tries, type TriedList } from '../../src/app/lib/tries.ts';
import { PHASES, type Phase } from '../../src/app/lib/types.ts';

/** One practice. `about` holds content ids. `ticked` and `missed` hold keys of checklist items, both empty until the list is done. */
export interface Practice { id: string; at: number; phase: Phase; about: string[]; secs: number; turns: number; ticked: string[]; missed: string[]; markedAt: number }
export interface Topic { title: string; points: string[]; at: number } // `at`: when it last changed, 0 for never
export interface Settings { examDate: string | null; palette: 'a' | 'b'; theme: 'system' | 'light' | 'dark'; text: 'normal' | 'large' | 'larger'; opening: 'short' | 'full' | 'off' }
export interface State {
  v: 4; createdAt: number; updatedAt: number; backupAt: number | null;
  resetAt: number; // when everything was last deleted on purpose, 0 for never
  prefsAt: number; // when the exam date last changed
  practices: Practice[]; topic: Topic; settings: Settings;
  general: Memory[]; // the general practice: one entry for each thing practised
  tries: Tries; // what the check of “Say … again.” heard, as numbers
}

export const VERSION = 4;
export const MAX_FILE = 2 * 1024 * 1024;
export const MAX_PRACTICES = 2000, MAX_GENERAL = 3000;
export const TITLE_MAX = 100, POINT_MAX = 200, POINTS_MAX = 10;
const MARK_MAX = LAST, TIME_MAX = 8.64e15;

export const defaultSettings = (): Settings => ({ examDate: null, palette: 'a', theme: 'system', text: 'normal', opening: 'short' });
export const newState = (now = Date.now()): State => ({ v: 4, createdAt: now, updatedAt: now, backupAt: null, resetAt: 0, prefsAt: 0, practices: [], topic: { title: '', points: [], at: 0 }, settings: defaultSettings(), general: [], tries: noTries() });

export class StateError extends Error {}
export class NewerVersionError extends StateError {}

type Obj = Record<string, unknown>;
const ID = /^[a-z0-9][a-z0-9._-]{0,80}$/;
const KEY = /^[0-9a-f]{8}$/;

function bad(path: string): never { throw new StateError(`The file has something unexpected at “${path}”.`); }
const obj = (x: unknown, p: string): Obj => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Obj) : bad(p));
const arr = (x: unknown, p: string, max: number): unknown[] => (Array.isArray(x) && x.length <= max ? x : bad(p));
const num = (x: unknown, p: string, min: number, max: number): number => (typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : bad(p));
const time = (x: unknown, p: string) => num(x, p, 0, TIME_MAX);
const int = (x: unknown, p: string, max: number): number => (Number.isInteger(x) ? num(x, p, 0, max) : bad(p));
const match = (x: unknown, p: string, re: RegExp): string => (typeof x === 'string' && re.test(x) ? x : bad(p));
const text = (x: unknown, p: string, max: number): string => (typeof x === 'string' && x.length <= max ? x : bad(p));
const oneOf = <T extends string>(x: unknown, p: string, values: readonly T[]): T => (values.includes(x as T) ? (x as T) : bad(p));
const unique = (xs: string[], p: string) => (new Set(xs).size === xs.length ? xs : bad(p));
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

function readPractice(x: unknown, i: number): Practice {
  const p = `practices.${i}`, o = obj(x, p), keys = (y: unknown) => unique(arr(y, p, 30).map(k => match(k, p, KEY)), p);
  const ticked = keys(o.ticked), missed = keys(o.missed);
  if (ticked.some(k => missed.includes(k))) bad(p);
  return {
    id: match(o.id, p, /^[a-z0-9-]{1,64}$/), at: time(o.at, p), phase: oneOf(o.phase, p, PHASES), about: arr(o.about, p, 40).map(a => match(a, p, ID)),
    secs: num(o.secs, p, 0, 3600), turns: int(o.turns, p, 500), ticked, missed, markedAt: time(o.markedAt, p),
  };
}
const MEMORY_ID = new RegExp(`^(?:${KINDS.join('|')})/[A-Za-z0-9][A-Za-z0-9-]{0,60}$`);
function readMemory(x: unknown, i: number): Memory {
  const p = `general.${i}`, o = obj(x, p), at = num(o.at, p, 0, MARK_MAX), times = int(o.times, p, 1e6), step = int(o.step, p, STEPS.length), due = num(o.due, p, 0, MARK_MAX);
  // It comes back exactly when it has a place in the steps, and never later than the steps allow.
  if (times < 1 || (step === 0) !== (due === 0) || due > at + LONGEST_WAIT) bad(p);
  return { id: match(o.id, p, MEMORY_ID), at, times, missed: int(o.missed, p, times), step, due };
}
/** A list whose set of limits is not the current one is dropped unread: its numbers mean something else, even if it says that it is newer. So are words that are no longer checked. */
function readTries(x: unknown): Tries {
  const o = obj(x, 'tries'), forgotAt = num(o.forgotAt, 'tries.forgotAt', 0, MARK_MAX), seen: string[] = [];
  const lists = arr(o.lists, 'tries.lists', 100).flatMap((y): TriedList[] => {
    const l = obj(y, 'tries.lists'), id = match(l.id, 'tries.id', ID), set = int(l.set, 'tries.set', 1e6), known = TRUSTED.find(s => s.id === id);
    seen.push(id);
    if (known?.set !== set) return [];
    return [{ id, set, tries: arr(l.tries, `tries.${id}`, MOST_TRIES).map(readTried).filter(t => trustedIn(t.word) === known) }];
  });
  unique(seen, 'tries.lists');
  return joinTries({ forgotAt, lists }, noTries()); // in the usual order
}
function readTried(x: unknown): Tried {
  const p = 'tries', o = obj(x, p);
  if (typeof o.clear !== 'boolean') bad(p);
  return { word: match(o.word, p, /^[A-Za-z]{1,30}$/), at: num(o.at, p, 0, MARK_MAX), margin: num(o.margin, p, -MARGIN, MARGIN), clear: o.clear as boolean };
}
function readSettings(x: unknown): Settings {
  const o = obj(x, 'settings');
  if (o.examDate !== null && !(typeof o.examDate === 'string' && isDate(o.examDate))) bad('settings.examDate');
  // `palette` and `opening` came later, so older data goes without. An unknown one is no reason to refuse a file.
  return { examDate: o.examDate as string | null, palette: o.palette === 'b' ? 'b' : 'a', theme: oneOf(o.theme, 'settings.theme', ['system', 'light', 'dark']), text: oneOf(o.text, 'settings.text', ['normal', 'large', 'larger']), opening: o.opening === 'full' || o.opening === 'off' ? o.opening : 'short' };
}

// Add a step here when VERSION goes up: each turns version n into n + 1.
const migrations: Record<number, (old: Obj) => Obj> = {
  1: old => ({ ...old, v: 2, general: [] }), // before the general practice
  2: old => ({ ...old, v: 3 }), // before the exercises without speaking: an app that does not know them must not read their results
  3: old => ({ ...old, v: 4, tries: noTries() }), // before the check of “Say … again.”
};

/** Rebuilds a state from untrusted data, field by field. Throws StateError on anything out of place; unknown fields are dropped. */
export function parseState(input: unknown): State {
  let o = obj(input, 'file');
  if (typeof o.v !== 'number' || !Number.isInteger(o.v) || o.v < 1) bad('version');
  if ((o.v as number) > VERSION) throw new NewerVersionError('This was saved by a newer version of the app. Reload the page to update, then try again.');
  while ((o.v as number) < VERSION) o = (migrations[o.v as number] ?? (() => bad('version')))(o);
  const practices = arr(o.practices, 'practices', MAX_PRACTICES).map(readPractice), t = obj(o.topic, 'topic');
  const general = arr(o.general, 'general', MAX_GENERAL).map(readMemory), tries = readTries(o.tries);
  unique(practices.map(p => p.id), 'practices'); unique(general.map(m => m.id), 'general');
  return {
    v: 4, createdAt: time(o.createdAt, 'createdAt'), updatedAt: time(o.updatedAt, 'updatedAt'), backupAt: o.backupAt === null ? null : time(o.backupAt, 'backupAt'),
    resetAt: num(o.resetAt, 'resetAt', 0, MARK_MAX), prefsAt: num(o.prefsAt, 'prefsAt', 0, MARK_MAX), practices,
    topic: { title: text(t.title, 'topic.title', TITLE_MAX), points: arr(t.points, 'topic.points', POINTS_MAX).map(x => text(x, 'topic.points', POINT_MAX)), at: num(t.at, 'topic.at', 0, MARK_MAX) },
    settings: readSettings(o.settings), general, tries,
  };
}

/** How far another clock may be ahead of this one. */
const AHEAD = 86400e3;
/**
 * Brings the times of a file back to now, if they have not come yet. A device whose clock was wrong may have written them, or somebody on
 * purpose. Left as they are, they would win every merge, push newer practices out of a full list and keep things out of Review for years.
 * Nothing but tries is dropped, so progress from a device with a wrong clock is not lost.
 */
export function upToNow(file: State, now = Date.now()): State {
  const back = (t: number) => (t > now + AHEAD ? now : t);
  return {
    ...file, createdAt: back(file.createdAt), updatedAt: back(file.updatedAt), backupAt: file.backupAt === null ? null : back(file.backupAt), resetAt: back(file.resetAt), prefsAt: back(file.prefsAt), topic: { ...file.topic, at: back(file.topic.at) },
    practices: file.practices.map(p => ({ ...p, at: back(p.at), markedAt: back(p.markedAt) })),
    tries: triesUpTo(file.tries, now), // dropped, not brought back: twenty tries that all seem to be from today would hold the list
    general: file.general.map(m => { const at = back(m.at); return { ...m, at, due: m.due && Math.max(1, m.due - (m.at - at)) }; }), // it still waits as long as it did
  };
}

type Rank = readonly (number | string)[];
/** Picks the higher-ranked value. Ranks cover every field, so a tie means the two are equal and the order asked in never matters. */
function higher<T>(a: T, b: T, rank: (x: T) => Rank): T {
  const p = rank(a), q = rank(b);
  for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return p[i]! > q[i]! ? a : b;
  return a;
}
/** The time comes first in the rank, as in the list: otherwise, what a full list drops would depend on the order in which copies meet. */
export function joinPractices(a: Practice[], b: Practice[]): Practice[] {
  const all = new Map<string, Practice>(), rank = (p: Practice) => [p.at, p.markedAt, p.secs, p.turns, JSON.stringify([p.phase, p.about, p.ticked, p.missed])];
  for (const p of [...a, ...b]) all.set(p.id, all.has(p.id) ? higher(all.get(p.id)!, p, rank) : p);
  return [...all.values()].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1)).slice(-MAX_PRACTICES);
}
/** For each thing, the copy that was practised last counts, as a whole. */
export function joinGeneral(a: Memory[], b: Memory[]): Memory[] {
  const all = new Map<string, Memory>(), rank = (m: Memory) => [m.at, m.missed, m.times, m.step, m.due];
  for (const m of [...a, ...b]) all.set(m.id, all.has(m.id) ? higher(all.get(m.id)!, m, rank) : m);
  return [...all.values()].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1)).slice(-MAX_GENERAL);
}

/**
 * Combines two copies. Every part takes a maximum or a union, never a sum, so the result is the same in whatever order and
 * however often copies meet. Sync through a plain file can be built on this later.
 *
 * - `resetAt` marks the last deletion. A copy from before the latest one brings no practices, no topic and nothing of the general practice.
 * - `tries.forgotAt` does the same for what the check heard. See joinTries.
 * - The topic comes whole from whichever copy changed it last.
 * - Look and backup date belong to a device and stay as they are in `mine`.
 */
export function mergeStates(mine: State, theirs: State): State {
  const prefs = higher(mine, theirs, s => [s.prefsAt, s.settings.examDate ?? '']), resetAt = Math.max(mine.resetAt, theirs.resetAt);
  const live = [mine, theirs].filter(s => s.resetAt === resetAt), one = live[0]!, two = live[1] ?? one; // joined with itself, a copy only gets the usual order
  const from = { practices: joinPractices(one.practices, two.practices), topic: higher(one.topic, two.topic, t => [t.at, JSON.stringify(t)]), general: joinGeneral(one.general, two.general), tries: joinTries(one.tries, two.tries) };
  return {
    ...mine, ...from, resetAt, createdAt: Math.min(mine.createdAt, theirs.createdAt), updatedAt: Math.max(mine.updatedAt, theirs.updatedAt),
    prefsAt: prefs.prefsAt, settings: { ...mine.settings, examDate: prefs.settings.examDate },
  };
}

/** A new mark always comes after the old one, even when the clock is slow. */
const later = (t: number) => Math.min(Math.max(Date.now(), t + 1), MARK_MAX);
export const isBlank = (s: State) => !s.practices.length && !s.general.length && !s.tries.lists.length && !hasTopic(s.topic);
export const hasTopic = (t: Topic) => !!t.title.trim() || t.points.some(p => p.trim());
/** Leaves nothing but the date of this deletion, so that an old copy open elsewhere cannot bring things back. */
export const erase = (s: State): State => { const at = later(s.resetAt); return { ...newState(), resetAt: at, prefsAt: Math.max(at, later(s.prefsAt)) }; };
/** What a file holds of the check, by our own date of forgetting: “Forget my sounds” also counts for old copies, and the file's own date may come from another history. */
const withoutForgotten = (mine: State, file: State): Tries => joinTries({ forgotAt: mine.tries.forgotAt, lists: [] }, { ...file.tries, forgotAt: 0 });
/** Loads a file in place of what is here. The file's own marks stay out of it: they may come from another history. */
export const replaceWith = (mine: State, file: State): State => ({
  ...file, backupAt: mine.backupAt, resetAt: isBlank(mine) ? mine.resetAt : later(mine.resetAt), prefsAt: later(mine.prefsAt), topic: { ...file.topic, at: later(mine.topic.at) }, tries: withoutForgotten(mine, file), settings: { ...mine.settings, examDate: file.settings.examDate },
});
/** Joins two separate histories. A deletion in one says nothing about the other. */
export const combineWith = (mine: State, file: State): State => parseState(mergeStates(mine, { ...file, resetAt: mine.resetAt, tries: withoutForgotten(mine, file) }));

export const changeSettings = (s: State, change: Partial<Settings>): State => ({ ...s, settings: { ...s.settings, ...change }, prefsAt: 'examDate' in change ? later(s.prefsAt) : s.prefsAt });
export const changeTopic = (s: State, title: string, points: string[]): State => ({ ...s, topic: { title: title.slice(0, TITLE_MAX), points: points.slice(0, POINTS_MAX).map(p => p.slice(0, POINT_MAX)), at: later(s.topic.at) } });
export const addPractice = (s: State, p: Practice): State => ({ ...s, practices: joinPractices(s.practices, [p]) });
/** Remembers how one thing of the general practice went. */
export const addResult = (s: State, id: string, good: boolean, now = Date.now()): State => ({ ...s, general: joinGeneral(s.general.filter(m => m.id !== id), [after(s.general.find(m => m.id === id), id, good, now)]) });
/** Notes down what the check heard in one round. */
export const addTried = (s: State, more: readonly Tried[], now = Date.now()): State => ({ ...s, tries: addTries(s.tries, more, now + AHEAD) });
const change = (s: State, id: string, to: (m: Memory | undefined) => Memory): State => ({ ...s, general: joinGeneral(s.general.filter(m => m.id !== id), [to(s.general.find(m => m.id === id))]) });
/** Counts one try whose result only the check can give, or nobody. */
export const addPractised = (s: State, id: string, now = Date.now()): State => change(s, id, m => practised(m, id, now));
/** Notes down one round of the check: the numbers, and what comes back. The tries were counted before. A word that was not heard well stays as it was. */
export const addChecked = (s: State, more: readonly { tried: Tried; id: string; again: boolean }[], now = Date.now()): State =>
  more.reduce((to, { tried, id, again }) => (tried.clear ? change(to, id, m => judged(m ?? practised(m, id, now), again, now)) : to), addTried(s, more.map(m => m.tried), now));
/** Forgets what the check heard, and keeps the date, so that an old copy cannot bring it back. A day ahead at most: with a date years away, by a wrong clock, nothing new would ever be kept. */
export const forgetTries = (s: State, now = Date.now()): State => ({ ...s, tries: { forgotAt: Math.min(now + 86400e3, Math.max(later(s.tries.forgotAt), ...s.tries.lists.flatMap(l => l.tries.map(t => t.at)))), lists: [] } });
/** Notes down the checklist of one practice. */
export const mark = (s: State, id: string, ticked: string[], missed: string[]): State => ({ ...s, practices: s.practices.map(p => (p.id === id ? { ...p, ticked, missed, markedAt: Math.max(Date.now(), p.markedAt + 1) } : p)) });

/** A short name for a checklist item, made from its words. If the words change, it counts as a new item. */
export function keyOf(phase: Phase, item: string): string {
  let h = 0x811c9dc5;
  for (const c of new TextEncoder().encode(`${phase}:${item}`)) h = Math.imul(h ^ c, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

/** Local calendar day, so “today” matches the person's clock. */
export function dayKey(t = Date.now()): string {
  const d = new Date(t);
  return `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const daysUntil = (date: string, now = Date.now()) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${dayKey(now)}T00:00:00Z`)) / 86400e3);
