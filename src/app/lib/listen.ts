import { elapsed, newClock, pause as rest, run, type Clock } from './clock.ts';
import type { Exam, HeardPhase, Listen } from './types.ts';
import { HEARD } from './types.ts';

/**
 * The course of a listening: what is said, what is heard, and how long the pauses are. It plays nothing itself. The screen plays the sound of the cue that is on, and tells how it went.
 * An exercise (`solo`) and the exam share it. In the exam nothing can be stopped, changed or heard a third time, only interrupted from outside.
 */

/** `of`: which of the things to hear it belongs to, or -1 for the beginning and the end of a part. `answer`: an exercise waits here until the learner checks. */
export type Cue = { part: HeardPhase; of: number } & (
  | { is: 'say'; ids: string[] }
  | { is: 'hear'; id: string; time: 1 | 2 }
  | { is: 'wait'; ms: number; why: 'pause' | 'read' | 'between' | 'check' }
  | { is: 'answer' });
export interface Thing { phase: HeardPhase; item: Listen }
export interface Course { solo: boolean; things: readonly Thing[]; cues: readonly Cue[] }

/** Seconds, from the official recordings: docs/CONTENT.md. `rules`: after the instructions, where the time to read begins at once for some parts. `number`: after “Conversation One”. `context`: after the sentence about it. `between`: after the first time, and `after`: after the second. `last`: after the very last. */
export const PAUSES: Record<HeardPhase, { title: number; rules: number; number: number; context: number; between: number; after: number; last: number }> = {
  finish: { title: 2, rules: 10, number: 2, context: 0, between: 5, after: 5, last: 10 },
  dialogues: { title: 2, rules: 2, number: 2, context: 15, between: 10, after: 2, last: 2 },
  notes: { title: 2, rules: 30, number: 0, context: 0, between: 10, after: 10, last: 10 },
  debate: { title: 2, rules: 60, number: 0, context: 0, between: 5, after: 10, last: 10 },
};
/** Between two lines of the instructions. */
const LINES = 2;
/** Who is announced again before the second time, by number, and where a tone comes instead. */
const NUMBERED: readonly HeardPhase[] = ['finish', 'dialogues'], BEEPS: Partial<Record<HeardPhase, readonly (1 | 2)[]>> = { notes: [1], debate: [1, 2] };

const say = (part: HeardPhase, of: number, id: string): Cue => ({ part, of, is: 'say', ids: [id] });
/** Without the pauses that are none. */
const clean = (cues: Cue[]) => cues.filter(c => c.is !== 'wait' || c.ms > 0);
const hear = ({ item }: Thing, part: HeardPhase, of: number, beep: string, number: string | undefined): [first: Cue[], second: Cue[]] => {
  const p = PAUSES[part], once = (time: 1 | 2): Cue[] => [...(BEEPS[part]?.includes(time) ? [say(part, of, beep)] : []), { part, of, is: 'hear', id: item.recording.id, time }];
  const again: Cue[] = part === 'finish' && number ? [say(part, of, number), { part, of, is: 'wait', ms: p.number * 1000, why: 'pause' }] : [];
  return [once(1), [{ part, of, is: 'wait', ms: p.between * 1000, why: 'between' }, ...again, ...once(2)]];
};
/** The exam: the parts of one set, exactly as the official recording goes. */
export function courseOf(exam: Exam, set: string): Course {
  const { lines, sets } = exam.heard!, chosen = sets.find(s => s.id === set)!, things: Thing[] = [], cues: Cue[] = [];
  HEARD.forEach((part, n) => {
    const p = PAUSES[part], ids = [chosen[part]].flat(), rules = lines.rules[n]!;
    cues.push(say(part, -1, lines.titles[n]!.id), { part, of: -1, is: 'wait', ms: p.title * 1000, why: 'pause' });
    rules.forEach((l, i) => cues.push(say(part, -1, l.id), { part, of: -1, is: 'wait', ms: (i < rules.length - 1 ? LINES : p.rules) * 1000, why: i < rules.length - 1 || p.rules <= 2 ? 'pause' : 'read' }));
    ids.forEach((id, i) => {
      const item = exam[part]!.items.find(x => x.id === id)!, of = things.push({ phase: part, item }) - 1, number = NUMBERED.includes(part) ? lines.numbers[i]!.id : undefined, [first, second] = hear(things[of]!, part, of, lines.beep.id, number);
      if (number) cues.push(say(part, of, number), { part, of, is: 'wait', ms: p.number * 1000, why: 'pause' });
      if (item.context) cues.push(say(part, of, item.context.id), { part, of, is: 'wait', ms: p.context * 1000, why: 'read' });
      cues.push(...first, ...second, { part, of, is: 'wait', ms: (i < ids.length - 1 ? p.after : p.last) * 1000, why: 'check' });
    });
    cues.push(say(part, -1, lines.ends[n]!.id));
  });
  return { solo: false, things, cues: clean(cues) };
}
/** An exercise: one thing after the other, each with its time to read, and marked before the next one. The instructions stand on the page. It begins with the title of the part: a phone lets a page make sounds only after one that a tap has started. */
export function exerciseOf(exam: Exam, part: HeardPhase, items: readonly Listen[]): Course {
  const p = PAUSES[part], { lines } = exam.heard!, things = items.map(item => ({ phase: part, item }));
  return { solo: true, things, cues: things.flatMap((t, of) => {
    const [first, second] = hear(t, part, of, lines.beep.id, undefined);
    return clean([...(of ? [] : [say(part, of, lines.titles[HEARD.indexOf(part)]!.id)]), ...(t.item.context ? [say(part, of, t.item.context.id)] : []), { part, of, is: 'wait', ms: (t.item.context ? p.context : p.rules) * 1000, why: 'read' }, ...first, ...second, { part, of, is: 'answer' }]);
  }) };
}
/** Every sound that a course needs, to be there before it begins. */
export const soundsIn = (c: Course): string[] => [...new Set(c.cues.flatMap(x => (x.is === 'say' ? x.ids : x.is === 'hear' ? [x.id] : [])))];

/** `held`: it stands still, because the learner wanted that (`pause`), or because something from outside stopped it (`cut`). `free`: the time to read has no end. `go`: changes whenever the sound of the cue must begin. */
export interface Hearing {
  course: Course; at: number; go: number; wait: Clock; used: Clock; held: 'pause' | 'cut' | null; free: boolean;
  plays: Readonly<Record<string, number>>; cuts: number; restarts: number; // how often each recording has begun; interruptions; recordings that had to begin again after one
  again: readonly string[]; silent: readonly string[]; checked: readonly string[]; // ids of the things to hear: begun again by the learner, without a sound, and marked
}
export const cueOf = (m: Hearing): Cue | null => m.course.cues[m.at] ?? null;
export const isOver = (m: Hearing) => m.at >= m.course.cues.length;
/** What is heard now, or was last: the page shows its questions. */
export const thingOf = (m: Hearing): Thing | null => { const c = cueOf(m); return c && c.of >= 0 ? m.course.things[c.of]! : null; };
const has = (xs: readonly string[], x: string) => (xs.includes(x) ? xs : [...xs, x]);

/** Another cue begins. A recording counts as heard from its first moment. */
function enter(m: Hearing, at: number, now: number): Hearing {
  const c = m.course.cues[at], id = c?.is === 'hear' ? c.id : null;
  return { ...m, at, go: m.go + 1, free: false, held: null, wait: c?.is === 'wait' ? run(newClock(), now) : newClock(), used: c ? run(m.used, now) : rest(m.used, now), plays: id ? { ...m.plays, [id]: (m.plays[id] ?? 0) + 1 } : m.plays };
}
export const listen = (course: Course, now: number): Hearing => enter({ course, at: 0, go: 0, wait: newClock(), used: newClock(), held: null, free: false, plays: {}, cuts: 0, restarts: 0, again: [], silent: [], checked: [] }, 0, now);
/** The time that is left of a pause, in milliseconds. Null when nothing is counted down. */
export const left = (m: Hearing, now: number): number | null => { const c = cueOf(m); return c?.is === 'wait' && !m.free ? Math.max(0, c.ms - elapsed(m.wait, now)) : null; };
/** The time goes on. */
export const tick = (m: Hearing, now: number): Hearing => (!m.held && left(m, now) === 0 ? enter(m, m.at + 1, now) : m);
/** The sound that began as number `go` has ended. A late word about an earlier one changes nothing. */
export const ended = (m: Hearing, go: number, now: number): Hearing => (go === m.go && !m.held && ['say', 'hear'].includes(cueOf(m)?.is ?? '') ? enter(m, m.at + 1, now) : m);
/** There is no such sound. The narrator is left out. A recording is left out both times, and what belongs to it is not counted. */
export function noSound(m: Hearing, go: number, now: number): Hearing {
  const c = cueOf(m); if (go !== m.go || m.held) return m;
  if (c?.is !== 'hear') return ended(m, go, now);
  const last = m.course.cues.findLastIndex(x => x.of === c.of && x.is === 'hear'), { item } = m.course.things[c.of]!, { [c.id]: n = 1, ...plays } = m.plays;
  return enter({ ...m, silent: has(m.silent, item.id), plays: n > 1 ? { ...plays, [c.id]: n - 1 } : plays }, last + 1, now);
}

const still = (m: Hearing, held: 'pause' | 'cut', now: number): Hearing => ({ ...m, held, wait: rest(m.wait, now), used: rest(m.used, now) });
/** Something runs that can be stopped: a sound, or a pause that is counted down. */
export const isRunning = (m: Hearing): boolean => { const c = cueOf(m); return !!c && !m.held && c.is !== 'answer' && !(c.is === 'wait' && m.free); };
/** The learner stops an exercise for a moment. */
export const halt = (m: Hearing, now: number): Hearing => (m.course.solo && isRunning(m) ? still(m, 'pause', now) : m);
/** The page was hidden, or something else took the sound. */
export const cut = (m: Hearing, now: number): Hearing => (isRunning(m) ? { ...still(m, 'cut', now), cuts: m.cuts + 1 } : m);
/** On from where it stopped. `lost`: the device no longer has the sound, so that one begins again. `heard`: some of it had been heard. */
export function goOn(m: Hearing, lost: boolean, now: number, heard = true): Hearing {
  if (!m.held) return m;
  const c = cueOf(m), sound = c?.is === 'say' || c?.is === 'hear';
  return { ...m, held: null, wait: c?.is === 'wait' ? run(m.wait, now) : m.wait, used: run(m.used, now), ...(lost && sound && { go: m.go + 1 }), ...(lost && heard && c?.is === 'hear' && { restarts: m.restarts + 1 }) };
}

/* ---------- Only in an exercise ---------- */
/** As much time to read as the learner likes. */
export const moreTime = (m: Hearing, now: number): Hearing => { const c = cueOf(m); return m.course.solo && !m.held && c?.is === 'wait' && c.why === 'read' ? { ...m, free: true, wait: rest(m.wait, now) } : m; };
/** The pause ends now: the recording begins, or comes for the second time. */
export const soon = (m: Hearing, now: number): Hearing => (m.course.solo && !m.held && cueOf(m)?.is === 'wait' ? enter(m, m.at + 1, now) : m);
export const isChecked = (m: Hearing) => { const t = thingOf(m); return !!t && m.checked.includes(t.item.id); };
/** Whether the answers can be marked: the recording was heard once, or there is none. */
export const canCheck = (m: Hearing): boolean => { const c = cueOf(m), t = thingOf(m); return m.course.solo && !!c && !!t && !isChecked(m) && (c.is === 'answer' || (c.is === 'wait' && c.why === 'between') || (c.is === 'hear' && c.time === 2) || (c.is === 'say' && m.course.cues.slice(0, m.at).some(x => x.of === c.of && x.is === 'hear'))); };
/** The answers are marked, and the time stands still until the next one. */
export function check(m: Hearing, now: number): Hearing {
  if (!canCheck(m)) return m;
  const of = cueOf(m)!.of, x = enter(m, m.course.cues.findIndex(c => c.of === of && c.is === 'answer'), now);
  return { ...x, used: rest(x.used, now), checked: has(m.checked, m.course.things[of]!.item.id) };
}
/** Where one recording of an exercise begins. The title of the part, at the very start, does not come again. */
const beginning = (m: Hearing, of: number) => m.course.cues.findIndex((x, i) => i > 0 && x.of === of);
/** The same thing from its beginning. It is then heard more than twice, so it no longer counts. */
export function startAgain(m: Hearing, now: number): Hearing {
  const c = cueOf(m), t = thingOf(m); if (!m.course.solo || !c || !t || isChecked(m) || !m.plays[t.item.recording.id]) return m;
  return enter({ ...m, again: has(m.again, t.item.id) }, beginning(m, c.of), now);
}
/** The recording did not come. Perhaps it does now. */
export function tryAgain(m: Hearing, now: number): Hearing { const c = cueOf(m), t = thingOf(m); return c && t && !isChecked(m) && m.silent.includes(t.item.id) ? enter({ ...m, silent: m.silent.filter(x => x !== t.item.id) }, beginning(m, c.of), now) : m; }
/** After the marks: the next thing, or the end. */
export const onward = (m: Hearing, now: number): Hearing => (isChecked(m) ? enter(m, m.at + 1, now) : m);

/** What counts: marked, heard no more than twice, and not without a sound. */
export const counts = (m: Hearing, id: string): boolean => m.checked.includes(id) && !m.again.includes(id) && !m.silent.includes(id);
/** The parts of an exam whose last recording has been heard to its end. If the exam ends early, only these are kept. */
export const partsHeard = (m: Hearing): HeardPhase[] => HEARD.filter(p => { const last = m.course.cues.findLastIndex(c => c.part === p && c.is === 'hear'); return last >= 0 && m.at > last; });
/** Where it stands, in numbers: which of how many in its part, and the first or the second time. */
export function placeOf(m: Hearing): { part: HeardPhase; n: number; of: number; time: 0 | 1 | 2 } | null {
  const c = cueOf(m); if (!c) return null;
  const own = m.course.things.flatMap((t, i) => (t.phase === c.part ? [i] : [])), begun = m.course.cues.slice(0, m.at + 1).filter(x => x.of === c.of && x.is === 'hear').length;
  return { part: c.part, n: own.indexOf(c.of) + 1, of: own.length, time: (c.of < 0 ? 0 : begun) as 0 | 1 | 2 };
}
