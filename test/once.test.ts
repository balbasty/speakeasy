import { describe, expect, it } from 'vitest';
import { canCheck, check, counts, courseOf, cueOf, cut, ended, exerciseOf, goOn, halt, inSet, isChecked, isOver, left, listen, mixOf, moreTime, noSound, onward, partsHeard, pickSet, placeOf, soon, soundsIn, startAgain, thingOf, tick, timeIn, tryAgain, type Course, type Hearing } from '../src/app/lib/listen.ts';
import { lookOf } from '../src/app/lib/once.ts';
import { heardScore } from '../src/app/lib/paper.ts';
import { ONCE, heardLinesOf, isHeard, isOnce, linesOf, listensOf, phasesOf, type OncePhase } from '../src/app/lib/types.ts';
import { hearing, single } from './fixture/content.ts';

const e = single(), plan = e.heard!, exam = courseOf(e, 'once-1'), task = (part: OncePhase) => exerciseOf(e, inSet(e, 'once-1', [part]));
/** Plays a course as a device would: each sound takes `secs`, and the clock ticks four times a second. */
class Run {
  m: Hearing; t = 0; log: string[] = [];
  constructor(course: Course, private readonly secs = 3) { this.m = listen(course, 0); this.note(); }
  private note() { const c = cueOf(this.m); if (c) this.log.push(c.is === 'wait' ? `${c.ms / 1000}` : c.is === 'answer' ? '?' : c.is === 'say' ? c.ids.join() : c.id); }
  act(f: (m: Hearing, t: number) => Hearing) { const was = this.m.go; this.m = f(this.m, this.t); if (this.m.go !== was) this.note(); return this; }
  wait(ms: number) { for (const end = this.t + ms; this.t < end;) { this.t += 250; this.act(tick); } return this; }
  step() { const c = cueOf(this.m)!, { go } = this.m; if (c.is === 'wait') this.wait(left(this.m, this.t)!); else { this.wait(this.secs * 1000); this.act((m, t) => ended(m, go, t)); } return this; }
  to(id: string) { while (!isOver(this.m) && this.log.at(-1) !== id) this.step(); return this; }
  all() { while (!isOver(this.m) && cueOf(this.m)!.is !== 'answer') this.step(); return this; }
}
const led = (part: string, half: string, look: string) => [`once-${part}-${half}-context`, look, `once-${part}-${half}-go`, '4', `once-${part}-${half}-heard`];

describe('the exam where everything is heard once', () => {
  const r = new Run(exam).all();
  it('has the pauses of the official practice recording, to the second', () => {
    expect(r.log).toEqual(['once-opening-1,once-opening-2', '5',
      ...led('enquiry', 'a', '30'), ...led('enquiry', 'b', '20'), 'once-end-1', '60', ...led('briefing', 'a', '25'), ...led('briefing', 'b', '25'), 'once-end-2', '45',
      ...led('tutorial', 'a', '25'), ...led('tutorial', 'b', '25'), 'once-end-3', '30', ...led('lecture', 'a', '65'), '5', 'once-lecture-b-heard', 'once-end-4', '45', 'once-final', '60', 'once-minute', '60', 'once-over']);
  });
  it('has the measured times to look, for the numbers of questions that were measured', () => {
    const own = (n: number[], together = false) => n.map((k, i) => ({ ...e.enquiry!.items[0]!, context: together && i ? undefined : { id: 'x', text: 'x' }, questions: [{ type: 'truths' as const, id: 'q', numbers: Array(k).fill(0), options: [] }] })) as never;
    expect([lookOf(plan, own([7, 3]), 0), lookOf(plan, own([7, 3]), 1), lookOf(plan, own([5, 5]), 0), lookOf(plan, own([4, 6], true), 0), lookOf(plan, own([10]), 0), lookOf(plan, [{ ...e.enquiry!.items[0]!, look: 12 }], 0)]).toEqual([35, 15, 25, 65, 65, 12]);
  });
  it('plays each recording once, whatever is tried', () => {
    expect(Object.values(r.m.plays)).toEqual(Array(8).fill(1)); const x = new Run(exam); while (!isOver(x.m)) { x.act(halt).act(moreTime).act(soon).act(check).act(startAgain).act(onward).act(tryAgain); expect(x.m.held).toBe(null); expect(canCheck(x.m)).toBe(false); x.step(); } expect(x.log).toEqual(r.log); expect(x.m.plays).toEqual(r.m.plays);
  });
  it('knows where it stands, and which parts are done', () => {
    const x = new Run(exam); expect(placeOf(x.m)).toEqual({ part: 'enquiry', n: 0, of: 2, time: 0 }); x.to('once-enquiry-b-heard'); expect(placeOf(x.m)).toEqual({ part: 'enquiry', n: 2, of: 2, time: 1 }); expect(partsHeard(x.m)).toEqual([]); x.step(); expect(partsHeard(x.m)).toEqual(['enquiry']);
    x.to('once-lecture-a-heard'); expect(partsHeard(x.m)).toEqual(['enquiry', 'briefing', 'tutorial']); x.to('once-final'); expect(partsHeard(x.m)).toEqual(ONCE); expect(isOver(x.m)).toBe(false); expect(partsHeard(r.m)).toEqual(ONCE);
  });
  it('gives the last two minutes to the last part, and all its time to a part', () => { const all = ONCE.map(p => timeIn(r.m, p, r.t)); expect(all.reduce((a, b) => a + b, 0)).toBe(r.t); expect(all[3]).toBeGreaterThan(235_000); });
  it.each([['time to look', '30'], ['the narrator', 'once-enquiry-a-go'], ['a recording', 'once-briefing-a-heard'], ['the silence inside the last part', '5'], ['time to check', '45'], ['the last minute', 'once-minute']])('goes on where it stopped after an interruption in %s', (_, at) => {
    const x = new Run(exam).to(at).wait(1000), was = x.m, before = left(x.m, x.t); x.act(cut); expect(x.m).toMatchObject({ held: 'cut', cuts: 1, at: was.at }); x.wait(90_000); expect(x.m.at).toBe(was.at); expect(left(x.m, x.t)).toBe(before);
    x.act((m, t) => goOn(m, false, t)); expect(x.m).toMatchObject({ held: null, at: was.at, go: was.go, restarts: 0 }); x.all(); expect(x.m.plays).toEqual(r.m.plays); expect(x.log).toEqual(r.log);
  });
  it('says so when a recording had to begin again', () => { const x = new Run(exam).to('once-tutorial-b-heard').wait(1000).act(cut).act((m, t) => goOn(m, true, t)); expect(x.m.restarts).toBe(1); });
  it('leaves out a recording without a sound, and goes on', () => { const x = new Run(exam).to('once-briefing-a-heard'), { go } = x.m; x.act((m, t) => noSound(m, go, t)); expect(x.m.silent).toEqual(['once-briefing-a']); expect(x.log.at(-1)).toBe('once-briefing-b-context'); x.all(); expect(partsHeard(x.m)).toEqual(ONCE); });
  it('needs every sound before it begins, and all of them are lines of the exam', () => { const ids = soundsIn(exam); expect(ids).toHaveLength(2 + 7 + 7 + 8 + 4 + 3); expect(ids.toSorted()).toEqual(heardLinesOf(e).map(l => l.id).toSorted()); const all = linesOf(e).map(l => l.id); for (const id of ids) expect(all).toContain(id); expect(new Set(all).size).toBe(all.length); });
});

describe('one part on its own', () => {
  it('is marked after each stretch', () => { const x = new Run(task('enquiry')).all(); expect(x.log).toEqual(['once-enquiry-a-context', '30', 'once-enquiry-a-heard', '?']); x.act(check); expect(isChecked(x.m)).toBe(true); x.act(onward).all().act(check).act(onward); expect(x.log.slice(4)).toEqual(['?', 'once-enquiry-b-context', '20', 'once-enquiry-b-heard', '?', '?']); expect(isOver(x.m)).toBe(true); expect(['once-enquiry-a', 'once-enquiry-b'].every(id => counts(x.m, id))).toBe(true); });
  it('looks at the questions of one stretch only, also where the exam shows ten', () => { expect(new Run(task('lecture')).all().log).toEqual(['once-lecture-a-context', '20', 'once-lecture-a-heard', '?']); });
  it('can be stopped, and gives more time to look', () => { const x = new Run(task('briefing')).step(); x.act(moreTime); expect(x.m.free).toBe(true); x.wait(300_000).act(soon); expect(x.log.at(-1)).toBe('once-briefing-a-heard'); x.act(halt); expect(x.m.held).toBe('pause'); });
  it('does not count what was started again', () => { const x = new Run(task('briefing')).to('once-briefing-a-heard').wait(1000).act(startAgain); expect(x.log.at(-1)).toBe('once-briefing-a-context'); x.all().act(check); expect(counts(x.m, 'once-briefing-a')).toBe(false); expect(thingOf(x.m)!.item.id).toBe('once-briefing-a'); });
});

describe('the content', () => {
  it('has forty marks, ten in each part', () => { for (const p of ONCE) expect(e[p]!.items.reduce((n, x) => n + heardScore(x, {})[1], 0)).toBe(10); });
  it('is told apart from one that is heard twice', () => { expect(isOnce(plan)).toBe(true); expect(isOnce(hearing().heard!)).toBe(false); expect(exam.plays).toBe(1); expect(courseOf(hearing(), 'heard-1').plays).toBe(2); });
  it('has its parts among those of the exam, and no short mix', () => { expect(phasesOf(e).filter(isHeard)).toEqual(ONCE); expect(listensOf(e)).toHaveLength(8); expect(mixOf(e, () => 0, () => 0, true)).toEqual([]); expect(pickSet(e, () => 0, [], () => 0)).toBe('once-1'); });
});
