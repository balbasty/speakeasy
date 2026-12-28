import { useEffect, useState } from 'preact/hooks';
import { alone, canLock } from '../../check/alone.ts';
import { EXAMINER_ANSWERS } from '../../config.ts';
import { isObject, quietly } from '../../untrusted.ts';
import { practiceOf } from '../lib/count.ts';
import { addPractice } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { PHASES, type Phase } from '../lib/types.ts';
import { WAY_KEY, canListen, savedWay, saveWay, wayNow } from './choice.ts';

/**
 * What the device keeps about “The examiner answers what you ask”, beside the way itself. It belongs to the device, so it is never exported or synced.
 * `got`: the files were here once, so if they are gone, the browser has removed them. `stops`: how often in a row the page died while the model was in memory.
 * `careful`: it has died once, so the app only writes down the words, and does not compare them. `told`: the learner knows that the app has gone back to “hears when
 * you stop”. `tried`: a practice was finished with it here, so a mock exam may use it.
 */
export interface Answers { got: boolean; stops: number; careful: boolean; told: boolean; tried: boolean }
const KEY = `${WAY_KEY}:answers`, BUSY = `${WAY_KEY}:busy`, PART = `${WAY_KEY}:part`, CHANGED = 'speakeasy-examiner';
/** So many in a row, and the way is “hears when you stop” again. */
export const MOST_STOPS = 2;

export function readAnswers(json: string | null | undefined): Answers {
  const o = quietly(() => JSON.parse(json ?? 'null') as unknown), { got, stops, careful, told, tried } = isObject(o) ? o : {} as Record<string, unknown>;
  return { got: got === true, careful: careful === true, told: told === true, tried: tried === true, stops: Number.isInteger(stops) && (stops as number) > 0 ? Math.min(stops as number, MOST_STOPS) : 0 };
}
export const answers = (): Answers => readAnswers(quietly(() => localStorage.getItem(KEY)));
export function setAnswers(change: Partial<Answers>): void { quietly(() => localStorage.setItem(KEY, JSON.stringify({ ...answers(), ...change }))); dispatchEvent(new Event(CHANGED)); }
/** Whether this version of the app has it, and this browser can run it. */
export const possible = () => EXAMINER_ANSWERS && canLock() && 'caches' in globalThis && typeof WebAssembly === 'object' && canListen();
/** Whether the next practice uses it, and the next mock exam. */
export const inPractice = () => wayNow() === 'match' && possible();
export const inMock = () => inPractice() && answers().tried;
export function useAnswers(): Answers {
  const [now, set] = useState(answers);
  useEffect(() => {
    const look = () => set(answers()), other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) look(); };
    addEventListener(CHANGED, look); addEventListener('storage', other); look(); // it may have changed since the first look
    return () => { removeEventListener(CHANGED, look); removeEventListener('storage', other); };
  }, []);
  return now;
}

/** What a part has come to: what a finished practice is made of, and nothing else. Never a recording, and no words. */
export interface Sofar { exam: string; phase: Phase; about: string[]; secs: number[]; at: number }
export function readSofar(json: string | null | undefined): Sofar | null {
  const o = quietly(() => JSON.parse(json ?? 'null') as unknown);
  if (!isObject(o)) return null;
  const { exam, phase, about, secs, at } = o;
  return typeof exam === 'string' && PHASES.includes(phase as Phase) && Array.isArray(about) && about.length <= 40 && about.every(x => typeof x === 'string') && Array.isArray(secs) && secs.length <= 500 && secs.every(x => Number.isFinite(x) && x >= 0) && Number.isFinite(at)
    ? { exam, phase: phase as Phase, about: [...about] as string[], secs: [...secs] as number[], at: at as number } : null;
}

const wasBusy = () => quietly(() => localStorage.getItem(BUSY)) != null;
/**
 * The mark of a part that has the model in memory. It is set before the worker starts, and taken away on every way out but one: when the browser closes the page to save
 * memory. localStorage writes it at once. Only for a page that holds the lock: otherwise a part that goes on in another tab would look like one that died.
 */
export class Mark {
  private on = false;
  private sofar: Sofar | null = null;
  /** Under the lock. First what the part has come to, then the mark. */
  set = (): void => { countStop(); this.on = true; this.write(); quietly(() => localStorage.setItem(BUSY, '1')); };
  /** At once: a page that is left did not die, even if the browser closes it now. */
  clear = (): void => { if (!this.on) return; this.on = false; quietly(() => { localStorage.removeItem(BUSY); localStorage.removeItem(PART); }); };
  note(s: Sofar): void { this.sofar = s; if (this.on) this.write(); }
  private write() { if (this.sofar) quietly(() => localStorage.setItem(PART, JSON.stringify(this.sofar))); }
}
/** Notes that the last part never ended, if so, and saves what was done of it. After the first time the app is careful, and after the second it goes back to “hears when you stop”. Only for a page that holds the lock. */
export function countStop(): void {
  if (!wasBusy()) return;
  const s = readSofar(quietly(() => localStorage.getItem(PART))), stops = answers().stops + 1, off = stops >= MOST_STOPS, practice = s && practiceOf(s.phase, s.about, s.secs, s.at);
  quietly(() => { localStorage.removeItem(BUSY); localStorage.removeItem(PART); });
  if (practice) store.update(x => addPractice(x, s!.exam, practice));
  setAnswers(off ? { stops, careful: true, told: false } : { stops, careful: true });
  if (off && savedWay() === 'match') saveWay('listen');
}
/** When the app opens, and before a part. */
export async function recover(): Promise<void> { if (EXAMINER_ANSWERS && wasBusy() && canLock()) await alone(async () => { countStop(); }).catch(() => { /* a part goes on in another tab */ }); }
