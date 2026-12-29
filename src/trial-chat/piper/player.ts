import { runs } from '../../app/lib/recorder.ts';
import type { Sound } from './reader.ts';

const RATE = 22_050, GAP = 0.18; // seconds between two sentences. Each ends with a short silence of its own
/** The sound context stays open while there is a voice: a browser may want a tap before each new one. */
let audio: AudioContext | null = null, playing = new Set<AudioBufferSourceNode>(), end = 0;

/** To be called from a tap, so that the browser lets the page make a sound a moment later. */
export function wake(): void { if (typeof AudioContext === 'undefined') return; audio ??= new AudioContext(); if (audio.state !== 'running') audio.resume().catch(() => {}); }
/** Gives the sound context back. */
export function sleep(): void { quiet(); if (audio && audio.state !== 'closed') void audio.close().catch(() => {}); audio = null; }
/** Stops the sound at once, also what was going to follow. */
export function quiet(): void {
  for (const s of playing) { s.onended = null; try { s.stop(); } catch { /* it had not begun */ } s.disconnect(); }
  playing = new Set(); end = 0;
}
/** Plays a sound after the one before. False if the browser does not let the page make a sound now, which a tap can change. */
export async function play(sound: Sound, wanted: () => boolean): Promise<boolean> {
  wake();
  const mine = audio;
  if (!mine || !await runs(mine)) return false;
  if (!wanted() || mine !== audio) return true;
  const buffer = audio.createBuffer(1, sound.length, RATE), source = audio.createBufferSource();
  buffer.copyToChannel(sound, 0);
  source.buffer = buffer; source.connect(audio.destination);
  source.onended = () => { playing.delete(source); source.disconnect(); };
  const when = Math.max(audio.currentTime + 0.01, end ? end + GAP : 0);
  source.start(when); playing.add(source); end = when + buffer.duration;
  return true;
}
/** Settles when everything so far has been played. */
export async function over(): Promise<void> { const left = audio && playing.size ? end - audio.currentTime : 0; if (left > 0) await new Promise(r => setTimeout(r, left * 1000)); }
