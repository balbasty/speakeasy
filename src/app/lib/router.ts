import { useEffect, useState } from 'preact/hooks';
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

/** Every history entry notes which page came before it (`from`), so that the way up can tell whether that was the parent page. */
export function noteHistory() {
  let last: string | null = null;
  const note = () => { if (history.state?.from === undefined) history.replaceState({ from: last }, ''); last = location.hash; leaving = false; };
  note();
  addEventListener('hashchange', note);
}
let leaving = false;
/** Goes to the page above. If the learner came from there, this is one step back; otherwise it takes the place of this page. So the browser's Back never leads down again. */
export function up(path: string) {
  const from: unknown = history.state?.from;
  if (leaving) return; // a second tap before the page has changed
  if (typeof from === 'string' && parseHash(from).join('/') === path) { leaving = true; history.back(); } else replace(path);
}
