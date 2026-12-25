import { useEffect, useState } from 'preact/hooks';
import { PREFIX } from './store.ts';

/** The kinds of browser that need steps of their own. */
export const DEVICES = {
  iphone: 'iPhone, Safari', ipad: 'iPad, Safari', 'ios-other': 'iPhone or iPad, another browser',
  android: 'Android, Chrome or Edge', samsung: 'Android, Samsung Internet', 'android-firefox': 'Android, Firefox',
  mac: 'Mac, Safari', computer: 'Computer, Chrome or Edge', 'computer-firefox': 'Computer, Firefox', inside: 'Inside another app',
} as const;
export type Device = keyof typeof DEVICES;

/** Works out the browser from what it says about itself. An iPad says it is a Mac, but reports a touch screen. */
export function detect(ua: string, touchPoints: number): { device: Device; ios: boolean } {
  const phone = /iPhone|iPod/.test(ua), ios = phone || /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1), android = /Android/.test(ua);
  const is = (device: Device) => ({ device, ios });
  if (/FBAN|FBAV|FB_IAB|Instagram|Barcelona|\bLine\/|Twitter|musical_ly|Bytedance|BytedanceWebview|Snapchat|Pinterest\/|LinkedInApp|MicroMessenger|Reddit\/|\bGSA\//.test(ua) || (android && /; wv\)/.test(ua))) return is('inside');
  if (ios) {
    if (/CriOS|EdgiOS|FxiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser|Focus\//.test(ua)) return is('ios-other');
    return is(!/Safari\//.test(ua) ? 'inside' : phone ? 'iphone' : 'ipad'); // a page inside an app leaves Safari's name out
  }
  if (android) return is(/Firefox\//.test(ua) ? 'android-firefox' : /SamsungBrowser/.test(ua) ? 'samsung' : 'android');
  if (/Firefox\//.test(ua)) return is('computer-firefox');
  return is(/Macintosh/.test(ua) && /Version\/[\d.]+ Safari\//.test(ua) ? 'mac' : 'computer');
}
export const here = () => detect(navigator.userAgent, navigator.maxTouchPoints);
/** Whether this is already the installed app. */
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Chromium's own install prompt, which it hands over once and which can be shown once. */
interface PromptEvent extends Event { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
const KEY = `${PREFIX}install`; // belongs to this device, so it is kept apart from the progress
let prompt: PromptEvent | null = null, settled = false; // the card was put away, or the app installed
try { settled = localStorage.getItem(KEY) !== null; } catch { /* asked again next time */ }
const listeners = new Set<() => void>(), tell = () => { for (const fn of [...listeners]) fn(); };
export function putAway(why: 'dismissed' | 'installed') {
  settled = true;
  try { localStorage.setItem(KEY, why); } catch { /* until the page closes */ }
  tell();
}
if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e as PromptEvent; tell(); });
  addEventListener('appinstalled', () => { prompt = null; putAway('installed'); });
}
/** Shows the browser's prompt. False when it has none to show. */
export async function askBrowser(): Promise<boolean> {
  const p = prompt;
  if (!p) return false;
  prompt = null;
  try { await p.prompt(); putAway((await p.userChoice).outcome === 'accepted' ? 'installed' : 'dismissed'); } catch { tell(); return false; }
  return true;
}
export function useInstall() {
  const [, tick] = useState(0);
  useEffect(() => { const on = () => tick(n => n + 1); on(); listeners.add(on); return () => { listeners.delete(on); }; }, []);
  return { ready: !!prompt, settled };
}
