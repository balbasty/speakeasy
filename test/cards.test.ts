import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { again, answer, begin, heard, linesIn, opening, planOf, planOne, sounds, speaking, spoken, takeBack, tick, turnLeft, type Mock } from '../src/app/lib/mock.ts';
import { scriptOf } from '../src/app/lib/script.ts';
import { aboutOf, newCourse, nextAsk, spokeSecs, themesOf } from '../src/app/lib/talk.ts';
import { linesOf } from '../src/app/lib/types.ts';
import type { Turn } from '../src/app/screens/Talk.tsx';
import { whole } from './fixture/cards.ts';
import { carded, fixture, general } from './fixture/content.ts';

const said = (change: (e: any) => void): string => { const e = whole() as any; change(e); const form = checkExam(e); return (form.length ? form : checkContent(e)).join('\n'); };
describe('the content of an exam with a card', () => {
  it('passes the checks, and the small one of the tests has the right form', () => { expect(said(() => {})).toBe(''); expect(checkExam(carded())).toEqual([]); });
  it('needs a sound for every line', () => { const ids = linesOf(whole()).map(l => l.id); expect(new Set(ids).size).toBe(ids.length); expect(ids).toEqual(expect.arrayContaining(['no-opinion', 'more-1', 'card-1-ask-2', 'discuss-14-2-follow-2', 'discuss-14-2-intro', 'self-12-intro', 'self-12-4-ask', 'talk-longer', 'talk-stop', 'ask-document', 'next-2', 'fill-repeat'])); });
  it.each<[string, (e: any) => void, RegExp]>([
    ['a card without a point', e => { e.talk.topics[0].card.points.pop(); }, /points: has 2, but needs 3/], ['no card', e => { delete e.talk.topics[0].card; }, /“card” is missing/], ['a third question', e => { e.talk.topics[0].asks.push({ id: 'x', text: 'X?' }); }, /asks: has 3, but needs 2/],
    ['another time', e => { e.talk.prepare = 30; }, /talk.prepare: must be 60/], ['a discussion of no card', e => { e.conversation.areas[0].after = 'card-99'; }, /there is no card “card-99”/], ['two for one card', e => { e.conversation.areas[1].after = 'card-1'; }, /2 go on from the card “card-1”/],
    ['one theme', e => { e.conversation.areas[0].questions.pop(); }, /questions: has 1, but needs 2/], ['an opinion of the examiner', e => { e.conversation.areas[0].questions[0].back = { id: 'x', text: 'X.' }; }, /unknown field “back”/], ['no line for a question back', e => { delete e.conversation.neutral; }, /“neutral” is missing/],
    ['no lines for a short answer', e => { delete e.short; }, /“short” is missing/], ['one such line', e => { e.short.length = 1; }, /short: has 1, but needs 2 to 4/], ['another exam length', e => { e.partly.minutes = 142; }, /must be 165/], ['listening that is not here', e => { e.partly.here = 'speaking and listening'; }, /must be “speaking”/],
    ['a subject too few', e => { e.personal.areas.pop(); }, /personal.areas: has 11, but needs 12/], ['a card and its discussion too few', e => { e.talk.topics.pop(); e.conversation.areas.pop(); }, /discussions: has 13, but needs 14/], ['a subject that is not named', e => { e.personal.areas[0].intro.text = 'Do you cook?'; }, /must name the subject/], ['a first subject that is not there', e => { e.personal.every.first = ['self-99']; }, /there is no subject “self-99”/],
    ['a card that asks', e => { e.talk.topics[0].card.describe = 'What do you like?'; }, /begins with “Describe”/], ['an examiner who says something else', e => { e.talk.topics[0].prompt.text = 'Please describe a dog.'; }, /does not say what the card says/], ['a point like a sentence', e => { e.talk.topics[0].card.points[0] = 'Where it was.'; }, /no full stop/], ['no reason', e => { e.talk.topics[0].card.explain = 'why you liked it so much'; }, /must begin with “and explain”/],
    ['praise', e => { e.conversation.areas[0].questions[0].followUps[0].text = 'That\'s interesting. Why?'; }, /judges the last answer/], ['words of the learner', e => { e.conversation.areas[0].questions[0].followUps[0].text = 'Why do you think that what you said is true?'; }, /has understood the last answer/], ['praise after a short answer', e => { e.short[0].text = 'Good. Could you say more?'; }, /more-1: judges/],
    ['a question that is none', e => { e.talk.topics[0].asks[0].text = 'Tell me more.'; }, /does not end with its question/], ['a private question', e => { e.personal.areas[0].questions[1].ask.text = 'How much rent do you pay?'; }, /too personal: “rent”/], ['religion', e => { e.conversation.areas[0].questions[0].ask.text = 'Why do people go to church?'; }, /too personal: “church”/],
    ['a short talk', e => { e.talk.topics[0].model.text = 'Too short.'; }, /needs 190 to 250/], ['no minute', e => { e.talk.notes.text = 'You can prepare now.'; }, /one minute/], ['no two minutes', e => { e.closing[0].text = 'Now you will talk.'; }, /two minutes/], ['the usual words', e => { delete e.mock.parts[0].short; }, /needs “short”/],
  ])('stops at %s', (_, change, says) => { expect(said(change)).toMatch(says); });
  it('may ask about society in a discussion', () => { expect(said(e => { e.conversation.areas[0].questions[0].ask.text = 'Should a government pay for parks?'; })).toBe(''); });
  it('gives none of this to other exams', () => { expect(checkExam({ ...fixture(), short: [] }).join()).toMatch(/unknown field “short”/); expect(checkExam({ ...general(), apart: [['ask-1', 'ask-2']] }).join()).toMatch(/two of the same part/); });
  it('can be tried before it is in the content', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cards-')), run = (e: unknown) => { writeFileSync(join(dir, 'x.json'), JSON.stringify(e)); return spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/try-speaking.ts', import.meta.url)), join(dir, 'x.json')], { encoding: 'utf8' }); };
    try {
      expect(run(whole())).toMatchObject({ status: 0, stdout: expect.stringMatching(/^No problems in 12 subjects, 14 cards and 14 discussions, with \d+ lines/) }); const e = whole() as any; delete e.short; expect(run(e)).toMatchObject({ status: 1, stdout: expect.stringMatching(/“short” is missing/) });
      const f = whole() as any; f.personal.areas[0].id = 'education'; f.personal.areas[0].questions.forEach((q: any, i: number) => { q.id = `education-${i + 7}`; }); f.personal.every.first = ['self-2']; f.apart = [['self-2', 'card-1']]; expect(run(f).stdout).toMatch(/“education” is also an id in content\/gese-7\.json/);
    } finally { rmSync(dir, { recursive: true }); }
  }, 30_000);
});

const exam = whole(), chance = () => 0.4, none = () => 0;
/** Plays an exam without a page. Each `speak` hears the examiner to the end, and then talks for so many seconds. */
class Play {
  m: Mock; t = 0;
  constructor(m: Mock) { this.m = m; this.hear(); }
  hear() { while (this.m.step === 'examiner') { for (let i = 0; i < this.m.says.lines.length; i++) this.m = sounds(this.m, i, this.t); this.wait(3); this.m = heard(this.m, this.t, chance); } }
  wait(secs: number) { for (let i = 0; i < secs; i++) { this.t += 1000; this.m = tick(this.m, this.t, chance); } }
  get last() { return this.m.says.lines.map(l => l.id); }
  speak(secs: number, more: Partial<Extract<Turn, { who: 'you' }>> = {}) {
    if (this.m.step === 'wait') { this.wait(61); this.hear(); }
    this.m = speaking(opening(this.m, this.t), this.t); this.wait(secs); this.m = spoken(this.m, { who: 'you', secs, take: null, ...more }, this.t, chance);
    if (this.m.step === 'choose') this.m = answer(this.m, 'next', this.t, chance);
    const { last } = this; this.hear(); return last;
  }
}
const one = (phase: 'personal' | 'talk', pick?: string) => new Play(begin(planOne(exam, scriptOf(exam, phase, none, chance, pick)!), 0, chance));

describe('the questions about the learner', () => {
  it('are all about one subject, and then about the next, which is named first', () => {
    const s = scriptOf(exam, 'personal', none, chance, undefined, { full: true })!, areas = s.ids.map(id => id.replace(/-\d$/, ''));
    expect(s.ids).toHaveLength(12); expect(areas.filter((a, i) => a !== areas[i - 1])).toHaveLength(3); expect(['self-1', 'self-2']).toContain(areas[0]); expect(areas.slice(4).some(a => ['self-1', 'self-2'].includes(a))).toBe(false);
    const lines = s.moves.map(m => m.lines.map(l => l.id)), at = (i: number) => areas[i * 4]!;
    expect(lines).toEqual([['ask-name'], ['ask-call'], ...[0, 1, 2].flatMap(i => [[...(i ? [`next-${i}`] : ['ask-document', 'to-questions']), `${at(i)}-intro`, `${at(i)}-1-ask`], ...[2, 3, 4].map(q => [`${at(i)}-${q}-ask`])])]);
  });
  it('never have two subjects in one exam that belong together', () => { let x = 0; const random = () => (x = (x * 16807 + 11) % 2147483647) / 2147483647; for (x = 1; x < 9;) { const seed = x; for (let i = 0; i < 100; i++) { const ids = scriptOf(exam, 'personal', none, random)!.ids; expect(ids.includes('self-3-1') && ids.includes('self-4-1')).toBe(false); } x = seed + 1; } });
  it('of one subject stay in their order, without the identity document', () => { const s = scriptOf(exam, 'personal', none, chance, 'self-7')!; expect(s.ids).toEqual([1, 2, 3, 4].map(i => `self-7-${i}`)); expect(s.moves[2]!.lines.map(l => l.id)).toEqual(['to-questions', 'self-7-intro', 'self-7-1-ask']); });
  it('are followed by a general line after a very short answer, twice at most, and never after a name', () => {
    const x = one('personal', 'self-7'); expect(x.speak(2)).toEqual(['ask-call']); expect(x.speak(2)).toEqual(['to-questions', 'self-7-intro', 'self-7-1-ask']);
    const [a] = x.speak(3); expect(a).toMatch(/^more-/); expect(x.speak(3), 'not twice in a row').toEqual(['self-7-2-ask']); const [b] = x.speak(4.9); expect(b).toMatch(/^more-/); expect(b).not.toBe(a);
    expect(x.speak(20)).toEqual(['self-7-3-ask']); expect(x.speak(1)).toEqual(['self-7-4-ask']);
  });
  it('go on after an answer of five seconds, and after one that could not be heard', () => { const x = one('personal', 'self-7'); x.speak(9); x.speak(9); expect(x.speak(5)).toEqual(['self-7-2-ask']); expect(x.speak(2, { take: { blob: new Blob(), secs: 2, silent: true } })).toEqual(['self-7-3-ask']); });
  it('do not count the silence that ended the answer', () => { const x = one('personal', 'self-7'); x.speak(9); x.speak(9); expect(x.speak(8, { spoke: 2 })[0]).toMatch(/^more-/); });
  it('take a general line back when the learner had not finished', () => {
    const x = one('personal', 'self-7'); x.speak(9); x.speak(9); const was = x.m = speaking(opening(x.m, x.t), x.t); x.wait(2); const turn: Turn = { who: 'you', secs: 2, take: null }, at = x.t; x.m = spoken(x.m, turn, at, chance); expect(x.last[0]).toMatch(/^more-/);
    x.m = speaking(takeBack(was, turn, at, x.t), x.t); x.wait(4); x.m = spoken(x.m, { who: 'you', secs: 4, take: null }, x.t, chance); expect(x.last, 'both halves together are long enough').toEqual(['self-7-2-ask']);
  });
  it('are asked again without what led to them, and with a word before them only in the full exam', () => {
    const x = one('personal', 'self-7'); x.speak(9); x.speak(9); x.m = again(x.m, x.t); expect(x.last).toEqual(['self-7-1-ask']); x.hear(); x.m = again(x.m, x.t); expect(x.last).toEqual(['self-7-1-ask']);
    const y = new Play(begin(planOf(exam, none, chance), 0, chance)); y.speak(9); y.speak(9); y.m = again(y.m, y.t); expect(y.last).toEqual(['fill-repeat', expect.stringMatching(/-1-ask$/)]); y.hear(); y.m = again(y.m, y.t); expect(y.last).toEqual(['fill-repeat', expect.stringMatching(/-1-ask$/)]);
  });
});

describe('the talk from a card', () => {
  it('has a minute for notes, two minutes for the talk and two questions', () => {
    const x = one('talk', 'card-3'); expect(x.last).toEqual(['card-3-prompt', 'talk-notes']); expect(x.m.step).toBe('wait'); expect(turnLeft(x.m, x.t)).toBe(60_000);
    expect(x.speak(90)).toEqual(['talk-thanks', 'card-3-ask-1']); expect(x.speak(1), 'a short answer is enough here').toEqual(['card-3-ask-2']); x.speak(9); expect(x.m.step).toBe('over');
  });
  it('asks once for more after less than a minute, for the time that is left', () => { const x = one('talk', 'card-3'); expect(x.speak(25)).toEqual(['talk-longer']); expect(x.m.says.move?.most).toBe(95); expect(x.speak(3)).toEqual(['talk-thanks', 'card-3-ask-1']); });
  it('is stopped with other words when the time is up', () => { const x = one('talk', 'card-3'); expect(x.speak(120)).toEqual(['talk-stop', 'card-3-ask-1']); const y = one('talk', 'card-3'); y.speak(20); expect(y.speak(100)).toEqual(['talk-stop', 'card-3-ask-1']); });
  it('leaves the talk of the other exams as it was', () => { const e = general(), x = new Play(begin(planOne(e, scriptOf(e, 'talk', none, chance, 'about-1')!), 0, chance)); expect(x.last).toEqual(['about-1-prompt', 'talk-notes', 'about-1-prompt'].map(id => (id === 'talk-notes' ? e.talk!.notes.id : id))); expect(x.speak(3)).toEqual([e.talk!.thanks!.id, 'about-1-1']); });
});

describe('the discussion', () => {
  const course = (short = exam.short) => newCourse(themesOf(exam.conversation!.areas.slice(2, 3)), [], chance, { short, neutral: exam.conversation!.neutral });
  it('goes on from the card of the same exam, whatever was practised', () => { for (let n = 1; n < 15; n++) { const p = planOf(exam, id => (id === `card-${n}` ? 0 : id.startsWith('discuss') ? n % 3 : 5), Math.random), card = p.parts[1]!.script!.ids[0]!; expect(p.areas.map(a => a.after)).toEqual([card, card]); if (n > 2) expect(card).toBe(`card-${n}`); expect(p.areas.map(a => a.questions.length)).toEqual([1, 1]); expect(linesIn(p)).toEqual(expect.arrayContaining(['no-opinion', 'more-3', card.replace('card', 'discuss') + '-2-intro', 'talk-longer', 'talk-stop'])); } });
  it('names each theme, and asks three things about it', () => {
    let c = course(), all: string[][] = []; for (let n = nextAsk(c, 0, chance, 20); n; n = nextAsk(c, 0, chance, 20)) { c = n.course; all.push(n.lines.map(l => l.id)); }
    expect(all).toEqual([1, 2].flatMap(t => [[`discuss-3-${t}-intro`, `discuss-3-${t}-ask`], [`discuss-3-${t}-follow-1`], [`discuss-3-${t}-follow-2`]])); expect(aboutOf(c.areas, c.asked)).toEqual(['discuss-3', 'discuss-3-1', 'discuss-3-2']);
  });
  it('asks for a little more after a very short answer, twice at most', () => { let c = nextAsk(course(), 0, chance)!.course; const ids: string[] = []; for (let i = 0; i < 6; i++) { const n = nextAsk(c, 0, chance, 3)!; c = n.course; ids.push(n.lines.at(-1)!.id); } expect(ids.map(i => i.replace(/\d$/, ''))).toEqual(['more-', 'discuss-3-1-follow-', 'more-', 'discuss-3-1-follow-', 'discuss-3-2-ask', 'discuss-3-2-follow-']); expect(new Set(ids).size).toBe(6); });
  it('does so in no exam without these lines', () => { let c = nextAsk(course([]), 0, chance)!.course; expect(nextAsk(c, 0, chance, 1)!.lines[0]!.id).toBe('discuss-3-1-follow-1'); });
  it('counts all that was said since the question', () => { expect(spokeSecs([{ who: 'you', secs: 50, take: null }, { who: 'examiner', line: exam.short![0]! }, { who: 'you', secs: 6, spoke: 2, take: null }, { who: 'you', secs: 2.5, take: null }])).toBe(4.5); });
  it('has one neutral line for a question back, in the way that hears words', () => {
    const x = new Play(begin(planOf(exam, none, chance), 0, chance)); while (x.m.at < 3) x.speak(x.m.at === 2 ? 70 : 30); expect(x.last[0]).toBe('to-conversation'); expect(x.m.course.back, 'no button asks about it').toBe(null);
    const back = () => { x.m = speaking(opening(x.m, x.t), x.t); x.wait(9); x.m = spoken(x.m, { who: 'you', secs: 9, take: null }, x.t, chance); x.m = answer(x.m, { order: [], back: true }, x.t, chance); const l = x.last; x.hear(); return l; };
    expect(back()).toEqual(['no-opinion']); expect(back()[0]).toMatch(/follow-1$/);
  });
});

it('a full exam holds the three parts in their time, with the second theme from the middle of the last one', () => {
  const x = new Play(begin(planOf(exam, none, chance), 0, chance)), at: Record<number, string[]> = { 1: [], 2: [], 3: [] }; at[1]!.push(...x.last);
  for (let i = 0; i < 60 && x.m.step !== 'over'; i++) { const part = x.m.at, lines = x.speak(part === 2 && x.m.step === 'wait' ? 110 : 35); (at[x.m.at] ?? []).push(...lines); expect(x.m.runs[part]!.turns.length).toBeGreaterThan(0); }
  expect(x.m.step).toBe('over'); expect(at[1]!.slice(0, 2)).toEqual(['hello', 'ask-name']); expect(at[3]!.filter(id => /-ask$/.test(id))).toHaveLength(2); expect(x.m.runs.slice(1).every(r => r.finished)).toBe(true); expect(x.m.runs[3]!.used).toBeLessThan(5.5 * 60_000); expect(x.t).toBeLessThan(18 * 60_000);
});
