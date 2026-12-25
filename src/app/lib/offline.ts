import { useEffect, useState } from 'preact/hooks';

/** What the service worker says about the examiner's sound files. `why` is set when an attempt to store them all fell short. */
export type Why = 'failed' | 'full' | 'stale' | 'replaced';
export interface Stored { have: number; total: number; state: 'part' | 'busy' | 'done'; why?: Why }
/** `starting` until the worker has answered, `none` where the browser will not run one. */
export type Offline = Stored | { state: 'starting' } | { state: 'none' };

let status: Offline = { state: 'starting' }, more: Stored | null = null, registration: ServiceWorkerRegistration | null = null;
let tapped = false, again = 0, watch: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
const set = (s: Offline) => { status = s; for (const fn of [...listeners]) fn(); };
const send = (sounds: 'fill' | 'look') => registration?.active?.postMessage({ sounds });
const saving = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
/** The sounds of the general practice: only when somebody asks for all of them. */
export const downloadMore = () => { if (more) more = { ...more, state: 'busy', why: undefined }; for (const fn of [...listeners]) fn(); registration?.active?.postMessage({ more: 'fill' }); };
function heardMore(s: Stored) { more = s.state === 'part' && !s.why && more?.state === 'part' && more.have === s.have ? { ...s, why: more.why } : s; for (const fn of [...listeners]) fn(); }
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

/** Installs the service worker, then has it store every sound file once the page has settled. */
export function startOffline() {
  const sw = import.meta.env.PROD ? navigator.serviceWorker as ServiceWorkerContainer | undefined : undefined;
  if (!sw) return set({ state: 'none' });
  sw.addEventListener('message', e => { const s = (e.data as { sounds?: Stored } | null)?.sounds; if (s) heard(s); const m = (e.data as { more?: Stored } | null)?.more; if (m) heardMore(m); });
  sw.addEventListener('controllerchange', () => { if (registration) { again = 0; settled(auto); } }); // a new version may bring new files
  addEventListener('online', () => { if (status.state === 'part') auto(); });
  addEventListener('load', () => { sw.register('./sw.js', { updateViaCache: 'none' }).catch(() => { if (!sw.controller) set({ state: 'none' }); /* the app works without it */ }); });
  void sw.ready.then(r => { registration = r; send('look'); settled(auto); });
}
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
