import { exportState, readFile } from '../lib/backup.ts';
import { combineWith, defaultSettings, hasTopic, isBlank, keyOf, mergeStates, newState, parseState, upToNow, type State, type Topic } from '../lib/state.ts';

/**
 * What a copy in Google Drive holds, and how two copies compare. Only src/app/lib/state.ts knows the parts of a state:
 * here it is read, merged and compared as a whole, so that a new part needs no change in this folder.
 */

/** Whatever in a type is not plain data, such as a sound. `never` when there is nothing of the kind. */
export type Odd<T> = T extends string | number | boolean | null | undefined ? never : T extends readonly (infer U)[] ? Odd<U> : T extends Blob | ArrayBuffer | ArrayBufferView | ((...a: never[]) => unknown) ? T : T extends object ? { [K in keyof T]-?: Odd<T[K]> }[keyof T] : T;
/** Does not compile if a sound, or anything else that is not plain data, ever becomes part of the state. */
const plain: [Odd<State>] extends [never] ? true : false = true;
void plain;

declare const shared: unique symbol;
/** A state that may leave the device. Only `toShared` makes one, and only this type can be written to Drive. */
export type Shared = State & { readonly [shared]: true };
/** Leaves out what belongs to this device: colours, text size, opening animation and the date of the last saved file. */
export const toShared = (s: State): Shared => ({ ...s, backupAt: null, settings: { ...defaultSettings(), examDate: s.settings.examDate } }) as Shared;

/** The same text for the same content, whatever the order of the fields. */
const sorted = (x: unknown) => JSON.stringify(x, (_, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
/** Everything that is shared, apart from when it was last used. */
export const sharedText = (s: State): string => sorted({ ...toShared(s), updatedAt: 0 });
/** The progress alone, with the topic, and without marks and settings. */
const progressOf = ({ v: _, createdAt: _c, updatedAt: _u, backupAt: _b, resetAt: _r, prefsAt: _p, settings: _s, topic, ...rest }: State) => ({ ...rest, topic: hasTopic(topic) ? topic : null });

/** Whether `after` lacks something of `before`: bringing the two together would then change it. What a newer entry has replaced, or a full list has dropped, does not count. */
export const lost = (before: State, after: State): boolean => !isBlank(before) && sorted(progressOf(combineWith(after, before))) !== sorted(progressOf(after));

/** Every time in a state is called `at` or ends in `At`. */
const isTime = (key: string) => /^at$|At$/.test(key);
/** The latest time in it. */
function latest(x: unknown, leave: readonly string[] = []): number {
  let most = 0;
  if (Array.isArray(x)) for (const y of x) most = Math.max(most, latest(y));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!leave.includes(k)) most = Math.max(most, typeof v === 'number' ? (isTime(k) ? v : 0) : latest(v));
  return most;
}
/** When something was last practised or written, 0 for never. */
export const lastUsed = (s: State): number => latest(progressOf(s));
const DAY = 86400e3;
/** Whether a date in it lies ahead, so that a clock is wrong: this one or another. A day's grace covers small differences and clocks set as if to another time zone. */
export const isAhead = (s: State, now = Date.now()): boolean => latest(s, ['createdAt', 'updatedAt', 'backupAt']) > now + DAY;
/** Brings the dates back, once the person has checked the clock. A deletion with an impossible date counts as none: nobody can say what it was meant to cover. */
export function setRight(s: State, now = Date.now()): State {
  if (!isAhead(s, now)) return s;
  const back = (k: string, v: unknown) => (typeof v === 'number' && isTime(k) && v > now + DAY ? now : v);
  // `upToNow` may drop what it cannot bring back, which is right for a file, but here everything is kept. Only the general practice needs it: what comes back later moves along.
  return parseState(JSON.parse(JSON.stringify({ ...s, general: upToNow(s, now).general, ...(markAhead(s, now) ? { resetAt: 0 } : {}) }, back)));
}
export const markAhead = (s: State, now = Date.now()): boolean => s.resetAt > now + DAY;

/** Joins two copies that have no history in common. An exam date that only one has is kept: a deletion on the other side says nothing about it. What somebody has asked the app to forget goes on both sides, unlike when a file is loaded. */
export function combine(mine: State, other: State): State {
  const both = parseState(mergeStates(mine, { ...other, resetAt: mine.resetAt })), examDate = both.settings.examDate ?? mine.settings.examDate ?? other.settings.examDate;
  return examDate === both.settings.examDate ? both : { ...both, prefsAt: both.prefsAt + 1, settings: { ...both.settings, examDate } };
}
/** Follows a deletion made on another device: what is here from before it goes. */
export const acceptErase = (s: State, mark: number): State => (mark > s.resetAt ? mergeStates(s, { ...newState(), resetAt: mark }) : s);

export const topicText = (t: Topic): string => JSON.stringify([t.title.trim(), t.points.map(p => p.trim()).filter(Boolean)]);

/** Stands for one version of the topic. */
export const topicMark = (t: Topic): string => keyOf('topic', `${t.at}:${topicText(t)}`);

/**
 * A copy in Drive carries random labels, which tell the devices that have synced with it from those that have not. It also
 * carries marks of the topics that it has held, so that a device can tell whether whoever replaced its topic had seen it.
 */
export interface Copy { ids: string[]; topics: string[]; state: State; ahead: boolean }
export const writeCopy = (s: Shared, ids: readonly string[], topics: readonly string[]): string => exportState(s, { copies: ids, topics });
/** Checks a copy exactly as strictly as an imported file, but leaves its dates as they are. */
export function openCopy(text: string, now = Date.now()): Copy {
  const { state, ...file } = readFile(text);
  // Anything malformed counts as no label, which only ever makes sync more careful.
  const some = (x: unknown, re: RegExp) => (Array.isArray(x) && x.length <= 100 ? x.filter((c): c is string => typeof c === 'string' && re.test(c)) : []);
  return { ids: some(file.copies, /^[0-9a-f]{32}$/), topics: some(file.topics, /^[0-9a-f]{8}$/), state: { ...state, updatedAt: Math.min(state.updatedAt, now + DAY) }, ahead: isAhead(state, now) };
}
