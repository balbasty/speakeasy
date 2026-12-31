import { describe, expect, it } from 'vitest';
import { unready } from '../scripts/audio-lines.ts';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { checkTwice } from '../scripts/check-twice.ts';
import { only, skillsIn } from '../scripts/skills.ts';
import { canCheck, check, counts, courseOf, cueOf, cut, ended, exerciseOf, goOn, halt, inSet, isChecked, isOver, left, listen, mixOf, moreTime, noSound, onward, partsHeard, pickSet, placeOf, soon, soundsIn, startAgain, tick, timeIn, tryAgain, type Course, type Hearing } from '../src/app/lib/listen.ts';
import { heardScore } from '../src/app/lib/paper.ts';
import { legsOf, lengthOf, shortOf } from '../src/app/lib/phases.ts';
import { TWICE, heardLinesOf, inStretches, isHeard, isOnce, isSpoken, linesOf, listensOf, phasesOf, totalOf, type Block, type TwicePart } from '../src/app/lib/types.ts';
import { wholeTime } from '../src/app/lib/whole.ts';
import { doubled, hearing, single } from './fixture/content.ts';

type Exam = ReturnType<typeof doubled>;
const e = doubled(), exam = courseOf(e, 'twice-1'), task = (part: TwicePart) => exerciseOf(e, inSet(e, 'twice-1', [part])), range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
/** Plays a course as a device would: each sound takes `secs`, and the clock ticks four times a second. */
class Run {
  m: Hearing; t = 0; log: string[] = [];
  constructor(course: Course, private readonly secs = 3) { this.m = listen(course, 0); this.note(); }
  private note() { const c = cueOf(this.m); if (c) this.log.push(c.is === 'wait' ? `${c.ms / 1000}` : c.is === 'answer' ? '?' : c.is === 'say' ? c.ids.join() : `${c.id} ${c.time}`); }
  act(f: (m: Hearing, t: number) => Hearing) { const was = this.m.go; this.m = f(this.m, this.t); if (this.m.go !== was) this.note(); return this; }
  wait(ms: number) { for (const end = this.t + ms; this.t < end;) { this.t += 250; this.act(tick); } return this; }
  step() { const c = cueOf(this.m)!, { go } = this.m; if (c.is === 'wait') this.wait(left(this.m, this.t)!); else { this.wait(this.secs * 1000); this.act((m, t) => ended(m, go, t)); } return this; }
  to(id: string) { while (!isOver(this.m) && this.log.at(-1) !== id) this.step(); return this; }
  all() { while (!isOver(this.m) && cueOf(this.m)!.is !== 'answer') this.step(); return this; }
}
const both = (id: string, between: string) => ['beep', `${id}-heard 1`, between, 'beep', `${id}-heard 2`];

describe('the exam where a tone comes before each of two times', () => {
  const r = new Run(exam).all();
  it('has its instructions, times to read, tones and pauses in their order', () => {
    expect(r.log).toEqual(['twice-opening-1,twice-opening-2', '3', 'twice-clips', '60', ...range(10).flatMap(n => [...both(`clip-1-${n}`, '5'), n < 10 ? '8' : '20']), 'twice-end-1',
      'exchange-1-a-context', '20', ...both('exchange-1-a', '10'), '10', 'exchange-1-b-context', '40', ...both('exchange-1-b', '10'), '25', 'twice-end-2',
      'account-1-context', '60', ...both('account-1', '10'), '30', 'twice-end-3', 'twice-over']);
  });
  it('plays each recording twice, whatever is tried', () => {
    expect(Object.values(r.m.plays)).toEqual(Array(13).fill(2)); const x = new Run(exam); while (!isOver(x.m)) { x.act(halt).act(moreTime).act(soon).act(check).act(startAgain).act(onward).act(tryAgain); expect(x.m.held).toBe(null); expect(canCheck(x.m)).toBe(false); x.step(); } expect(x.log).toEqual(r.log); expect(x.m.plays).toEqual(r.m.plays);
  });
  it('knows where it stands, and which parts are done', () => {
    const x = new Run(exam); expect(placeOf(x.m)).toEqual({ part: 'clips', n: 0, of: 10, time: 0 }); x.to('clip-1-3-heard 2'); expect(placeOf(x.m)).toEqual({ part: 'clips', n: 3, of: 10, time: 2 }); x.to('clip-1-10-heard 2'); expect(partsHeard(x.m)).toEqual([]); x.step(); expect(partsHeard(x.m)).toEqual(['clips']);
    x.to('exchange-1-b-heard 1'); expect(placeOf(x.m)).toEqual({ part: 'exchange', n: 2, of: 2, time: 1 }); expect(partsHeard(x.m)).toEqual(['clips']); expect(partsHeard(x.to('exchange-1-b-heard 2').step().m)).toEqual(['clips', 'exchange']); expect(partsHeard(r.m)).toEqual(TWICE);
  });
  it('gives all its time to its parts', () => { expect(TWICE.reduce((n, p) => n + timeIn(r.m, p, r.t), 0)).toBe(r.t); });
  it.each([['time to read', '60'], ['a first time', 'clip-1-4-heard 1'], ['the pause between', '10'], ['a second time', 'exchange-1-a-heard 2'], ['time to read the second section', '40'], ['the words before a part', 'account-1-context'], ['time to check', '30']])('goes on where it stopped after an interruption in %s', (_, at) => {
    const x = new Run(exam).to(at).wait(1000), was = x.m, before = left(x.m, x.t); x.act(cut); expect(x.m).toMatchObject({ held: 'cut', cuts: 1, at: was.at }); x.wait(90_000); expect(left(x.m, x.t)).toBe(before);
    x.act((m, t) => goOn(m, false, t)); expect(x.m).toMatchObject({ held: null, at: was.at, go: was.go, restarts: 0 }); x.all(); expect(x.m.plays).toEqual(r.m.plays); expect(x.log).toEqual(r.log);
  });
  it('says so when a second time had to begin again', () => { const x = new Run(exam).to('exchange-1-a-heard 2').wait(1000).act(cut).act((m, t) => goOn(m, true, t)); expect(x.m.restarts).toBe(1); expect(x.m.plays['exchange-1-a-heard']).toBe(2); });
  it.each([1, 2])('leaves out a recording whose sound is missing at time %i, and goes on', n => { const x = new Run(exam).to(`exchange-1-a-heard ${n}`), { go } = x.m; x.act((m, t) => noSound(m, go, t)); expect(x.m.silent).toEqual(['exchange-1-a']); expect(x.log.at(-1)).toBe('10'); expect(x.step().log.at(-1)).toBe('exchange-1-b-context'); expect(partsHeard(x.all().m)).toEqual(TWICE); });
  it('goes on without a tone that is missing', () => { const x = new Run(exam).to('beep'), { go } = x.m; x.act((m, t) => noSound(m, go, t)); expect(x.log.at(-1)).toBe('clip-1-1-heard 1'); expect(x.m.silent).toEqual([]); });
  it('needs every sound before it begins, and all of them are lines of the exam', () => { const ids = soundsIn(exam), all = linesOf(e).map(l => l.id); expect(ids).toHaveLength(13 + 3 + 2 + 1 + 3 + 1 + 1); for (const id of ids) expect(all).toContain(id); expect(new Set(all).size).toBe(all.length); expect(heardLinesOf(e).map(l => l.id)).not.toContain('beep'); });
});

describe('one part on its own', () => {
  it('has a time to read for each short recording, and is marked after it', () => {
    const x = new Run(task('clips')).all(); expect(x.log).toEqual(['twice-clips', '10', ...both('clip-1-1', '5'), '?']); x.act(check); expect(isChecked(x.m)).toBe(true); x.act(onward).all(); expect(x.log.slice(8)).toEqual(['?', '10', ...both('clip-1-2', '5'), '?']); expect(counts(x.m, 'clip-1-1')).toBe(true);
  });
  it('has the two sections one after the other, each with its own time to read', () => {
    const x = new Run(task('exchange')).all(); expect(x.log).toEqual(['exchange-1-a-context', '20', ...both('exchange-1-a', '10'), '?']); x.act(check).act(onward).all(); expect(x.log.slice(8)).toEqual(['?', 'exchange-1-b-context', '40', ...both('exchange-1-b', '10'), '?']); x.act(check).act(onward); expect(isOver(x.m)).toBe(true); expect(['exchange-1-a', 'exchange-1-b'].every(id => counts(x.m, id))).toBe(true);
  });
  it('can be checked after the first time, at any moment, and not before', () => {
    const x = new Run(task('account')), may: string[] = []; while (cueOf(x.m)!.is !== 'answer') { if (canCheck(x.m)) may.push(x.log.at(-1)!); x.step(); } expect(may).toEqual(['10', 'beep', 'account-1-heard 2']);
    for (const at of [3, 4, 5]) { const y = new Run(task('account')); for (let i = 0; i <= at; i++) y.step(); expect(canCheck(y.m), y.log.at(-1)).toBe(at > 2); y.act(check); expect(isChecked(y.m)).toBe(true); expect(y.log.at(-1)).toBe('?'); expect(counts(y.m, 'account-1')).toBe(true); }
  });
  it.each(['clips', 'exchange', 'account'] as const)('begins the same recording again from any moment of %s, and then does not count it', part => {
    const first = part === 'clips' ? '10' : `${part === 'exchange' ? 'exchange-1-a' : 'account-1'}-context`, id = task(part).things[0]!.item.id;
    for (const at of [`${id}-heard 1`, `${id}-heard 2`]) { const x = new Run(task(part)).to(at).wait(1000).act(startAgain); expect(x.log.at(-1)).toBe(first); x.all().act(check); expect(counts(x.m, id)).toBe(false); }
    const early = new Run(task(part)), was = early.m; early.act(startAgain); expect(early.m).toBe(was);
  });
  it('begins the second section again, and not the first', () => { const x = new Run(task('exchange')).all().act(check).act(onward).to('exchange-1-b-heard 2').act(startAgain); expect(x.log.at(-1)).toBe('exchange-1-b-context'); expect(counts(x.m, 'exchange-1-a')).toBe(true); });
  it('goes on in the second time after an interruption, and after a sound that is lost', () => {
    const x = new Run(task('account')).to('account-1-heard 2').wait(1000), was = x.m; x.act(cut).act((m, t) => goOn(m, false, t)); expect(x.m).toMatchObject({ at: was.at, go: was.go, restarts: 0, cuts: 1 }); x.act(cut).act((m, t) => goOn(m, true, t)); expect(x.m).toMatchObject({ at: was.at, go: was.go + 1, restarts: 1 }); expect(canCheck(x.m)).toBe(true); x.all().act(check); expect(counts(x.m, 'account-1')).toBe(true);
  });
  it.each([1, 2])('waits when the sound is missing at time %i, and can try again', n => { const x = new Run(task('clips')).to(`clip-1-1-heard ${n}`), { go } = x.m; x.act((m, t) => noSound(m, go, t)); expect(cueOf(x.m)!.is).toBe('answer'); expect(x.m.silent).toEqual(['clip-1-1']); x.act(tryAgain); expect(x.m.silent).toEqual([]); expect(x.log.at(-1)).toBe('10'); expect(x.all().log.at(-1)).toBe('?'); });
  it('gives as much time to read as somebody likes', () => { const x = new Run(task('exchange')).step().act(moreTime); expect(x.m.free).toBe(true); x.wait(300_000); expect(x.log.at(-1)).toBe('20'); x.act(soon); expect(x.log.at(-1)).toBe('beep'); });
});

describe('an exam with this listening', () => {
  it('has thirty marks, ten in each part', () => { for (const s of e.heard!.sets) for (const p of TWICE) expect(inSet(e, s.id, [p]).reduce((n, t) => n + heardScore(t.item, {})[1], 0)).toBe(10); });
  it('is told apart from the two others', () => { const kinds = [e, single(), hearing()].map(x => [inStretches(x.heard!), isOnce(x.heard!)]); expect(kinds).toEqual([[true, false], [true, true], [false, false]]); expect(exam.plays).toBe(2); });
  it('has its parts among those of the exam, and no short mix', () => { expect(phasesOf(e).filter(isHeard)).toEqual(TWICE); expect(TWICE.some(isSpoken)).toBe(false); expect(listensOf(e)).toHaveLength(26); expect(mixOf(e, () => 0, () => 0, true)).toEqual([]); expect(pickSet(e, id => Number(id.startsWith('clip-1')), [], () => 0)).toBe('twice-2'); for (const p of TWICE) expect(shortOf(e, p)).toMatch(/^You hear .*\.$/); });
  it('has all four skills in the order of the real test, which begins with the speaking', () => {
    expect(skillsIn(e)).toEqual(['speaking', 'listening', 'reading', 'writing']); expect(legsOf(e).map(s => [s.skill, s.minutes])).toEqual([['speaking', 15], ['listening', 40], ['reading', 75], ['writing', 60]]); expect(totalOf(e)).toBe(190); expect(wholeTime(legsOf(e))).toBe('3 hours 15 minutes');
    expect(lengthOf(e)).toBe('The speaking takes 15 minutes, the listening about 40, the reading 75, and the writing 60. The whole exam takes 190 minutes.');
    const without = only(e, ['speaking', 'reading', 'writing'], 190); expect(TWICE.some(p => p in without)).toBe(false); expect(without.heard).toBeUndefined(); expect(checkExam(without)).toEqual([]); expect(legsOf(without)).toEqual([]);
  });
});

describe('the checks of such a listening', () => {
  const said = (change: (x: Exam) => void) => { const x = structuredClone(e); change(x); const errors = checkExam(x); if (!errors.length) checkTwice(x, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least} to ${most}`); }); return errors.join('\n'); };
  const at = (x: Exam, p: TwicePart, i = 0) => x[p]!.items[i]!, gaps = (x: Exam, p: 'exchange' | 'account') => { const q = at(x, p).questions[0]!; if (q.type !== 'gaps') throw new Error(q.type); return q; }, asks = (x: Exam, i = 0) => { const q = at(x, i ? 'clips' : 'exchange', i || 1).questions[0]!; if (q.type !== 'choose') throw new Error(q.type); return q.items; };
  it('pass the made-up sets', () => { expect(said(() => {})).toBe(''); });
  it('are part of the checks before a build', () => { const x = structuredClone(e); at(x, 'account').context!.text += ' You have one minute.'; expect(checkContent(x).join('\n')).toContain('how long the time to look is'); expect(checkContent(e).filter(m => /twice|clip|exchange|account|heard/.test(m))).toEqual([]); });
  it.each<[string, (x: Exam) => void, string]>([
    ['the number of plays', x => { x.heard!.plays = 1 as 2; }, 'heard.plays: must be 2'], ['the minutes', x => { x.heard!.parts[1]!.minutes = 12; }, 'must be 13'], ['the order of the parts', x => { x.heard!.parts.reverse(); }, 'must be “clips”'], ['another time to read', x => { x.heard!.pauses.read = 50; }, 'must be 60, as in the exam'], ['another time to check', x => { x.heard!.pauses.check[2] = 20; }, 'must end with 30'], ['a pause that is missing', x => { x.heard!.pauses.between.pop(); }, 'heard.pauses.between'], ['a pause that is too long', x => { x.heard!.pauses.after[0] = 90; }, 'must be seconds, 60 at most'],
    ['nine short recordings', x => { x.heard!.sets[0]!.clips.pop(); }, 'clips'], ['a recording in no set', x => { x.heard!.sets[1]!.account = []; }, 'account'], ['two in another order', x => { x.heard!.sets[0]!.clips.reverse(); }, 'must have question 1'], ['one that is not there', x => { x.heard!.sets[0]!.account[0] = 'nothing'; }, 'there is no “nothing”'], ['one in two sets', x => { x.heard!.sets[1]!.account[0] = 'account-1'; }, 'is already in twice-1'],
    ['too many short recordings of one person', x => { x.clips!.items.slice(0, 6).forEach(y => { y.recording = { ...y.recording, speakers: [{ sex: 'f', as: 'Ana' }], turns: [{ by: 0, text: y.recording.turns.map(t => t.text).join(' ') }] }; }); }, 'needs at least 4 of each'], ['a subject that comes twice', x => { at(x, 'account').subject = at(x, 'clips', 4).subject; }, 'is about “fake short 1.5”'], ['a section about something else', x => { at(x, 'exchange', 1).subject = 'other'; }, 'must have the speakers and the subject of exchange-1-a'],
    ['another time to look', x => { at(x, 'exchange', 1).look = 30; }, 'must have “look”: 40'], ['words before a short recording', x => { at(x, 'clips').context = { id: 'c', text: 'C.' }; }, 'unknown field “context”'], ['a limit of three words', x => { gaps(x, 'account').limit = { words: 3, number: true }; }, 'must be two words and a number'], ['letters from a list', x => { (at(x, 'clips').questions as Block[])[0] = { type: 'match', ask: 'x', options: [], items: [] }; }, 'must be “gaps” or “choose”'],
    ['a woman alone in a conversation', x => { for (const y of x.exchange!.items) for (const s of y.recording.speakers) s.sex = 'f'; }, 'must be a woman and a man'], ['a short recording that is too long', x => { at(x, 'clips').recording.turns[0]!.text += ' And so on and on.'.repeat(8); }, 'clip-1-1, in words'], ['a talk that is too short', x => { at(x, 'account').recording.turns.forEach(t => { t.text = t.text.replaceAll(' So we go on, bit by bit.', ''); }); }, 'twice-1 account, in words'],
    ['the numbers that are named', x => { at(x, 'exchange', 1).context!.text = 'Look at questions 4 to 9.'; }, 'must name questions 4 to 10'], ['the name of the part', x => { at(x, 'account').context!.text = 'Look at questions 1 to 10.'; }, 'must begin with “Part 3.”'], ['the name of the first part', x => { x.heard!.lines.clips.text = 'Look at questions 1 to 10.'; }, 'must begin with “Part 1.”'], ['two lines that are the same', x => { x.heard!.lines.over.text = x.heard!.lines.ends[0]!.text; }, 'says the same as'],
    ['an answer on the page', x => { gaps(x, 'account').groups[0]!.heading = 'The fifteen'; }, 'stands on the page'], ['an answer in a sentence of the page', x => { const [a, b] = gaps(x, 'exchange').groups[0]!.items; b!.sentence = `Near the ${a!.answer} is the ___.`; }, 'stands on the page'], ['a right choice with heard words', x => { const i = asks(x)[0]!; i.options['abc'.indexOf(i.answer)] = 'a lemon, a melon, a grape, a peach, a berry, a mango'; }, 'exchange-1-b-q4'],
    ['the same letter three times', x => { for (const i of asks(x).slice(0, 3)) { const k = 'abc'.indexOf(i.answer); [i.options[0], i.options[k]] = [i.options[k]!, i.options[0]!]; i.answer = 'a'; i.not = { b: 'No.', c: 'No.' }; } }, 'three times in a row'], ['only questions', x => { for (const i of asks(x)) i.ask = `Fake question about ${i.n}?`; }, 'sentences to finish: has 0'],
  ])('find %s', (_, change, what) => { expect(said(change)).toContain(what); });
  it('want a voice for each speaker', () => { expect(unready(e, { speed: 1, loudness: -18, lines: {} }).filter(x => x.includes('voices'))).toHaveLength(26); });
});
