// The state of version 5 as commit e8e1a0c had it, for tests that let that version meet a later one. Only the paths are changed.
import { KINDS, LAST, LONGEST_WAIT, STEPS, after, judged, practised, type Memory } from '../../src/app/general/schedule.ts';
import { MARGIN } from '../../src/check/protocol.ts';
import { TRUSTED, trustedIn } from '../../src/check/sounds.ts';
import { MOST_TRIES, addTries, joinTries, noTries, triesUpTo, type Tried, type Tries, type TriedList } from '../../src/app/lib/tries.ts';

/**
 * One practice. `about` holds content ids. `ticked` and `missed` hold keys of checklist items, both empty until the list is done.
 *
 * Nothing makes the last two yet. They are here so that this version can keep and sync them: `score` is how many answers were right, and of how many;
 * `words` is the length of something written, never the text. Both are set when the practice is made, and left out when there is none.
 */
export interface Practice { id: string; at: number; phase: string; about: string[]; secs: number; turns: number; ticked: string[]; missed: string[]; markedAt: number; score?: [right: number, of: number]; words?: number }
export interface Topic { title: string; points: string[]; at: number } // `at`: when it last changed, 0 for never
export interface Settings { theme: 'system' | 'light' | 'dark'; text: 'normal' | 'large' | 'larger'; opening: 'short' | 'full' | 'off' }
/** What somebody has done for one exam. Every exam has the same, so an app checks, keeps and syncs also what is for an exam, or a part of one, that it does not know. */
export interface Prep { practices: Practice[]; topic: Topic; examDate: string | null; dateAt: number } // `dateAt`: when the date last changed, 0 for never
export interface State {
  v: 5; createdAt: number; updatedAt: number; backupAt: number | null;
  resetAt: number; // when everything was last deleted on purpose, 0 for never
  exam: string | null; examAt: number; // the exam that the learner has chosen, and when. `null`: none yet
  exams: Record<string, Prep>; // by exam, in the order of their ids, and only those with something in them. Read one with `prepOf`: an id can be any word
  settings: Settings;
  general: Memory[]; // the general practice: one entry for each thing practised
  tries: Tries; // what the check of “Say … again.” heard, as numbers
}

/**
 * It must go up for every value that this version would refuse: a score out of more than 200, a longer id, a raised limit, another text size. To an older
 * app such a value looks damaged, not newer, so it would offer to make a new copy instead of asking for an update. Only an unknown field says “newer” by itself: see `only`.
 */
export const VERSION = 5;
export const MAX_FILE = 2 * 1024 * 1024;
export const MAX_PRACTICES = 2000, MAX_GENERAL = 3000, MAX_EXAMS = 64; // practices: of all exams together
const MAX_SCORE = 200, MAX_WORDS = 20000, MAX_SECS = 4 * 3600; // seconds: a paper of reading and writing can take two hours
export const TITLE_MAX = 100, POINT_MAX = 200, POINTS_MAX = 10;
const MARK_MAX = LAST, TIME_MAX = 8.64e15;

export const defaultSettings = (): Settings => ({ theme: 'system', text: 'normal', opening: 'short' });
export const newState = (now = Date.now()): State => ({ v: 5, createdAt: now, updatedAt: now, backupAt: null, resetAt: 0, exam: null, examAt: 0, exams: {}, settings: defaultSettings(), general: [], tries: noTries() });

const noPrep = (): Prep => ({ practices: [], topic: { title: '', points: [], at: 0 }, examDate: null, dateAt: 0 });
/** Everything for one exam. For one that has nothing yet, an empty one. */
export const prepOf = (s: Pick<State, 'exams'>, exam: string): Prep => (Object.hasOwn(s.exams, exam) ? s.exams[exam]! : noPrep());
/** Whether nothing has ever been in it. A topic or a date that was taken away still counts, or an older copy would bring it back. */
const isBare = (p: Prep) => !p.practices.length && !p.topic.at && !hasTopic(p.topic) && p.examDate === null && !p.dateAt;
/** In the usual order and without empty ones, so that the same content is always the same text. */
const inOrder = (all: Iterable<readonly [string, Prep]>): State['exams'] => Object.fromEntries([...all].filter(([, p]) => !isBare(p)).sort(([a], [b]) => (a < b ? -1 : 1)));
/** The ids of every exam that one of these has something for. */
export const examsIn = (...all: Pick<State, 'exams'>[]): string[] => [...new Set(all.flatMap(s => Object.keys(s.exams)))].sort();

export class StateError extends Error {}
export class NewerVersionError extends StateError {}

type Obj = Record<string, unknown>;
const ID = /^[a-z0-9][a-z0-9._-]{0,80}$/;
const KEY = /^[0-9a-f]{8}$/;
/** Names and nothing more: what an exam is, and which parts it has, only its content says. */
const EXAM = /^(?=.{1,32}$)[a-z][a-z0-9]*(?:-[a-z0-9]+){0,5}$/, PART = /^[a-z][a-z0-9-]{0,23}$/;
const NEWER = 'This was saved by a newer version of the app. Reload the page to update, then try again.';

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

/** From version 5 on, a field that is not known here comes from a newer app. Reading on without it would delete it everywhere, so nothing is read. */
function only(o: Obj, fields: readonly string[], strict: boolean): Obj {
  if (strict && Object.keys(o).some(k => !fields.includes(k))) throw new NewerVersionError(NEWER);
  return o;
}
function readPractice(x: unknown, p: string, strict: boolean): Practice {
  const o = only(obj(x, p), ['id', 'at', 'phase', 'about', 'secs', 'turns', 'ticked', 'missed', 'markedAt', 'score', 'words'], strict), keys = (y: unknown) => unique(arr(y, p, 30).map(k => match(k, p, KEY)), p);
  const ticked = keys(o.ticked), missed = keys(o.missed);
  if (ticked.some(k => missed.includes(k))) bad(p);
  const more: Pick<Practice, 'score' | 'words'> = {}; // up to version 4 there were none: then they are unknown fields like any other
  if (strict && o.score !== undefined) { const [right, of] = arr(o.score, p, 2), n = int(of, p, MAX_SCORE); if (n < 1) bad(p); more.score = [int(right, p, n), n]; }
  if (strict && o.words !== undefined) more.words = int(o.words, p, MAX_WORDS);
  return {
    id: match(o.id, p, /^[a-z0-9-]{1,64}$/), at: time(o.at, p), phase: match(o.phase, p, PART), about: arr(o.about, p, 40).map(a => match(a, p, ID)),
    secs: num(o.secs, p, 0, MAX_SECS), turns: int(o.turns, p, 500), ticked, missed, markedAt: time(o.markedAt, p), ...more,
  };
}
function readPrep(x: unknown, exam: string, strict: boolean): Prep {
  const p = `exams.${exam}`, o = only(obj(x, p), ['practices', 'topic', 'examDate', 'dateAt'], strict), t = only(obj(o.topic, `${p}.topic`), ['title', 'points', 'at'], strict);
  if (o.examDate !== null && !(typeof o.examDate === 'string' && isDate(o.examDate))) bad(`${p}.examDate`);
  const practices = arr(o.practices, `${p}.practices`, MAX_PRACTICES).map((y, i) => readPractice(y, `${p}.practices.${i}`, strict));
  unique(practices.map(y => y.id), `${p}.practices`);
  return {
    practices, topic: { title: text(t.title, `${p}.topic.title`, TITLE_MAX), points: arr(t.points, `${p}.topic.points`, POINTS_MAX).map(y => text(y, `${p}.topic.points`, POINT_MAX)), at: num(t.at, `${p}.topic.at`, 0, MARK_MAX) },
    examDate: o.examDate as string | null, dateAt: num(o.dateAt, `${p}.dateAt`, 0, MARK_MAX),
  };
}
const MEMORY_ID = new RegExp(`^(?:${KINDS.join('|')})/[A-Za-z0-9][A-Za-z0-9-]{0,60}$`);
function readMemory(x: unknown, i: number, strict: boolean): Memory {
  const p = `general.${i}`, o = only(obj(x, p), ['id', 'at', 'times', 'missed', 'step', 'due'], strict), at = num(o.at, p, 0, MARK_MAX), times = int(o.times, p, 1e6), step = int(o.step, p, STEPS.length), due = num(o.due, p, 0, MARK_MAX);
  // It comes back exactly when it has a place in the steps, and never later than the steps allow.
  if (times < 1 || (step === 0) !== (due === 0) || due > at + LONGEST_WAIT) bad(p);
  return { id: match(o.id, p, MEMORY_ID), at, times, missed: int(o.missed, p, times), step, due };
}
/** A list whose set of limits is not the current one is dropped unread: its numbers mean something else, even if it says that it is newer. So are words that are no longer checked. A new field is refused like any other. */
function readTries(x: unknown, strict: boolean): Tries {
  const o = only(obj(x, 'tries'), ['forgotAt', 'lists'], strict), forgotAt = num(o.forgotAt, 'tries.forgotAt', 0, MARK_MAX), seen: string[] = [];
  const lists = arr(o.lists, 'tries.lists', 100).flatMap((y): TriedList[] => {
    const l = only(obj(y, 'tries.lists'), ['id', 'set', 'tries'], strict), id = match(l.id, 'tries.id', ID), set = int(l.set, 'tries.set', 1e6), known = TRUSTED.find(s => s.id === id);
    seen.push(id);
    if (known?.set !== set) return [];
    return [{ id, set, tries: arr(l.tries, `tries.${id}`, MOST_TRIES).map(t => readTried(t, strict)).filter(t => trustedIn(t.word) === known) }];
  });
  unique(seen, 'tries.lists');
  return joinTries({ forgotAt, lists }, noTries()); // in the usual order
}
function readTried(x: unknown, strict: boolean): Tried {
  const p = 'tries', o = only(obj(x, p), ['word', 'at', 'margin', 'clear'], strict);
  if (typeof o.clear !== 'boolean') bad(p);
  return { word: match(o.word, p, /^[A-Za-z]{1,30}$/), at: num(o.at, p, 0, MARK_MAX), margin: num(o.margin, p, -MARGIN, MARGIN), clear: o.clear as boolean };
}
function readSettings(x: unknown): Settings {
  const o = obj(x, 'settings');
  // `opening` came later, so older data goes without. An unknown one is no reason to refuse a file, nor is the `palette` of earlier versions.
  return { theme: oneOf(o.theme, 'settings.theme', ['system', 'light', 'dark']), text: oneOf(o.text, 'settings.text', ['normal', 'large', 'larger']), opening: o.opening === 'full' || o.opening === 'off' ? o.opening : 'short' };
}

// Add a step here when VERSION goes up: each turns version n into n + 1.
const migrations: Record<number, (old: Obj) => Obj> = {
  1: old => ({ ...old, v: 2, general: [] }), // before the general practice
  2: old => ({ ...old, v: 3 }), // before the exercises without speaking: an app that does not know them must not read their results
  3: old => ({ ...old, v: 4, tries: noTries() }), // before the check of “Say … again.”
  4: old => { // when Grade 7 was the only exam
    const { practices, topic, prefsAt, settings } = old, { examDate } = obj(settings, 'settings'), was = readPrep({ practices, topic, examDate, dateAt: prefsAt }, 'gese-7', false), resetAt = num(old.resetAt, 'resetAt', 0, MARK_MAX);
    // “Delete everything” used to leave the date of the exam date behind, sometimes a moment later than its own. A deletion now covers it, so an app that was emptied is as empty as a new one.
    // Somebody who agreed to “Delete it here too” kept their date by mistake. It is from before the deletion, and nothing has been done here since.
    const left = isBare({ ...was, examDate: null, dateAt: 0 }) && Array.isArray(old.general) && !old.general.length && was.dateAt < resetAt;
    const prep = (was.examDate === null && was.dateAt <= (resetAt && resetAt + 1000)) || left ? { ...was, examDate: null, dateAt: 0 } : was, exams = inOrder([['gese-7', prep]]);
    // Where nothing was done for the exam, nothing says that it is the right one. That must not decide for another device.
    return { ...old, v: 5, exam: Object.keys(exams).length ? 'gese-7' : null, examAt: 0, exams };
  },
};

/**
 * Rebuilds a state from untrusted data, field by field. Throws StateError on anything out of place. An exam or a part that is not known here is kept as it
 * is. An unknown field is dropped up to version 4, and throws NewerVersionError from version 5 on: a field that is added later is left out while it has its
 * usual value, and otherwise only an app that knows it may write. `settings` belong to one device and never go to Drive, so there it is dropped.
 */
export function parseState(input: unknown): State {
  let o = obj(input, 'file');
  if (typeof o.v !== 'number' || !Number.isInteger(o.v) || o.v < 1) bad('version');
  if ((o.v as number) > VERSION) throw new NewerVersionError(NEWER);
  const strict = (o.v as number) >= 5;
  while ((o.v as number) < VERSION) o = (migrations[o.v as number] ?? (() => bad('version')))(o);
  if (strict) only(o, ['v', 'createdAt', 'updatedAt', 'backupAt', 'resetAt', 'exam', 'examAt', 'exams', 'settings', 'general', 'tries'], true);
  const all = obj(o.exams, 'exams'), ids = Object.keys(all);
  if (ids.length > MAX_EXAMS) bad('exams');
  let practices = 0; // counted before they are read, so that a hostile file is soon refused
  for (const id of ids) { match(id, 'exams', EXAM); practices += arr(obj(all[id], `exams.${id}`).practices, `exams.${id}.practices`, MAX_PRACTICES).length; }
  if (practices > MAX_PRACTICES) bad('practices');
  const general = arr(o.general, 'general', MAX_GENERAL).map((m, i) => readMemory(m, i, strict)), tries = readTries(o.tries, strict);
  unique(general.map(m => m.id), 'general');
  return {
    v: 5, createdAt: time(o.createdAt, 'createdAt'), updatedAt: time(o.updatedAt, 'updatedAt'), backupAt: o.backupAt === null ? null : time(o.backupAt, 'backupAt'),
    resetAt: num(o.resetAt, 'resetAt', 0, MARK_MAX),
    exam: o.exam === null ? null : match(o.exam, 'exam', EXAM), examAt: num(o.examAt, 'examAt', 0, MARK_MAX), exams: inOrder(ids.map(id => [id, readPrep(all[id], id, strict)] as const)),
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
    ...file, createdAt: back(file.createdAt), updatedAt: back(file.updatedAt), backupAt: file.backupAt === null ? null : back(file.backupAt), resetAt: back(file.resetAt), examAt: back(file.examAt),
    exams: inOrder(Object.entries(file.exams).map(([id, e]) => [id, { ...e, dateAt: back(e.dateAt), topic: { ...e.topic, at: back(e.topic.at) }, practices: e.practices.map(p => ({ ...p, at: back(p.at), markedAt: back(p.markedAt) })) }] as const)),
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
const RANK = (p: Practice) => [p.at, p.markedAt, p.secs, p.turns, p.score?.[0] ?? -1, p.score?.[1] ?? -1, p.words ?? -1, JSON.stringify([p.phase, p.about, p.ticked, p.missed])];
/**
 * Joins what there is for each exam. Of the practices, the newest are kept, counted over all exams.
 *
 * Two copies can have different times for the same practice, after one of them has set right a wrong clock. The time comes first in the rank, and also
 * decides which practices a full list drops. So one that is dropped has 2000 newer ones above it, and an older version of it would be dropped as well:
 * the result is the same in whatever order copies meet.
 */
function joinExams(a: State['exams'], b: State['exams']): State['exams'] {
  const ids = examsIn({ exams: a }, { exams: b }), all: { exam: string; p: Practice }[] = [], preps = new Map<string, Prep>();
  for (const exam of ids) {
    const x = prepOf({ exams: a }, exam), y = prepOf({ exams: b }, exam), date = higher(x, y, e => [e.dateAt, e.examDate ?? '']), one = new Map<string, Practice>();
    for (const p of [...x.practices, ...y.practices]) one.set(p.id, one.has(p.id) ? higher(one.get(p.id)!, p, RANK) : p);
    for (const p of one.values()) all.push({ exam, p });
    preps.set(exam, { practices: [], topic: higher(x.topic, y.topic, t => [t.at, JSON.stringify([t.title, t.points])]), examDate: date.examDate, dateAt: date.dateAt });
  }
  all.sort((x, y) => x.p.at - y.p.at || (x.exam === y.exam ? (x.p.id < y.p.id ? -1 : 1) : x.exam < y.exam ? -1 : 1));
  for (const { exam, p } of all.slice(-MAX_PRACTICES)) preps.get(exam)!.practices.push(p);
  return inOrder(preps);
}
/** For each thing, the copy that was practised last counts, as a whole. */
export function joinGeneral(a: Memory[], b: Memory[]): Memory[] {
  const all = new Map<string, Memory>(), rank = (m: Memory) => [m.at, m.missed, m.times, m.step, m.due];
  for (const m of [...a, ...b]) all.set(m.id, all.has(m.id) ? higher(all.get(m.id)!, m, rank) : m);
  return [...all.values()].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1)).slice(-MAX_GENERAL);
}

/** What a deletion elsewhere leaves of a copy from before it: the exam dates that were set later. Nobody is asked about a date alone, so one that is newer must not go without a word. */
const datesAfter = (s: State, resetAt: number): State['exams'] => inOrder(Object.entries(s.exams).filter(([, e]) => e.dateAt > resetAt).map(([id, { examDate, dateAt }]) => [id, { ...noPrep(), examDate, dateAt }] as const));
/**
 * Combines two copies. Every part takes a maximum or a union, never a sum, so the result is the same in whatever order and
 * however often copies meet. Sync through a plain file can be built on this later.
 *
 * - `resetAt` marks the last deletion. A copy from before the latest one brings nothing of the general practice, and for an exam only a date that was set after it.
 * - `tries.forgotAt` does the same for what the check heard. See joinTries.
 * - The topic and the date of an exam each come whole from whichever copy changed them last. So does the choice of an exam, also across a deletion.
 * - Together, two copies can have more exams than a state may have. Whoever stores or sends the result checks it first: see `sound`.
 * - Look and backup date belong to a device and stay as they are in `mine`.
 */
export function mergeStates(mine: State, theirs: State): State {
  const { exam, examAt } = higher(mine, theirs, s => [s.examAt, s.exam ?? '']), resetAt = Math.max(mine.resetAt, theirs.resetAt);
  const [one, two] = [mine, theirs].map(s => (s.resetAt === resetAt ? s : { exams: datesAfter(s, resetAt), general: [], tries: noTries() })) as [State, State];
  const from = { exams: joinExams(one.exams, two.exams), general: joinGeneral(one.general, two.general), tries: joinTries(one.tries, two.tries) };
  return {
    ...mine, ...from, resetAt, createdAt: Math.min(mine.createdAt, theirs.createdAt), updatedAt: Math.max(mine.updatedAt, theirs.updatedAt),
    exam, examAt,
  };
}

const bytes = (text: string) => new TextEncoder().encode(text).length;
const ROOM = 4096; // for what a file and the copy in Drive say beside the state
/** Whether a copy of it is small enough to be read again. */
export const fits = (s: State): boolean => bytes(JSON.stringify(s)) <= MAX_FILE - ROOM;
/** Checks two states that were brought together as strictly as a file. Each can be sound, and the two together too much. Then nothing may come of it. */
export function sound(s: State): State {
  if (!fits(s)) throw new StateError('Together, that is more than this app can keep. Nothing was changed.');
  return parseState(s);
}

/**
 * The exam that the learner prepares for: the chosen one. Without a choice, the only one that something was done for, because then there is nothing to ask.
 * It is worked out each time and not written down, so that it never wins over a choice made on another device. `null`: nobody knows yet.
 */
export function preparing(s: Pick<State, 'exam' | 'exams'>): string | null {
  const used = s.exam === null ? Object.keys(s.exams).filter(id => { const e = prepOf(s, id); return e.practices.length > 0 || hasTopic(e.topic) || e.examDate !== null; }) : [];
  return s.exam ?? (used.length === 1 ? used[0]! : null);
}
/** Another choice takes nothing away: what was done for each exam stays. */
export const chooseExam = (s: State, exam: string): State => ({ ...s, exam, examAt: later(s.examAt) });

/** A new mark always comes after the old one, even when the clock is slow. */
const later = (t: number) => Math.min(Math.max(Date.now(), t + 1), MARK_MAX);
export const isBlank = (s: State) => !s.general.length && !s.tries.lists.length && Object.values(s.exams).every(e => !e.practices.length && !hasTopic(e.topic));
/** Every practice, whatever the exam. */
export const allPractices = (s: State): Practice[] => Object.values(s.exams).flatMap(e => e.practices);
export const hasTopic = (t: Topic) => !!t.title.trim() || t.points.some(p => p.trim());
/** A mark for a deletion made now. It also comes after every exam date here that a slightly fast clock wrote, or an old copy would bring that date back. One from a clock that is further off does not count: the deletion would then also cover what is done elsewhere until that time. */
const afterAll = (s: State) => later(Math.max(s.resetAt, ...Object.values(s.exams).map(e => e.dateAt).filter(t => t <= Date.now() + 600e3)));
/** Leaves nothing but the date of this deletion, so that an old copy open elsewhere cannot bring things back. */
export const erase = (s: State): State => { const at = afterAll(s); return { ...newState(), resetAt: at, examAt: Math.max(at, later(s.examAt)) }; };
/** What a file holds of the check, by our own date of forgetting: “Forget my sounds” also counts for old copies, and the file's own date may come from another history. */
const withoutForgotten = (mine: State, file: State): Tries => joinTries({ forgotAt: mine.tries.forgotAt, lists: [] }, { ...file.tries, forgotAt: 0 });
/** Loads a file in place of what is here. The file's own marks stay out of it: they may come from another history. */
export const replaceWith = (mine: State, file: State): State => sound({
  ...file, backupAt: mine.backupAt, resetAt: isBlank(mine) ? mine.resetAt : afterAll(mine), tries: withoutForgotten(mine, file), settings: mine.settings,
  ...(file.exam === null ? { exam: mine.exam, examAt: mine.examAt } : { examAt: later(mine.examAt) }), // a file without one does not take away the choice made here
  // Also for an exam that only this device has: without a mark, an older copy elsewhere would bring its date back.
  exams: inOrder(examsIn(mine, file).map(id => { const was = prepOf(mine, id), is = prepOf(file, id), at = (a: number, b: number) => (a || b ? later(a) : 0); return [id, { ...is, topic: { ...is.topic, at: at(was.topic.at, is.topic.at) }, dateAt: at(was.dateAt, is.dateAt) }] as const; })),
});
/** Joins two separate histories. A deletion in one says nothing about the other. */
export const combineWith = (mine: State, file: State): State => sound(mergeStates(mine, { ...file, resetAt: mine.resetAt, tries: withoutForgotten(mine, file) }));

export const changeSettings = (s: State, change: Partial<Settings>): State => ({ ...s, settings: { ...s.settings, ...change } });
// Whatever belongs to an exam names it: the one that the screen was opened with. A sync can bring another choice of exam at any moment, also during a practice.
const change = (s: State, exam: string, to: (e: Prep) => Prep): State => ({ ...s, exams: inOrder([...Object.entries(s.exams).filter(([id]) => id !== exam), [exam, to(prepOf(s, exam))]]) });
export const changeTopic = (s: State, exam: string, title: string, points: string[]): State => change(s, exam, e => ({ ...e, topic: { title: title.slice(0, TITLE_MAX), points: points.slice(0, POINTS_MAX).map(p => p.slice(0, POINT_MAX)), at: later(e.topic.at) } }));
export const changeDate = (s: State, exam: string, examDate: string | null): State => change(s, exam, e => ({ ...e, examDate, dateAt: later(e.dateAt) }));
export const addPractice = (s: State, exam: string, p: Practice): State => ({ ...s, exams: joinExams(s.exams, { [exam]: { ...noPrep(), practices: [p] } }) });
/** Remembers how one thing of the general practice went. */
export const addResult = (s: State, id: string, good: boolean, now = Date.now()): State => ({ ...s, general: joinGeneral(s.general.filter(m => m.id !== id), [after(s.general.find(m => m.id === id), id, good, now)]) });
/** Notes down what the check heard in one round. */
export const addTried = (s: State, more: readonly Tried[], now = Date.now()): State => ({ ...s, tries: addTries(s.tries, more, now + AHEAD) });
const changeMemory = (s: State, id: string, to: (m: Memory | undefined) => Memory): State => ({ ...s, general: joinGeneral(s.general.filter(m => m.id !== id), [to(s.general.find(m => m.id === id))]) });
/** Counts one try whose result only the check can give, or nobody. */
export const addPractised = (s: State, id: string, now = Date.now()): State => changeMemory(s, id, m => practised(m, id, now));
/** Notes down one round of the check: the numbers, and what comes back. The tries were counted before. A word that was not heard well stays as it was. */
export const addChecked = (s: State, more: readonly { tried: Tried; id: string; again: boolean }[], now = Date.now()): State =>
  more.reduce((to, { tried, id, again }) => (tried.clear ? changeMemory(to, id, m => judged(m ?? practised(m, id, now), again, now)) : to), addTried(s, more.map(m => m.tried), now));
/** Forgets what the check heard, and keeps the date, so that an old copy cannot bring it back. A day ahead at most: with a date years away, by a wrong clock, nothing new would ever be kept. */
export const forgetTries = (s: State, now = Date.now()): State => ({ ...s, tries: { forgotAt: Math.min(now + 86400e3, Math.max(later(s.tries.forgotAt), ...s.tries.lists.flatMap(l => l.tries.map(t => t.at)))), lists: [] } });
/** Notes down the checklist of one practice. */
export const mark = (s: State, exam: string, id: string, ticked: string[], missed: string[]): State => change(s, exam, e => ({ ...e, practices: e.practices.map(p => (p.id === id ? { ...p, ticked, missed, markedAt: Math.max(Date.now(), p.markedAt + 1) } : p)) }));

/** A short name for a checklist item, made from its words. If the words change, it counts as a new item. */
export function keyOf(phase: string, item: string): string {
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
