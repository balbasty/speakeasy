import { useEffect, useState } from 'preact/hooks';
import { canLock } from '../../check/alone.ts';
import { isObject, quietly } from '../../untrusted.ts';
import { SOUND_CHECK } from '../../config.ts';
import { PREFIX } from '../lib/store.ts';

/**
 * Whether this device checks the sounds after a round. It belongs to the device, like its memory, so it is never part of a saved copy.
 * `got`: the files were here once, so if they are gone, the browser has removed them. `stops`: how often in a row the page died during a check. `no`: the learner said no, so the app does not offer it again. `told`: the learner knows that the app has switched it off.
 */
export interface Choice { on: boolean; got: boolean; no: boolean; stops: number; told: boolean }
const KEY = `${PREFIX}check`, BUSY = `${PREFIX}check:busy`, CHANGED = 'speakeasy-check';
/** So many in a row switch the check off. */
export const MOST_STOPS = 2;

export function readChoice(json: string | null | undefined): Choice {
  const o = quietly(() => JSON.parse(json ?? 'null') as unknown), { on, got, no, stops, told } = isObject(o) ? o : {} as Record<string, unknown>;
  return { on: on === true, got: got === true, no: no === true, told: told === true, stops: Number.isInteger(stops) && (stops as number) > 0 ? Math.min(stops as number, MOST_STOPS) : 0 };
}
/** Whether the app has the check, and this browser can run it. */
export const possible = () => SOUND_CHECK && canLock() && 'caches' in globalThis && typeof WebAssembly === 'object';
export const choice = (): Choice => readChoice(quietly(() => localStorage.getItem(KEY)));
export function choose(change: Partial<Choice>): void {
  quietly(() => localStorage.setItem(KEY, JSON.stringify({ ...choice(), ...change })));
  dispatchEvent(new Event(CHANGED));
}
/** Set before anything heavy starts, and taken away on every way out but one: when the browser closes the page to save memory. localStorage writes it at once. */
export const setBusy = (on: boolean) => quietly(() => (on ? localStorage.setItem(BUSY, '1') : localStorage.removeItem(BUSY)));
/** Only a page that holds the lock may ask: otherwise a check that is running in another tab would look like one that died. */
export const wasBusy = () => quietly(() => localStorage.getItem(BUSY)) != null;
/** Notes that the last check never ended, if so. True if that has happened too often: then the check is off. Only for a page that holds the lock. */
export function countStop(): boolean {
  if (!wasBusy()) return false;
  setBusy(false);
  const stops = choice().stops + 1, off = stops >= MOST_STOPS;
  choose(off ? { on: false, no: true, stops, told: false } : { stops });
  return off;
}

/** Whether the next round is checked. */
export const isOn = () => choice().on && possible();

export function useChoice(): Choice {
  const [now, set] = useState(choice);
  useEffect(() => {
    const look = () => set(choice()), other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) look(); };
    addEventListener(CHANGED, look); addEventListener('storage', other);
    return () => { removeEventListener(CHANGED, look); removeEventListener('storage', other); };
  }, []);
  return now;
}
