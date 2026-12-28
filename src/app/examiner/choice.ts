import { useEffect, useState } from 'preact/hooks';
import { EXAMINER_ANSWERS } from '../../config.ts';
import { isObject, quietly } from '../../untrusted.ts';
import { PREFIX } from '../lib/store.ts';

/** How the examiner knows that it is their turn. `tap`: the learner taps, as everybody does at first. `listen`: the microphone opens by itself, and the app finds the end of each turn. `match`: the same, and in some parts the app also writes down the words, and chooses the examiner's answer. */
export const WAYS = ['tap', 'listen', 'match'] as const;
export type Way = (typeof WAYS)[number];
/** Saved under its own key, not in the learner's progress: it belongs to the device, so it is never exported or synced. “Delete everything” takes it too. */
export const WAY_KEY = `${PREFIX}examiner`;
/** `more`: more time before the examiner answers. `asked`: the setup screen has offered to listen once. */
export interface Device { more: boolean; asked: boolean }
const DEVICE_KEY = `${WAY_KEY}:device`, CHANGED = 'speakeasy-examiner';

/** The way chosen on this device. Anything unknown, such as a way that only another version has, means tapping. */
export function savedWay(disk: () => Pick<Storage, 'getItem'> = () => localStorage, answers = EXAMINER_ANSWERS): Way {
  const x = quietly(() => disk().getItem(WAY_KEY));
  return WAYS.find(w => w === x && (w !== 'match' || answers)) ?? 'tap';
}
/** Returns false when the device does not let the page save it. */
export function saveWay(way: Way, disk: () => Pick<Storage, 'setItem'> = () => localStorage): boolean {
  const done = quietly(() => { disk().setItem(WAY_KEY, way); return true; }) ?? false;
  tell();
  return done;
}
export function readDevice(json: string | null | undefined): Device {
  const o = quietly(() => JSON.parse(json ?? 'null') as unknown), { more, asked } = isObject(o) ? o : {} as Record<string, unknown>;
  return { more: more === true, asked: asked === true };
}
export const device = (): Device => readDevice(quietly(() => localStorage.getItem(DEVICE_KEY)));
export function setDevice(change: Partial<Device>): void { quietly(() => localStorage.setItem(DEVICE_KEY, JSON.stringify({ ...device(), ...change }))); tell(); }
const tell = () => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event(CHANGED)); };

/** Whether this browser can record at all. */
export const canListen = () => typeof AudioContext !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
/** The way that a part uses now. */
export const wayNow = (): Way => (canListen() ? savedWay() : 'tap');
/** Whether the microphone opens by itself in the next part. */
export const opensAlone = () => wayNow() !== 'tap';
export function useWay(): Device & { way: Way } {
  const read = () => ({ way: savedWay(), ...device() }), [now, set] = useState(read);
  useEffect(() => {
    const look = () => set(read()), other = (e: StorageEvent) => { if (e.key === null || e.key.startsWith(WAY_KEY)) look(); };
    addEventListener(CHANGED, look); addEventListener('storage', other); look(); // it may have changed since the first look
    return () => { removeEventListener(CHANGED, look); removeEventListener('storage', other); };
  }, []);
  return now;
}
