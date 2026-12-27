import { Part } from '../lib/part.ts';
import { PREFIX } from '../lib/store.ts';
import { hasReply } from '../boot.ts';

/**
 * Decides when sync is loaded: at once for somebody who uses it or who comes back from Google, and otherwise with the other pages.
 * Nothing else of it is in the file that the first page waits for. See index.ts.
 */
export const CONFIG_KEY = `${PREFIX}sync`, NEXT_KEY = `${PREFIX}sync-next`;
export const sync = new Part(() => import('./Sync.tsx'));
const holds = (s: () => Storage, key: string) => { try { return s().getItem(key) !== null; } catch { return false; } };
/** Whether there is something for it to do now. */
export const wanted = () => hasReply() || holds(() => localStorage, CONFIG_KEY) || holds(() => sessionStorage, NEXT_KEY);
/** The page is about to reload at the learner's request, and should then go on to sync. */
export function syncAfterReload() { try { sessionStorage.setItem(NEXT_KEY, '1'); } catch { /* then they tap Sync again */ } }

let begun = false;
const go = () => { if (begun && sync.now) { begun = false; sync.now.resume(); } };
/** Call once, after the first render. It goes on from where the learner left off before going to Google, as soon as sync is there. */
export function startSync() {
  begun = true; sync.subscribe(go); go();
  const look = () => { if (!sync.now && wanted()) void sync.load(); };
  look();
  addEventListener('storage', e => { if (e.key === CONFIG_KEY) look(); }); // turned on in another tab
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') look(); });
}
