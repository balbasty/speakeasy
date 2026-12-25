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
/** Changes the route without leaving a history entry, so Back does not re-enter a finished session. */
export const replace = (path: string) => { location.replace(`#/${path}`); };
