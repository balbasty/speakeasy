import { elapsed, inWords, newClock, pause, run as goOn, type Clock } from '../lib/clock.ts';
import type { Practice } from '../lib/state.ts';
import { PREFIX } from '../lib/store.ts';
import { leastUsed, type Chance } from '../lib/talk.ts';
import type { Exam, ExamId } from '../lib/types.ts';
import { quietly } from '../../untrusted.ts';
import { formOf, placeOf, type Form } from './forms.ts';
import { KINDS, sectionsHere } from './kinds.ts';
import { isPlayed, markOf, type Mark } from './mark.ts';
import { isSpoken } from './say.ts';
import type { Story } from './story.ts';
import { fewestOf, isWritten } from './text.ts';
import { hadEach } from './told.ts';
import { KIND_IDS, type Item, type Kind, type Section, type SectionId } from './types.ts';

/**
 * A section of the test, or all of it, with the clocks of the test. It is plain data, and Test.tsx lets the page follow it. The sound (once.ts) and the microphone (say.ts) of the item on the screen
 * have states of their own. Whatever they say, and whatever somebody taps, names the place of its item: what comes too late finds another place, and changes nothing.
 */

/* ---------- What is in it ---------- */
export { sectionsHere, type Section };
export const sectionOfItem = (form: Form, i: Item): SectionId => placeOf(form, i.kind).section;
/** The items of a section, in the order of the test, and of each kind those that were used least. */
export const sectionOf = (e: Exam, id: SectionId, uses: (id: string) => number, random: Chance = Math.random): Item[] => sectionsHere(e).filter(s => s.id === id).flatMap(s => s.blocks.flatMap(b => leastUsed(e.bank!.filter(i => i.kind === b.kind), i => uses(i.id), b.count, random)));
export const testOf = (e: Exam, uses: (id: string) => number, random: Chance = Math.random): Item[] => sectionsHere(e).flatMap(s => sectionOf(e, s.id, uses, random));
export const countIn = (s: Section): number => s.blocks.reduce((n, b) => n + b.count, 0);
/** What stands together: the sections of a run, each with the places of its items. */
export function partsOf(form: Form, items: readonly Item[]): { id: SectionId; from: number; to: number }[] {
  const out: { id: SectionId; from: number; to: number }[] = [];
  items.forEach((i, at) => { const id = sectionOfItem(form, i), last = out.at(-1); if (last?.id === id) last.to = at + 1; else out.push({ id, from: at, to: at + 1 }); });
  return out;
}

/* ---------- Where it has got to ---------- */
/**
 * `ready`: it begins with a tap, at the item `at`. `item`: that one is on the screen. `held`: the one before it has ended by itself while the page was hidden, and this one waits until somebody looks.
 * `break`: a section is over, and `at` is the first item of the next. `over`: the end.
 * `form`: what the test does with each kind. `clock`: the time used of the clock that the items of a section share, and `left` what each section had left when its clock began to run here. `from`: when the item came. `pid`: the practice of the items of one kind that is going on.
 */
export interface Sit { form: Form; mode: 'section' | 'test'; items: readonly Item[]; at: number; is: 'ready' | 'item' | 'held' | 'break' | 'over'; from: number; left: readonly number[]; clock: Clock; pid: string | null; since: number; ended: number; rest: number; cuts: number }

const place = (form: Form, id: SectionId) => form.sections.indexOf(id), isShared = (form: Form, i: Item | undefined) => !!i && placeOf(form, i.kind).clock.is === 'shared';
const clocksOf = (e: Exam): number[] => formOf(e).sections.map(id => Math.round((e.course?.sections.find(s => s.id === id)?.clock ?? 0) * 60_000));
export const sit = (e: Exam, mode: Sit['mode'], items: readonly Item[], now: number): Sit => ({ form: formOf(e), mode, items, at: 0, is: 'ready', from: now, left: clocksOf(e), clock: newClock(), pid: null, since: now, ended: 0, rest: 0, cuts: 0 });
export const itemOf = (s: Sit): Item | null => (s.is === 'item' ? s.items[s.at] ?? null : null);
/** What is left of the clock of the section, or null while there is none. */
export const leftIn = (s: Sit, now: number): number | null => (s.is === 'item' && isShared(s.form, s.items[s.at]) ? Math.max(0, s.left[place(s.form, sectionOfItem(s.form, s.items[s.at]!))]! - elapsed(s.clock, now)) : null);
/** The clock of the section has run out. The item on the screen counts as it stands, and then comes `up`. */
export const isUp = (s: Sit, now: number): boolean => leftIn(s, now) === 0;

/** Puts the clock away: what it has used is taken off. */
const stopped = (s: Sit, now: number): Sit => { const used = elapsed(s.clock, now), was = s.items[Math.min(s.at, s.items.length - 1)]; return used && was ? { ...s, clock: newClock(), left: s.left.map((ms, k) => (k === place(s.form, sectionOfItem(s.form, was)) ? Math.max(0, ms - used) : ms)) } : { ...s, clock: newClock() }; };
/** The item comes on the screen. */
const shows = (s: Sit, now: number): Sit => ({ ...s, is: 'item', from: now, ended: 0, clock: isShared(s.form, s.items[s.at]) ? goOn(s.clock, now) : pause(s.clock, now) });
/** From a tap: the first item, the next one after an interruption, or the first of the next section after a break. Where there is no item, it is over. */
export const begin = (s: Sit, now: number): Sit => (!s.items[s.at] ? stop(s, now) : s.is === 'ready' || s.is === 'held' || s.is === 'break' ? shows({ ...s, rest: s.rest + (s.ended ? Math.max(0, now - s.ended) : 0) }, now) : s);
/** To the item at the place `to`. A new section begins with a tap, so there is a break before it. */
function onward(s: Sit, to: number, now: number, seen: boolean): Sit {
  const was = s.items[s.at]!, next = s.items[to], pid = next?.kind === was.kind ? s.pid : null;
  if (!next || sectionOfItem(s.form, next) !== sectionOfItem(s.form, was)) return { ...stopped(s, now), at: to, pid: null, is: next ? 'break' : 'over', ended: now };
  return seen ? shows({ ...s, at: to, pid }, now) : { ...s, at: to, pid, is: 'held' };
}
/** The item at the place `at` is done, and there is no way back to it. `seen`: somebody looks at the page. If not, the next one waits, so that a call or a locked screen costs one item and not all of them. */
export const done = (s: Sit, at: number, now: number, seen = true): Sit => (s.is === 'item' && s.at === at ? onward(s, at + 1, now, seen) : s);
export const looks = (s: Sit, now: number): Sit => (s.is === 'held' ? shows(s, now) : s);
/** The time of the section is over: what was not shown stays away. */
export const up = (s: Sit, now: number): Sit => (isUp(s, now) ? onward(s, partsOf(s.form, s.items).find(p => s.at < p.to)!.to, now, true) : s);
/** Something came between: a call has cut the sound or the recording. */
export const cut = (s: Sit): Sit => ({ ...s, cuts: s.cuts + 1 });
/** Somebody ends it here. The item on the screen is not counted. */
export const stop = (s: Sit, now: number): Sit => (s.is === 'over' ? s : { ...stopped(s, now), is: 'over', pid: null, ended: s.ended || now });
/** Without those that have no sound here. Only what is still to come can go. If nothing is left of the section, there is a break before the next one. */
export function without(s: Sit, gone: ReadonlySet<string>, now: number): Sit {
  if (s.is === 'item' || s.is === 'over') return s; const items = s.items.filter((i, k) => k < s.at || !gone.has(i.id)), was = items[s.at - 1], next = items[s.at];
  if (!next) return { ...s, items, is: 'over', pid: null, ended: s.ended || now };
  return s.is !== 'break' && was && sectionOfItem(s.form, was) !== sectionOfItem(s.form, next) ? { ...s, items, is: 'break', pid: null, ended: now } : { ...s, items };
}

/* ---------- The note ---------- */
/**
 * How far somebody got, so that a reload does not end the test. In the memory of the tab only: “Delete everything” takes it, and nothing exports or syncs it. Numbers and ids, never an answer, a text or a sound.
 * `at`: the item on the screen, or the first of the next section after a break. `left`: the milliseconds of the clock of each section. `ended`: when the last section was over, or 0 while one is going on.
 * `rest`: the milliseconds of the breaks. `cuts`: how often something came between. `block`: the practice of the kind that is going on, so that it is continued and not doubled. What it has so far is in the practice itself.
 * `held`: the item `at` was never on the screen, because it waits for somebody to look. So nothing is lost.
 */
export interface RunNote { exam: ExamId; mode: Sit['mode']; since: number; ids: string[]; at: number; left: number[]; ended: number; rest: number; cuts: number; block: string | null; held: boolean }
export const RUN = `${PREFIX}run`;
export const OLDEST = 4 * 3600e3, IDS = 80;
type Disk = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function noteOf(s: Sit, exam: ExamId, now: number): RunNote { const x = stopped(s, now); return { exam, mode: s.mode, since: s.since, ids: s.items.map(i => i.id), at: s.at, left: x.left.map(Math.round), ended: s.ended, rest: Math.round(s.rest), cuts: s.cuts, block: s.pid, held: s.is === 'held' }; }
/** Where nothing can be saved, the test goes on, and only a reload begins again. */
export const writeRun = (n: RunNote, disk: () => Disk = () => sessionStorage): void => { quietly(() => disk().setItem(RUN, JSON.stringify(n))); };
export const dropRun = (disk: () => Disk = () => sessionStorage): void => { quietly(() => disk().removeItem(RUN)); };
const count = (x: unknown, most: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= most;
/** What the note says, if it is one of this exam, whole, not too old, and of items that are still here. `is`: `ready` after an interruption, and `at` is then the item that was lost. `held`: nothing was lost, and `at` is the next one. */
export function readRun(e: Exam, now: number, disk: () => Disk = () => sessionStorage): Sit | null {
  const x = quietly(() => JSON.parse(disk().getItem(RUN) ?? 'null') as Partial<Record<keyof RunNote, unknown>> | null); if (!x || typeof x !== 'object' || x.exam !== e.id) return null;
  const { mode, since, ids, at, left, ended, rest, cuts, block, held } = x, most = clocksOf(e), form = formOf(e);
  if ((mode !== 'section' && mode !== 'test') || !count(since, now) || now - since > OLDEST || !count(ended, now) || (ended && ended < since) || !count(rest, OLDEST) || !count(cuts, 1000)) return null;
  if (!Array.isArray(ids) || !ids.length || ids.length > IDS || new Set(ids).size !== ids.length || !ids.every(i => typeof i === 'string' && /^[\w-]{1,80}$/.test(i)) || !count(at, ids.length - 1)) return null;
  if (!Array.isArray(left) || left.length !== most.length || !left.every((ms, k) => count(ms, most[k]!)) || (block !== null && (typeof block !== 'string' || !/^[\w-]{1,80}$/.test(block))) || typeof held !== 'boolean') return null;
  const by = new Map((e.bank ?? []).map(i => [i.id, i])), items = ids.flatMap(i => by.get(i as string) ?? []), order = items.map(i => KIND_IDS.indexOf(i.kind)), parts = partsOf(form, items);
  if (items.length !== ids.length || order.some((k, n) => n > 0 && k < order[n - 1]!) || (mode === 'section' && parts.length > 1) || (ended && !parts.some(p => p.from === at && at > 0)) || (held && (ended || parts.some(p => p.from === at)))) return null;
  return { form, mode, items, at, is: ended ? 'break' : held ? 'held' : 'ready', from: now, left: left as number[], clock: newClock(), pid: block as string | null, since, ended, rest, cuts };
}
/** After an interruption: on with the item behind the one that was lost. Its section may be over with it, and also when its clock has nothing left. */
export function past(s: Sit, now: number): Sit {
  if (s.is !== 'ready') return s; const id = sectionOfItem(s.form, s.items[s.at]!), end = partsOf(s.form, s.items).find(p => s.at < p.to)!.to, next = s.items[s.at + 1], none = isShared(s.form, next) && next && sectionOfItem(s.form, next) === id && s.left[place(s.form, id)] === 0, to = none ? end : s.at + 1, x = onward(cut(s), to, now, true);
  return x.is === 'item' ? { ...x, is: 'ready', clock: newClock() } : x;
}

/* ---------- What is stored ---------- */
/** What came of one item. `words`: null for a text on paper. */
export interface Got { mark?: Mark; secs: number; words?: number | null }
/** What came of the item that an interruption took away. One that the app marks was shown, and counts as one without an answer. What was said or written is gone, and nobody knows if there was anything: so it is not counted. */
export const lostOf = (i: Item): Got => (isPlayed(i) ? { mark: markOf(i, {}), secs: 1 } : { secs: 0, words: 0 });
/**
 * One practice for each kind of a section, saved again after every item under the same id, with at least one more second. An item of which nothing can be counted changes nothing: nobody spoke, or there is no text.
 * Unlike a round it counts from the first item on, because the test has only one or two of many kinds.
 */
export function practiceWith(before: Practice | null, item: Item, { mark, secs, words }: Got, now: number): Practice | null {
  if (before?.about.includes(item.id) || (!mark && (isSpoken(item) ? secs <= 0 : isWritten(item) && words !== null && (words ?? 0) < fewestOf(item.kind)))) return before;
  const score: [number, number] | undefined = mark && [(before?.score?.[0] ?? 0) + mark.points, (before?.score?.[1] ?? 0) + mark.of], all = typeof words === 'number' ? (before?.words ?? 0) + words : before?.words;
  return { id: before?.id ?? crypto.randomUUID(), at: before?.at ?? now, phase: item.kind, about: [...(before?.about ?? []), item.id], secs: Math.min(4 * 3600, (before?.secs ?? 0) + Math.max(1, Math.round(secs))), turns: (before?.turns ?? 0) + Number(isSpoken(item)), ticked: before?.ticked ?? [], missed: before?.missed ?? [], markedAt: before?.markedAt ?? 0, ...(score && score[1] > 0 && { score }), ...(all !== undefined && { words: Math.min(20000, all) }) };
}
/** What somebody says of a story, question by question, in the practice that has it. `null`: that practice is not here, or nothing changes. */
export function withHad(practices: readonly Practice[], { items, since }: Pick<Sit, 'items' | 'since'>, story: Story, had: readonly (boolean | null)[]): { id: string; ticked: string[]; missed: string[] } | null {
  const p = practices.find(p => p.phase === story.kind && p.at >= since && p.about.includes(story.id) && p.about.every(id => items.some(i => i.id === id))); if (!p) return null;
  const all = hadEach(story, story.asks.map(() => true)).ticked, now = hadEach(story, had), rest = (keys: readonly string[]) => keys.filter(k => !all.includes(k));
  return { id: p.id, ticked: [...rest(p.ticked), ...now.ticked], missed: [...rest(p.missed), ...now.missed] };
}
/** The practice that is going on, if it is one of this run. What the note says is not believed. */
export const goingOn = (practices: readonly Practice[], s: Sit): Practice | null => practices.find(p => p.id === s.pid && p.phase === s.items[s.at]?.kind && p.at >= s.since && p.about.every(id => s.items.some(i => i.id === id))) ?? null;

/* ---------- Afterwards ---------- */
export interface Line { kind: Kind; text: string | null }
/** What became of each kind, from the practices that were saved, section by section. Nothing is added up over them. `unseen`: how many had no turn, because the time was over or somebody ended it. */
export function resultsOf(practices: readonly Practice[], { form, items, since }: Pick<Sit, 'form' | 'items' | 'since'>): { id: SectionId; lines: Line[]; unseen: number }[] {
  const ids = new Set(items.map(i => i.id)), own = practices.filter(p => p.at >= since && p.about.length > 0 && p.about.every(id => ids.has(id)));
  return partsOf(form, items).map(({ id, from, to }) => {
    const all = items.slice(from, to), kinds = [...new Set(all.map(i => i.kind))], counted = new Set(own.flatMap(p => p.about));
    return { id, unseen: all.filter(i => isShared(form, i) && !counted.has(i.id)).length, lines: kinds.map(kind => {
      const ps = own.filter(p => p.phase === kind), n = all.filter(i => i.kind === kind).length, did = ps.reduce((k, p) => k + p.about.length, 0), sum = (f: (p: Practice) => number) => ps.reduce((k, p) => k + f(p), 0), part = did < n ? `, in ${did} of ${n}` : ''; if (!did) return { kind, text: null };
      if (KINDS[kind].marked === 'exact') return { kind, text: `${sum(p => p.score?.[0] ?? 0)} of ${sum(p => p.score?.[1] ?? 0)} points${part}` };
      if (KINDS[kind].marked === 'self') { const had = sum(p => p.ticked.length), of = had + sum(p => p.missed.length); return { kind, text: `${inWords(sum(p => p.secs))} of speaking${part}${kind === 'hear-answer' && of ? `. By your own check, ${had} of ${of} right` : ''}` }; }
      return { kind, text: `${ps.every(p => p.words === undefined) ? 'By hand' : `${sum(p => p.words ?? 0)} words`}${part}` };
    }) };
  });
}
