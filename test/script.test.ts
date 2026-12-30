import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkExam } from '../scripts/check-exam.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { AGREED, NOTES, READ, TALK, decideNext, linesInScript, reached, scriptOf, type Script } from '../src/app/lib/script.ts';
import { GRACE, elapsed } from '../src/app/lib/clock.ts';
import { again, aloud, answer, begin, end, enough, goOn, heard, left, linesIn, mostSecs, opening, partOf, planOf, planOne, sounds, speaking, spoken, spokenIn, stop, tick, tooLate, turnLeft, type Cue, type Mock, type Plan } from '../src/app/lib/mock.ts';
import { asMinutes, linesOf, numberOf, phasesOf, type Exam, type Phase } from '../src/app/lib/types.ts';
import { PICTURES } from '../src/app/ui/pictures.ts';
import { scripted, writer } from './fixture/content.ts';
import { withFigures } from './fixture/figures.ts';

const exam = scripted(), real = JSON.parse(readFileSync(new URL('../content/languagecert-b1.json', import.meta.url), 'utf8')) as Exam, MIN = 60_000, none = () => 0;
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ids = (m: Mock) => m.says.lines.map(l => l.id);

/** Somebody who does what is asked, with a clock of its own. */
class Play {
  t = 1_000_000; m: Mock; r: () => number;
  constructor(plan: Plan, seed = 1) { this.r = chance(seed); this.m = begin(plan, this.t, this.r); }
  wait(ms: number) { for (const till = this.t + ms; this.t < till;) { this.t = Math.min(till, this.t + 250); this.m = tick(this.m, this.t, this.r); } return this; }
  listen(each = 4000) { const { says } = this.m; says.lines.forEach((l, i) => { this.m = sounds(this.m, i, this.t); this.wait(l.id.endsWith('-text') ? (l.text.length > 300 ? 50_000 : 20_000) : each); }); this.m = heard(this.m, this.t, this.r); return this; }
  talk() { this.m = opening(this.m, this.t); this.t += 2000; this.m = speaking(this.m, this.t); return this; }
  done(ms: number) { this.wait(ms); this.m = spoken(this.m, aloud(this.m, this.t), this.t, this.r); return this; }
  tell(cue: Cue) { this.m = answer(this.m, cue, this.t, this.r); return this; }
  /** Until the learner's turn, or the end. */
  turn() { for (let i = 0; i < 40 && this.m.step !== 'ready' && this.m.step !== 'over'; i++) { if (this.m.step === 'examiner') this.listen(); else if (this.m.step === 'wait') this.wait(30_000); else this.tell({ about: null }); } return this; }
  part(n: number, ms = 12_000) { for (let i = 0; i < 60 && this.m.at < n; i++) this.turn().talk().done(ms); return this; }
  get left() { return left(this.m, this.t); }
}
const plan = (e = exam, seed = 3) => planOf(e, none, chance(seed)), one = (phase: Phase, pick?: string) => planOne(exam, scriptOf(exam, phase, none, chance(3), pick)!);
const said = (m: Mock) => m.runs.flatMap(r => r.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])));

describe('an exam whose parts follow a script', () => {
  it('has content in the agreed format', () => { expect(checkExam(exam)).toEqual([]); expect(checkExam(real)).toEqual([]); });
  it('has the official parts, order and times', () => {
    expect(real.mock.parts.map((p, i) => [numberOf(real, i), p.phase, p.minutes])).toEqual([['1', 'personal', 2.5], ['2', 'roleplay', 2], ['3', 'decide', 2.5], ['4A', 'listening', 3], ['4B', 'talk', 3]]); expect(real.mock.parts.reduce((n, p) => n + p.minutes, 0)).toBe(13); expect(real.mock.minutes).toBe(13);
    expect([READ, NOTES, TALK]).toEqual([10, 30, 90]); expect([1, 2.5, 0.5].map(asMinutes)).toEqual(['1', '2½', '½']);
  });
  it.each(['exam', 'real'] as const)('begins at once, does every part and says goodbye: %s', which => {
    const e = which === 'exam' ? exam : real;
    for (let seed = 0; seed < 12; seed++) {
      const x = new Play(plan(e, seed), seed); expect([x.m.at, x.m.step, ids(x.m)[0]]).toEqual([1, 'examiner', e.mock.parts[0]!.opening[0]]); const seen: string[] = [];
      for (let n = 1; n <= 5; n++) { x.part(n); seen.push(partOf(x.m)!.phase); } x.part(6).turn(); expect(seen).toEqual(phasesOf(e)); expect(x.m.step).toBe('over'); expect(x.m.runs.every(r => r.finished)).toBe(true);
      const lines = new Set(linesIn(x.m.plan)), all = new Set(linesOf(e).map(l => l.id)); for (const id of said(x.m)) { expect(lines.has(id), id).toBe(true); expect(all.has(id), id).toBe(true); }
      // With answers of a dozen seconds, every essential thing is there, and the whole takes about as long as the exam.
      const { hearing, surprise } = Object.assign({}, ...x.m.plan.parts.map(p => p.script)) as Script; expect(surprise!.after).toBe(hearing!.id); for (const q of hearing!.questions) expect(said(x.m)).toContain(q.ask.id); expect(said(x.m).filter(id => id === hearing!.text.id)).toHaveLength(2);
      expect(x.m.runs.reduce((n, r) => n + r.used, 0)).toBeLessThan(14.5 * MIN);
    }
  });
});

describe('questions about the learner', () => {
  it('begin with the name, then take each one from another subject', () => {
    for (let i = 0; i < 10; i++) { const s = scriptOf(exam, 'personal', none, chance(i))!; expect(s.moves.map(m => m.lines[0]!.id).slice(0, 2)).toEqual(['your-name', 'your-home']); expect(s.ids).toHaveLength(4); expect(new Set(s.ids.map(id => id.slice(0, 4))).size).toBe(4); }
    expect(scriptOf(exam, 'personal', none, chance(1), 'me-2')!.ids.toSorted()).toEqual(['me-2-1', 'me-2-2', 'me-2-3', 'me-2-4']); expect(scriptOf(exam, 'personal', id => (id === 'me-3-1' ? 0 : id.startsWith('me-3') ? 1 : 9), chance(1))!.ids).toContain('me-3-1');
  });
  it('stop when the time is short', () => { const x = new Play(one('personal')); x.turn().talk().done(75_000).turn().talk().done(63_000); expect(x.m.step).toBe('over'); expect(x.m.runs[1]!.finished).toBe(true); expect(reached(x.m.plan.parts[0]!.script!, said(x.m))).toEqual([]); });
});

describe('role plays', () => {
  it('are one that the examiner starts, then one that the learner starts', () => {
    const x = new Play(one('roleplay')), [a, b] = x.m.plan.parts[0]!.script!.plays!; expect([a!.starts, b!.starts]).toEqual(['examiner', 'you']);
    x.turn(); expect(ids(x.m)).toEqual([a!.scene.id]); x.talk().done(9000).turn(); expect(ids(x.m)).toEqual([a!.reply.id]); x.talk().done(9000).turn(); expect(ids(x.m)).toEqual(['play-second', b!.scene.id]); x.talk().done(9000).turn(); expect(ids(x.m)).toEqual([b!.reply.id]); x.talk().done(9000); expect(x.m.step).toBe('over');
    expect(scriptOf(exam, 'roleplay', none, chance(1), 'play-4')!.ids).toEqual(['play-4']);
  });
  it('leave time for the second one, however long the first was', () => { const x = new Play(one('roleplay')); x.turn().talk().done(70_000).turn().talk().done(48_000); expect(x.m.step).toBe('examiner'); expect(x.left).toBe(45_000); expect(ids(x.m)[0]).toBe('play-second'); });
});

describe('deciding together', () => {
  const s = () => scriptOf(exam, 'decide', none, chance(1), 'plan-1')!.plan!, r = chance(5);
  it('answers what was talked about, and something general the second time', () => {
    expect(decideNext(s(), 'Fake idea 3', [], 0, r)).toMatchObject({ lines: [{ id: 'plan-1-3' }], about: ['Fake idea 3'], then: 'answer' }); expect(decideNext(s(), 'Fake idea 3', ['plan-1-3'], 0, r).lines[0]!.id).toMatch(/^plan-other-/); expect(decideNext(s(), null, [], 0, r).lines[0]!.id).toMatch(/^plan-other-/); expect(decideNext(s(), 'constructor', [], 0, r).lines[0]!.id).toMatch(/^plan-other-/);
  });
  it('ends when both agree, but asks once more when that is early', () => {
    expect(decideNext(s(), AGREED, [], 0.2, r)).toMatchObject({ lines: [{ id: 'plan-sooner' }], then: 'answer' }); for (const [ids_, share] of [[['plan-sooner'], 0.2], [[], 0.6]] as const) expect(decideNext(s(), AGREED, ids_, share, r)).toMatchObject({ lines: [{ id: 'plan-agreed' }], then: 'go' });
    const x = new Play(one('decide')); x.turn().talk().done(80_000); expect(x.m.step).toBe('choose'); x.tell({ about: AGREED }); expect(ids(x.m)).toEqual(['plan-agreed']); x.listen(); expect([x.m.step, x.m.runs[1]!.finished]).toEqual(['over', true]);
  });
  it('need not be finished', () => { const x = new Play(one('decide')); x.turn().talk().done(9000); x.wait(x.left); expect([x.m.step, x.m.runs[1]!.finished]).toEqual(['over', true]); });
});

describe('listening', () => {
  it('gives ten seconds to read, the text twice, and one question at a time', () => {
    const x = new Play(one('listening', 'hear-2')); expect(ids(x.m)).toEqual(['hear-2-intro', 'hear-read']); x.listen(); expect([x.m.step, turnLeft(x.m, x.t)]).toEqual(['wait', 10_000]); x.wait(9750); expect(x.m.step).toBe('wait'); x.wait(250); expect(ids(x.m)).toEqual(['hear-first', 'hear-2-text']);
    x.listen(); expect(ids(x.m)).toEqual(['hear-again', 'hear-2-text']); x.listen(); expect(ids(x.m)).toEqual(['hear-questions', 'hear-2-ask-1']); x.listen(); expect(x.m.step).toBe('ready');
    // Asking to hear it again brings the question, never the text.
    x.m = again(x.m, x.t); expect(ids(x.m)).toEqual(['hear-questions', 'hear-2-ask-1']); x.listen().talk().done(3000); expect(ids(x.m)).toEqual(['hear-2-ask-2']); x.listen().talk().done(3000); expect(ids(x.m)).toEqual(['hear-2-ask-3']); x.listen().talk().done(3000); expect(x.m.step).toBe('over');
  });
  it('drops no question when the time is short, and waits long enough for a long text', () => {
    const x = new Play(one('listening')); x.listen().wait(10_000); x.listen(); x.m = sounds(x.m, 0, x.t); x.m = sounds(x.m, 1, x.t); x.wait(24_000); expect(x.m.step).toBe('examiner'); x.m = heard(x.m, x.t, x.r); x.listen().talk().done(40_000); expect(ids(x.m)[0]).toMatch(/ask-2$/); expect(x.left).toBeGreaterThanOrEqual(20_000);
    x.listen().talk().done(50_000); expect(ids(x.m)[0]).toMatch(/ask-3$/); expect(x.left).toBe(20_000); x.listen(); expect(x.m.step).toBe('ready');
    const text = { id: 'hear-1-text', text: 'word '.repeat(160) }, long = { ...exam, listening: { ...exam.listening!, texts: [{ ...exam.listening!.texts[0]!, text }] } }, y = new Play(planOne(long, scriptOf(long, 'listening', none)!)); y.listen().wait(10_000); y.wait(80_000); expect([y.m.step, ids(y.m)[1]]).toEqual(['examiner', 'hear-1-text']); y.wait(90_000); expect(ids(y.m)[0]).toBe('hear-again');
  });
});

describe('the short talk', () => {
  it('has half a minute for notes and a hard stop, then questions while there is time', () => {
    const x = new Play(one('talk', 'talk-5')); expect(ids(x.m)).toEqual(['talk-5-prompt', 'talk-notes']); x.listen(); expect(turnLeft(x.m, x.t)).toBe(30_000); x.wait(30_000); expect(ids(x.m)).toEqual(['talk-begin']); x.listen(); expect(mostSecs(x.m, x.t)).toBe(90);
    x.talk().wait(89_000); expect(turnLeft(x.m, x.t)).toBe(1000); expect(tooLate(x.m, x.t)).toBe(false); x.wait(1000); expect(tooLate(x.m, x.t)).toBe(true); x.done(0); expect(spokenIn(x.m.runs[1]!)).toBe(90); expect(ids(x.m)).toEqual(['talk-thanks', 'talk-5-more']);
    x.listen(); expect(turnLeft(x.m, x.t)).toBe(null); expect(mostSecs(x.m, x.t)).toBe(x.left / 1000 + GRACE); x.talk().done(8000); expect(ids(x.m)[0]).toMatch(/^talk-more-/); x.turn().talk().done(20_000); expect(x.m.step).toBe('over');
  });
  it('can begin sooner in an exercise', () => { const x = new Play(one('talk')); expect(enough(x.m, x.t, x.r)).toBe(x.m); x.listen().wait(4000); x.m = enough(x.m, x.t, x.r); expect(ids(x.m)).toEqual(['talk-begin']); });
  it('never comes after a text that it does not belong to', () => { for (let i = 0; i < 30; i++) { const p = plan(real, i).parts.map(x => x.script); expect(p[4]!.surprise!.after).toBe(p[3]!.hearing!.id); } });
});

describe('a talk about a figure', () => {
  const general = writer(), e = withFigures(general), of = (x: Exam) => scriptOf(x, 'talk', none, chance(1))!;
  it('has a minute for notes and two for the talk, and says the subject once', () => {
    const { moves, surprise } = of(e), { prompt, asks } = surprise!, { notes, begin, thanks } = e.talk!; expect(surprise!.figures!.length).toBeGreaterThan(0);
    expect(moves.map(m => m.lines)).toEqual([[prompt, notes], [begin], [thanks, asks![0]], [asks![1]], [asks![2]]]); expect([moves[0]!.secs, moves[1]!.most]).toEqual([60, 120]);
  });
  it('leaves General as it is: the subject twice, and half a minute', () => { const { moves, surprise } = of(general); expect(moves[0]!.lines).toEqual([surprise!.prompt, general.talk!.notes, surprise!.prompt]); expect(moves[0]!.secs).toBe(NOTES); });
});

describe('an interruption or an early end', () => {
  it('keeps the rest of a silence', () => { const x = new Play(one('talk')); x.listen().wait(10_000); x.m = stop(x.m, 'hidden', x.t); x.t += 5 * MIN; x.m = goOn(x.m, x.t); expect([x.m.step, turnLeft(x.m, x.t)]).toEqual(['wait', 20_000]); });
  it('begins a move again, and nothing that comes after it is lost', () => { const x = new Play(one('listening')); x.listen().wait(10_000).listen(); x.m = sounds(x.m, 0, x.t); x.wait(3000); x.m = stop(x.m, 'sound', x.t); x.m = goOn(x.m, x.t); expect(ids(x.m)[0]).toBe('hear-again'); x.listen(); expect(ids(x.m)[1]).toMatch(/ask-1$/); });
  it('ends at once, with what was said', () => { const x = new Play(one('personal')); x.turn().talk().done(6000); x.m = end(x.m, x.t); expect(x.m).toMatchObject({ step: 'over', early: true }); expect(spokenIn(x.m.runs[1]!)).toBe(6); expect(elapsed(x.m.clock, x.t)).toBeGreaterThan(6000); });
});

describe('what is kept and shown', () => {
  it('saves only what was reached, and can name it', () => {
    const x = new Play(plan()); x.part(2); const s = x.m.plan.parts[0]!.script!; expect(reached(s, said(x.m))).toEqual(s.ids); expect(reached(s, [s.questions![0]!.ask.id])).toEqual([s.ids[0]]); expect(aboutNames(exam, ['me-1-1', 'me-1-2', 'play-1', 'plan-2', 'hear-3', 'talk-6', 'gone'])).toEqual(['Fake subject 1', 'Fake scene 1', 'Fake choice 2', 'Fake text 3', 'Fake surprise 6']);
  });
  it('has a sound for every line of a script', () => { for (const p of phasesOf(real)) for (let i = 0; i < 20; i++) { const all = new Set(linesOf(real).map(l => l.id)); for (const l of linesInScript(scriptOf(real, p, none, chance(i))!)) expect(all.has(l.id)).toBe(true); } });
  it('draws every picture inside its box, in colours that both looks have', () => { for (const [name, shapes] of Object.entries(PICTURES)) { expect(shapes.length, name).toBeGreaterThan(0); for (const [c, d] of shapes) { expect(['cream', 'hot', 'cool', 'light', 'sweet', 'metal', 'deep', 'dim']).toContain(c); expect(d, name).toMatch(/^M[\d\sMmLlHhVvQqTtCcSsAaZz.,-]+Z$/); } } });
  it.each<[string, (e: Exam) => void, RegExp]>([
    ['a quote that the text does not have', e => { e.listening!.texts[0]!.questions[0]!.quote = 'Something else'; }, /is not in the text/], ['a text without a talk', e => { e.talk!.topics = e.talk!.topics.filter(t => t.after !== 'hear-2'); }, /none comes after “hear-2”/], ['a talk without its text', e => { e.talk!.topics[0]!.after = 'hear-9'; }, /there is no text “hear-9”/],
    ['a picture that nobody drew', e => { e.decide!.tasks[0]!.options[0]!.picture = 'constructor'; }, /there is no picture/], ['role plays of one kind only', e => { for (const p of e.roleplay!.plays) p.starts = 'you'; }, /none is started by “examiner”/], ['an id that is used twice', e => { e.roleplay!.plays[0]!.id = 'hear-1'; }, /already used/], ['odd minutes', e => { e.mock.parts[0]!.minutes = 2.3; }, /whole or half minutes/],
    ['an odd number for a part', e => { e.mock.parts[0]!.number = '<b>'; }, /must be like/], ['too many subjects', e => { e.personal!.subjects = 9; }, /must be a number of areas/], ['a part of another exam', e => { (e as unknown as { topic: object }).topic = {}; }, /unknown field “topic”/],
  ])('refuses content with %s', (_, change, says) => { const e = structuredClone(exam); change(e); expect(checkExam(e).join('\n')).toMatch(says); });
});
