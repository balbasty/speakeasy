import { describe, expect, it } from 'vitest';
import { resample } from '../src/audio.ts';
import { elapsed, inWords, minutes, newClock, notice, pause, run } from '../src/app/lib/clock.ts';
import { Downsampler, wavBlob } from '../src/app/lib/pcm.ts';
import { askBack, freshLine, leastUsed, newCourse, nextAsk, reply, shuffled } from '../src/app/lib/talk.ts';
import { areaOf, looksLikeScript } from '../src/app/lib/topic.ts';
import type { Area } from '../src/app/lib/types.ts';
import { fixture, led } from './fixture/content.ts';

const exam = fixture();

describe('the clock', () => {
  it('counts only while it runs', () => {
    let c = run(newClock(), 1000); expect(elapsed(c, 4000)).toBe(3000);
    c = pause(c, 5000); expect(elapsed(c, 99_000)).toBe(4000); expect(pause(c, 99_000)).toEqual(c);
    c = run(c, 100_000); expect(run(c, 101_000)).toEqual(c); expect(elapsed(c, 101_000)).toBe(5000);
    expect(elapsed(run(newClock(), 1000), 500)).toBe(0); // the device's clock was put back
  });
  it('shows time simply', () => {
    expect([300_000, 299_001, 65_000, 1, 0, -5000].map(minutes)).toEqual(['5:00', '5:00', '1:05', '0:01', '0:00', '0:00']);
    expect([0, 1, 60, 61, 125.4].map(inWords)).toEqual(['0 seconds', '1 second', '1 minute', '1 minute 1 second', '2 minutes 5 seconds']);
    expect([61_000, 60_000, 1, 0, -9].map(notice)).toEqual(['', 'One minute left.', 'One minute left.', 'Time is up. Finish your sentence.', 'Time is up. Finish your sentence.']);
  });
});

describe('what the examiner says', () => {
  it('uses every line once before saying one again, and never the same twice in a row', () => {
    const said: string[] = [], lines = exam.topic.interruptions;
    for (let i = 0; i < 30; i++) said.push(freshLine(lines, said)!.id);
    for (let i = 0; i < 30; i += 3) expect(new Set(said.slice(i, i + 3)).size).toBe(3);
    said.forEach((id, i) => expect(id).not.toBe(said[i - 1])); expect(freshLine([], [])).toBe(null);
  });
  it('answers what was asked, then in general terms', () => {
    const task = exam.interactive.tasks[0]!, r = task.replies[2]!;
    expect(reply(task, r.about, [])).toEqual(r.line); expect(task.other).toContainEqual(reply(task, r.about, [r.line.id])); expect(task.other).toContainEqual(reply(task, null, [])); expect(task.other).toContainEqual(reply(task, 'nonsense', []));
  });
  it('asks a question, its follow-ups, then the next, and moves on to the second area half way', () => {
    const [a, b] = exam.conversation.areas as [Area, Area]; let c = newCourse([a, b]); const ids: string[] = [];
    for (const share of [0, 0.1, 0.2, 0.3, 0.6, 0.7, 0.8, 0.9, 1, 1.2]) { const n = nextAsk(c, share)!; c = n.course; ids.push(...n.lines.map(l => l.id)); }
    expect(ids[0]).toMatch(/^education-\d-ask$/); expect(ids.slice(1, 3)).toEqual([1, 2].map(i => ids[0]!.replace('ask', `more-${i}`))); expect(ids[3]).toMatch(/^education-\d-ask$/); expect(ids[3]).not.toBe(ids[0]);
    expect(ids[6]).toMatch(/^customs-\d-ask$/); expect(new Set(ids).size).toBe(ids.length); expect(c.asked).toHaveLength(4);
  });
  it('names each new subject first, where the exam has words for that', () => {
    const [a, b] = led().conversation.areas as [Area, Area]; let c = newCourse([a, b]); const all: string[][] = [];
    for (const share of [0, 0.1, 0.2, 0.3, 0.6, 0.7]) { const n = nextAsk(c, share)!; c = n.course; all.push(n.lines.map(l => l.id)); }
    expect(all[0]![0]).toBe('festivals-intro'); expect(all[0]).toHaveLength(2); expect(all.slice(1).flat().filter(id => id.endsWith('-intro'))).toEqual([]);
    const n = nextAsk({ ...c, left: [] }, 0.8)!; expect(n.lines.map(l => l.id)[0]).toBe('transport-intro'); expect(nextAsk({ ...n.course, left: [] }, 0.9)!.lines).toHaveLength(1); // another question about the same subject
  });
  it('stops when nothing is left, and answers a question back once', () => {
    let c = newCourse([exam.conversation.areas[0]!]), n = nextAsk(c, 0), count = 0; expect(askBack(c)).toBe(null);
    while (n) { c = n.course; count++; n = nextAsk(c, 1); } expect(count).toBe(6);
    const b = askBack(c)!; expect(b.line.id).toMatch(/-back$/); expect(askBack(b.course)).toBe(null); expect(nextAsk(newCourse([]), 0)).toBe(null);
  });
  it('prefers what was practised least', () => {
    const uses: Record<string, number> = { a: 2, b: 0, c: 1, d: 0 };
    for (let i = 0; i < 20; i++) { expect(leastUsed(['a', 'b', 'c', 'd'], x => uses[x]!, 2).sort()).toEqual(['b', 'd']); expect(shuffled([1, 2, 3]).sort()).toEqual([1, 2, 3]); }
  });
});

describe('my topic', () => {
  it('notices a subject area', () => {
    expect(areaOf('My old school in Lyon', 'gese-7')).toBe('Education'); expect(areaOf('Recycling at home', 'gese-7')).toBe('Pollution and recycling'); expect(areaOf('Christmas in Alsace', 'gese-7')).toBe('National customs'); expect(areaOf('Life in a small village', 'gese-7')).toBe('Village and city life');
    for (const t of ['', 'Learning to sail', 'My motorbike', 'How I became a nurse', 'The history of jazz', 'Bees']) expect(areaOf(t, 'gese-7')).toBe(null);
    for (const [t, name] of [['Learning the guitar', 'Music'], ['My sister’s wedding', 'Special occasions'], ['Eid in my village', 'Festivals'], ['Old films', 'Entertainment'], ['Trains', 'Means of transport'], ['My first car', 'Means of transport'], ['What I did last week', 'Recent personal experiences']] as const) expect(areaOf(t, 'gese-5'), t).toBe(name);
    for (const t of ['', 'Training for a marathon', 'The planet Mars', 'Eastern food', 'Caring for my garden', 'My busy kitchen', 'Learning to swim at thirty', 'My old school in Lyon', 'TVs']) expect(areaOf(t, 'gese-5'), t).toBe(null);
  });
  it('notices full sentences, not notes', () => {
    for (const p of ['I started to play the guitar when I was twelve years old at home', 'I love bees because they work. They are small.']) expect(looksLikeScript(p)).toBe(true);
    for (const p of ['', 'first guitar, age 12', 'why I like it (music, friends)', 'problems: cost, noise, time.', 'e.g. St. Malo']) expect(looksLikeScript(p)).toBe(false);
  });
});

describe('sound', () => {
  const tone = (rate: number, secs: number, hz = 440) => Float32Array.from({ length: Math.round(rate * secs) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / rate));
  const through = (input: Float32Array, rate: number, size: number) => { const d = new Downsampler(rate), out: number[] = []; for (let i = 0; i < input.length; i += size) out.push(...d.push(input.slice(i, i + size))); out.push(...d.end()); return out; };
  it.each([[48000, 2048], [44100, 1000], [16000, 512], [8000, 333]])('changes %d Hz to 16 kHz piece by piece, the same as in one go', (rate, size) => {
    const input = tone(rate, 0.5), out = through(input, rate, size), whole = resample(input, rate);
    expect(Math.abs(out.length - 8000)).toBeLessThanOrEqual(2);
    for (let i = 200; i < 7800; i += 7) expect(out[i]! / 32767).toBeCloseTo(0.5 * Math.sin((2 * Math.PI * 440 * i) / 16000), 2);
    if (rate > 16000) for (let i = 200; i < 7800; i += 7) expect(Math.abs(out[i]! / 32767 - whole[i]!)).toBeLessThan(0.002);
  });
  it('keeps high sounds from folding back, and never goes out of range', () => {
    expect(Math.max(...through(tone(48000, 0.3, 12000), 48000, 2048).slice(200, -200).map(Math.abs))).toBeLessThan(200);
    expect(Math.max(...through(new Float32Array(4800).fill(3), 48000, 999))).toBe(32767);
  });
  it('makes a WAV file a browser can read', async () => {
    const b = wavBlob([Int16Array.of(1, 2), Int16Array.of(-3)]), v = new DataView(await b.arrayBuffer());
    expect(b.type).toBe('audio/wav'); expect(b.size).toBe(50); expect(v.getUint32(24, true)).toBe(16000); expect(v.getUint32(40, true)).toBe(6); expect([44, 46, 48].map(i => v.getInt16(i, true))).toEqual([1, 2, -3]);
  });
});
