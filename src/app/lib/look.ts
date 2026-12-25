import type { Settings } from './state.ts';
import { PREFIX, store } from './store.ts';

/** The same drawings in two sets of colours, each by night and with the lights up. “system” follows the device. */
export type Look = 'dark' | 'light';
export const lookOf = (theme: Settings['theme'], deviceLight: boolean): Look => (theme === 'system' ? (deviceLight ? 'light' : 'dark') : theme);

/** public/look.js does the same before the app has loaded, so that no page starts in the wrong colours. */
export function applyLook(): void {
  const { palette, theme, text } = store.state.settings, d = document.documentElement.dataset;
  d.palette = palette; d.theme = lookOf(theme, light().matches); d.text = text;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--ground').trim());
}
const light = () => matchMedia('(prefers-color-scheme: light)');
/** Follows the device while the app is open. */
export function followDevice(): void { light().addEventListener('change', applyLook); }

const BEEN = `${PREFIX}been`, IN = `${PREFIX}in`, LAST = `${PREFIX}entrance`;
export type Arrival = 'first' | 'again' | null;
/** Whether to show the door: once for each visit, on the home page only, and all of it only the first time, unless the settings say otherwise. */
export function arrival(at: { hash: string; been: boolean; inside: boolean; plain: boolean; opening: Settings['opening'] }): Arrival {
  if (at.inside || at.plain || at.opening === 'off' || !/^#?\/?(home\/?)?$/.test(at.hash)) return null;
  return at.been && at.opening !== 'full' ? 'again' : 'first';
}
const read = (s: () => Storage, k: string) => { try { return s().getItem(k) !== null; } catch { return false; } };
const note = (s: () => Storage, k: string, v = '1') => { try { s().setItem(k, v); } catch { /* then the door shows again next time */ } };
export function arrive(): Arrival {
  const a = arrival({ hash: location.hash, been: read(() => localStorage, BEEN), inside: read(() => sessionStorage, IN), plain: matchMedia('(forced-colors: active)').matches, opening: store.state.settings.opening });
  if (a !== 'first') inside(false);
  return a;
}
/** Noted once someone has come in, so that a reload before that still shows the door. */
export function inside(been = true): void { note(() => sessionStorage, IN); if (been) note(() => localStorage, BEEN); }

export const lessMovement = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** public/look.js chose one of the entrances, another than last time, and has already asked for its drawing. */
export function chosenWay(ways: string[]): string { const w = document.documentElement.dataset.entrance; return w && ways.includes(w) ? w : ways[0]!; }
/** Remembered on this device only, so that the next one is different. */
export const playing = (way: string): void => note(() => localStorage, LAST, way);
