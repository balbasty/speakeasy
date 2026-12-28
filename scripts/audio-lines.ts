import { createHash } from 'node:crypto';
import { linesOf, type Exam, type Line } from '../src/app/lib/types.ts';

/** `scripts/audio-<exam>.json`: how the sounds are made, and in `lines` what each of them was made from. */
export interface Manifest { voice?: string; speed: number; loudness: number; bitrate?: number; spoken?: Record<string, string>; voices?: Record<string, string>; speeds?: Record<string, number>; by?: Record<string, { voice?: string; speed?: number }>; lines: Record<string, string> }
export interface Clip { id: string; input?: string; phonemes?: string; voice?: string | undefined; speed: number; stretch?: number }

/** Each line of an exam: what to say, in which voice and how fast. */
export const examClips = (exam: Exam, m: Manifest): Clip[] =>
  linesOf(exam).map((l: Line) => ({ id: l.id, input: m.spoken?.[l.id] ?? l.text, voice: m.voices?.[l.id] ?? m.by?.[l.by ?? '']?.voice ?? m.voice, speed: m.speeds?.[l.id] ?? m.by?.[l.by ?? '']?.speed ?? m.speed }));
/** Everything that a sound depends on. */
export const hashOf = (c: Clip, { loudness, bitrate = 48 }: Manifest): string =>
  createHash('sha256').update(JSON.stringify([c.voice, c.speed, loudness, c.phonemes ?? c.input, ...(bitrate === 48 ? [] : [bitrate]), ...(c.stretch ? [c.stretch] : [])])).digest('hex').slice(0, 16);
/** The lines whose words, voice or speed have changed since their sound was made. */
export const outdated = (clips: readonly Clip[], m: Manifest): string[] => clips.filter(c => m.lines[c.id] !== hashOf(c, m)).map(c => c.id);
