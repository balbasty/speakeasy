import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { beepClips, examClips, hashOf, joinedClip, outdated, unready, type Manifest, type Recording } from '../scripts/audio-lines.ts';
import { evened, joined, toneOf } from '../scripts/join-sounds.ts';
import { linesOf, listensOf, type Exam } from '../src/app/lib/types.ts';
import { hearing } from './fixture/content.ts';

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
  it('can be stretched, and a sound that is not has the mark that it had', () => { const m = { speed: 1, loudness: -16, casts: { a: ['bf_x'] }, lines: {} }, of = (more: object) => joinedClip({ id: 'a', turns: [{ by: 0, text: 'Hello.' }] }, { ...m, ...more }); expect('stretch' in of({})).toBe(false); expect(of({ stretch: 0.85 }).stretch).toBe(0.85); expect(hashOf(of({ stretch: 0.85 }), m)).not.toBe(hashOf(of({}), m)); });
  it('keep the marks that older sounds have', () => { const m = { voice: 'v', speed: 1, loudness: -16, lines: {} }; expect(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1 }, { ...m, bitrate: 48 })).toBe(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1 }, m)); expect(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1, stretch: 1.2 }, m)).not.toBe(hashOf({ id: 'a', input: 'Hello.', voice: 'v', speed: 1 }, m)); });
});

describe('the sounds of a listening', () => {
  const exam = hearing(), recordings = listensOf(exam).map(x => x.recording), casts = Object.fromEntries(recordings.map(r => [r.id, r.speakers.map(s => `b${s.sex}_x`)])), made: Manifest = { voice: 'bf_emma', speed: 1, loudness: -18, casts, beeps: { beep: { hz: 880, secs: 0.5 } }, lines: {} };
  it('have a voice for each speaker, and the tone is not spoken', () => {
    const clips = examClips(exam, made); expect(clips.map(c => c.id)).toEqual(linesOf(exam).map(l => l.id).filter(id => id !== 'beep')); expect(unready(exam, made)).toEqual([]);
    for (const r of recordings) { const c = clips.find(x => x.id === r.id)!; expect(c.input).toBeUndefined(); expect(c.parts!.map(p => [p.input, p.voice])).toEqual(r.turns.map(t => [t.text, casts[r.id]![t.by]])); }
    expect(clips.find(c => c.id === exam.heard!.lines.ends[0]!.id)).toMatchObject({ voice: 'bf_emma', input: exam.heard!.lines.ends[0]!.text });
  });
  it('are not made without their settings', () => {
    const [a, b, c] = recordings.map(r => r.id) as [string, string, string]; expect(unready(exam, { ...made, beeps: {}, casts: { ...casts, [a]: ['bf_x'], [b]: ['bm_x', 'bf_x'], [c]: ['bf_x', 'bf_x'] } })).toEqual(['beep is not in `beeps`, so it would be spoken', `${a} has 2 speakers and 1 voices in \`casts\``, `${b} has bm_x for a woman`, `${b} has bf_x for a man`, `${c} has bf_x for a man`, `${c} has the same voice twice`]);
    expect(unready({ ...exam, heard: undefined } as never, { speed: 1, loudness: -18, lines: {} })).toEqual([]);
  });
});

describe('a sound with several voices', () => {
  const recording: Recording = { id: 'bus', turns: [{ by: 0, text: 'Is this the bus to –' }, { by: 1, text: 'No.' }, { by: 0, text: 'Oh.' }] };
  const manifest: Manifest = { speed: 1, loudness: -18, casts: { bus: ['bf_lily', 'bm_george'] }, lines: {} };
  const mark = (change: (r: Recording, m: Manifest) => void = () => {}) => { const r = structuredClone(recording), m = structuredClone(manifest); change(r, m); return hashOf(joinedClip(r, m), m); };
  it('has the voice of each speaker, and a shorter rest after a turn that is cut off', () => {
    const clip = joinedClip(recording, manifest);
    expect(clip.parts!.map(p => p.voice)).toEqual(['bf_lily', 'bm_george', 'bf_lily']); expect(clip.rests).toEqual([0, 0, 0.3]); expect(clip.lead).toBe(0.25);
    expect(() => joinedClip(recording, { ...manifest, casts: { bus: ['bf_lily'] } })).toThrow('bus has no voice for speaker 2');
  });
  it('is outdated when anything that it is made from changes', () => {
    const marks = [mark(), mark(r => { r.turns[1]!.text = 'Yes.'; }), mark(r => { r.turns[2]!.by = 1; }), mark(r => { r.turns.pop(); }), mark((_, m) => { m.casts!.bus![1] = 'bm_lewis'; }), mark((_, m) => { m.speed = 1.1; }), mark((_, m) => { m.speeds = { bus: 0.9 }; }),
      mark((_, m) => { m.speeds = { 'bus:2': 0.9 }; }), mark((_, m) => { m.spoken = { 'bus:3': 'Oh' }; }), mark((_, m) => { m.turnRest = 0.4; }), mark((_, m) => { m.turnRests = { bus: 0.5 }; }), mark((_, m) => { m.cutRest = 0.1; }), mark((_, m) => { m.lead = 0; }),
      mark((_, m) => { m.loudness = -16; }), mark((_, m) => { m.bitrates = { bus: 40 }; })];
    expect(new Set(marks).size).toBe(marks.length);
    expect(mark((_, m) => { m.casts!.train = ['bf_emma']; m.bitrates = { train: 32 }; m.turnRests = { train: 1 }; })).toBe(mark());
  });
  it('is as long as its turns, the rests and the silence at the start', () => {
    const { all, starts } = joined([new Float32Array(100).fill(1), new Float32Array(50).fill(2), new Float32Array(10).fill(3)], [0, 0.3, 0.15], 1000, 0.25);
    expect(all).toHaveLength(250 + 100 + 300 + 50 + 150 + 10); expect(starts).toEqual([0.25, 0.65, 0.85]);
    expect([all[249], all[250], all[349], all[350], all[650], all[849], all[850]]).toEqual([0, 1, 1, 0, 2, 0, 3]);
  });
  it('has voices of the same loudness, and one gain for all turns of a voice', () => {
    const loudnessOf = (s: Float32Array) => 20 * Math.log10(Math.sqrt(s.reduce((n, x) => n + x * x, 0) / s.length)), flat = (x: number) => new Float32Array(100).fill(x);
    const turns = [{ voice: 'a', sound: flat(0.4) }, { voice: 'b', sound: flat(0.05) }, { voice: 'a', sound: flat(0.2) }], out = evened(turns, -18, 1000, loudnessOf);
    expect(loudnessOf(out[1]!)).toBeCloseTo(-18, 3); expect(loudnessOf(joined([out[0]!, out[2]!], [], 1000).all)).toBeCloseTo(-18, 3); expect(out[0]![0]! / out[2]![0]!).toBeCloseTo(2, 4);
  });
  it('may have its own bitrate, also with one voice', () => {
    const m: Manifest = { voice: 'v', speed: 1, loudness: -18, lines: {} }, clip = { id: 'a', input: 'Hello.', voice: 'v', speed: 1 };
    expect(hashOf({ ...clip, bitrate: 40 }, m)).not.toBe(hashOf(clip, m)); expect(hashOf({ ...clip, bitrate: 48 }, m)).toBe(hashOf(clip, m)); expect(hashOf({ ...clip, bitrate: 40 }, m)).toBe(hashOf(clip, { ...m, bitrate: 40 }));
  });
  it('may be followed by a beep', () => {
    const made = (hz: number) => { const m: Manifest = { speed: 1, loudness: -18, beeps: { beep: { hz, secs: 0.5 } }, lines: {} }; return hashOf(beepClips(m)[0]!, m); };
    expect(made(880)).not.toBe(made(660));
    const tone = toneOf({ hz: 880, secs: 0.5 }, 24000); expect(tone).toHaveLength(12000); expect([tone[0]!, tone.at(-1)!].map(Math.abs)).toEqual([0, 0]);
  });
});
