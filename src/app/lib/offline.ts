import { useEffect, useState } from 'preact/hooks';
import type { ExamId } from './types.ts';

/** What the service worker says about the examiner's sound files. `why` is set when an attempt to store them all fell short. */
export type Why = 'failed' | 'full' | 'stale' | 'replaced';
export interface Stored { have: number; total: number; state: 'part' | 'busy' | 'done'; why?: Why; /** Only for the general practice: its bytes, and whether somebody has asked for all of it. */ size?: number; wanted?: boolean }
export const WHY: Partial<Record<Why, string>> = {
  failed: 'The sounds could not be downloaded. Check your connection, then try again.', full: 'There is not enough room on this device. Free some space, then try again.', stale: 'The app was being updated. Reload the page, then try again.',
};
/** `starting` until the worker has answered, `none` where the browser will not run one. */
export type Offline = Stored | { state: 'starting' } | { state: 'none' };

let status: Offline = { state: 'starting' }, more: Stored | null = null, registration: ServiceWorkerRegistration | null = null;
let exam: ExamId | null = null; // whose voice is stored
let tapped = false, again = 0, watch: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
const set = (s: Offline) => { status = s; for (const fn of [...listeners]) fn(); };
// Until this version the only voice was called `sounds`, and the worker of that version may still be in charge. To be removed after one release.
const OLD: ExamId = 'gese-7';
const send = (ask: 'fill' | 'look') => { if (exam) registration?.active?.postMessage({ [exam]: ask, ...(exam === OLD && { sounds: ask }) }); };
type Heard = Partial<Record<string, Stored>> | null;
const saving = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
/** The sounds of the general practice: only when somebody asks for all of them. */
export const removeMore = () => registration?.active?.postMessage({ more: 'drop' });
export const downloadMore = () => { tapped = true; if (more) more = { ...more, state: 'busy', why: undefined }; for (const fn of [...listeners]) fn(); registration?.active?.postMessage({ more: 'fill' }); };
function heardMore(s: Stored) { more = s.state === 'part' && !s.why && more?.state === 'part' && more.have === s.have ? { ...s, why: more.why } : s; for (const fn of [...listeners]) fn();
  // Whoever has downloaded everything gets the sounds that an update has added or changed, without another tap.
  if (more.state === 'part' && more.wanted && !more.why && topUps-- > 0 && !saving()) registration?.active?.postMessage({ more: 'fill' });
  if (more.state === 'done' && more.wanted) void persist();
}
let topUps = 3;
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
  sw.addEventListener('message', e => { const said = e.data as Heard, s = (exam ? said?.[exam] : undefined) ?? (exam === OLD ? said?.sounds : undefined); if (s) heard(s); if (said?.more) heardMore(said.more); });
  sw.addEventListener('controllerchange', () => { if (registration) { again = 0; topUps = 3; settled(auto); settled(lookMore); } }); // a new version may bring new files
  addEventListener('online', () => { if (status.state === 'part') auto(); if (more?.wanted && more.state === 'part') { more = { ...more, why: undefined }; topUps = 3; lookMore(); } });
  const start = () => { sw.register('./sw.js', { updateViaCache: 'none' }).catch(() => { if (!sw.controller) set({ state: 'none' }); /* the app works without it */ }); };
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
  void sw.ready.then(r => { registration = r; send('look'); settled(auto); settled(lookMore); });
}
const lookMore = () => registration?.active?.postMessage({ more: 'look' });
const settled = (then: () => void) => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => then(), { timeout: 10000 }) : then()), 2000);

export function download() { tapped = true; again = 0; if (status.state === 'part') heard({ ...status, state: 'busy', why: undefined }); send('fill'); }
export function useOffline(): Offline {
  const [, tick] = useState(status);
  useEffect(() => { const on = () => tick(status); on(); listeners.add(on); send('look'); return () => { listeners.delete(on); }; }, []);
  return status;
}
/** The same for the general practice, or null until the worker has answered. It asks again while it is storing, because a browser may stop the worker. */
export function useMore(): Stored | null {
  const [, tick] = useState<object>({});
  useEffect(() => {
    const on = () => tick({}), look = () => registration?.active?.postMessage({ more: 'look' }), timer = setInterval(() => { if (more?.state === 'busy' || !more) look(); }, 3000);
    listeners.add(on); look();
    return () => { clearInterval(timer); listeners.delete(on); };
  }, []);
  return more;
}
