import examples from '../../content/understand/gese-7.json';
import { Understanding } from '../understand/engine.ts';
import type { News, Step } from '../understand/engine.ts';
import { SafeExaminer } from '../understand/examiner.ts';
import type { Role } from '../understand/models.ts';
import { startModel } from '../understand/start.ts';
import { getMarker, getOneThread, loadSaved, save, setMarker, setOneThread } from './results.ts';
import type { Choice, Load, Times } from './results.ts';

/** The models in memory, the time each step takes, and the crash marker. There is one of each for the page. */
export const crashed = getMarker(); // left over from last time
if (crashed) { const s = loadSaved(); s.crashes.push(crashed); save(s); } // before anything else, in case the page closes again
setMarker(null);

let choice: Choice | null = null, engine: Understanding | null = null, ending: Promise<unknown> = Promise.resolve();
let step: Step | null = null, memory: readonly Role[] = [], recording = false, leaving = false, begun = 0, fetched = 0;
let turn: { from: number; times: Times } | null = null;
/** `recovering`: the engine failed and is being started again in a simpler mode. */
export interface State { step: Step | null; recovering: boolean }
type Listener<T extends unknown[]> = (...x: T) => void;
function listeners<T extends unknown[]>() { const all = new Set<Listener<T>>(); return { tell: (...x: T) => all.forEach(f => f(...x)), add: (f: Listener<T>) => { all.add(f); return () => { all.delete(f); }; } }; }
const states = listeners<[State]>(), news = listeners<[News, Choice, number]>();
export const onState = states.add;
/** What happens to the engine, the models it is for, and how many times it has been started since the page opened. */
export const onNews = news.add;
let recovering = false, starts = 0;
const show = () => states.tell({ step, recovering });

function writeMarker() {
  if (leaving || !choice) return;
  // A phone may close a page in the background at any time, so that only counts while a model works.
  const now = step ?? (recording ? 'record' : memory.length && !document.hidden ? 'idle' : null);
  setMarker(now && { ...choice, step: now, models: [...memory], hidden: document.hidden });
}
function stepped(next: Step | null, roles: readonly Role[], downloaded = 0) {
  const now = performance.now();
  if (next) begun = now;
  else if (turn && step) turn.times[step] = (turn.times[step] ?? 0) + now - Math.max(begun, turn.from); // a step may have begun before the turn
  step = next; memory = roles; fetched += downloaded;
  writeMarker();
  show();
}
function heardOf(n: News, speech: Choice['speech']) {
  if (n.is === 'start') { starts++; choice = { speech, together: n.mode.together }; writeMarker(); }
  if (n.is === 'works' && recovering && n.mode.threads === 1) setOneThread(); // what helped once is used from the start next time
  const before = recovering;
  recovering = n.is === 'failed' ? !!n.next : n.is === 'works' ? false : recovering;
  news.tell(n, { speech, together: n.is === 'failed' ? choice!.together : n.mode.together }, starts);
  if (before !== recovering) show();
}
export function setRecording(on: boolean) { recording = on; writeMarker(); }

/** Loads the chosen models and gives back the examiner that uses them. */
export async function load(wanted: Choice, onProgress: (share: number) => void): Promise<{ examiner: SafeExaminer; load: Load }> {
  await ending;
  const own = engine = new Understanding(startModel, examples, { ...wanted, ...(getOneThread() && { threads: 1 }), onStep: (...x) => { if (engine === own) stepped(...x); }, onNews: n => { if (engine === own) heardOf(n, wanted.speech); } }), from = performance.now();
  choice = wanted; fetched = 0; recovering = false;
  try { await own.prepare(onProgress); } catch (e) { if (engine === own) await stop(); throw e; }
  return { examiner: new SafeExaminer(own, 240_000), load: { ...current(wanted), ms: performance.now() - from, downloaded: fetched } };
}
/** The models as they are really used now, after any change to a simpler mode. */
export const current = (otherwise: Choice): Choice => choice ?? otherwise;
/** Settles when the memory has been given back. */
export function stop(): Promise<unknown> {
  const old = engine;
  engine = null; step = null; memory = []; recovering = false;
  writeMarker();
  choice = null;
  return ending = Promise.all([ending, old?.stop()]);
}
/** Runs the work of one turn and says how long it and its steps took. */
export async function timed<T>(work: () => Promise<T>): Promise<{ done: T; ms: number; times: Times }> {
  const mine = turn = { from: performance.now(), times: {} };
  try { const done = await work(); return { done, ms: performance.now() - mine.from, times: mine.times }; } finally { if (turn === mine) turn = null; }
}

const AWAY = 60_000;
/** Follows the page being hidden, left and shown again. Away for a minute: the memory is given back, or the phone may close the page. */
export function watchPage(): () => void {
  let timer = 0, freed: Understanding | null = null;
  const leave = () => { leaving = true; setMarker(null); }; // closing the page is not a crash
  const back = () => { leaving = false; writeMarker(); };
  const hide = () => {
    writeMarker();
    clearTimeout(timer);
    if (document.hidden) timer = window.setTimeout(() => { if (document.hidden && engine && memory.length && !step) { freed = engine; void engine.stop(); memory = []; writeMarker(); } }, AWAY);
    else if (freed) { if (freed === engine) engine.warm(); freed = null; }
  };
  addEventListener('pagehide', leave); addEventListener('pageshow', back); document.addEventListener('visibilitychange', hide);
  return () => { clearTimeout(timer); removeEventListener('pagehide', leave); removeEventListener('pageshow', back); document.removeEventListener('visibilitychange', hide); };
}
