import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Player, type Sound } from '../src/app/lib/player.ts';

/** An audio element that does what it is told. `answers`: what play() says each time, a name of an error, `wait` for no answer yet, `late` for one that comes with begin(), whatever was done meanwhile, or nothing if it plays. */
class Fake extends EventTarget {
  static last: Fake; static answers: string[] = [];
  currentTime = 0; duration = 60; paused = true; ended = false; error: { code: number } | null = null; plays: { src: string; at: number }[] = []; loads = 0; private address = '';
  begin: () => Promise<void> = async () => {}; private open: ((e: Error) => void) | null = null;
  constructor() { super(); Fake.last = this; }
  get src() { return this.address; } set src(x: string) { this.address = x; this.empty(); }
  private empty() { this.currentTime = 0; this.paused = true; this.ended = false; this.error = null; }
  load() { this.loads++; this.empty(); }
  removeAttribute() { this.address = ''; }
  pause() { this.paused = true; this.open?.(new DOMException('', 'AbortError')); this.open = null; }
  play(): Promise<void> {
    const no = Fake.answers.shift(); this.paused = false;
    if (no === 'wait') return new Promise((_, reject) => { this.open = reject; });
    if (no === 'late') return new Promise(yes => { this.begin = async () => { this.paused = false; yes(); }; });
    if (no) { if (no === 'NotSupportedError') this.error = { code: 4 }; this.plays.push({ src: this.address, at: -1 }); return Promise.reject(new DOMException('', no)); }
    this.dispatchEvent(new Event('loadedmetadata')); this.plays.push({ src: this.address, at: this.currentTime }); return Promise.resolve();
  }
  end() { this.ended = true; this.dispatchEvent(new Event('ended')); }
  break() { this.error = { code: 3 }; this.dispatchEvent(new Event('error')); }
}
let said: Sound[], cuts: number, gone: string[];
const player = (guarded = true) => new Player('./', s => { said.push(s); }, () => { cuts++; }, 1000, guarded);
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms), audio = () => Fake.last, heard = () => audio().plays.filter(p => p.at >= 0);
beforeEach(() => {
  vi.useFakeTimers(); said = []; cuts = 0; gone = []; Fake.answers = []; let n = 0; vi.stubGlobal('Audio', Fake); vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('fetch', async () => new Response('x', { headers: { 'content-type': 'audio/mpeg' } })); vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++n}`); vi.spyOn(URL, 'revokeObjectURL').mockImplementation(u => { gone.push(u); });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('a sound that comes later by itself', () => {
  it('takes the tap before it, and only while nothing has been heard', async () => { const p = player(); p.open(); expect(audio().loads).toBe(1); const over = p.play('a'); await pass(100); expect(said).toEqual(['loading', 'playing']); p.open(); expect(audio().loads).toBe(2); expect(audio().paused).toBe(false); audio().end(); await over; p.open(); expect(audio().loads).toBe(2); });
});

describe('a good sound that is refused', () => {
  it.each([1, 2, 3, 4, 5, 6])('is heard once, after %i refusals', async n => { Fake.answers = Array(n).fill('NotSupportedError'); const p = player(), over = p.play('a'); await pass(4000); expect(said).toEqual(['loading', 'playing']); expect(heard()).toEqual([{ src: 'blob:1', at: 0 }]); audio().end(); await over; expect(said.at(-1)).toBe('idle'); expect(cuts).toBe(0); });
  it('is missing in the end, and the lines after it are not played', async () => { Fake.answers = Array(9).fill('NotSupportedError'); const over = player().play('a', 'b'); await pass(3700); await over; expect(said).toEqual(['loading', 'missing']); expect(audio().plays.length).toBe(7); await pass(20_000); expect(cuts).toBe(0); });
  it.each([['NotAllowedError', 'blocked'], ['AbortError', 'missing']])('is not tried again after %s', async (name, is) => { Fake.answers = [name]; await player().play('a'); expect(said).toEqual(['loading', is]); await pass(5000); expect(audio().plays.length).toBe(1); });
  it('asks for a tap, if the second try needs one', async () => { Fake.answers = ['NotSupportedError', 'NotAllowedError']; const over = player().play('a'); await pass(300); await over; expect(said.at(-1)).toBe('blocked'); });
  it('waits no longer after a stop, or a close', async () => { for (const end of ['stop', 'close'] as const) { Fake.answers = ['NotSupportedError']; const p = player(), over = p.play('a'); await pass(100); expect(p.hold()).toBe(false); p[end](); await pass(5000); await over; expect(heard()).toEqual([]); expect(said).not.toContain('missing'); expect(said).not.toContain('playing'); } });
  it('gives way to another sound', async () => { Fake.answers = ['NotSupportedError']; const p = player(), first = p.play('a'); await pass(100); void p.play('b'); await pass(5000); await first; expect(heard()).toEqual([{ src: 'blob:2', at: 0 }]); expect(said).toEqual(['loading', 'loading', 'playing']); });
  it('keeps the recording of the learner until it is over', async () => { Fake.answers = ['NotSupportedError']; const p = player(), over = p.play(new Blob(['x'])); await pass(300); expect(gone).toEqual([]); audio().end(); await over; expect(gone).toEqual(['blob:1']); });
});

describe('a sound that the browser neither plays nor refuses', () => {
  it.each([true, false])('wants a tap after eight seconds (guarded: %s), and the tap plays it', async guarded => {
    Fake.answers = ['wait']; const p = player(guarded), over = p.play('a', 'b'); await pass(7900); expect(said).toEqual(['loading']); await pass(600); await over; expect(said).toEqual(['loading', 'blocked']); expect(cuts).toBe(0); expect(audio().paused).toBe(true);
    void p.play('a'); await pass(100); expect(said.at(-1)).toBe('playing'); expect(heard().length).toBe(1);
  });
  it('has eight seconds again when it is tried again after a refusal', async () => { Fake.answers = ['NotSupportedError', 'wait']; const over = player().play('a'); await pass(12_000); await over; expect(said).toEqual(['loading', 'blocked']); expect(cuts).toBe(0); });
  it('has time while the page is hidden', async () => { vi.stubGlobal('document', { hidden: true }); Fake.answers = ['wait']; void player().play('a'); await pass(60_000); expect(said).toEqual(['loading']); vi.stubGlobal('document', { hidden: false }); await pass(9000); expect(said).toEqual(['loading', 'blocked']); });
  it('is quiet when it begins after all', async () => { Fake.answers = ['late']; const over = player().play('a'); await pass(9000); await over; await audio().begin(); await pass(0); expect(audio().paused).toBe(true); expect(said).toEqual(['loading', 'blocked']); });
  it('is quiet after a stop, but does not stop the sound after it', async () => {
    Fake.answers = ['late']; const p = player(), over = p.play('a'); await pass(100); p.stop(); await audio().begin(); await pass(0); await over; expect(audio().paused).toBe(true); expect(said).toEqual(['loading', 'idle']);
    Fake.answers = ['late']; void p.play('a'); await pass(100); const begin = audio().begin; void p.play('a'); await pass(100); expect(said.at(-1)).toBe('playing'); await begin(); await pass(1000); expect(audio().paused).toBe(false); expect(said.at(-1)).toBe('playing');
  });
  it('does not keep the way on waiting', async () => { const p = player(); void p.play('a'); await pass(100); audio().currentTime = 5; p.hold(); Fake.answers = ['wait']; const on = p.goOn(); await pass(9000); expect(await on).toBe(false); expect(await p.goOn()).toBe(true); });
});

describe('going on', () => {
  const held = async (at = 12) => { const p = player(); void p.play('a'); await pass(100); audio().currentTime = at; expect(p.hold()).toBe(true); return p; };
  it('is from the same place, also after a refusal', async () => { const p = await held(); Fake.answers = ['NotSupportedError', 'NotSupportedError']; const on = p.goOn(); await pass(1000); expect(await on).toBe(true); expect(heard().map(x => x.at)).toEqual([0, 12]); });
  it('is one way on for two taps', async () => { const p = await held(); Fake.answers = ['NotSupportedError']; const [a, b] = [p.goOn(), p.goOn()]; await pass(1000); expect([await a, await b]).toEqual([true, true]); expect(heard().length).toBe(2); });
  it('ends when the page is left meanwhile', async () => { const p = await held(); Fake.answers = ['NotSupportedError']; const on = p.goOn(); await pass(50); p.stop(); await pass(3000); expect(await on).toBe(false); expect(heard().length).toBe(1); });
  it('works after a sound broke in the middle, and says so at once', async () => { const p = player(); void p.play('a'); await pass(100); audio().currentTime = 20; audio().break(); expect(cuts).toBe(1); const on = p.goOn(); await pass(10); expect(await on).toBe(true); expect(heard().map(x => x.at)).toEqual([0, 20]); });
  it('opens the file again after it stood still twice', async () => { const p = player(); void p.play('a'); await pass(100); audio().currentTime = 30; await pass(9000); expect(cuts).toBe(1); expect(await p.goOn()).toBe(true); expect(audio().loads).toBe(1); await pass(9000); expect(cuts).toBe(2); expect(await p.goOn()).toBe(true); expect(audio().loads).toBe(2); expect(heard().map(x => x.at)).toEqual([0, 30, 30]); });
  it('does not move another sound', async () => { const p = await held(); Fake.answers = ['NotSupportedError']; void p.goOn(); await pass(50); void p.play('b'); await pass(5000); expect(heard().at(-1)).toEqual({ src: 'blob:2', at: 0 }); });
});
