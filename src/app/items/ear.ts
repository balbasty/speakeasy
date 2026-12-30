/** Listens to one recording with the model of the examiner that answers, and writes down the words. One at a time: the model comes with the tap, and goes with the answer. */
import { Busy } from '../../check/alone.ts';
import { closedModels } from '../../examiner/start.ts';
import { SPEECH } from '../../examiner/limits.ts';
import { FIXED } from '../../safety/spoken.ts';
import { quietly } from '../../untrusted.ts';
import { Understanding } from '../../understand/engine.ts';
import { pieces } from '../../understand/pieces.ts';

/** The device keeps two things, and never a word: that the model is in memory (`busy`), and how often in a row the page died meanwhile. They are not those of the examiner, because its choice in Settings has nothing to do with this. */
const KEY = 'speakeasy:ear', BUSY = `${KEY}:busy`;
/** So many in a row, and the app asks before it tries again. The examiner has the same limit. */
export const MOST_STOPS = 2;
const stops = (): number => { const n = Number(quietly(() => localStorage.getItem(KEY)) ?? 0); return Number.isInteger(n) && n > 0 ? Math.min(n, MOST_STOPS) : 0; };
const setStops = (n: number) => { quietly(() => (n ? localStorage.setItem(KEY, String(n)) : localStorage.removeItem(KEY))); };
/** Somebody wants to try again after all. */
export const forgive = () => setStops(0);
class Off extends Error {}
/** Only under the lock: a mark that is still there was left by a page that died, and not by another tab. */
const mark = {
  set() {
    if (quietly(() => localStorage.getItem(BUSY)) != null) { quietly(() => localStorage.removeItem(BUSY)); setStops(stops() + 1); }
    if (stops() >= MOST_STOPS) throw new Off();
    quietly(() => localStorage.setItem(BUSY, '1')); this.on = true;
  },
  /** At once: a page that is left did not die, even if the browser closes it now. */
  clear() { if (this.on) { this.on = false; quietly(() => localStorage.removeItem(BUSY)); } },
  on: false,
};

/** `help`: what was said sounds serious. `quiet`: there is no voice in it. `gone`: the files are not here. `off`: the page died too often. `stopped`: nobody waits for it any more. */
export type Heard = { is: 'done'; heard: string } | { is: 'help'; why: 'distress' | 'threat' } | { is: 'quiet' | 'unsure' | 'gone' | 'off' | 'busy' | 'failed' | 'stopped' };
/** What follows from the words. Those that no page should repeat are not shown, and nobody is told what they were. */
export function outcomeOf(heard: string): Heard {
  if (!heard) return { is: 'quiet' };
  if (FIXED.distress(heard)) return { is: 'help', why: 'distress' };
  if (FIXED.threat(heard)) return { is: 'help', why: 'threat' };
  return FIXED.sexual(heard) || FIXED.insult(heard) ? { is: 'unsure' } : { is: 'done', heard };
}

/** One recording. `end` stops it at once and gives the memory back, and so does a page that nobody sees. */
export class Ear {
  private over = false;
  private own: Understanding | null = null;
  private hidden = () => { if (document.hidden) this.end(); };
  end = (): void => { if (this.over) return; this.over = true; removeEventListener('pagehide', this.end); document.removeEventListener('visibilitychange', this.hidden); void this.own?.stop().catch(() => {}); };

  /** `onStage`: the model is ready, and listens. */
  async listen(wav: Blob, onStage: () => void): Promise<Heard> {
    addEventListener('pagehide', this.end); document.addEventListener('visibilitychange', this.hidden);
    let model: typeof import('./ear-model.ts') | null = null;
    try {
      const bytes = await wav.slice(44).arrayBuffer(), sound = new Int16Array(bytes, 0, bytes.byteLength >> 1), parts = pieces(sound), all: string[] = []; // our own WAV files: see lib/pcm.ts
      if (!parts.length) return { is: 'quiet' };
      const m = model = await import('./ear-model.ts');
      if (await m.missing()) return { is: 'gone' };
      if (this.over) return { is: 'stopped' };
      // A damaged file is thrown out, so that it can be downloaded again.
      this.own = new Understanding(closedModels(() => m.load().catch(async e => { await m.mend().catch(() => {}); throw e; }), mark), { exam: '', tasks: {} }, { speech: SPEECH, together: false, threads: 1 });
      await this.own.prepare(undefined, 'hear');
      if (!this.over) onStage();
      // The worker hears only the end of a long recording, so it gets one piece after the other.
      for (const [from, to] of parts) { if (this.over) return { is: 'stopped' }; const words = await this.own.write([sound.slice(from, to)]); if (words) all.push(words); }
      if (this.over) return { is: 'stopped' };
      if (stops()) setStops(0);
      return outcomeOf(all.join(' '));
    } catch (e) {
      if (this.over) return { is: 'stopped' };
      if (e instanceof Off) return { is: 'off' };
      if (e instanceof Busy) return { is: 'busy' };
      return { is: await model?.missing().catch(() => 0) ? 'gone' : 'failed' };
    } finally { this.end(); }
  }
}
