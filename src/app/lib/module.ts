import { useEffect, useState } from 'preact/hooks';
import { quietly } from '../../untrusted.ts';
import { PREFIX } from './store.ts';
import type { Module } from './types.ts';

/** Which version of an exam somebody practises, where it comes as General Training and as Academic. Saved under its own key, not in the learner's progress: it belongs to the device, like the choice of the examiner, so it is never exported or synced. “Delete everything” takes it too. */
export const MODULE_KEY = `${PREFIX}module`;
export const MODULES: Record<Module, string> = { general: 'General Training', academic: 'Academic' };
const CHANGED = 'speakeasy-module';
let unsaved: Module | null = null; // until the page closes, where the device does not let the page save it

/** Anything unknown means General Training. */
export const savedModule = (disk: () => Pick<Storage, 'getItem'> = () => localStorage): Module => (quietly(() => disk().getItem(MODULE_KEY)) === 'academic' ? 'academic' : 'general');
export function saveModule(to: Module, disk: () => Pick<Storage, 'setItem' | 'removeItem'> = () => localStorage): void {
  unsaved = quietly(() => { if (to === 'academic') disk().setItem(MODULE_KEY, to); else disk().removeItem(MODULE_KEY); return true; }) ? null : to;
  if (typeof dispatchEvent === 'function') dispatchEvent(new Event(CHANGED));
}
export function useModule(): Module {
  const read = () => unsaved ?? savedModule(), [now, set] = useState(read);
  useEffect(() => {
    const look = () => set(read()), other = (e: StorageEvent) => { if (e.key === null || e.key === MODULE_KEY) look(); };
    addEventListener(CHANGED, look); addEventListener('storage', other); look();
    return () => { removeEventListener(CHANGED, look); removeEventListener('storage', other); };
  }, []);
  return now;
}
