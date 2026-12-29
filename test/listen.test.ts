import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canCheck, check, counts, courseOf, cueOf, cut, ended, exerciseOf, goOn, halt, inSet, isOver, isRunning, left, listen, mixOf, moreTime, noSound, onward, partsHeard, pickSet, placeOf, soon, soundsIn, startAgain, thingOf, tick, timeIn, tryAgain, type Course, type Hearing } from '../src/app/lib/listen.ts';
import { elapsed } from '../src/app/lib/clock.ts';
import { Player } from '../src/app/lib/player.ts';
import { HEARD, linesOf, type TwicePhase } from '../src/app/lib/types.ts';
import { hearing } from './fixture/content.ts';

const e = hearing(), exam = courseOf(e, 'heard-1'), task = (part: (typeof HEARD)[number], n = 1) => exerciseOf(e, e[part]!.items.slice(0, n).map(item => ({ phase: part, item })));
/** Plays a course as a device would: each sound takes `secs`, and the clock ticks four times a second. */
class Run {
  m: Hearing; t = 0; log: string[] = [];
  constructor(course: Course, private readonly secs = 3) { this.m = listen(course, 0); this.note(); }
  private note() { const c = cueOf(this.m); if (c) this.log.push(c.is === 'wait' ? `${c.ms / 1000}` : c.is === 'answer' ? '?' : c.is === 'say' ? c.ids.join() : c.id); }
  act(f: (m: Hearing, t: number) => Hearing) { const was = this.m.go; this.m = f(this.m, this.t); if (this.m.go !== was) this.note(); return this; }
  wait(ms: number) { for (const end = this.t + ms; this.t < end;) { this.t += 250; this.act(tick); } return this; }
  /** One cue to its end. */
  step() { const c = cueOf(this.m)!, { go } = this.m; if (c.is === 'wait') this.wait(left(this.m, this.t)!); else { this.wait(this.secs * 1000); this.act((m, t) => ended(m, go, t)); } return this; }
  to(is: string) { while (cueOf(this.m) && cueOf(this.m)!.is !== is) this.step(); return this; }
  all() { while (!isOver(this.m) && cueOf(this.m)!.is !== 'answer') this.step(); return this; }
}

describe('the exam', () => {
  const r = new Run(exam).all(), of = (n: number) => { const from = r.log.indexOf(`part-${n}`); return r.log.slice(from, r.log.indexOf(`part-${n}-end`) + 1); };
  it('has the official pauses, to the second', () => {
    const seven = [1, 2, 3, 4, 5, 6, 7].flatMap(i => [`number-${i}`, '2', `next-1-${i}-heard`, '5', `number-${i}`, '2', `next-1-${i}-heard`, i < 7 ? '5' : '10']);
    expect(of(1)).toEqual(['part-1', '2', 'part-1-rules', '10', ...seven, 'part-1-end']);
    expect(of(2)).toEqual(['part-2', '2', 'part-2-rules', '2', ...[1, 2, 3, 4, 5].flatMap(i => [`number-${i}`, '2', `pair-1-${i}-context`, '15', `pair-1-${i}-heard`, '10', `pair-1-${i}-heard`, '2']), 'part-2-end']);
    expect(of(3)).toEqual(['part-3', '2', 'part-3-rules', '2', 'part-3-time', '30', 'beep', 'pad-1-heard', '10', 'pad-1-heard', '10', 'part-3-end']);
    expect(of(4)).toEqual(['part-4', '2', 'part-4-rules', '2', 'part-4-time', '60', 'beep', 'views-1-heard', '5', 'beep', 'views-1-heard', '10', 'part-4-end']);
    expect(r.log).toHaveLength([1, 2, 3, 4].reduce((n, p) => n + of(p).length, 0));
  });
  it('plays each recording twice, and never a third time, whatever is tried', () => {
    expect(Object.values(r.m.plays)).toEqual(Array(14).fill(2)); expect(isOver(r.m)).toBe(true);
    const x = new Run(exam); while (!isOver(x.m)) { x.act(halt).act(moreTime).act(soon).act(check).act(startAgain).act(onward); expect(x.m.held).toBe(null); expect(canCheck(x.m)).toBe(false); x.step(); } expect(x.log).toEqual(r.log); expect(Object.values(x.m.plays).every(n => n === 2)).toBe(true); expect(x.m.used).toEqual(r.m.used);
  });
  it('takes about 35 minutes with recordings as long as the real ones', () => { const secs = { finish: 12, dialogues: 55, notes: 195, debate: 215 }, total = exam.cues.reduce((n, c) => n + (c.is === 'wait' ? c.ms / 1000 : c.is === 'say' ? 4 : c.is === 'hear' ? secs[c.part as TwicePhase] : 0), 0) / 60; expect(total).toBeGreaterThan(30); expect(total).toBeLessThan(36); });
  it('knows where it stands, and which parts are done', () => {
    const x = new Run(exam); expect(placeOf(x.m)).toEqual({ part: 'finish', n: 0, of: 7, time: 0 }); expect(thingOf(x.m)).toBe(null); x.to('hear'); expect(placeOf(x.m)).toEqual({ part: 'finish', n: 1, of: 7, time: 1 }); x.step().to('hear'); expect(placeOf(x.m)).toEqual({ part: 'finish', n: 1, of: 7, time: 2 }); expect(thingOf(x.m)!.item.id).toBe('next-1-1'); expect(partsHeard(x.m)).toEqual([]);
    while (cueOf(x.m)!.part !== 'notes') x.step(); expect(partsHeard(x.m)).toEqual(['finish', 'dialogues']); expect(partsHeard(r.m)).toEqual(HEARD); expect(placeOf(r.m)).toBe(null);
  });
  it('names every sound that it needs, once', () => { const all = soundsIn(exam); expect(new Set(all).size).toBe(all.length); expect(all).toHaveLength(4 + 6 + 7 + 4 + 1 + 14 + 5); const lines = new Set(linesOf(e).map(l => l.id)); expect(all.filter(x => !lines.has(x))).toEqual([]); });
});

describe('an interruption', () => {
  it('stops the time, and the recording goes on from where it stopped', () => {
    const x = new Run(exam).to('hear'); x.wait(1000); const { go } = x.m; x.act(cut); expect(x.m.held).toBe('cut'); expect(isRunning(x.m)).toBe(false); x.wait(600_000).act((m, t) => ended(m, go, t)); expect(cueOf(x.m)!.is).toBe('hear');
    const used = elapsed(x.m.used, x.t); x.act((m, t) => goOn(m, false, t)); expect([x.m.go, x.m.cuts, x.m.restarts, x.m.plays['next-1-1-heard']]).toEqual([go, 1, 0, 1]); x.wait(1000); expect(elapsed(x.m.used, x.t)).toBe(used + 1000); x.act((m, t) => ended(m, go, t)); expect(cueOf(x.m)).toMatchObject({ is: 'wait', why: 'between' });
  });
  it('begins the recording again only when the device has lost it, and says so', () => { const x = new Run(exam).to('hear').act(cut), { go } = x.m; x.act((m, t) => goOn(m, true, t)); expect([x.m.go, x.m.restarts, x.m.plays['next-1-1-heard']]).toEqual([go + 1, 1, 1]); x.act((m, t) => ended(m, go, t)); expect(cueOf(x.m)!.is).toBe('hear'); x.act(cut).act((m, t) => goOn(m, true, t, false)); expect([x.m.cuts, x.m.restarts]).toEqual([2, 1]); });
  it('keeps what was left of a pause', () => { const x = new Run(exam); while (cueOf(x.m)!.is !== 'wait' || (cueOf(x.m) as { ms: number }).ms !== 10_000) x.step(); x.wait(4000).act(cut).wait(90_000); expect(left(x.m, x.t)).toBe(6000); x.act((m, t) => goOn(m, false, t)).wait(5750); expect(cueOf(x.m)!.is).toBe('wait'); x.wait(250); expect(cueOf(x.m)!.is).toBe('say'); });
  it('counts once, and not when nothing runs', () => { const x = new Run(exam).act(cut).act(cut); expect(x.m.cuts).toBe(1); const y = new Run(task('finish')).all().act(cut); expect(y.m.cuts).toBe(0); const z = new Run(task('finish')).step().act(moreTime).act(cut); expect(z.m.cuts).toBe(0); expect(z.m.held).toBe(null); });
});

describe('an exercise', () => {
  it('has time to read, both times with their pause, and waits for the answers', () => {
    expect(new Run(task('finish')).all().log).toEqual(['part-1', '10', 'next-1-1-heard', '5', 'next-1-1-heard', '?']); expect(new Run(task('dialogues')).all().log).toEqual(['part-2', 'pair-1-1-context', '15', 'pair-1-1-heard', '10', 'pair-1-1-heard', '?']);
    expect(new Run(task('notes')).all().log).toEqual(['part-3', '30', 'beep', 'pad-1-heard', '10', 'pad-1-heard', '?']); expect(new Run(task('debate')).all().log).toEqual(['part-4', '60', 'beep', 'views-1-heard', '5', 'beep', 'views-1-heard', '?']);
  });
  it('can be stopped, also in a pause', () => { const x = new Run(task('finish')).step().wait(3000).act(halt); expect(x.m.held).toBe('pause'); x.wait(60_000).act((m, t) => goOn(m, false, t)).wait(6750); expect(cueOf(x.m)!.is).toBe('wait'); x.wait(250); expect(cueOf(x.m)!.is).toBe('hear'); expect(x.m.cuts).toBe(0); });
  it('gives more time to read, until the learner is ready', () => { const x = new Run(task('notes')).step().wait(2000).act(moreTime).wait(300_000); expect([left(x.m, x.t), x.m.free, cueOf(x.m)!.is]).toEqual([null, true, 'wait']); x.act(soon); expect(cueOf(x.m)!.is).toBe('say'); x.to('wait').act(moreTime); expect(x.m.free).toBe(false); });
  it('can be checked after the first time, and not before', () => {
    const x = new Run(task('debate')); while (cueOf(x.m)!.is !== 'hear') { x.act(check); expect(canCheck(x.m)).toBe(false); x.step(); } expect(canCheck(x.m)).toBe(false); x.step(); expect(canCheck(x.m)).toBe(true); x.step(); expect(canCheck(x.m)).toBe(true); x.act(check); expect(cueOf(x.m)!.is).toBe('answer'); expect(counts(x.m, 'views-1')).toBe(true); expect(x.m.plays['views-1-heard']).toBe(1);
    const used = elapsed(x.m.used, x.t); x.wait(50_000); expect(elapsed(x.m.used, x.t)).toBe(used); x.act(check).act(startAgain); expect(cueOf(x.m)!.is).toBe('answer'); x.act(onward); expect(isOver(x.m)).toBe(true);
  });
  it('goes on to the next one only after the marks', () => { const x = new Run(task('finish', 2)).all().act(onward); expect(thingOf(x.m)!.item.id).toBe('next-1-1'); x.act(check).act(onward); expect([thingOf(x.m)!.item.id, placeOf(x.m)!.n, cueOf(x.m)!.is]).toEqual(['next-1-2', 2, 'wait']); x.wait(10_000); expect(cueOf(x.m)!.is).toBe('hear'); });
  it('is not counted when it was started again', () => { const x = new Run(task('finish', 2)).act(startAgain); expect(x.m.again).toEqual([]); x.to('hear').act(startAgain); expect(cueOf(x.m)).toMatchObject({ is: 'wait', why: 'read' }); x.all().act(check); expect(counts(x.m, 'next-1-1')).toBe(false); x.act(onward).all().act(check); expect([counts(x.m, 'next-1-1'), counts(x.m, 'next-1-2')]).toEqual([false, true]); });
  it('goes on without a sound that is not there, and does not count it', () => {
    const x = new Run(task('finish')).to('hear'), { go } = x.m; x.act((m, t) => noSound(m, go - 1, t)); expect(x.m.silent).toEqual([]); x.act((m, t) => noSound(m, go, t)); expect(cueOf(x.m)!.is).toBe('answer'); expect([x.m.silent, x.m.plays]).toEqual([['next-1-1'], {}]); x.act(check); expect(counts(x.m, 'next-1-1')).toBe(false); const z = new Run(task('finish')).to('hear').act((m, t) => noSound(m, m.go, t)).act(tryAgain).all().act(check); expect([z.m.silent, z.m.plays['next-1-1-heard'], counts(z.m, 'next-1-1')]).toEqual([[], 2, true]);
    const y = new Run(task('dialogues')); y.step().act((m, t) => noSound(m, m.go, t)); expect(cueOf(y.m)).toMatchObject({ is: 'wait', why: 'read' }); expect(y.m.silent).toEqual([]);
  });
});

describe('what to hear', () => {
  const chance = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647, often = (done: Record<string, number>) => (id: string) => done[id] ?? 0, ids = (ts: { item: { id: string } }[]) => ts.map(t => t.item.id);
  it('for an exam is the set of which least was heard, and chance decides between equals', () => {
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(n => pickSet(e, often({}), [], chance(n * 7919))))).toEqual(new Set(['heard-1', 'heard-2']));
    for (let n = 1; n < 30; n++) { expect(pickSet(e, often({ 'next-1-3': 1 }), [], chance(n))).toBe('heard-2'); expect(pickSet(e, often({ 'next-2-1': 1, 'next-2-2': 1, 'pad-1': 9 }), [], chance(n))).toBe('heard-1'); }
  });
  it('is another set when one was begun on this page already', () => { for (let n = 1; n < 30; n++) { expect(pickSet(e, often({ 'next-2-1': 1 }), ['heard-1'], chance(n))).toBe('heard-2'); expect(pickSet(e, often({ 'next-2-1': 1 }), ['heard-1', 'heard-2'], chance(n))).toBe('heard-1'); } });
  it('for the mix is four conversations and one with questions, from the first set first', () => {
    for (let n = 1; n < 20; n++) { const m = mixOf(e, often({}), chance(n), false); expect(m.map(t => t.phase)).toEqual(['finish', 'finish', 'finish', 'finish', 'dialogues']); expect(new Set(ids(m)).size).toBe(5); expect(ids(m).every(id => id.includes('-1'))).toBe(true); }
    expect(new Set([1, 2, 3, 4, 5].map(n => ids(mixOf(e, often({}), chance(n * 7919), false)).join())).size).toBeGreaterThan(1);
    const done = often(Object.fromEntries(ids(inSet(e, 'heard-1')).filter(x => x !== 'next-1-7').map(x => [x, 1]))); expect(ids(mixOf(e, done, chance(3), false))[0]).toBe('next-1-7'); expect(ids(mixOf(e, done, chance(3), false)).slice(1).every(x => /-2-/.test(x))).toBe(true);
  });
  it('for the longer mix is the talk and the discussion in turn', () => { const last = (done: Record<string, number>) => mixOf(e, often(done), chance(5), true).at(-1)!.item.id; expect([last({}), last({ 'pad-1': 1 }), last({ 'pad-1': 1, 'views-1': 1 }), last({ 'pad-1': 1, 'pad-2': 1, 'views-1': 1 })]).toEqual(['pad-1', 'views-1', 'pad-2', 'views-2']); });
  it('has no subject twice in a row, if it can', () => { const x = structuredClone(e); x.finish!.items.forEach((y, i) => { y.subject = i % 2 ? 'a' : 'b'; }); for (let n = 1; n < 20; n++) { const s = mixOf(x, often({}), chance(n), false).map(t => t.item.subject); s.slice(1).forEach((y, i) => { expect(y).not.toBe(s[i]); }); } });
  it('says the title of each part once, and counts the time of each part by itself', () => {
    const things = mixOf(e, often({}), chance(1), false), x = new Run(exerciseOf(e, things)); expect(x.log).toEqual(['part-1']); for (let i = 0; i < 4; i++) x.all().act(check).act(onward); expect(x.log.filter(l => l.startsWith('part-'))).toEqual(['part-1', 'part-2']);
    const first = timeIn(x.m, 'finish', x.t); expect(first).toBeGreaterThan(60_000); x.all().act(startAgain); expect(x.log.at(-1)).toBe(`${things[4]!.item.id}-context`); x.all(); expect(timeIn(x.m, 'finish', x.t)).toBe(first); expect(timeIn(x.m, 'finish', x.t) + timeIn(x.m, 'dialogues', x.t)).toBe(elapsed(x.m.used, x.t)); expect(timeIn(x.m, 'notes', x.t)).toBe(0);
    const whole = new Run(exam).all(); expect(HEARD.reduce((n, p) => n + timeIn(whole.m, p, whole.t), 0)).toBe(elapsed(whole.m.used, whole.t));
  });
});

describe('the player, stopped and going on', () => {
  /** An audio element that does what the test says. */
  class Fake extends EventTarget { src = ''; paused = true; ended = false; error = null; currentTime = 0; fails = false; loads = 0; load() { this.loads++; } play() { if (this.fails) return Promise.reject(new DOMException('no', 'NotSupportedError')); this.paused = false; return Promise.resolve(); } pause() { if (this.paused) return; this.paused = true; this.dispatchEvent(new Event('pause')); } removeAttribute() {} end() { this.ended = true; this.paused = true; this.dispatchEvent(new Event('pause')); this.dispatchEvent(new Event('ended')); } }
  let audio: Fake; const later = () => new Promise(r => setTimeout(r, 0));
  beforeEach(() => { vi.stubGlobal('Audio', class { constructor() { return audio = new Fake(); } }); vi.stubGlobal('fetch', () => Promise.resolve(new Response('x', { headers: { 'content-type': 'audio/mpeg' } }))); vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL() {} })); });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const start = async (cuts: string[] = []) => { const said: string[] = [], p = new Player('./', s => said.push(s), () => cuts.push('cut')); let over = false; void p.play('a').then(() => { over = true; }); await later(); return { p, said, over: () => over }; };
  it('holds without calling it a cut, and goes on in the same place', async () => { const cuts: string[] = [], { p, said, over } = await start(cuts); audio.currentTime = 7; expect(p.hold()).toBe(true); expect([audio.paused, cuts, over()]).toEqual([true, [], false]); expect(p.hold()).toBe(false); expect(await p.goOn()).toBe(true); expect([audio.paused, audio.currentTime]).toEqual([false, 7]); audio.end(); await later(); expect(over()).toBe(true); expect(said.at(-1)).toBe('idle'); expect(cuts).toEqual([]); });
  it('goes on after something outside has stopped it, and hears of the next time too', async () => { const cuts: string[] = [], { p } = await start(cuts); audio.currentTime = 3; audio.pause(); expect(cuts).toEqual(['cut']); expect(await p.goOn()).toBe(true); audio.pause(); expect(cuts).toEqual(['cut', 'cut']); });
  it('is loaded within each tap until a sound has played, so that Safari lets the next one start by itself', async () => {
    const p = new Player('./', () => {}); vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 }))); void p.play('gone'); expect(audio.loads).toBe(1); await later();
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('x', { headers: { 'content-type': 'audio/mpeg' } }))); void p.play('a'); expect(audio.loads).toBe(2); await later(); expect(audio.paused).toBe(false); void p.play('b'); expect(audio.loads).toBe(2);
  });
  it('says when there is nothing to go on with', async () => {
    const { p } = await start(); audio.currentTime = 9; audio.pause(); audio.currentTime = 0; expect(await p.goOn()).toBe(false); // back at the start
    const b = (await start()).p; audio.pause(); audio.fails = true; expect(await b.goOn()).toBe(false); const c = (await start()).p; c.stop(); expect([c.hold(), await c.goOn()]).toEqual([false, false]); const d = (await start()).p; audio.end(); await later(); expect([d.hold(), await d.goOn()]).toEqual([false, false]); expect(await new Player('./', () => {}).goOn()).toBe(false);
  });
  it('goes on with a slow file for as long as something arrives, but only where it has patience', async () => {
    vi.useFakeTimers(); vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) => { let n = 0; return Promise.resolve(new Response(new ReadableStream({ start(c) { signal.addEventListener('abort', () => c.error(new Error('aborted'))); const more = () => { if (signal.aborted) return; if (n++ === 6) return c.close(); c.enqueue(new Uint8Array(4)); setTimeout(more, 40_000); }; more(); } }), { headers: { 'content-type': 'audio/mpeg' } })); });
    for (const [patience, want] of [[45_000, 0], [undefined, 1], [30_000, 1]] as const) { let lost = -1; void new Player('./', () => {}, undefined, patience).load(['a'], () => {}).then(n => { lost = n; }); await vi.advanceTimersByTimeAsync(300_000); expect(lost).toBe(want); }
  });
  it('waits for a file as long as it is told, and ten seconds otherwise', async () => {
    vi.useFakeTimers(); vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) => new Promise((_ok, no) => signal.addEventListener('abort', () => no(new Error('aborted')))));
    for (const [ms, patience] of [[10_000, undefined], [45_000, 45_000]] as const) { let lost = -1; const p = new Player('./', () => {}, undefined, patience); void p.load(['a'], () => {}).then(n => { lost = n; }); await vi.advanceTimersByTimeAsync(ms - 100); expect(lost).toBe(-1); await vi.advanceTimersByTimeAsync(200); expect(lost).toBe(1); }
  });
});
