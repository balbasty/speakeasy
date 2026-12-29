import examples from '../../content/understand/gese-7.json';
import { Understanding } from '../understand/engine.ts';
import { SafeExaminer } from '../understand/examiner.ts';
import { startModel } from '../understand/start.ts';
import { describe } from '../errors.ts';
import type { ChatEngine } from './engine.ts';
import { SOURCES, VOICE } from './models.ts';
import type { Chat } from './models.ts';
import { getMarker, loadSaved, saveAll, setMarker } from './results.ts';
import type { Load, Step } from './results.ts';
import { sleep } from './piper/player.ts';
import { Piper } from './piper/start.ts';
import type { Reader } from './piper/start.ts';
import { startChat } from './start.ts';
import { checkedParts, world } from './weights.ts';

/** The models in memory and the crash marker. There is one of each for the page, and never two large models at once. */
export const crashed = getMarker(); // left over from last time
if (crashed) { const s = loadSaved(); s.crashes.push(crashed); saveAll(s); } // before anything else, in case the page closes again
setMarker(null);

let engine: ChatEngine | null = null, chat: Chat | null = null, step: Step | null = null, ending: Promise<unknown> = Promise.resolve();
let small: Understanding | null = null, leaving = false;
function writeMarker() { if (!leaving) setMarker(step && { chat, step, small: !!small, hidden: document.hidden }); }
export function doing(now: Step | null) { step = now ?? (engine ? 'idle' : null); writeMarker(); }

/** Downloads and checks a model without starting it. It must fit, or nothing of it stays. */
export async function download(which: Chat, onBytes: (n: number) => void, signal: AbortSignal): Promise<void> {
  const before = chat;
  chat = which; doing('download');
  try { for await (const part of checkedParts(SOURCES[which], await world(), { save: 'must', signal })) onBytes(part.length); } finally { chat = before; doing(null); }
}
/** Starts a model, after the last one has given its memory back. */
export async function load(which: Chat, save: boolean, onProgress: (done: number | 'starting') => void): Promise<{ engine: ChatEngine; load: Load }> {
  await stop();
  const real = startChat(which, save, onProgress);
  const mine: ChatEngine = {
    ready: real.ready, stop: () => real.stop(),
    open: (...a) => during('open', () => real.open(...a)), reply: (...a) => during('reply', () => real.reply(...a)),
  };
  async function during<T>(now: Step, work: () => Promise<T>): Promise<T> { if (engine === mine) doing(now); try { return await work(); } finally { if (engine === mine) doing('idle'); } }
  engine = mine; chat = which; doing('load');
  const from = performance.now();
  try {
    const { downloaded, startMs } = await real.ready;
    if (engine === mine) doing('idle');
    return { engine: mine, load: { chat: which, ms: performance.now() - from, startMs, downloaded } };
  } catch (e) { if (engine === mine) await stop(); throw new Error(describe(e)); }
}
/** Settles when the memory has been given back. */
export function stop(): Promise<unknown> {
  const old = engine;
  engine = null; chat = null;
  doing(null);
  return ending = Promise.all([ending, old?.stop()]);
}

/** The small models of the examiner trial: one writes down speech, the other chooses among the prepared lines. */
export interface Small { chooser: SafeExaminer; hear(sound: Int16Array<ArrayBuffer>): Promise<string> }
export async function loadSmall(onProgress: (share: number) => void): Promise<Small> {
  const own = small = new Understanding(startModel, examples, { speech: 'moonshine-base', together: true });
  writeMarker();
  try { await own.prepare(onProgress); } catch (e) { await stopSmall(); throw new Error(describe(e)); }
  return { chooser: new SafeExaminer(own, 60_000), hear: async sound => { doing('hear'); try { return await own.write([sound]); } finally { doing(null); } } };
}
export async function stopSmall(): Promise<void> { const old = small; small = null; writeMarker(); await old?.stop(); }

/** The voice: at most one, apart from the large model, so that either can fail alone. */
let piper: Piper | null = null, voiceRun = 0, voiceEnding: Promise<unknown> = Promise.resolve();
/** Downloads and checks the voice without starting it. If there is no room, nothing of it stays. */
export async function downloadVoice(onBytes: (n: number) => void, signal: AbortSignal): Promise<void> { for await (const part of checkedParts(VOICE, await world(), { save: 'must', signal })) onBytes(part.length); }
/** Gets the voice, from this device where it is saved, and starts it. Null if it was stopped or started again meanwhile. */
export async function loadVoice(save: boolean, onProgress: (done: number | 'starting') => void): Promise<Reader | null> {
  const ended = stopVoice(), mine = voiceRun;
  await ended;
  if (mine !== voiceRun) return null;
  const own = piper = new Piper(save, done => { if (mine === voiceRun) onProgress(done); });
  try { await own.ready; } catch (e) { if (mine !== voiceRun) return null; void stopVoice(); throw new Error(describe(e)); }
  return mine === voiceRun ? own : null;
}
/** Settles when the memory has been given back. */
export function stopVoice(): Promise<unknown> {
  const old = piper;
  voiceRun++; piper = null; sleep();
  return voiceEnding = Promise.all([voiceEnding, old?.stop()]);
}

/** Closing the page is not a crash. */
export function watchPage(): () => void {
  const leave = () => { leaving = true; setMarker(null); }, back = () => { leaving = false; writeMarker(); };
  addEventListener('pagehide', leave); addEventListener('pageshow', back); document.addEventListener('visibilitychange', writeMarker);
  return () => { removeEventListener('pagehide', leave); removeEventListener('pageshow', back); document.removeEventListener('visibilitychange', writeMarker); };
}
