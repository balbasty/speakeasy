import { useEffect } from 'preact/hooks';
import { syncAfterReload } from '../sync/index.ts';
import { useUpdates } from '../lib/update.ts';

/**
 * For what only a newer version of the app can do. Looks for one at once, and changes to it with one tap: a plain reload would mostly bring back the
 * version that the service worker has stored. `sync`: goes on to sync after that. `none` is said when there is no newer one.
 */
export function GetNew({ sync = false, none }: { sync?: boolean; none?: string }) {
  const u = useUpdates(), { check = 'unknown', ready = null, wanted = false } = u?.status ?? {};
  useEffect(() => { void u?.look(true); }, [u]);
  if (u && !ready && (check === 'checking' || check === 'loading')) return <p role="status">Getting the newest version…</p>;
  const says = ready || !none ? '' : check === 'current' ? none : check === 'failed' ? 'The app could not look for a new version. Try again when you are online.' : '';
  return <>{says && <p role="status">{says}</p>}<div class="row"><button type="button" class="btn main" disabled={wanted} onClick={() => { if (sync) syncAfterReload(); if (ready) u!.now(); else location.reload(); }}>{wanted ? 'Updating…' : `${ready ? 'Update' : 'Reload'}${sync ? ' and sync' : ''}`}</button></div></>;
}
