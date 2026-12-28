import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { examClips, hashOf, outdated, type Manifest } from '../scripts/audio-lines.ts';
import type { Exam } from '../src/app/lib/types.ts';

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as unknown;
describe('the sounds of an exam', () => {
  const exam = read('content/ielts-life-b1.json') as Exam, made = read('scripts/audio-ielts-life-b1.json') as Manifest; // three speakers, each with an own voice and speed
  const after = (change: (e: Exam, m: Manifest) => void) => { const e = structuredClone(exam), m = structuredClone(made); change(e, m); return outdated(examClips(e, m), m); };
  const first = exam.greeting[0]!.id, partner = examClips(exam, made).find(c => c.voice === made.by!.partner!.voice)!.id;
  it('are made from the words, the voice and the speed of today', () => { expect(after(() => {})).toEqual([]); });
  it('are outdated when one of these changes, and only then', () => {
    expect(after(e => { e.greeting[0]!.text += ' And hello again.'; })).toEqual([first]); expect(after((_, m) => { m.voices = { ...m.voices, [first]: 'bf_isabella' }; })).toEqual([first]);
    expect(after((_, m) => { m.speeds = { ...m.speeds, [first]: 0.5 }; })).toEqual([first]); expect(after((_, m) => { m.spoken = { ...m.spoken, [first]: 'Hullo.' }; })).toEqual([first]);
    expect(after((_, m) => { m.by!.partner!.speed = 0.5; })).toContain(partner); expect(after((_, m) => { m.by!.partner!.speed = 0.5; })).not.toContain(first);
    expect(after((_, m) => { delete m.lines[first]; })).toEqual([first]); expect(after((_, m) => { m.loudness -= 1; })).toHaveLength(examClips(exam, made).length);
  });
  it('keep the marks that older sounds have', () => { const m = { voice: 'v', speed: 1, loudness: -16, lines: {} }; expect(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1 }, { ...m, bitrate: 48 })).toBe(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1 }, m)); expect(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1, stretch: 1.2 }, m)).not.toBe(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1 }, m)); });
});
