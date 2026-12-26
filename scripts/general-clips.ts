import { clipsOf, type General, type Voice } from '../src/app/general/types.ts';

interface Settings { voices: Record<Voice, string>; speeds: Record<string, number>; slower: number; changes: Record<string, { speed?: number; input?: string; phonemes?: string; voice?: string }> }
export interface SpokenClip { id: string; kind: string; text: string; voice: string; speed: number; stretch?: number; phonemes?: string; input?: string }

// The symbols that Kokoro uses for British sounds. The others are the same.
const KOKORO: Record<string, string> = { eɪ: 'A', aɪ: 'I', aʊ: 'W', əʊ: 'Q', ɔɪ: 'Y', tʃ: 'ʧ', dʒ: 'ʤ', æ: 'a', e: 'ɛ', r: 'ɹ', eə: 'ɛː' };
const VOWEL = /^[iɪaeæʌɒɔɑʊuɜə]/;

/** Our spelling of the sounds, for Kokoro. It wants the stress mark right before the vowel. */
export function phonemesOf(sounds: string): string {
  const parts = sounds.split(' '), from = Math.max(0, parts.findIndex((p) => p.startsWith('ˈ')));
  const all = parts.map((p) => p.replace('ˈ', '')), stressed = all.findIndex((p, i) => i >= from && VOWEL.test(p));
  return all.map((p, i) => (i === stressed ? 'ˈ' : '') + (KOKORO[p] ?? p)).join('') + '.';
}

/** The same word in “Say … again.” */
export const sayAgain = (sounds: string) => `sˈA ${phonemesOf(sounds).slice(0, -1)} əɡˈɛn.`;

/** Always the same number for the same text, so that adding a line does not change the voice of the others. */
const pick = <T>(text: string, list: readonly T[]): T => list[[...text].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7) % list.length]!;

/** Every clip of the general practice, with its voice and speed. The examiner's voice says the cues, and never the answers. */
export function spokenClips(content: General, { voices, speeds, slower, changes }: Settings): SpokenClip[] {
  const names = Object.keys(voices) as Voice[];
  return clipsOf(content).map(({ id, kind, text, voice, sounds }) => {
    const who = voice ?? (kind === 'cue' ? 'emma' : kind === 'way' ? pick(id, names.filter((n) => n !== 'emma')) : pick(id.replace(/-slow$/, ''), names));
    const line = { id, kind, text, voice: voices[who], speed: speeds[kind === 'slow' ? 'sentence' : kind]!, ...(sounds ? { phonemes: kind === 'again' ? sayAgain(sounds) : phonemesOf(sounds) } : { input: text }) };
    // The slower recording is the normal one, stretched. Said slowly by the model itself, it often began with a stray “uh”.
    return { ...line, ...(kind === 'slow' ? { ...changes[id.replace(/-slow$/, '')], stretch: slower } : {}), ...changes[id] };
  });
}
