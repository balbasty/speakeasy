/** The check after a round: one worker for all recordings, then it ends and gives its memory back. Loaded only when it is needed. */
import { alone, Busy, canLock } from '../../check/alone.ts';
import { MOST_SAMPLES } from '../../check/protocol.ts';
import { soundIn, soundsFor } from '../../check/sounds.ts';
import { Checker, Refused } from '../../check/start.ts';
import { quietly } from '../../results.ts';
import { trim } from '../../audio.ts';
import { tried, type Tried } from '../lib/tries.ts';
import { choice, choose, MOST_STOPS, setBusy, wasBusy } from './choice.ts';
import { load, mend, missing } from './model.ts';
import { hasHiss, NEEDS_HISS, samples } from './sound.ts';

/** One recording of “Say … again.” */
export interface Held { word: string; blob: Blob; at: number }
/** `gone`: the files are not here, so the round ends as without a check, and Settings says so. `off`: it closed the page too often. */
export type Outcome = { is: 'done'; tried: Tried[] } | { is: 'gone' | 'off' | 'failed' | 'stopped' };
/** The start takes 2 to 4 s and a word up to 3 s, also on a phone. Whoever waits much longer than that waits for nothing. */
const START = 60_000, WORD = 20_000;

export async function checkRound(items: readonly Held[], signal: AbortSignal, onStep: (done: number) => void): Promise<Outcome> {
  let reading = false, mine = false, checker: Checker | null = null;
  const stop = () => { checker?.end(); if (mine) setBusy(false); }; // at once: a page that is left did not die, even if the browser closes it now
  signal.addEventListener('abort', stop);
  try {
    if (!canLock()) return { is: 'failed' };
    return await alone(async () => {
      if (wasBusy()) { // the last check never ended
        setBusy(false);
        const stops = choice().stops + 1;
        choose(stops >= MOST_STOPS ? { on: false, stops } : { stops });
        if (stops >= MOST_STOPS) return { is: 'off' } as const;
      }
      if (await missing()) return { is: 'gone' } as const;
      signal.throwIfAborted();
      addEventListener('pagehide', stop);
      setBusy(mine = true);
      try {
        checker = (await Checker.open()).checker;
        if (!checker) return { is: 'failed' } as const;
        signal.throwIfAborted();
        reading = true;
        const files = await load();
        signal.throwIfAborted();
        await checker.load({ ...files, pieces: true }, s => { if (s === 'start') reading = false; }, START);
        const out: Tried[] = [];
        for (const [i, { word, blob, at }] of items.entries()) {
          signal.throwIfAborted();
          const whole = trim(await samples(blob)), audio = whole?.slice(0, MOST_SAMPLES);
          if (audio && (hasHiss(audio) || !NEEDS_HISS.includes(soundIn(word)!.id))) {
            try { const a = await checker.run(audio, soundsFor(word), WORD); out.push(tried(word, at, a.margin, a.heard !== null)); } catch (e) { if (!(e instanceof Refused)) throw e; }
          }
          onStep(i + 1);
        }
        choose({ stops: 0 });
        return { is: 'done', tried: out } as const;
      } finally { checker?.end(); setBusy(mine = false); removeEventListener('pagehide', stop); }
    });
  } catch (e) {
    if (signal.aborted) return { is: 'stopped' };
    if (reading && !(e instanceof Busy)) await quietly(mend)?.catch(() => {});
    return { is: 'failed' };
  } finally { signal.removeEventListener('abort', stop); }
}
