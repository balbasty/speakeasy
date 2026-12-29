import { useEffect, useState } from 'preact/hooks';
import type { ExamId } from './types.ts';

/** What the service worker says about the examiner's sound files. `why` is set when an attempt to store them all fell short. */
export type Why = 'failed' | 'full' | 'stale' | 'replaced';
export interface Stored { have: number; total: number; state: 'part' | 'busy' | 'done'; why?: Why; /** Only for what somebody has to ask for: its bytes, and whether somebody has asked for all of it. */ size?: number; wanted?: boolean }
export const WHY: Partial<Record<Why, string>> = {
  failed: 'The sounds could not be downloaded. Check your connection, then try again.', full: 'There is not enough room on this device. Free some space, then try again.', stale: 'The app was being updated. Reload the page, then try again.',
};
/** `starting` until the worker has answered, `none` where the browser will not run one. */
export type Offline = Stored | { state: 'starting' } | { state: 'none' };

/** The sets that nobody gets without asking: the general practice, and the voices of other people, called `<exam>/<person>`. */
export const MORE = 'more', packOf = (exam: ExamId, person: string) => `${exam}/${person}`;
const extra = new Map<string, Stored>(), topUps = new Map<string, number>(), TOP_UPS = 3;
/** The voice that has been chosen, which is stored as the exam's own is, and those that are only looked at. */
let chosen: string | null = null;
const watched = new Set<string>([MORE]);
let status: Offline = { state: 'starting' }, registration: ServiceWorkerRegistration | null = null;
let exam: ExamId | null = null; // whose voice is stored
let tapped = false, again = 0, watch: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
const changed = () => { for (const fn of [...listeners]) fn(); };
const set = (s: Offline) => { status = s; changed(); };
// Until this version the only voice was called `sounds`, and the worker of that version may still be in charge. To be removed after one release.
const OLD: ExamId = 'gese-7';
const send = (ask: 'fill' | 'look') => { if (exam) registration?.active?.postMessage({ [exam]: ask, ...(exam === OLD && { sounds: ask }) }); };
type Heard = Partial<Record<string, Stored>> | null;
export const saving = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
/** Such a set, only when somebody asks for all of it. */
const ask = (sets: Iterable<string>, what: 'look' | 'fill' | 'drop') => registration?.active?.postMessage(Object.fromEntries([...sets].map(s => [s, what])));
export const removeExtra = (of: string) => ask([of], 'drop');
export const downloadExtra = (...of: string[]) => { tapped = true; for (const o of of) { const s = extra.get(o); if (s && s.state !== 'done') extra.set(o, { ...s, state: 'busy', why: undefined }); watched.add(o); } changed(); ask(of, 'fill'); };
export const extraOf = (of: string): Stored | null => extra.get(of) ?? null;
/** Whether all of it is on this device, as far as the worker has said. */
export const isHere = (of: string): boolean => extra.get(of)?.state === 'done';
function heardExtra(of: string, s: Stored) {
  const was = extra.get(of), now = s.state === 'part' && !s.why && was?.state === 'part' && was.have === s.have ? { ...s, why: was.why } : s; extra.set(of, now); changed();
  // Whoever has downloaded everything gets the sounds that an update has added or changed, without another tap. So does whoever has chosen this voice.
  const left = topUps.get(of) ?? TOP_UPS;
  if (now.state === 'part' && (now.wanted || of === chosen) && !now.why && left > 0 && !saving()) { topUps.set(of, left - 1); ask([of], 'fill'); }
  if (now.state === 'done' && now.wanted) void persist();
}
/** Whose voice is chosen for the exam in use, by the name of its set, or null for the usual one. It comes by itself, unless the device has been asked to use less data. */
export function chosenVoice(of: string | null) {
  if (of === chosen) return;
  chosen = of; if (!of) return;
  watched.add(of); topUps.delete(of); ask([of], 'look');
}
/** Asks what of these is on this device. */
export function lookAtExtras(of: readonly string[]) { for (const o of of) watched.add(o); ask(of, 'look'); }
/** Starts by itself, unless the device has been asked to use less data. */
const auto = () => send(saving() ? 'look' : 'fill');

function heard(s: Stored) {
  const was = status;
  // Merely looking says nothing about the last attempt, so its outcome stays in view until something changes.
  set(s.state === 'part' && !s.why && was.state === 'part' && was.have === s.have ? { ...s, why: was.why } : s);
  clearInterval(watch);
  // A browser may stop the worker at any time. Asking now and then notices, and it picks up where it left off.
  if (s.state === 'busy') watch = setInterval(() => send('look'), 5000);
  else if (s.state === 'part' && !s.why && was.state === 'busy' && again++ < 2) send('fill');
  if (s.state === 'done') void persist();
}
/** Asks the browser not to clear the app away when space runs low. Firefox would ask the person, so there it waits for a tap. */
async function persist() {
  if (!tapped && navigator.userAgent.includes('Firefox/')) return;
  try { if (!await navigator.storage.persisted()) await navigator.storage.persist(); } catch { /* it stays as it was */ }
}

/** The exam that the learner prepares for: only its voice is stored without being asked. The voice of another exam stays where it is. `null`: this version of the app does not have it. */
export function soundsFor(id: ExamId | null) {
  if (id === exam) return;
  exam = id; again = 0; clearInterval(watch);
  if (status.state === 'none') return;
  set({ state: 'starting' });
  if (registration) { send('look'); settled(auto); }
}
/** Installs the service worker, then has it store every sound file of the exam once the page has settled. Called once the app is open. */
export function startOffline(id: ExamId | null) {
  soundsFor(id);
  const sw = import.meta.env.PROD ? navigator.serviceWorker as ServiceWorkerContainer | undefined : undefined;
  if (!sw) return set({ state: 'none' });
  sw.addEventListener('message', e => { const said = e.data as Heard, s = (exam ? said?.[exam] : undefined) ?? (exam === OLD ? said?.sounds : undefined); if (s) heard(s); for (const o of watched) { const x = said?.[o]; if (x) heardExtra(o, x); } });
  sw.addEventListener('controllerchange', () => { if (registration) { again = 0; topUps.clear(); settled(auto); settled(lookMore); } }); // a new version may bring new files
  addEventListener('online', () => { if (status.state === 'part') auto(); for (const [o, s] of extra) if ((s.wanted || o === chosen) && s.state === 'part') extra.set(o, { ...s, why: undefined }); topUps.clear(); lookMore(); });
  const start = () => { sw.register('./sw.js', { updateViaCache: 'none' }).catch(() => { if (!sw.controller) set({ state: 'none' }); /* the app works without it */ }); };
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
  void sw.ready.then(r => { registration = r; send('look'); settled(auto); settled(lookMore); });
}
const lookMore = () => ask(watched, 'look');
const settled = (then: () => void) => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => then(), { timeout: 10000 }) : then()), 2000);

export function download() { tapped = true; again = 0; if (status.state === 'part') heard({ ...status, state: 'busy', why: undefined }); send('fill'); }
export function useOffline(): Offline {
  const [, tick] = useState(status);
  useEffect(() => { const on = () => tick(status); on(); listeners.add(on); send('look'); return () => { listeners.delete(on); }; }, []);
  return status;
}
/** The same for sets that somebody has to ask for: null until the worker has answered. It asks again while it is storing, because a browser may stop the worker. */
export function useExtras(of: readonly string[]): (Stored | null)[] {
  const [, tick] = useState<object>({}), key = of.join();
  useEffect(() => {
    const on = () => tick({}), open = () => of.filter(o => { const s = extra.get(o); return !s || s.state === 'busy'; }), timer = setInterval(() => { const o = open(); if (o.length) ask(o, 'look'); }, 3000);
    listeners.add(on); lookAtExtras(of);
    return () => { clearInterval(timer); listeners.delete(on); };
  }, [key]);
  return of.map(extraOf);
}
export const useMore = (): Stored | null => useExtras([MORE])[0]!;
