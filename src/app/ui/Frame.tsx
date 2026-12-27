import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';
import { onCat } from '../lib/cat.ts';
import { parentOf } from '../lib/parent.ts';
import { cameFrom, up, useRoute } from '../lib/router.ts';
import { store } from '../lib/store.ts';
import { useUpdates } from '../lib/update.ts';
import { sync } from '../sync/start.ts';
import { usePart } from '../lib/part.ts';
import { Icon, type IconName } from './bits.tsx';
import { HEAD } from './Bar.tsx';

export const NAV: { path: string; name: string; icon: IconName; also?: string[] }[] = [
  { path: 'home', name: 'Home', icon: 'home', also: ['exam'] }, { path: 'practise', name: 'Practise', icon: 'practise' }, { path: 'my-topic', name: 'My topic', icon: 'topic' },
  { path: 'progress', name: 'Progress', icon: 'progress' }, { path: 'settings', name: 'Settings', icon: 'settings', also: ['privacy', 'credits'] },
];
const Mark = () => <svg class="mark" viewBox="-17 -72 34 38" aria-hidden="true"><path class="s-ink" d={HEAD} /><path class="gap" d="M-9.500 -50a3.500 4 0 1 1 7 0 3.500 4 0 0 1 -7 0ZM2.500 -50a3.500 4 0 1 1 7 0 3.500 4 0 0 1 -7 0Z" /></svg>;

/** Navigation around an ordinary page: tabs at the bottom on phones, a bar at the top on wider screens. A page below a tab also has the way up, which stays in view. */
export function Frame({ page, scene, children }: { page: string; scene?: ComponentChildren; children: ComponentChildren }) {
  const Sync = usePart(sync, false), route = useRoute(), parent = page === 'nothing' ? null : parentOf(route, cameFrom()), under = page === 'choose' && parent ? parent.path : page; // the page whose tab is marked
  return (
    <div class="frame" data-page={page}>
      <a class="skip" href="#main" onClick={e => { e.preventDefault(); document.querySelector<HTMLElement>('main h1')?.focus(); }}>Skip to the page</a>
      <nav class="nav" aria-label="Main"><div>
        <a class="brand" href="#/home"><Mark /><span>Speakeasy</span></a>
        <ul>{NAV.map(n => <li key={n.path}><a href={`#/${n.path}`} aria-current={under === n.path || n.also?.includes(under) ? 'page' : undefined}><Icon name={n.icon} /><span>{n.name}</span></a></li>)}</ul>
      </div></nav>
      {parent && <nav class="up" aria-label="Back"><a class="back" href={`#/${parent.path}`} aria-label={`Back to ${parent.name}`} onClick={e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); up(parent.path); }}><Icon name="back" /><span>{parent.name}</span></a></nav>}
      {scene && <div class="scene" aria-hidden="true" onClick={onCat}>{scene}</div>}
      <main id="main"><SaveNotice /><UpdateNotice page={page} />{Sync && <Sync.SyncNotice page={page} />}{children}</main>
    </div>
  );
}

function SaveNotice() {
  const text = store.status === 'newer' ? 'A newer version of the app saved your progress. Reload the page. Until then, nothing you do here is saved.'
    : store.status === 'full' ? 'This browser has no room left, so new progress is not saved. Save a copy in Settings before you close the page.'
    : store.status === 'unavailable' ? 'This browser does not let the app save, perhaps because of private browsing. Your progress lasts until you close the page.'
    : store.rescued ? 'Your saved progress could not be read, so you are starting again. If you have a copy, load it in Settings.'
    : store.refused ? 'The last change could not be saved. The rest of your progress is safe.' : null;
  return text && <div class="strip" role="alert"><Icon name="info" size={20} /><p>{text}</p>{store.status === 'newer' && <button type="button" class="btn" onClick={() => location.reload()}>Reload</button>}</div>;
}
/** Decided as a page opens, so that nothing moves under a finger. Most of the time the app updates unseen and this never shows. */
function UpdateNotice({ page }: { page: string }) {
  const u = useUpdates(), [show, setShow] = useState(false);
  useLayoutEffect(() => { setShow(page !== 'settings' && !!u?.offer()); }, []);
  return u && show && <div class="strip update" role="status"><p><b>New version ready</b></p><button type="button" class="btn" disabled={u.status.wanted} onClick={() => u.now()}>{u.status.wanted ? 'Updating…' : 'Update'}</button><button type="button" class="iconbtn" aria-label="Not now" onClick={() => { u.close(); setShow(false); }}><Icon name="close" size={20} /></button></div>;
}
