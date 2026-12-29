import { useEffect, useState } from 'preact/hooks';
import { CHAT_CACHE, EXAMINER_CACHE, SOUND_MODEL_CACHE } from '../../config.ts';
import { NewerVersionError, combineWith, erase, mergeStates, newState, parseState, type State } from './state.ts';

export const PREFIX = 'speakeasy:';
export const TRIAL_PREFIX = 'speakeasy-trial:'; // a trial of speech models that is gone, but devices may still hold what it saved
export const KEY = `${PREFIX}state`, RESCUE_KEY = `${PREFIX}unreadable`;
/** The examiner's sounds and the general practice: src/app/sw.js keeps them. */
const SOUND_CACHE = 'speakeasy:sounds';
export type SaveStatus = 'ok' | 'unavailable' | 'full' | 'newer';
const quota = (e: unknown) => e instanceof DOMException && /quota/i.test(e.name);

/**
 * Holds the state and mirrors it to localStorage. Every update first adopts whatever another tab has written, applies the
 * change to that, and writes back at once, so two open tabs add to each other instead of overwriting.
 */
export class Store {
  state: State = newState();
  status: SaveStatus = 'ok';
  rescued = false; // what was saved could not be read and has been set aside
  refused = false; // the last change would have left something unreadable, so it was not made
  private raw: string | null = null; // last text known to be on disk
  private listeners = new Set<() => void>();
  constructor(private disk: () => Storage) { this.pull(); }

  /** Takes in what is on disk. Returns false when writing now would lose what is there. */
  private pull(): boolean {
    if (this.status === 'newer') return false;
    let raw: string | null;
    try { raw = this.disk().getItem(KEY); } catch { this.status = 'unavailable'; return false; }
    if (raw === null || raw === this.raw) return true;
    try {
      const disk = parseState(JSON.parse(raw));
      // If the last save failed, both hold something the other lacks. If the disk could not be read until now, the two never met.
      this.state = this.status === 'ok' ? disk : this.raw === null ? combineWith(disk, this.state) : parseState(mergeStates(this.state, disk));
      this.raw = raw;
      return true;
    } catch (e) {
      if (e instanceof NewerVersionError) { this.status = 'newer'; return false; }
      if (this.rescue(raw)) { this.rescued = true; return true; }
      this.status = 'unavailable';
      return false;
    }
  }
  /** Keeps text that cannot be read, so that it is not written over. Never replaces an earlier rescue. */
  private rescue(raw: string): boolean {
    try {
      const held = this.disk().getItem(RESCUE_KEY);
      if (held === null) this.disk().setItem(RESCUE_KEY, raw);
      return held === null || held === raw;
    } catch { return false; }
  }

  update(change: (s: State) => State): void {
    const safe = this.pull(), next = { ...change(this.state), updatedAt: Date.now() };
    try { parseState(next); this.refused = false; } catch { this.refused = true; this.emit(); return; } // what is saved stays readable
    this.state = next;
    if (safe) this.write(JSON.stringify(next));
    this.emit();
  }
  private write(raw: string) {
    try { this.disk().setItem(KEY, raw); this.raw = raw; this.status = 'ok'; } catch (e) { this.status = quota(e) ? 'full' : 'unavailable'; }
  }
  /** Deletes what this app and that trial have in this kind of storage, but for `keep`. Other apps on the same address keep theirs. */
  wipe(keep: readonly string[] = []): void {
    this.pull();
    try { const d = this.disk(); for (const k of Object.keys(d)) if ((k.startsWith(PREFIX) || k.startsWith(TRIAL_PREFIX)) && !keep.includes(k)) d.removeItem(k); } catch { /* nothing there to reach */ }
    this.raw = null; this.rescued = this.refused = false;
    this.state = erase(this.state);
    this.write(JSON.stringify(this.state));
    this.emit();
  }

  /** Another tab wrote or cleared the state. */
  external(): void {
    const before = this.raw;
    this.pull();
    if (this.raw !== before) this.emit();
  }
  subscribe(fn: () => void): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit() { this.state = { ...this.state }; for (const fn of [...this.listeners]) fn(); }
}

export const store = new Store(() => window.localStorage);
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === KEY) store.external(); });

export function useStore(): State {
  const [, seen] = useState(store.state);
  useEffect(() => { const on = () => seen(store.state); on(); return store.subscribe(on); }, []);
  return store.state;
}

/** Tells a download that is still running to stop. */
export const DELETED = 'speakeasy-deleted';
/** Lets the voices of other people go, with the wish to have them. The usual voices and the general practice stay, because the app needs them without a connection. */
async function dropPeople(): Promise<void> {
  const kept = await caches.open(SOUND_CACHE), sets = new Set<string>(), mine = (await kept.keys()).filter(({ url }) => {
    const [, person, exam] = /\/audio\/people\/([^/]+)\/([^/]+)\//.exec(url) ?? [], set = exam ? `${exam}/${person}` : /\/wanted\/([^/]+\/[^/]+)$/.exec(url)?.[1];
    if (set) sets.add(set); return !!set;
  });
  // The worker first: it may be storing one of them right now, and stops when it hears this.
  if (sets.size) (await navigator.serviceWorker?.getRegistration())?.active?.postMessage(Object.fromEntries([...sets].map(s => [s, 'drop'])));
  await Promise.all(mine.map(r => kept.delete(r)));
}
/** Deletes everything the app and the trial pages have saved, also the one that is gone, except the app's own files and usual sounds. */
export async function deleteEverything(keep?: readonly string[]): Promise<void> {
  store.wipe(keep);
  dispatchEvent(new Event(DELETED));
  try { for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX) || k.startsWith(TRIAL_PREFIX)) sessionStorage.removeItem(k); } catch { /* nothing there to reach */ }
  for (const name of await caches.keys()) if (name.startsWith(TRIAL_PREFIX) || name === EXAMINER_CACHE || name === CHAT_CACHE || name === SOUND_MODEL_CACHE) await caches.delete(name);
  if ((await caches.keys()).includes(SOUND_CACHE)) await dropPeople();
}
