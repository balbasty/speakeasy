/** The check after a round: one worker for all recordings, then it ends and gives its memory back. Loaded only when it is needed. */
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

/** One recording of “Say … again.” `clip`: the example that was heard. */
export interface Held { id: string; word: string; clip: string; blob: Blob; at: number }
/** What came of it. `way`: the spelling with the mistake that fitted best, if one did. */
export interface Checked { held: Held; tried: Tried; way?: string }
/** `gone`: the files are not here. The check is then off, and Settings offers them again. `off`: it closed the page too often. */
export type Outcome = { is: 'done'; checked: Checked[] } | { is: 'gone' | 'off' | 'failed' | 'stopped' };
/**
 * How long nothing may be heard before the worker is given up, in ms, and how long the start may take in all. The start takes 2 to 8 s and a word up to 3 s, also on a
 * phone, but several times that while the device is busy. The worker gives signs while it starts, so one that hangs is found sooner than one that is only slow.
 */
const START = 25_000, START_MOST = 120_000, WORD = 20_000;
/** Before the second try, in ms: the browser needs a moment to take back the memory of a worker that was ended. */
const PAUSE = 1_000;

export async function checkRound(items: readonly Held[], signal: AbortSignal, onStep: (done: number) => void): Promise<Outcome> {
  let reading = false, mine = false, started = false, checker: Checker | null = null;
  const stop = () => { checker?.end(); if (mine) setBusy(false); }; // at once: a page that is left did not die, even if the browser closes it now
  signal.addEventListener('abort', stop);
  try {
    if (!canLock()) return { is: 'failed' };
    return await alone(async () => {
      if (countStop()) { choose({ told: true }); return { is: 'off' } as const; }
      if (await missing()) { choose({ on: false }); return { is: 'gone' } as const; }
      signal.throwIfAborted();
      addEventListener('pagehide', stop);
      setBusy(mine = true);
      const once = async (): Promise<Outcome> => {
        checker = (await Checker.open()).checker;
        if (!checker) return { is: 'failed' };
        signal.throwIfAborted();
        reading = true;
        const files = await load();
        signal.throwIfAborted();
        await checker.load({ ...files, pieces: true }, s => { if (s === 'start') reading = false; }, START, START_MOST);
        const out: Checked[] = [];
        for (const [i, held] of items.entries()) {
          const { word, blob, at } = held; let one: Checked = { held, tried: tried(word, at, 0, false) };
          signal.throwIfAborted();
          const whole = trim(await samples(blob)), audio = whole?.slice(0, MOST_SAMPLES);
          if (audio && (hasHiss(audio) || !NEEDS_HISS.includes(limitedIn(word)!.id))) {
            const sounds = soundsFor(word);
            try { const a = await checker.run(audio, sounds, WORD); one = { held, tried: tried(word, at, a.margin, a.heard !== null), way: a.margin < 0 ? sounds[1][a.way] : undefined }; } catch (e) { if (!(e instanceof Refused)) throw e; }
          }
          out.push(one); started = true;
          onStep(i + 1);
        }
        choose({ stops: 0 });
        return { is: 'done', checked: out };
      };
      try {
        return await once().catch(async e => {
          // One quiet second try, if not a single word was reached. Not after a crash: the next one could close the page again. Not with damaged files or a slow device either.
          checker?.end();
          if (signal.aborted || started || choice().stops || e instanceof Refused || e instanceof Slow || (reading && !(e instanceof Silent))) throw e;
          await new Promise(r => setTimeout(r, PAUSE));
          signal.throwIfAborted();
          reading = false;
          return once();
        });
      } finally { checker?.end(); setBusy(mine = false); removeEventListener('pagehide', stop); }
    });
  } catch (e) {
    if (signal.aborted) return { is: 'stopped' };
    if (reading && !(e instanceof Busy)) {
      await quietly(mend)?.catch(() => {});
      if (await missing()) { choose({ on: false }); return { is: 'gone' }; }
    }
    return { is: 'failed' };
  } finally { signal.removeEventListener('abort', stop); }
}
