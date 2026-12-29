import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
export const parseHash = (hash: string): string[] => {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  try { return parts.map(decodeURIComponent); } catch { return []; }
};
export function useRoute(): string[] {
  const [hash, set] = useState(location.hash);
  useEffect(() => {
    const on = () => set(location.hash);
    addEventListener('hashchange', on);
    on(); // it may have changed between the first render and now
    return () => removeEventListener('hashchange', on);
  }, []);
  return parseHash(hash);
}
export const go = (path: string) => { location.hash = `#/${path}`; };
/** Changes the route without a new history entry. The note about the page before this one stays true, so it is kept. */
export const replace = (path: string) => { history.replaceState(history.state, '', `#/${path}`); dispatchEvent(new HashChangeEvent('hashchange')); };

/** Every history entry notes which page came before it (`from`), so that the way up can tell whether that was the parent page, and its place in the row (`at`), so that a page with a guard can tell Back from a new page. */
export function noteHistory() {
  let last: string | null = null;
  const note = (e?: Event) => {
    moved ||= !!e;
    const { from, at } = history.state ?? {}, fresh = from === undefined;
    here = typeof at === 'number' ? at : !e ? 0 : fresh ? here + 1 : here - 1; // an entry with a note but no place comes from an older version of the app
    if (fresh || typeof at !== 'number') history.replaceState({ from: fresh ? last : from, at: here }, '');
    before = history.state.from;
    leaving = false;
    if (guard && e) {
      if (here === guard.at) return e.stopImmediatePropagation(); // back again, and the page never knew
      if (guard.wants === null) { guard.wants = here - guard.at; history.go(-guard.wants); e.stopImmediatePropagation(); return guard.ask(); }
      guard = null;
    }
    last = location.hash;
  };
  note();
  addEventListener('hashchange', note); // the first to hear of it, before any page
  // The same address opened again. Some browsers then add an entry without a note, or lose the note, and there is no hashchange. It is the same place, so it gets the same note.
  addEventListener('popstate', () => {
    if (location.hash !== last) return;
    if (history.state === null) history.replaceState({ from: before, at: here }, '');
    else if (leaving) history.back(); // on the way up, from one entry of this page to the other
  });
}
/** The page before this one, if the learner came from it since the app was opened. */
export const cameFrom = (): string | null => (moved && typeof history.state?.from === 'string' ? parseHash(history.state.from).join('/') : null);
let moved = false, here = 0, /** The `from` of this page. */ before: string | null = null, guard: { at: number; wants: number | null; ask: () => void } | null = null;
/**
 * While `on`, whatever leads away inside the app (Back, a link, another address) leads straight back here and sets `asked`, so that the page can ask first.
 * The page stays as it is meanwhile. Whoever leads away once more while `asked` is set gets there. `parent` is the page above.
 */
export function useGuard(on: boolean, parent: string) {
  const [asked, setAsked] = useState(false);
  useLayoutEffect(() => {
    if (!on) return;
    // Opened by its address: Back would leave the app, which cannot be stopped everywhere. So the page above takes a place before this one.
    if (typeof history.state?.from !== 'string') { const mine = location.hash; history.replaceState({ from: null, at: here }, '', `#/${parent}`); history.pushState({ from: before = `#/${parent}`, at: ++here }, '', mine); }
    const own = guard = { at: here, wants: null, ask: () => setAsked(true) };
    return () => { if (guard === own) guard = null; setAsked(false); };
  }, [on]);
  return {
    asked,
    stay() { if (guard) guard.wants = null; setAsked(false); },
    /** To where the learner wanted to go. */
    leave() { const wants = guard?.wants; guard = null; if (wants) history.go(wants); else up(parent); },
    /** The page's own way out, which does not ask. */
    exit() { guard = null; up(parent); },
  };
}
/** While `on`, a computer asks before it closes the page: what is on it is nowhere else. */
export function useUnload(on: boolean) {
  useLayoutEffect(() => {
    if (!on) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', ask);
    return () => removeEventListener('beforeunload', ask);
  }, [on]);
}
let leaving = false;
/** Goes to the page above. If the learner came from there, this is one step back; otherwise it takes the place of this page. So the browser's Back never leads down again. */
export function up(path: string) {
  const from: unknown = history.state?.from;
  if (leaving) return; // a second tap before the page has changed
  if (typeof from === 'string' && parseHash(from).join('/') === path) { leaving = true; history.back(); } else replace(path);
}
