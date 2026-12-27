/** The check of one word at a time. The worker with the model starts at the first word, stays for the next ones, and ends when the learner leaves. Loaded only when it is needed. */
import { alone, Busy, canLock } from '../../check/alone.ts';
import { MOST_SAMPLES } from '../../check/protocol.ts';
import { limitedIn, soundsFor } from '../../check/sounds.ts';
import { Checker, Refused, Silent, Slow } from '../../check/start.ts';
import { quietly } from '../../untrusted.ts';
import { trim } from '../../audio.ts';
import { tried, type Tried } from '../lib/tries.ts';
import { choice, choose, countStop, setBusy } from './choice.ts';
import { load, mend, missing } from './model.ts';
import { hasHiss, NEEDS_HISS, samples } from './sound.ts';

/** What came of one recording. `way`: the spelling with the mistake that fitted best, if one did. `dull`: the microphone cuts off the sounds that matter here. */
export interface Checked { is: 'done'; tried: Tried; way?: string; dull?: boolean }
/** `gone`: the files are not here. The check is then off, and Settings offers them again. `off`: it closed the page too often. `busy`: another tab has the model. */
export type Outcome = Checked | { is: 'gone' | 'off' | 'failed' | 'busy' | 'stopped' };
/**
 * How long nothing may be heard before the worker is given up, in ms, and how long the start may take in all. The start takes 2 to 8 s and a word up to 3 s, also on a
 * phone, but several times that while the device is busy. The worker gives signs while it starts, so one that hangs is found sooner than one that is only slow.
 */
const START = 25_000, START_MOST = 120_000, WORD = 20_000;
/** Before another worker starts, in ms: the browser needs a moment to take back the memory of the one before. */
const PAUSE = 1_000;
class Stop extends Error { constructor(readonly is: 'gone' | 'off') { super(is); } }

export class Session {
  private worker: Checker | null = null;
  /** Gives the lock back. */
  private free: (() => void) | null = null;
  private freed: Promise<unknown> = Promise.resolve();
  private last: Promise<unknown> = Promise.resolve();
  private life = new AbortController();
  private endedAt = -Infinity;
  /** The model was being read, so what went wrong may be a damaged file. */
  private reading = false;

  /** One recording after the other. `onStage`: whether the model listens already, or is still getting ready. */
  check(word: string, blob: Blob, at: number, onStage: (ready: boolean) => void): Promise<Outcome> {
    const { signal } = this.life, one = this.last.then(() => this.one(word, blob, at, signal, onStage));
    this.last = one;
    return one;
  }
  /** Ends the worker at once and gives its memory back. What was asked is stopped. A later check starts a new one. */
  end = (): void => { this.life.abort(); this.life = new AbortController(); this.drop(); };

  private hidden = () => { if (document.hidden) this.end(); };
  private drop(): void {
    if (this.worker) this.endedAt = performance.now();
    this.worker?.end(); this.worker = null;
    if (!this.free) return;
    setBusy(false); // at once: a page that is left did not die, even if the browser closes it now
    removeEventListener('pagehide', this.end); document.removeEventListener('visibilitychange', this.hidden);
    this.free(); this.free = null;
  }

  private async one(word: string, blob: Blob, at: number, signal: AbortSignal, onStage: (ready: boolean) => void): Promise<Outcome> {
    if (signal.aborted) return { is: 'stopped' };
    if (!canLock()) return { is: 'failed' };
    const unsure: Checked = { is: 'done', tried: tried(word, at, 0, false) };
    try {
      const audio = trim(await samples(blob))?.slice(0, MOST_SAMPLES);
      if (!audio) return unsure;
      if (NEEDS_HISS.includes(limitedIn(word)!.id) && !hasHiss(audio)) return { ...unsure, dull: true };
      const sounds = soundsFor(word), hear = async (): Promise<Outcome> => {
        if (!this.worker) { onStage(false); await this.start(signal); }
        signal.throwIfAborted();
        onStage(true);
        try { const a = await this.worker!.run(audio, sounds, WORD); return { is: 'done', tried: tried(word, at, a.margin, a.heard !== null), way: a.margin < 0 ? sounds[1][a.way] : undefined }; } catch (e) { if (e instanceof Refused) return unsure; throw e; }
      };
      const fresh = !this.worker, out = await hear().catch(async e => {
        // One quiet second try, if this worker never heard a word. Not after a crash: the next one could close the page again. Not with damaged files or a slow device either.
        if (signal.aborted || !fresh || choice().stops || e instanceof Stop || e instanceof Busy || e instanceof Refused || e instanceof Slow || (this.reading && !(e instanceof Silent))) throw e;
        this.drop();
        return hear();
      });
      if (choice().stops) choose({ stops: 0 });
      if (choice().each) this.drop();
      return out;
    } catch (e) {
      if (signal.aborted) return { is: 'stopped' };
      this.drop();
      if (e instanceof Stop) return { is: e.is };
      if (e instanceof Busy) return { is: 'busy' };
      if (this.reading) {
        await quietly(mend)?.catch(() => {});
        if (await missing()) { choose({ on: false }); return { is: 'gone' }; }
      }
      return { is: 'failed' };
    } finally { this.reading = false; }
  }

  private async start(signal: AbortSignal): Promise<void> {
    await this.freed;
    const wait = this.endedAt + PAUSE - performance.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    signal.throwIfAborted();
    // The lock is ours until `free` is called.
    await new Promise<void>((got, no) => { this.freed = alone(() => new Promise<void>(done => { this.free = done; got(); })).catch(no); });
    addEventListener('pagehide', this.end); document.addEventListener('visibilitychange', this.hidden);
    if (signal.aborted) { this.drop(); signal.throwIfAborted(); }
    if (countStop()) { choose({ told: true }); throw new Stop('off'); }
    if (await missing()) { choose({ on: false }); throw new Stop('gone'); }
    signal.throwIfAborted();
    setBusy(true);
    const { checker } = await Checker.open();
    if (signal.aborted) checker?.end();
    signal.throwIfAborted();
    if (!checker) throw new Refused(); // the safety test failed
    this.worker = checker;
    this.reading = true;
    const files = await load();
    signal.throwIfAborted();
    await checker.load({ ...files, pieces: true }, s => { if (s === 'start') this.reading = false; }, START, START_MOST);
    this.reading = false;
  }
}
