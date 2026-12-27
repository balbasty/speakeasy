import { useEffect, useState } from 'preact/hooks';
import { GOOGLE_CLIENT_ID } from '../../config.ts';
import { claimReply } from '../boot.ts';
import { NewerVersionError, StateError, examsIn, hasTopic, isBlank, prepOf, type State } from '../lib/state.ts';
import { PREFIX, deleteEverything, store } from '../lib/store.ts';
import { readAccount, sameAccount, type Account } from './account.ts';
import { TokenBox, beginSignIn, validClientId, type Reply, type Then } from './auth.ts';
import { acceptErase, combine, lost, markAhead, setRight, sharedText, topicText } from './copy.ts';
import { Drive, DriveError, revoke, type Trouble } from './drive.ts';
import { findEarlier, type Search, type Version } from './earlier.ts';
import { CannotKeep, DatesAhead, EraseAhead, OtherCopy, Unseen, deleteCopies, dropAside, holdsCopy, setCopiesAside, syncOnce, type Consent, type Plan } from './engine.ts';
import { CONFIG_KEY, NEXT_KEY } from './start.ts';
import { keepTopics, olderTopics } from './topics.ts';

/**
 * Optional sync through the app's own hidden folder in the learner's Google Drive. docs/GOOGLE_SYNC.md explains it.
 * What it needs to remember is about this device, so it is kept apart from the progress, which knows nothing of sync.
 */
export const available = validClientId(GOOGLE_CLIENT_ID) && typeof AbortSignal.any === 'function';
export const PERMISSIONS = 'https://myaccount.google.com/permissions';
/** `sync`: see Config. `last-copies`: labels from before signing out. `kept-here`: see keptHere. */
export const LAST_KEY = `${PREFIX}last-copies`, REJOIN_KEY = `${PREFIX}kept-here`;

interface Config {
  lastAt: number | null;
  copies: string[]; // which Drive copies this device has already synced with
  topics: string[]; // the marks of the topics when it last synced, as a sync may drop those for newer ones from here. None after a deletion or a “keep”: if one is in Drive again, somebody has kept it
  account: Account | null; // for show, and to notice a different one. It stays on this device
  erase: (Consent & { leave: boolean }) | null; // a deletion that may reach Drive and the other devices, and has not yet. `leave`: sign out after that
}
export type Ask = { kind: 'account'; was: string | null; now: string | null } | { kind: 'erase'; here: boolean; mark: number; gone: State; last: number; upTo: number } | { kind: 'unseen'; files: string; gone: State | null; shut: number };
export interface Status {
  connected: boolean; lastAt: number | null; busy: boolean; signedIn: boolean;
  erasing: boolean; // everything was deleted here, and Drive has not heard of it yet
  ask: Ask | null; // a decision only the learner can make
  problem: { text: string; startAgain?: boolean; repair?: boolean; newer?: boolean } | null;
  came: { nothing: boolean; email: string | null } | null; // a device without progress has had its first sync
  stray: boolean; // Google answered a sign-in that this window did not start
  note: string | null;
  account: Account | null; // whose sign-in it is, or was last
  asked: boolean; // the last attempt came from a tap, so its outcome is worth showing on any page
  search: Search | null;
}

const date = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const labels = (x: unknown): string[] => (Array.isArray(x) ? x.filter((c): c is string => typeof c === 'string').slice(0, 100) : []);
function readConfig(): Config | null {
  try {
    const x = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null') as Partial<Config> & { topic?: unknown } | null;
    if (!x || typeof x !== 'object') return null;
    const mark = date(x.erase?.mark), at = date(x.erase?.at);
    return { lastAt: date(x.lastAt), copies: labels(x.copies), topics: labels(x.topics ?? [x.topic]), // `topic` is from when there was one exam
      account: readAccount(x.account?.name, x.account?.email), erase: mark !== null && at !== null ? { mark, at, all: x.erase?.all === true, leave: x.erase?.leave === true } : null };
  } catch { return null; }
}
let who: Account | null = null, looked = false, accepted = false, people = 0; // about the current sign-in: who, whether that is known, and whether the learner agreed to combine
let config = available ? readConfig() : null, written = true; // whether the disk holds what `config` does
let status: Status = { connected: !!config, lastAt: config?.lastAt ?? null, erasing: !!config?.erase, busy: false, signedIn: false, ask: null, problem: null, came: null, stray: false, note: null, account: config?.account ?? null, asked: false, search: null };
const listeners = new Set<() => void>();
function set(change: Partial<Status>) { status = { ...status, ...change }; status.account = (status.signedIn && who) || config?.account || null; for (const fn of [...listeners]) fn(); }
function setConfig(c: Config | null) {
  config = c;
  try { if (c) localStorage.setItem(CONFIG_KEY, JSON.stringify(c)); else localStorage.removeItem(CONFIG_KEY); written = true; } catch { written = false; /* sync still works until the page closes */ }
  set({ connected: !!c, lastAt: c?.lastAt ?? null, erasing: !!c?.erase });
}
export const now = (): Status => status;
export function useSync(): Status {
  const [, tick] = useState(status);
  useEffect(() => { const on = () => tick(status); on(); listeners.add(on); return () => { listeners.delete(on); }; }, []);
  return status;
}

const token = new TokenBox(() => lapse());
function lapse() { token.drop(); who = null; looked = false; accepted = false; set({ signedIn: false }); }
let stop = new AbortController(), running: Promise<void> | null = null, timer: ReturnType<typeof setTimeout> | undefined, synced = '';

const SAFE = ' Your progress is safe on this device.'; // not said after everything was deleted
const TROUBLE: Record<Trouble, string> = {
  'signed-out': 'Google’s permission has ended. Tap Sync to sign in again.',
  offline: 'The app could not reach Google Drive. Your progress is safe on this device. Try again when you are online.',
  busy: 'Google Drive is busy. Your progress is safe on this device. Try again in a few minutes.',
  full: 'Your Google storage is full, so the copy in Google Drive was not updated. Your progress is safe on this device.',
  off: 'Google Drive is not switched on for this app at Google, so sync cannot work yet. Your progress is safe on this device.',
  gone: 'The copy in Google Drive was deleted during the sync. Try again.',
  large: 'The copy in Google Drive is larger than this app accepts, so nothing was changed.',
  other: 'Google Drive gave an answer that the app did not understand, so nothing was changed there.',
};
function explain(e: unknown) {
  if (e instanceof OtherCopy) return set({ ask: { kind: 'account', was: config?.account?.email ?? null, now: who?.email ?? null } });
  if (e instanceof EraseAhead) return set({ ask: { kind: 'erase', here: e.here, mark: e.mark, gone: e.gone, last: e.last, upTo: e.upTo } });
  if (e instanceof Unseen) return set({ ask: { kind: 'unseen', files: e.files, gone: e.gone, shut: e.shut } });
  if (e instanceof DatesAhead) return set({ problem: { text: 'Some of your progress has a date in the future, so nothing was changed. First check the date and time on this device. If they are wrong, correct them and sync again. If they are right, another device had the wrong date: tap “Correct the dates”. This keeps your progress.', repair: true } });
  if (e instanceof CannotKeep) return set({ problem: { text: 'You changed your topic on two devices. The newer one would replace the other, and this device has no room to keep both. Nothing was changed. Delete older topics on the page “My topic”, or free some space on the device, then sync again.' } });
  if (e instanceof DriveError) return set({ problem: { text: config?.erase ? TROUBLE[e.kind].replace(SAFE, '') : TROUBLE[e.kind], startAgain: e.kind === 'large' } });
  if (e instanceof NewerVersionError) return set({ problem: { text: 'A newer version of the app saved your progress in Google Drive. Nothing was changed. Update the app on this device, then sync again.', newer: true } });
  if (e instanceof StateError) return set({ problem: { text: 'The app could not read the copy in Google Drive, so nothing was changed. Your progress is safe on this device.', startAgain: true } });
  if (stop.signal.aborted) return;
  set({ problem: { text: 'Something went wrong during the sync. Your progress is safe on this device.' } });
}

/** One job at a time. Everything that talks to Drive goes through here. */
function job(work: (d: Drive, signal: AbortSignal) => Promise<void>): Promise<void> {
  if (running) return running;
  clearTimeout(timer);
  set({ busy: true, problem: null, ask: null, note: null, came: null, stray: false });
  const { signal } = stop;
  running = work(new Drive(() => token.get(), lapse, signal), signal).catch(e => { if (!signal.aborted) explain(e); }).finally(() => { running = null; if (!config) lapse(); set({ busy: false }); });
  return running;
}
/** For something the learner asked for: it waits its turn instead of being swallowed by a sync already under way. */
async function turn() { while (running) await running; }
/** Throws once this device has signed out, also when another tab did it and this one has not been told yet. */
function still(signal: AbortSignal) {
  signal.throwIfAborted();
  if (written && !readConfig()) { recheck(); signal.throwIfAborted(); }
}

/** Finds out once per sign-in whose Drive this is, and tries again next time if that failed. True or false when it can be compared with last time, null when it cannot. */
async function rightAccount(d: Drive): Promise<boolean | null> {
  if (!looked) { const n = people, found = await d.about(); if (n === people) { who = found; looked = !!found; } set({}); }
  return who && config?.account ? sameAccount(who, config.account) : null;
}
/** Labels of copies from before a sign-out. They name nobody, and let the app notice that someone else has signed in since. */
function lastCopies(): string[] { try { return labels(JSON.parse(localStorage.getItem(LAST_KEY) ?? '[]')); } catch { return []; } }
function keepLabels(x: string[]) { try { if (x.length) localStorage.setItem(LAST_KEY, JSON.stringify(x)); else localStorage.removeItem(LAST_KEY); } catch { /* then a change of account goes unnoticed after signing out */ } }

/**
 * Notes that the learner has just brought progress back, or chosen to keep it. Until the next sync has succeeded, deletions made
 * before then do not apply here. Kept on disk, because signing in reloads the page.
 */
let rejoin: Plan['rejoin'] = null;
export function keptHere(at = Date.now()) {
  rejoin = { at, mark: store.state.resetAt };
  if (config) setConfig({ ...config, topics: [], erase: null });
  try { localStorage.setItem(REJOIN_KEY, JSON.stringify(rejoin)); } catch { /* until the page closes. After that, a sync asks */ }
}
function readRejoin(): Plan['rejoin'] {
  try { const x = JSON.parse(localStorage.getItem(REJOIN_KEY) ?? 'null') as { at?: unknown; mark?: unknown } | null, at = date(x?.at), mark = date(x?.mark); if (at !== null && mark !== null) return { at, mark }; } catch { /* as if there were none */ }
  return rejoin;
}
function endRejoin() { rejoin = null; try { localStorage.removeItem(REJOIN_KEY); } catch { /* it no longer matches anything */ } }

/**
 * The learner deleted everything here while the clock was ahead, and Drive has not heard of it. The deletion gets a possible date, and stays
 * a deletion. What it was meant to cover is not certain any more, so the sync asks before it takes anything out of Drive.
 */
function redate() {
  if (!config?.erase || config.erase.mark !== store.state.resetAt || !markAhead(store.state)) return;
  const mark = Date.now();
  store.update(s => ({ ...setRight(s), resetAt: mark }));
  setConfig({ ...config, erase: { ...config.erase, mark, at: 0 } });
}

let paused = false; // whether the sync that ended in a question was a repair
function syncJob(repair = false) {
  return job(async (d, signal) => {
    if (store.status === 'newer') throw new NewerVersionError('newer');
    const right = await rightAccount(d);
    still(signal);
    if (right === false && !accepted) throw new OtherCopy();
    store.external(); // another tab may have moved on
    paused = repair;
    if (repair) redate();
    const bare = isBlank(store.state) && !config?.lastAt, consent = () => (written ? readConfig() : config)?.erase ?? null; // from the disk: another tab may have been told
    const done = await syncOnce(d, {
      get: () => store.state, still: () => still(signal), consent, keep: keepTopics,
      merge: change => { store.update(s => { still(signal); return change(s); }); if ((store.status as string) === 'newer') throw new NewerVersionError('newer'); },
    }, { repair, rejoin: readRejoin(), copies: config?.copies ?? [], expect: right || accepted ? [] : [...(config?.copies ?? []), ...lastCopies()], topics: config?.topics ?? [] });
    still(signal);
    const asked = consent(), over = !!asked && asked.mark <= done.mark;
    const nothing = isBlank(store.state), later = over && done.mark > asked.mark; // `later`: another device has deleted everything after this one
    if (over && asked.leave && (nothing || !later)) { await dropAside(d); still(signal); } // if this fails, the next sync does it
    if (over && asked.leave && nothing && Object.values(store.state.exams).every(e => e.examDate === null)) {
      forgetAll([]); endRejoin();
      return set({ note: 'Your progress is deleted here and in Google Drive. Your other devices will ask you before they delete theirs. You are signed out on this device.' });
    }
    keepLabels([]); endRejoin();
    setConfig({ lastAt: Date.now(), copies: done.copies, topics: done.topics, account: who ?? (accepted ? null : config?.account ?? null), erase: over ? null : asked });
    synced = sharedText(store.state);
    if (over && asked.leave) return set({ note: later ? 'You deleted everything on this device. Since then, another device has saved newer progress in Google Drive, so that is now here too. You are still signed in.' : 'What you deleted is no longer in Google Drive. What you did after that is saved there, so you are still signed in.' });
    set({ note: done.first && !bare ? 'There was no copy in this Google account yet. This device has made the first one.' : null, came: bare ? { nothing, email: status.account?.email ?? null } : null });
  });
}

const UNSAVED = 'This browser does not save your progress. To sign in, you leave this page, and your progress would be lost. Save a copy first, under “Your data”.';
/** When this page last set off for Google. A second sign-in on the way would put its number in place of the first one's, and then the answer to the first fits nothing. */
let left = -Infinity;
const ON_THE_WAY = 5000; // after that, a tap tries again: perhaps the first one did not get through
if (typeof window !== 'undefined') addEventListener('pageshow', e => { if (e.persisted) left = -Infinity; }); // back from Google, on the page as it was
function leaveForGoogle(then: Then, choose = false) {
  if (Date.now() - left < ON_THE_WAY) return;
  if (store.status === 'full' || store.status === 'unavailable') store.update(x => x); // it may work by now
  if (store.status !== 'ok' && store.status !== 'newer' && !isBlank(store.state)) return set({ problem: { text: UNSAVED } });
  if (navigator.onLine === false) return set({ problem: { text: TROUBLE.offline } }); // the browser would show a page of its own
  try {
    left = Date.now();
    location.assign(beginSignIn({ clientId: GOOGLE_CLIENT_ID, redirectUri: location.origin + location.pathname.replace(/index\.html$/, ''), box: sessionStorage, route: location.hash, then, choose, hint: config?.account?.email, now: Date.now() }));
  } catch { left = -Infinity; set({ problem: { text: 'This browser does not let the app start a sign-in, perhaps because of private browsing.' } }); }
}

/** From a tap: straight away while signed in, otherwise by way of Google. The first time, this is also what turns sync on. */
export function syncNow() { set({ asked: true }); if (token.get() && config) void syncJob(); else leaveForGoogle('sync'); }
async function goOn(repair = false) { set({ ask: null, asked: true }); await turn(); if (token.get()) await syncJob(repair); else leaveForGoogle('sync'); }
/** Answers to “is this the right account?”. */
export function combineAccounts() { accepted = true; syncNow(); }
export function otherAccount() { lapse(); set({ ask: null }); leaveForGoogle('sync', true); }
/** Answers to “delete this progress?”. */
export async function keepProgress() {
  if (status.ask?.kind !== 'erase') return;
  keptHere(Math.max(Date.now(), status.ask.upTo));
  await goOn(paused);
}
export async function eraseToo() {
  const { ask } = status;
  if (ask?.kind !== 'erase' || !config) return;
  if (ask.here) { store.update(s => acceptErase(s, ask.mark)); setConfig({ ...config, topics: [] }); }
  // Only what the question was about: something may have come to Drive while it stood there.
  else setConfig({ ...config, topics: [], erase: { mark: ask.mark, at: ask.last, all: true, leave: config.erase?.leave ?? false } });
  await goOn(paused);
}
/** Writes dates that lie ahead anew, and keeps the progress. */
export const repair = () => goOn(true);
export const closeAsk = () => set({ ask: null });

/**
 * By itself while a sign-in lasts: once the learner leaves an exercise or a page where something has changed. Never during an
 * exercise, which fills the screen and may be recording, and never while somebody is typing.
 */
function nudge() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!config || !token.get() || status.ask || running || !document.querySelector('.frame') || document.activeElement?.matches('input[type=text], textarea') || sharedText(store.state) === synced) return;
    set({ asked: false }); void syncJob();
  }, 3000);
}

/** Forgets the sign-in and everything that came with it. `keep` are labels to recognise the account by, or null when another tab has seen to it. */
function forgetAll(keep: string[] | null) {
  halt(); people++; synced = '';
  if (keep) keepLabels(keep);
  if (keep) setConfig(null); else { config = null; set({ connected: false, lastAt: null, erasing: false }); }
  set({ ask: null, problem: null, note: null, came: null, stray: false, search: null });
}
/** Ends the sign-in and everything under way with it. */
function halt() { stop.abort(); stop = new AbortController(); clearTimeout(timer); lapse(); }
/** Signs out here. The copy in Drive stays, and so does the progress on this device. */
export function signOut() { forgetAll([...new Set([...(config?.copies ?? []), ...lastCopies()])]); }

/** “Delete everything” on this device only. It signs out first, so nothing of it can reach the copy in Drive. */
export async function eraseHere(): Promise<void> { if (available) forgetAll([]); endRejoin(); await deleteEverything(); }
/** “Delete everything”, here at once, and in Drive with the next sync, which starts now. Each other device asks before it follows. */
export async function eraseEverywhere(): Promise<void> {
  if (!config?.copies.length) return eraseHere(); // it has never synced, so there is nothing of it in Drive
  const rest = deleteEverything([CONFIG_KEY]); // the progress is gone when this returns, and what takes longer goes on
  endRejoin();
  setConfig({ ...config, topics: [], erase: { mark: store.state.resetAt, at: Date.now(), all: false, leave: true } });
  set({ ask: null, search: null });
  try { await rest; } finally { if (store.status === 'ok') await goOn(); }
}

const UNTOUCHED: Partial<Record<Trouble, string>> = {
  'signed-out': 'Google’s permission has ended, so nothing was deleted. Try again to sign in.',
  offline: 'The app could not reach Google Drive, so nothing was deleted. Try again when you are online.',
  busy: 'Google Drive is busy, so nothing was deleted. Try again in a few minutes.',
};
/** Deletes the copy, ends the app's access and signs out here. Goes by way of Google if the sign-in has ended. `agreed` names files that the learner has said may go. */
export async function signOutEverywhere(agreed: string | null = null) {
  set({ asked: true, ask: null });
  await turn();
  if (!token.get()) return leaveForGoogle('delete');
  await job(async (d, signal) => {
    const right = await rightAccount(d), known = [...(config?.copies ?? []), ...lastCopies()], alive = () => still(signal);
    let begun = false;
    try {
      if (right === false || (right === null && known.length && !(await holdsCopy(d, known)))) return set({ problem: { text: 'This is not the Google account that this device used for sync, or the app could not recognise its copy. Nothing was deleted. Sign in with the account you used before, then try again.' } });
      await deleteCopies(d, { get: () => store.state, still: alive }, agreed, () => { begun = true; });
    } catch (e) {
      if (begun || !(e instanceof DriveError)) throw e;
      return set({ problem: { text: UNTOUCHED[e.kind] ?? 'The app could not read everything in Google Drive, so nothing was deleted. Try again later.' } });
    }
    const t = token.get(), ended = t ? await revoke(t) : false;
    forgetAll([]);
    set({ note: ended ? 'The copy in Google Drive is deleted, and the app can no longer use your Google account.' : 'The copy in Google Drive is deleted. The app could not end its access from here. You can do that in your Google account.' });
  });
}
/** For a copy that cannot be read: sets it aside in Drive, then makes a new one from this device. */
export async function startAgain() {
  await turn();
  if (!token.get()) return syncNow();
  let done = false;
  await job(async (d, signal) => { const right = await rightAccount(d); still(signal); if (right === false && !accepted) throw new OtherCopy(); await setCopiesAside(d); accepted = true; done = true; });
  await turn();
  if (done && config) await syncJob();
}

/** Looks for earlier versions in Drive. Only after a sync under this sign-in, so that it is certain whose they are. */
export async function lookEarlier() { await turn(); set({ asked: false }); if (token.get()) await job(async d => { set({ search: null }); set({ search: await findEarlier(d) }); }); else syncNow(); }
/** After a file was loaded: that is the learner's latest word, so an earlier deletion elsewhere does not undo it. */
export function loaded() { if (config && !config.erase) keptHere(); }
/** Whether bringing this version back would add something. */
export const adds = ({ state }: Version, now: State): boolean => lost(state, now) || examsIn(state).some(id => { const { topic } = prepOf(state, id); return hasTopic(topic) && ![prepOf(now, id).topic, ...olderTopics().filter(t => t.exam === id).map(t => t.topic)].some(t => topicText(t) === topicText(topic)); });
/** Combines an earlier version with what is here. An older topic goes to the older topics, because the one here is newer. Returns whether that worked. */
export async function bringBack({ state }: Version): Promise<boolean> {
  try {
    const next = combine(store.state, setRight(state)), over = examsIn(store.state, state).flatMap(exam => [store.state, state].map(s => ({ exam, topic: prepOf(s, exam).topic })).filter(({ topic }) => hasTopic(topic) && topicText(topic) !== topicText(prepOf(next, exam).topic)));
    if (over.length && !keepTopics(over)) return false;
    store.update(s => combine(s, setRight(state)));
  } catch { return false; }
  if (store.refused) return false;
  keptHere();
  await goOn();
  return true;
}

const REPLY: Record<Extract<Reply, { kind: 'failed' }>['reason'], string> = {
  denied: 'You did not give the app access, so nothing was changed in Google Drive. Everything else works without it.',
  scope: 'Google did not give the app access to its own folder, so nothing was changed there. If you try again, leave that box ticked.',
  mismatch: 'The app could not match that sign-in to this window, so it was not used. Try again.',
  other: 'Google could not complete the sign-in. Try again.',
};
function takeNext(): boolean { try { const on = sessionStorage.getItem(NEXT_KEY) === '1'; sessionStorage.removeItem(NEXT_KEY); return on; } catch { return false; } }

/** Picks up where the learner left off before going to Google. Call once, after the first render. */
export function resume() {
  const r = claimReply(), next = takeNext();
  if (!available) return;
  addEventListener('hashchange', nudge);
  if (!r) { if (next && config) syncNow(); return; }
  if (r.kind === 'stray') return set({ stray: true });
  set({ asked: true });
  if (r.kind === 'failed') return set({ problem: { text: REPLY[r.reason] } });
  token.set(r.token, r.expiresAt);
  set({ signedIn: !!token.get() });
  if (r.then === 'delete') return void signOutEverywhere();
  if (!config) setConfig({ lastAt: null, copies: [], topics: [], account: null, erase: null });
  void syncJob();
}
/** Takes in what another tab has made of the settings. A sign-in does not outlive signing out, or a change of account. */
function recheck() {
  const next = readConfig(), email = (c: Config | null) => c?.account?.email.toLowerCase() ?? '';
  if (!next) { if (config) forgetAll(null); return; }
  if (config && email(config) !== email(next)) { halt(); set({ ask: null, problem: null, came: null, search: null }); }
  config = next;
  set({ connected: true, lastAt: next.lastAt, erasing: !!next.erase });
}
if (available && typeof window !== 'undefined') {
  addEventListener('storage', e => { if (e.key === CONFIG_KEY || e.key === null) recheck(); });
  // A page that was asleep, or kept while the learner was elsewhere, hears of no change.
  const back = () => { if (written) recheck(); };
  addEventListener('pageshow', e => { if (e.persisted) back(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') back(); });
}
