import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** What the recorder does, by hand: `sound` is what the microphone gives. */
let turns: { sound: (power: number) => void; stop: () => void; audio: unknown }[] = [], slow = 0;
vi.mock('../src/app/lib/recorder.ts', () => ({
  recordTurn: async (_most: number, _signal: AbortSignal, _level: unknown, shared: { audio: () => unknown; onSound: (p: number) => void; onMic: (ms: number) => void }) => {
    shared.audio(); if (slow) await new Promise(r => setTimeout(r, slow)); shared.onMic(slow);
    let end!: (x: unknown) => void; const done = new Promise(r => { end = r; }), stop = vi.fn(() => end({ secs: 5 })); turns.push({ sound: shared.onSound, stop, audio: shared.audio() }); return { stop, done };
  },
}));
const { Hands } = await import('../src/app/lib/hands.ts');

class Sound { static all: Sound[] = []; state = 'suspended'; resumed = 0; constructor() { Sound.all.push(this); } resume() { this.resumed++; this.state = 'running'; return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); } }
const quiet = 1e-7, voice = 1e-2, play = (i: number, power: number, ms: number) => { for (let t = 0; t < ms; t += 20) turns[i]!.sound(t % 300 < 200 ? power : quiet); }, hush = (i: number, ms: number) => { for (let t = 0; t < ms; t += 20) turns[i]!.sound(quiet); };
const turn = (h: InstanceType<typeof Hands>, heard: string[]) => h.turn({ kind: 'answer', begun: false, most: 60 }, new AbortController().signal, () => {}, e => heard.push(e));
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('AudioContext', Sound); Sound.all = []; turns = []; slow = 0; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('the microphone of a part', () => {
  it('ends a turn once, and says that this was a guess', async () => {
    const h = new Hands(false), heard: string[] = [], r = (await turn(h, heard))!; hush(0, 1000); play(0, voice, 4000); expect(turns[0]!.stop).not.toHaveBeenCalled(); hush(0, 5000);
    expect(turns[0]!.stop).toHaveBeenCalledTimes(1); expect([r.guessed(), r.spoke()]).toEqual([true, true]); expect(heard).toEqual(['speaking', 'soon']);
  });
  it('waits longer for whoever wants that, and after each wrong guess', async () => {
    const until = async (h: InstanceType<typeof Hands>) => { const i = turns.length; await turn(h, []); hush(i, 1000); play(i, voice, 4000); let ms = 0; while (!(turns[i]!.stop as ReturnType<typeof vi.fn>).mock.calls.length && ms < 20_000) { hush(i, 20); ms += 20; } return ms; };
    const plain = await until(new Hands(false)), more = await until(new Hands(true)), h = new Hands(false); expect(more - plain).toBe(1500);
    h.wait(); expect(await until(h) - plain).toBe(1000); for (let i = 0; i < 5; i++) h.wait(); expect(await until(h) - plain).toBe(3000); h.renew(); expect(await until(h)).toBe(plain);
  });
  it('leaves the end to the learner after “Tap instead”', async () => { const h = new Hands(false), r = (await turn(h, []))!; hush(0, 1000); play(0, voice, 3000); h.on = false; hush(0, 20_000); expect(turns[0]!.stop).not.toHaveBeenCalled(); expect(r.guessed()).toBe(false); });
  it('says it when the microphone gives nothing at all', async () => { const heard: string[] = []; await turn(new Hands(false), heard); vi.advanceTimersByTime(4100); expect(heard).toEqual(['dead']); });
  it('goes over to taps when the browser is slow twice in a row, and not for the whole exam', async () => {
    const h = new Hands(false), open = async (ms: number) => { slow = ms; const t = turn(h, []); await vi.advanceTimersByTimeAsync(ms); await t; return h.asks; };
    expect(await open(5000), 'the first question').toBe(false); expect(await open(3000), 'a headset').toBe(false); expect(await open(100)).toBe(false); expect(await open(3000)).toBe(false); expect(await open(3000)).toBe(true);
    h.on = false; h.renew(); expect([h.on, h.asks]).toEqual([true, false]); expect(await open(3000)).toBe(true);
    h.fail(); h.renew(); expect(h.on, 'a microphone that did not open').toBe(false);
  });
  it('can open by itself again when a tap has worked, but not when that fails twice in a row, or when the browser asks each time', async () => {
    const h = new Hands(false); expect(h.renews(), 'nothing has failed').toBe(false); await turn(h, []); h.fail(); expect(h.renews()).toBe(true); expect(h.on, 'the tap has not worked yet').toBe(false); expect(h.renews(), 'another tap').toBe(true); h.back(); expect(h.on).toBe(true); const n = Sound.all.length; await turn(h, []); expect(turns.at(-1)!.audio).toBe(Sound.all[n - 1]); expect(Sound.all).toHaveLength(n);
    h.opened(); h.fail(); expect(h.renews(), 'a second call, much later').toBe(true); h.back(); h.fail(); expect(h.renews()).toBe(false); expect(h.on).toBe(false);
    const asks = new Hands(false); for (const ms of [0, 3000, 3000]) { slow = ms; const t = turn(asks, []); await vi.advanceTimersByTimeAsync(ms); await t; } asks.on = false; asks.fail(); expect(asks.renews()).toBe(false);
  });
  it('keeps the patience of a part for a turn that is taken back from the next part', () => { const h = new Hands(false); h.wait(); h.wait(); const before = h.slower; h.renew(); expect(h.slower).toBe(0); h.wait(before); expect(h.slower).toBe(3000); });
  it('gives a new sound context when the page was hidden while the browser asked', async () => { slow = 3000; const h = new Hands(false), t = turn(h, []); await vi.advanceTimersByTimeAsync(1000); h.sleep(); await vi.advanceTimersByTimeAsync(2000); await t; expect(turns[0]!.audio).toBe(Sound.all[1]); expect(Sound.all.map(a => a.state)).toEqual(['closed', 'running']); });
  it('keeps one sound context, and gets it back at a tap', async () => {
    const h = new Hands(false); await turn(h, []); await turn(h, []); expect(Sound.all).toHaveLength(1); expect(turns[1]!.audio).toBe(turns[0]!.audio);
    Sound.all[0]!.state = 'interrupted'; h.wake(); expect([Sound.all.length, Sound.all[0]!.state]).toEqual([1, 'running']);
    h.sleep(); h.wake(); expect(Sound.all).toHaveLength(2); vi.advanceTimersByTime(600); expect(Sound.all.map(a => a.state)).toEqual(['closed', 'running']);
  });
});
