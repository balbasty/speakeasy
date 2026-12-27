import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Ends, MORE, NOBODY, PAUSE, SLOWER, SOON, STILL, type Ear, type Kind } from '../src/app/lib/ends.ts';

/** How loud each 20 ms is, in dB. The voices are the app's own clips: see scripts/voice-traces.mjs. */
type Trace = number[];
const voices = Object.values(JSON.parse(readFileSync(new URL('./fixture/voices.json', import.meta.url), 'utf8')) as Record<string, Trace>);
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const n = (ms: number) => Math.round(ms / 20), power = (db: number) => 10 ** (db / 10), db = (p: number) => 10 * Math.log10(p);
const flat = (ms: number, level = -70): Trace => Array.from({ length: n(ms) }, () => level);
/** Like speech: syllables of 0.2 s, 0.1 s apart. */
const talk = (ms: number, level = -20): Trace => Array.from({ length: n(ms) }, (_, i) => (i % 15 < 10 ? level : -45));
/** The room and the voice together, as a microphone hears them. An even noise still changes a little. */
const inRoom = (t: Trace, room: number, r = chance(5), change = 0.7, voice = 0): Trace => t.map(x => db(power(x + voice) + power(room + (r() - 0.5) * 2 * change)));
/** Plays a trace. Gives when each change came, and when the turn was over, in ms. */
function play(t: Trace, kind: Kind = 'answer', extra = 0, begun = false) {
  const e = new Ends(kind, extra, begun), seen: [Ear, number][] = [['waiting', 0]];
  for (let i = 0; i < t.length; i++) { const now = e.hear(power(t[i]!)); if (now !== seen.at(-1)![0]) seen.push([now, (i + 1) * 20]); if (['ended', 'nobody', 'dead', 'noisy'].includes(now)) break; }
  return { e, seen, ears: seen.map(s => s[0]), over: seen.at(-1)![0], at: seen.at(-1)![1] };
}
/** Whole clips one after the other, until there are so many seconds of them. */
const many = (r: () => number, ms: number, gap: number) => { const t: Trace = []; while (t.length < n(ms)) t.push(...voices[Math.floor(r() * voices.length)]!, ...flat(gap, -90)); return t.slice(0, t.length - n(gap)); };
/** The longest silence, in ms: what can be heard over the room is above `level`. What is shorter than a syllable does not break it. */
const longest = (t: Trace, level = -45) => { let most = 0, quiet = 0, loud = 0; for (const x of t) { if (x < level) { loud = 0; most = Math.max(most, ++quiet); } else if (++loud >= 8) quiet = 0; else quiet++; } return most * 20; };
const near = (x: number, want: number, by = 260) => { expect(x, `${x} for ${want}`).toBeGreaterThanOrEqual(want - by); expect(x, `${x} for ${want}`).toBeLessThanOrEqual(want + by); };

describe('the end of a turn, with made-up sound', () => {
  it('comes 2.5 s after the last word, and shows it for the last 1.5 s', () => {
    const p = play([...flat(1000), ...talk(6000), ...flat(4000)]); expect(p.ears).toEqual(['waiting', 'speaking', 'soon', 'ended']); near(p.seen[1]![1], 1100); near(p.seen[2]![1], 7000 + PAUSE.answer - SOON); near(p.at, 7000 + PAUSE.answer);
  });
  it('waits longer for somebody who has said little', () => near(play([...flat(1000), ...talk(2000), ...flat(6000)]).at, 3000 + PAUSE.begun));
  it('waits much longer after “Um…” or a cough', () => { for (const ms of [200, 400, 700]) { const t = [...flat(1000), ...talk(ms), ...flat(4500)]; expect(play(t).over).toBe('speaking'); near(play([...t, ...talk(4000), ...flat(4000)]).at, 1000 + ms + 8500 + PAUSE.answer); near(play([...t, ...flat(5000)]).at, 1000 + ms + PAUSE.hardly); } });
  it('goes on through pauses of 2.2 s, and the notice goes away', () => {
    const t = [...flat(800), ...talk(3500)]; for (let i = 0; i < 5; i++) t.push(...flat(2200), ...talk(1500)); const p = play([...t, ...flat(4000)]);
    expect(p.over).toBe('ended'); near(p.at, t.length * 20 + PAUSE.answer); expect(p.ears.filter(x => x === 'soon')).toHaveLength(6);
  });
  it('waits for a slow start, says it again after 8 s, and gives up after 20 s', () => {
    const late = play([...flat(15_000), ...talk(4000), ...flat(4000)]); expect(late.ears).toEqual(['waiting', 'still', 'speaking', 'soon', 'ended']); near(late.seen[1]![1], STILL);
    const none = play(flat(30_000)); expect(none.ears).toEqual(['waiting', 'still', 'nobody']); near(none.at, NOBODY); expect(none.e.spoke).toBe(false);
  });
  it('does not take clicks, or one knock, for a voice', () => {
    const t = flat(30_000); for (const at of [2, 5, 5.3, 9, 14]) for (let i = 0; i < 3; i++) t[n(at * 1000) + i] = -10; for (let i = 0; i < 7; i++) t[n(11_000) + i] = -15; const p = play(t); expect(p.over).toBe('nobody'); expect(p.ears).not.toContain('speaking');
    const c = [...flat(500), ...talk(4000), ...flat(6000)]; for (let i = 0; i < 4; i++) c[n(5500) + i] = -12; near(play(c).at, 4500 + PAUSE.answer);
  });
  it('begins at once with somebody who speaks as soon as the microphone is on', () => { const p = play([...talk(5000), ...flat(4000)]); expect(p.seen[1]![0]).toBe('speaking'); expect(p.seen[1]![1]).toBeLessThan(1200); near(p.at, 5000 + PAUSE.answer); });
  it('hears a short “Yes.”', () => { const p = play([...flat(2000), ...flat(340, -25), ...flat(9000)]); expect(p.over).toBe('ended'); near(p.at, 2340 + PAUSE.hardly); });
  it('follows a room that gets louder or quieter', () => {
    for (const [a, b] of [[-70, -45], [-45, -70]] as const) { const t = [...inRoom([...flat(1000, -99), ...talk(5000)], a), ...inRoom([...talk(5000), ...flat(8000, -99)], b)]; const p = play(t); expect(p.over).toBe('ended'); near(p.at, 11_000 + PAUSE.answer); }
    const fan = play([...flat(1000), ...talk(4000), ...inRoom(flat(9000, -99), -42)]); expect(fan.over).toBe('ended'); expect(fan.at).toBeLessThan(5000 + 3000 + PAUSE.answer + 300); // the noise began in the pause: it is known as the room within 3 s
  });
  it('knows a microphone that begins with silence and a click', () => { const p = play([...flat(600, -Infinity), ...flat(100, -20), ...flat(1500), ...talk(4000), ...flat(4000)]); expect(p.over).toBe('ended'); near(p.at, 6200 + PAUSE.answer); expect(p.seen[1]![1]).toBeGreaterThan(2100); });
  it('notices a microphone that gives nothing at all', () => { const p = play(flat(9000, -Infinity)); expect([p.over, p.at]).toEqual(['dead', 3000]); });
  it('says that it is noisy: a machine, and music that never stops', () => {
    const p = play(inRoom([...flat(2000, -99), ...talk(30_000, -20), ...flat(9000, -99)], -30)); expect(p.over).toBe('noisy'); expect(p.at).toBeLessThan(9000);
    const music = play(talk(70_000, -30)); expect(music.over).toBe('noisy');
    const topic = play([...flat(500), ...talk(70_000), ...flat(4000)], 'topic'); expect(topic.over).toBe('ended');
  });
  it('takes a fluent speaker for one, not for a noise', () => {
    for (const gap of [450, 600, 900]) for (const kind of ['answer', 'topic', 'talk'] as const) { const t = flat(1000); while (t.length < n(80_000)) t.push(...talk(3000), ...flat(gap)); const p = play([...t, ...flat(6000)], kind); expect(p.over, `${gap} ${kind}`).toBe('ended'); expect(p.at).toBeGreaterThan(80_000); }
  });
  it('leaves the end to a tap where short sounds keep coming: another voice, or a television', () => {
    for (const far of [-37, -30, -20]) for (const every of [1200, 1500, 2000]) for (const kind of ['answer', 'topic', 'talk'] as const) { const t = [...flat(1000), ...talk(6000)]; for (let i = 0; i < 30; i++) t.push(...flat(every - 300), ...talk(300, far)); const p = play(t, kind); expect(p.over, `${far} ${every} ${kind}`).toBe('noisy'); expect(p.at).toBeLessThan(7000 + 12_500); expect(p.e.steady).toBe(false); }
    const alone = flat(1000); for (let i = 0; i < 30; i++) alone.push(...flat(1200), ...talk(300, -37)); expect(play(alone).over).toBe('noisy');
    const words = play([...flat(1000), ...talk(6000), ...talk(20_000, -37)]); expect(words.over, 'somebody else talks on').toBe('noisy'); expect(words.at).toBeLessThan(14_000);
  });
  it('knows a steady noise, which is there in the next turn too', () => expect(play(inRoom([...flat(2000, -99), ...talk(9000, -20)], -30)).e.steady).toBe(true));
  it('is still sure in a room with an even noise that is not so loud', () => { const p = play(inRoom([...flat(1500, -99), ...talk(6000), ...flat(4000, -99)], -38)); expect(p.over).toBe('ended'); near(p.at, 7500 + PAUSE.answer); });
  it('goes by the kind of turn', () => {
    const t = [...flat(500), ...talk(8000), ...flat(9000)]; near(play(t, 'topic').at, 8500 + PAUSE.early); near(play(t, 'talk').at, 8500 + PAUSE.talk);
    const long = [...flat(500), ...talk(12_000), ...flat(2700), ...talk(8000), ...flat(4000)]; near(play(long, 'topic').at, 23_200 + PAUSE.topic);
  });
  it('gives more time when asked, and after a wrong guess', () => {
    const t = [...flat(500), ...talk(5000), ...flat(9000)]; near(play(t, 'answer', MORE).at, 5500 + PAUSE.answer + MORE); near(play(t, 'answer', SLOWER * 2).at, 5500 + PAUSE.answer + 2 * SLOWER);
    const on = play(flat(9000), 'answer', SLOWER, true); expect(on.over).toBe('ended'); expect(on.e.spoke).toBe(false); near(on.at, PAUSE.begun + SLOWER); // nothing more was said, so the examiner goes on after all
    near(play(t, 'answer', SLOWER, true).at, 5500 + PAUSE.answer + SLOWER);
  });
  it('stays at its last word', () => { const e = new Ends('answer'); for (const x of [...flat(500), ...talk(4000), ...flat(3000)]) e.hear(power(x)); expect(e.now).toBe('ended'); for (const x of talk(1000)) expect(e.hear(power(x))).toBe('ended'); });
});

describe('the end of a turn, with the voices of the app', () => {
  const rooms: [string, number, number, number][] = [['a silent room', -90, 0, 0], ['a quiet room', -60, 0, 0.7], ['an even noise', -45, 0, 0.7], ['a faint microphone', -75, -28, 0.7], ['a faint microphone and a noise', -62, -28, 0.7], ['a restless room', -50, 0, 5]];
  it.each(rooms)('ends after the last word, never in a pause of 2.2 s: %s', (_, room, voice, change) => {
    const r = chance(11); let early = 0, late = 0, worst = 0;
    for (let i = 0; i < 25; i++) {
      // Hesitant speech: whole clips and pieces of them, with pauses of up to 2.2 s, also inside words.
      let t: Trace; do { t = many(r, 6000 + r() * 8000, 250); for (let k = 0; k < 4; k++) { const at = n(3200) + Math.floor(r() * (t.length - n(3400))); t = [...t.slice(0, at), ...flat(600 + r() * 1600, -90), ...t.slice(at)]; } } while (longest(t, Math.max(-45, room + 9 - voice, -64 - voice)) > 2250);
      while (t.at(-1)! < -45) t.pop(); // the end of the last word
      const start = 300 + r() * 3000, all = [...flat(start, -90), ...t, ...flat(12_000, -90)], p = play(inRoom(all, room, r, change, voice)), end = n(start) * 20 + t.length * 20;
      if (p.over !== 'ended' || p.at < end + 1500) early++; else if (p.at > end + PAUSE.answer + 700) late++; worst = Math.max(worst, p.at - end);
    }
    expect({ early, late }, `the longest wait was ${worst} ms`).toEqual({ early: 0, late: 0 });
  }, 60_000);
  it('is not fooled by a television that is much quieter than the voice', () => {
    const r = chance(3); let bad = 0; for (let i = 0; i < 15; i++) { const mine = [...flat(1000, -90), ...many(r, 9000, 300), ...flat(9000, -90)], tv = many(r, mine.length * 20 + 5000, 200), p = play(mine.map((x, j) => db(power(x) + power(tv[j]! - 32) + power(-65)))); if (p.over !== 'ended') bad++; } expect(bad).toBeLessThanOrEqual(1);
  }, 60_000);
  it('gives up where a television is as loud as the voice', () => { const r = chance(4), p = play(many(r, 90_000, 200)); expect(p.over).toBe('noisy'); });
  it('takes every single clip for one turn', () => { for (const v of voices) { const p = play(inRoom([...flat(700, -90), ...v, ...flat(6000, -90)], -60)); expect(p.over).toBe('ended'); expect(p.at).toBeGreaterThan(700 + v.length * 20 + 1200); } });
});
