/** One round: open a worker, give it the model, let it hear up to ten phrases, end it. */
import { describe } from '../errors.ts';
import { engineFile, keptFiles } from './files.ts';
import { soundsFor } from './phrases.ts';
import { MOST_SAMPLES } from './protocol.ts';
import { getMark, setMark } from './results.ts';
import type { Mark, Part, Round, Said, Settings, Stage } from './results.ts';
import { Checker, Refused } from './start.ts';
import type { Test } from './start.ts';

/** Why a round was ended from outside. */
export type Why = 'stopped' | 'hidden';
export interface Item { word: string; audio: Float32Array; sure?: boolean }
const HEARD = ['right', 'mistake'] as const;

export async function runRound(part: Part, round: number, settings: Settings, items: Item[], signal: AbortSignal, onStep: (stage: Stage, done: number) => void, onTest: (t: Test) => void): Promise<Round> {
  const words: Said[] = [], out: Round = { ...settings, part, round, end: 'done', done: 0, words }, begun = performance.now();
  let stage: Stage = 'open', from = begun, checker: Checker | null = null;
  const lap = () => { const now = performance.now(), ms = now - from; from = now; return ms; };
  const at = (s: Stage) => { signal.throwIfAborted(); stage = s; setMark({ ...settings, part, round, stage, done: words.length }); onStep(stage, words.length); };
  const heap = (n: number) => { out.heapMB = Math.max(out.heapMB ?? 0, n); };
  const stop = () => checker?.end(new Error('stopped'));
  signal.addEventListener('abort', stop);
  try {
    at('open');
    const opened = await Checker.open();
    checker = opened.checker; onTest(opened.test);
    if (!checker) throw new Error('The safety test failed, so nothing was given to the worker.');
    out.openMs = lap();
    at('files');
    const files = await keptFiles(settings.bits), wasm = await engineFile();
    signal.throwIfAborted();
    const ready = await checker.load({ wasm, ...files, pieces: settings.pieces }, s => { if (s === 'start' && stage === 'files' && !signal.aborted) { out.filesMs = lap(); at('start'); } });
    out.startMs = lap(); heap(ready.heapMB);
    for (const { word, audio, sure } of items) {
      at('words');
      const said: Said = { word, secs: audio.length / 16000, ms: 0, ...(sure !== undefined && { sure }) };
      try {
        const a = await checker.run(audio.slice(0, MOST_SAMPLES), soundsFor(word));
        Object.assign(said, { heard: a.heard === null ? 'neither' : HEARD[a.heard], margin: a.margin, fit: a.fit, symbols: a.symbols }); heap(a.heapMB);
      } catch (e) { if (!(e instanceof Refused)) throw e; said.refused = true; }
      said.ms = lap(); words.push(said); out.done = words.length;
      onStep(stage, words.length);
    }
  } catch (e) {
    out.end = signal.aborted ? (signal.reason as Why) : 'failed'; out.stage = stage;
    if (!signal.aborted) out.message = describe(e);
  } finally {
    signal.removeEventListener('abort', stop); checker?.end(); setMark(null);
  }
  out.ms = performance.now() - begun;
  return out;
}

const LOCK = 'speakeasy:trial-check';
export class Busy extends Error { constructor() { super('Another tab is running this test. Finish it there, or close that tab.'); } }
/** Only one tab at a time may hold the model. A browser without locks cannot promise that, so it cannot run the test. */
export async function alone<T>(work: () => Promise<T>): Promise<T> {
  if (!navigator.locks) throw new Error('This browser is too old for this test: it has no Web Locks.');
  return navigator.locks.request(LOCK, { ifAvailable: true }, lock => { if (!lock) throw new Busy(); return work(); }) as Promise<T>;
}
/** The mark of a round that never ended. It is read only by a page that holds the lock: otherwise a round that is going on in another tab would look like a crash. */
export async function leftover(): Promise<Mark | undefined> {
  for (let i = 0; i < 4 && getMark(); i++) {
    try { return await alone(async () => { const m = getMark(); setMark(null); return m; }); } catch { await new Promise(r => setTimeout(r, 700)); } // after a crash, the old lock may take a moment to go
  }
  return undefined;
}
