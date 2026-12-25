import { PREFIX, store } from './store.ts';

/** The app is a room at night. “Light” is the same room with the lights up. A theme that was never chosen means dark, the look of the app. */
export type Look = 'dark' | 'light';
export const lookOf = (theme: string): Look => (theme === 'light' ? 'light' : 'dark');
/** Two sets of colours for the same drawings, to choose from: add ?palette=b to the address. Only for the design sample. */
export const PALETTE = new URLSearchParams(location.search).get('palette') === 'b' ? 'b' : 'a';

export function applyLook(): void {
  const { theme, text } = store.state.settings, d = document.documentElement.dataset;
  d.theme = lookOf(theme); d.text = text; d.palette = PALETTE;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--ground').trim());
}

const BEEN = `${PREFIX}been`, IN = `${PREFIX}in`;
export type Arrival = 'first' | 'again' | null;
/** Whether to show the door: once for each visit, on the home page only, and all of it only the first time. */
export function arrival(at: { hash: string; been: boolean; inside: boolean; still: boolean; plain: boolean }): Arrival {
  if (at.inside || at.plain || !/^#?\/?(home\/?)?$/.test(at.hash)) return null;
  return !at.been ? 'first' : at.still ? null : 'again';
}
const read = (s: () => Storage, k: string) => { try { return s().getItem(k) !== null; } catch { return false; } };
const note = (s: () => Storage, k: string) => { try { s().setItem(k, '1'); } catch { /* then the door shows again next time */ } };
export function arrive(): Arrival {
  const a = arrival({ hash: location.hash, been: read(() => localStorage, BEEN), inside: read(() => sessionStorage, IN), still: matchMedia('(prefers-reduced-motion: reduce)').matches, plain: matchMedia('(forced-colors: active)').matches });
  if (a !== 'first') inside(false);
  return a;
}
/** Noted once someone has come in, so that a reload before that still shows the door. */
export function inside(been = true): void { note(() => sessionStorage, IN); if (been) note(() => localStorage, BEEN); }
