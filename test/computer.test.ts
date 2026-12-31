import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { KINDS } from '../src/app/screens/Kinds.tsx';
import { begin, heard, linesIn, mostSecs, opening, planOf, planOne, sounds, speaking, spoken, tick, toHear, turnLeft, type Mock } from '../src/app/lib/mock.ts';
import { partCalled } from '../src/app/lib/phases.ts';
import { scriptOf } from '../src/app/lib/script.ts';
import { asksIn, linesOf, type Exam } from '../src/app/lib/types.ts';
import { ABOUT } from '../src/app/screens/abouts.tsx';
import { carded, fixture, general, recorded } from './fixture/content.ts';

// An exam where a computer asks: Skills for English.
const real = (): Exam => JSON.parse(readFileSync(new URL('../content/skills-b2.json', import.meta.url), 'utf8')), exam = real(), chance = () => 0.4, none = () => 0;
const said = (change: (e: any) => void) => { const e = real(); change(e); const form = checkExam(e); return (form.length ? form : checkContent(e)).join('\n'); };

describe('the content of an exam at a computer', () => {
  it('passes the checks, and the small one of the tests has the right form', () => { expect(said(() => {})).toBe(''); expect(checkExam(recorded())).toEqual([]); });
  it.each<[string, (e: any) => void, RegExp]>([
    ['no beep', e => { delete e.beep; }, /“beep” is missing/], ['a computer that is none', e => { e.computer = false; }, /computer: must be true/], ['other seconds', e => { e.personal.every.secs = [30, 30, 30, 30, 30]; }, /must be \[30,30,30,30,40\]/], ['more time for a name', e => { e.personal.openingSecs = 30; }, /openingSecs/],
    ['a card with four points', e => { e.talk.topics[0].card.points.pop(); }, /points: has 4, but needs 5/], ['a card that explains', e => { e.talk.topics[0].card.explain = 'and explain why.'; }, /unknown field “explain”/], ['questions after the talk', e => { e.talk.topics[0].asks = []; }, /unknown field “asks”/], ['a point that does not say what to do', e => { e.talk.topics[0].card.points[0] = 'What your friend should do.'; }, /begins with what to do/],
    ['a title that is another one', e => { e.talk.topics[0].card.describe = 'Something else.'; }, /must be the title/], ['a card for nobody', e => { e.talk.topics[0].prompt.text = 'Your role card is about a town.'; }, /the role card and the friend/], ['four minutes', e => { e.talk.most = 240; }, /must be 300/], ['a talk that is too short', e => { e.talk.topics[0].model.text = 'Too short.'; }, /needs 500 to 600/],
    ['an answer that needs more than 30 seconds', e => { e.personal.areas[0].questions[0].model = e.personal.areas[0].questions[4].model; }, /needs 50 to 74/], ['a subject with four questions', e => { e.personal.areas[0].questions.pop(); }, /has 4, but needs 5/], ['too few about the learner', e => { e.personal.every.first.pop(); }, /subjects about the learner/], ['no question', e => { e.personal.areas[0].questions[0].ask.text = 'Your skills.'; }, /is not a question/],
    ['a private question', e => { e.personal.areas[0].questions[1].ask.text = 'How much rent do you pay?'; }, /too personal: “rent”/], ['an examiner', e => { e.greeting[0].text = 'Welcome. I am your examiner today.'; }, /a computer asks/], ['another number of a part', e => { e.mock.parts[0].number = '1 to 2'; }, /must be like/],
  ])('stops at %s', (_, change, says) => { expect(said(change)).toMatch(says); });
  it('gives none of this to other exams', () => { expect(checkExam({ ...carded(), computer: true, beep: { id: 'beep', text: 'A beep.' } }).join()).toMatch(/unknown field “computer”.*unknown field “beep”/); });
  it('never speaks of an examiner', () => {
    const { source: _, ...texts } = exam; expect(JSON.stringify(texts)).not.toMatch(/examiner/i); expect(JSON.stringify(ABOUT['skills-b2'])).not.toMatch(/examiner/i); expect([asksIn(exam), asksIn(fixture()), asksIn(null)]).toEqual(['computer', 'examiner', 'examiner']);
    for (const p of ['personal', 'talk'] as const) { const k = KINDS[p]; expect([...k.steps(exam), k.any(exam)].join(' '), p).not.toMatch(/examiner|undefined/i); expect([...k.steps(general()), k.any(general())].join(' '), p).toMatch(/examiner/i); }
  });
});

/** Plays an exam without a page. Each `speak` hears the computer to the end, and then talks for so many seconds. */
class Play {
  m: Mock; t = 0; asked: string[] = [];
  constructor(m: Mock) { this.m = m; this.hear(); }
  hear() { while (this.m.step === 'examiner') { this.asked.push(...toHear(this.m)); for (let i = 0; i < this.m.says.lines.length; i++) this.m = sounds(this.m, i, this.t); this.wait(6); this.m = heard(this.m, this.t, chance); } }
  wait(secs: number) { for (let i = 0; i < secs; i++) { this.t += 1000; this.m = tick(this.m, this.t, chance); } }
  speak(secs: number) { if (this.m.step === 'wait') { this.wait(61); this.hear(); } this.m = speaking(opening(this.m, this.t), this.t); this.wait(secs); this.m = spoken(this.m, { who: 'you', secs, take: null }, this.t, chance); this.hear(); }
}
const ids = (of: string, n = 5) => Array.from({ length: n }, (_, i) => `${of}-${i + 1}-ask`);

describe('the questions of a computer', () => {
  it('are five about the learner, and five about each of two subjects, one of them about the learner', () => {
    for (let n = 0; n < 40; n++) { const s = scriptOf(exam, 'personal', none, Math.random, undefined, { full: true })!, areas = [...new Set(s.ids.map(id => id.replace(/-\d$/, '')))]; expect(areas.map(a => a.split('-')[0])).toEqual(['me', 'day']); expect(exam.apart).not.toContainEqual(areas); }
    const s = scriptOf(exam, 'personal', none, chance, undefined, { full: true })!; expect(s.moves.map(m => m.most)).toEqual([10, 10, 10, 10, 10, 30, 30, 30, 30, 40, 30, 30, 30, 30, 40]); expect(s.moves.map(m => m.lines.length)).toEqual([1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1]);
  });
  it('about one chosen subject begin with it, and not with the name', () => { const s = scriptOf(exam, 'personal', none, chance, 'day-waste')!; expect(s.moves.map(m => m.lines.map(l => l.id))).toEqual([['day-waste-intro', 'day-waste-1-ask'], ...ids('day-waste').slice(1).map(id => [id])]); });
  it('are all asked in the mock exam, also when every answer takes all its time, each with a beep at the end', () => {
    const plan = planOf(exam, none, chance), x = new Play(begin(plan, 0, chance)); expect(linesIn(plan)).toContain('beep'); expect(x.asked).toEqual(['hello', 'ask-name', 'beep']); expect(x.m.says.move?.most).toBe(10);
    for (let i = 0; i < 5; i++) x.speak(10); expect(x.m.says.move?.most).toBe(30); for (let i = 0; i < 4; i++) x.speak(30); expect(x.m.says.move?.most).toBe(40); x.speak(40); for (let i = 0; i < 4; i++) x.speak(30); expect(x.asked.filter(id => /-ask$/.test(id))).toHaveLength(10); expect(x.asked.filter(id => id === 'beep')).toHaveLength(15);
    x.speak(40); expect(x.m.step).toBe('wait'); expect(x.asked.at(-1), 'no beep before the notes').toBe('talk-notes'); expect(x.asked).toContain('to-talk'); expect(turnLeft(x.m, x.t)).toBe(60_000);
    x.wait(61); x.hear(); expect(x.asked.slice(-2)).toEqual(['talk-begin', 'beep']); expect(x.m.says.move?.most).toBe(300); expect(mostSecs(x.m, x.t), 'the part does not end before the talk').toBe(300); x.speak(300); expect(x.m.step).toBe('over'); expect(x.asked.at(-1)).toBe('end');
    const turns = x.m.runs.flatMap(r => r.turns); expect(turns.some(t => t.who === 'examiner' && t.line.id === 'beep'), 'the beep is nothing that was said').toBe(false);
  });
  it('are followed by the next one after a very short answer too, and by nothing else', () => { const x = new Play(begin(planOf(exam, none, chance), 0, chance)); for (let i = 0; i < 15; i++) x.speak(1); expect(x.asked.filter(id => /^(?:ask-|me-|day-)/.test(id) && !id.endsWith('intro'))).toHaveLength(15); expect(x.m.step).toBe('wait'); });
  it('have a beep in an exercise too, and no other exam has one', () => { const one = begin(planOne(exam, scriptOf(exam, 'talk', none, chance, 'role-pet')!), 0, chance); expect(toHear(one)).toEqual(['role-pet-prompt', 'talk-notes']); expect(one.plan.beep?.id).toBe('beep'); for (const e of [carded(), general(), fixture()]) { expect(linesOf(e).map(l => l.id)).not.toContain('beep'); expect(planOf(e, none, chance).beep).toBeUndefined(); } });
  it('has the beep once among its lines', () => { expect(linesOf(exam).filter(l => l.id === 'beep')).toHaveLength(1); });
  it('stand in parts with names of their own', () => { expect(['1 and 2', '3', '1B'].map(partCalled)).toEqual(['Parts 1 and 2', 'Part 3', 'Part 1B']); });
});
