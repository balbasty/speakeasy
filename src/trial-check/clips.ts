/** Our own recordings of the phrases, for the part that needs no voice. */
import { RATE, trim } from '../audio.ts';
import { clipOf, phrasesFor } from './phrases.ts';
import type { Item } from './run.ts';

/** The files of all rounds, before the first one starts: after that, no connection is needed. */
export const getClips = (rounds: number, signal: AbortSignal) => Promise.all(Array.from({ length: rounds }, (_, r) => Promise.all(phrasesFor(r).map(async ({ word }) => {
  const response = await fetch(clipOf(word, r), { signal });
  if (!response.ok) throw new Error(`A recording could not be loaded (${response.status})`);
  return { word, file: await response.arrayBuffer() };
}))));

export async function decode(clips: { word: string; file: ArrayBuffer }[]): Promise<Item[]> {
  const out: Item[] = [], audio = new OfflineAudioContext(1, 1, RATE);
  for (const { word, file } of clips) { const sound = (await audio.decodeAudioData(file.slice(0))).getChannelData(0); out.push({ word, audio: trim(sound) ?? sound }); }
  return out;
}
