import { RATE } from '../../audio.ts';
import type { Asked } from './asked.ts';

/** The samples of our own WAV files: 16-bit, one channel, after a header of 44 bytes. See lib/pcm.ts. */
export async function samples(wav: Blob): Promise<Float32Array> {
  const bytes = await wav.slice(44).arrayBuffer();
  return Float32Array.from(new Int16Array(bytes, 0, bytes.byteLength >> 1), x => x / 32768);
}

/** What tells th and s from other sounds lies above 4 kHz. Some wireless headsets and phone lines cut that off, and then “sink” sounds like “think”. */
const NEEDS_HISS: readonly string[] = ['th-think', 'th-this', 's-end'];
export const needsHiss = ({ slips }: Asked): boolean => slips.some(({ sound, swap }) => (sound ? NEEDS_HISS.includes(sound.id) : /^.*[θðsz].*>|^[^>]+>[θðsz]/.test(swap!.swap)));
/** Below this there is no real hiss. Measured on 13 synthetic voices: -37 dB and more when clean, with echo or with noise, -39 dB and less over a phone line. */
export const NO_HISS = -37;
export const hasHiss = (audio: Float32Array) => hiss(audio) > NO_HISS;
const FRAME = 512, LOW = 4300, HIGH = 7300;
/**
 * How loud the loudest hiss between 4.3 and 7.3 kHz is, against the loudest moment of the voice, in dB. The phrase always has one, the s of “Say”. Of our own clips of words alone, 98 in 100 are above the limit, also those without an s, and none of them over a phone line.
 */
export function hiss(audio: Float32Array): number {
  const from = Math.ceil((LOW * FRAME) / RATE), to = Math.floor((HIGH * FRAME) / RATE);
  let loudest = 0, high = 0;
  for (let at = 0; at + FRAME <= audio.length; at += FRAME / 2) {
    let all = 0, some = 0;
    for (let i = 0; i < FRAME; i++) all += audio[at + i]! ** 2;
    for (let k = from; k <= to; k += 2) { // every second step is enough for a noise
      const turn = (2 * Math.PI * k) / FRAME, c = 2 * Math.cos(turn);
      let a = 0, b = 0;
      for (let i = 0; i < FRAME; i++) { const x = audio[at + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FRAME)) + c * a - b; b = a; a = x; }
      some += a * a + b * b - c * a * b;
    }
    loudest = Math.max(loudest, all); high = Math.max(high, some / FRAME);
  }
  return loudest && high ? 10 * Math.log10(high / loudest) : -Infinity;
}
