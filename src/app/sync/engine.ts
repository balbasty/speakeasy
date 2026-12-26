import { MAX_FILE, examsIn, hasTopic, isBlank, mergeStates, prepOf, sound, type State, type Topic } from '../lib/state.ts';
import { combine, isAhead, lastUsed, lost, markAhead, openCopy, setRight, sharedText, toShared, topicMark, topicMarks, topicText, writeCopy, type Copy } from './copy.ts';
import { DriveError, type Drive, type RemoteFile, type Written } from './drive.ts';

/** A date lies ahead: this device's clock is wrong, or another's was. Nothing has been changed. */
export class DatesAhead extends Error { constructor() { super('dates ahead'); } }
/** Nothing here matches the copies this device knows, so it may be another person's Drive. Nothing has been changed. */
export class OtherCopy extends Error { constructor() { super('another copy'); } }
/**
 * Following a deletion would remove progress: from this device (`here`) for one made elsewhere, or from Drive for one made here
 * that nobody has agreed to send on. `gone` is where it would go from, `last` when that was last used, by the dates it came with.
 * `upTo` is the latest deletion there is. Nothing has been changed.
 */
export class EraseAhead extends Error { constructor(readonly here: boolean, readonly mark: number, readonly gone: State, readonly last: number, readonly upTo: number) { super('erase ahead'); } }
/** This device could not set aside a topic that a newer one replaces. Nothing has been changed. */
export class CannotKeep extends Error { constructor() { super('cannot keep'); } }
/** Files about to be deleted hold something this device lacks (`gone`), or cannot be opened (`shut`). `files` stands for exactly these. Nothing has been changed. */
export class Unseen extends Error { constructor(readonly files: string, readonly gone: State | null, readonly shut: number) { super('unseen'); } }

/** The person has agreed that the deletion `mark`, made here, removes what Drive holds up to `at`. `all`: also from a copy this device has never synced with. */
export interface Consent { mark: number; at: number; all: boolean }
/** A topic, and the exam that it was for. */
export interface Kept { exam: string; topic: Topic }
export interface Local {
  get: () => State;
  /** Applies a change to the newest state there is. Throws if this device has signed out meanwhile, also in another tab. */
  merge: (change: (s: State) => State) => void;
  /** Throws if this device has signed out meanwhile. Asked at the last moment before anything in Drive is changed. */
  still: () => void;
  consent: () => Consent | null;
  /** Keeps topics that a newer one is about to replace. Returns whether that worked. */
  keep: (topics: Kept[]) => boolean;
}
export interface Plan {
  copies: string[]; // the copies it has synced with before
  expect: string[]; // labels of which one must be found before progress is combined. Empty once it is clear that the account is the right one
  topics: string[]; // the marks of the topics when it last synced, one for each exam that has one
  repair?: boolean; // the person has asked to set right dates that lie ahead
  /** Set when the person has just chosen to keep progress: deletions up to `at` no longer count, unless something was deleted here since (the mark is then no longer `mark`). */
  rejoin: { at: number; mark: number } | null;
}
export interface Done { copies: string[]; first: boolean; topics: string[]; mark: number }

/** What one file holds, with marks of the topics it is known to have replaced. */
interface Held { ids: string[]; topics: string[]; state: State; last: number }
/** Files that share a label, and so a common history. */
interface Line { ids: string[]; files: Held[]; state: State }
const meet = (a: string[], b: string[]) => a.some(x => b.includes(x));
const newId = () => crypto.randomUUID().replaceAll('-', '');
/** Nothing may be stored or sent that no app could read again. */
const mergeChecked = (a: State, b: State) => sound(mergeStates(a, b));

function group(files: Held[]): Line[] {
  let lines: Line[] = [];
  for (const f of files) {
    const kin = lines.filter(l => meet(l.ids, f.ids));
    lines = [...lines.filter(l => !kin.includes(l)), { ids: [...new Set([...kin.flatMap(l => l.ids), ...f.ids])], files: [...kin.flatMap(l => l.files), f], state: kin.reduce((s, l) => mergeChecked(s, l.state), f.state) }];
  }
  return lines;
}
/** Which copies share a history with this device, so that a deletion on one side counts on the other. */
type Known = (l: Line) => boolean;
const rejoins = (mine: State, files: Held[], { rejoin }: Plan) => !!rejoin && rejoin.mark === mine.resetAt && files.every(f => f.state.resetAt <= rejoin.at);
function historyOf(mine: State, files: Held[], plan: Plan, consent: Consent | null): { lines: Line[]; known: Known } {
  // Someone who has just chosen to keep progress joins like a new device, and each file by itself, so that no earlier deletion applies, whichever side made it.
  if (rejoins(mine, files, plan)) return { lines: files.map(f => ({ ids: f.ids, files: [f], state: f.state })), known: () => false };
  // Someone who wants everything deleted must not get another copy instead. If it is an unknown one, `heed` asks first.
  return { lines: group(files), known: l => consent?.mark === mine.resetAt || meet(l.ids, plan.copies) };
}

/**
 * Joins this device's progress with what is in Drive. A deletion counts only within a shared history: if this device has never
 * synced with a copy, neither side's old deletion may remove the other's progress. Then the copy's mark is adopted, not this
 * device's, or devices that already know the copy would take it for a new deletion. Where two copies had different marks, only
 * the label with the later one is kept, so that devices from the other join afresh instead of losing what they have.
 */
export function joinCopies(mine: State, lines: Line[], known: Known): { state: State; ids: string[] } {
  const own = lines.filter(known), others = lines.filter(l => !own.includes(l));
  let state = own.reduce((s, l) => mergeChecked(s, l.state), mine);
  const ownMark = state.resetAt;
  if (!lines.length) return { state, ids: [] };
  const mark = Math.max(...(own.length ? [ownMark] : []), ...others.map(l => l.state.resetAt));
  state = others.reduce((s, l) => combine(s, l.state), { ...state, resetAt: mark });
  return { state, ids: lines.filter(l => (own.includes(l) ? ownMark : l.state.resetAt) === mark).flatMap(l => l.ids) };
}

/** Refuses to let a deletion take away what the person has not agreed to lose. Looks at each file: two that share a label can differ, if a deletion was cut short or two writes crossed. */
function heed(mine: State, lines: Line[], after: State, consent: Consent | null, copies: string[]) {
  if (lost(mine, after)) throw new EraseAhead(true, after.resetAt, mine, lastUsed(mine), after.resetAt);
  for (const { ids, state, last } of lines.flatMap(l => l.files)) if (lost(state, after)) {
    if (consent?.mark !== mine.resetAt || last > consent.at || !(consent.all || meet(ids, copies))) throw new EraseAhead(false, mine.resetAt, state, last, after.resetAt);
  }
}
/** The files that a deletion has not emptied. One that is agreed to covers the topic too, and what is known of earlier ones. */
const alive = (lines: Line[], known: Known, after: State) => lines.flatMap(l => l.files.filter(f => f.state.resetAt >= (known(l) ? after : l.state).resetAt));
/**
 * Topics that give way to a newer one, although whoever wrote that one had not seen them. A copy in Drive says which topics it has held,
 * and this device knows the one it last synced. With `keeping`, the person has just chosen to keep what is here, so its topic is never dropped.
 */
function passedOver(mine: State, files: Held[], after: State, last: string[], keeping: boolean): Kept[] {
  return examsIn(mine, ...files.map(f => f.state)).flatMap(exam => {
    const own = prepOf(mine, exam).topic, is = prepOf(after, exam).topic, mark = (t: Topic) => topicMark(exam, t), won = mark(is);
    const all = [{ topic: own, topics: last }, ...files.map(f => ({ topic: prepOf(f.state, exam).topic, topics: f.topics }))];
    const seen = new Set([won, ...all.filter(h => mark(h.topic) === won).flatMap(h => h.topics)]), out = new Map<string, Topic>();
    for (const { topic } of all) if (hasTopic(topic) && (!seen.has(mark(topic)) || (keeping && topic === own)) && topicText(topic) !== topicText(is)) out.set(topicText(topic), topic);
    return [...out.values()].map(topic => ({ exam, topic }));
  });
}

const signature = (files: RemoteFile[]) => files.map(f => `${f.id}:${f.sum}`).join();
const bytes = (text: string) => new TextEncoder().encode(text).length;

/**
 * Reads every copy, merges them here, then writes one back.
 *
 * Nothing is changed, here or there, until every copy in Drive has been read, opened and checked. Drive cannot refuse
 * a write made over someone else's, so the list is compared again just before writing, and once more after it: if another
 * device wrote meanwhile, it all starts again. A write can still be overtaken by one that comes a moment after that look.
 * Its progress is still on that device and returns the next time it syncs.
 */
export async function syncOnce(drive: Drive, local: Local, plan: Plan): Promise<Done> {
  let first: boolean | null = null, wrote: Done | null = null;
  for (let round = 0; ; round++) {
    const files = await drive.list(), found: Copy[] = [];
    let gone = false;
    if (files.some(f => f.size > MAX_FILE)) throw new DriveError('large');
    for (const f of files) {
      let text: string;
      try { text = await drive.read(f.id); } catch (e) { if (e instanceof DriveError && e.kind === 'gone') { gone = true; break; } throw e; }
      found.push(openCopy(text));
    }
    if (gone) { if (round < 3) continue; throw new DriveError('busy'); }
    first ??= !files.length;
    if (wrote) plan = { ...plan, copies: [...plan.copies, ...wrote.copies], topics: wrote.topics }; // it has now synced with what it wrote
    else if (plan.expect.length && (!isBlank(local.get()) || local.consent()) && !found.some(f => meet(f.ids, plan.expect))) throw new OtherCopy();
    if (!plan.repair && (found.some(f => f.ahead) || isAhead(local.get()))) throw new DatesAhead();
    // A copy whose deletion had an impossible date counts as a new one once repaired: every device then joins it afresh, and nobody's progress is taken for deleted.
    const there = found.map((f): Held => (f.ahead ? { ...f, ids: markAhead(f.state) ? [] : f.ids, state: setRight(f.state), last: lastUsed(f.state) } : { ...f, last: lastUsed(f.state) }));

    let ids: string[] = [], stay: Held[] = [], want: State | null = null;
    local.merge(now => {
      const mine = plan.repair ? setRight(now) : now, consent = local.consent(), { lines, known } = historyOf(mine, there, plan, consent), joined = joinCopies(mine, lines, known);
      heed(mine, lines, joined.state, consent, plan.copies);
      stay = alive(lines, known, joined.state);
      const over = passedOver(mine, stay, joined.state, plan.topics, plan.rejoin?.mark === mine.resetAt);
      if (over.length && !local.keep(over)) throw new CannotKeep();
      ids = joined.ids; want = joined.state;
      return joined.state;
    });
    const copies = ids.length ? ids.slice(-20) : [newId()], mine = local.get(), snapshot = toShared(mine), done: Done = { copies, first, topics: topicMarks(mine), mark: mine.resetAt };
    if (!want || sharedText(want) !== sharedText(mine)) throw new Error('not taken in'); // then Drive must not get less than it had
    if (files.length === 1 && !plan.repair && ids.length && sharedText(mine) === sharedText(found[0]!.state)) return done;

    // After a deletion, not even the marks of old topics stay: a device that keeps its progress must not take its topic for replaced.
    const text = writeCopy(snapshot, copies, isBlank(mine) ? [] : [...new Set([...stay.flatMap(f => f.topics), ...stay.flatMap(f => topicMarks(f.state)), ...topicMarks(mine)])].slice(-100));
    if (bytes(text) > MAX_FILE) throw new DriveError('large');
    if (signature(await drive.list()) !== signature(files)) { if (round < 3) continue; throw new DriveError('busy'); }
    local.still();

    // After a deletion the copy gets a new file: Drive keeps earlier versions of a file for weeks, and those would still hold what was deleted.
    let kept: Written;
    if (!files.length || found.some(f => lost(f.state, mine))) kept = await drive.create(text);
    else {
      try { kept = await drive.update(files[0]!.id, text); } catch (e) { if (e instanceof DriveError && e.kind === 'gone' && round < 3) continue; throw e; }
    }
    for (const f of files) if (f.id !== kept.id) await drive.remove(f.id); // what they held is in the copy just written, or was agreed to go
    // Only what is new counts: the list may be a little behind.
    const seen = [...files, kept].map(f => `${f.id}:${f.sum}`);
    if ((await drive.list()).every(f => seen.includes(`${f.id}:${f.sum}`))) return done;
    if (round >= 3) throw new DriveError('busy');
    wrote = done;
  }
}

/** Whether this Drive holds a copy with one of these labels. Files that cannot be read count as no. */
export async function holdsCopy(drive: Drive, labels: string[]): Promise<boolean> {
  for (const f of await drive.list()) {
    if (f.size > MAX_FILE) continue;
    const text = await drive.read(f.id);
    try { if (meet(openCopy(text).ids, labels)) return true; } catch { /* not readable, so not known */ }
  }
  return false;
}
/**
 * Deletes every copy, the ones set aside included. First each is read, and nothing is deleted if one holds something this device
 * lacks, or cannot be opened, unless `agreed` names exactly these files. `begin` is called once deleting starts.
 */
export async function deleteCopies(drive: Drive, local: Pick<Local, 'get' | 'still'>, agreed: string | null, begin: () => void): Promise<void> {
  for (let round = 0; ; round++) {
    const files = await drive.list(true), states: State[] = [];
    let gone = false, shut = 0;
    for (const f of files) {
      let text = '';
      try { if (f.size > MAX_FILE) throw new DriveError('large'); text = await drive.read(f.id); } catch (e) {
        if (e instanceof DriveError && e.kind === 'gone') { gone = true; break; }
        if (!(e instanceof DriveError && e.kind === 'large')) throw e; // it may work later
      }
      try { states.push(openCopy(text).state); } catch { shut++; }
    }
    if (!gone) {
      const more = states.filter(s => lost(s, local.get()));
      if ((more.length || shut) && signature(files) !== agreed) throw new Unseen(signature(files), more.length ? more.reduce((a, b) => { try { return combine(a, b); } catch { return a; } }) : null, shut);
      if (signature(await drive.list(true)) === signature(files)) {
        local.still(); begin();
        for (const f of files) await drive.remove(f.id);
        return;
      }
    }
    if (round >= 3) throw new DriveError('busy'); // another device keeps writing
  }
}
/** Deletes the copies that were set aside, for somebody who has deleted everything. */
export async function dropAside(drive: Drive): Promise<void> {
  const inUse = (await drive.list()).map(f => f.id);
  for (const f of await drive.list(true)) if (!inUse.includes(f.id)) await drive.remove(f.id);
}
/** Makes way for a new copy without deleting the old one. */
export async function setCopiesAside(drive: Drive): Promise<void> {
  for (const f of await drive.list()) await drive.setAside(f.id);
}
