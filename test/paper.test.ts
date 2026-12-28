import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { aloud, answer, asking, begin, heard, left, linesIn, opening, partOf, planOf, planOne, sounds, speaking, spoken, tick, turnLeft, type Mock, type Plan } from '../src/app/lib/mock.ts';
import { nextStep, onPaper, spoken as spokenSecs } from '../src/app/lib/next.ts';
import { TEXT_MAX, answered, chosenFor, fits, isDone, marksOf, noWork, practiceOn, scoreOf, sheetOf, toggled, wordCount, type Work } from '../src/app/lib/paper.ts';
import { lengthOf, nameOf, timeOf } from '../src/app/lib/phases.ts';
import { REPORT, reached, scriptOf } from '../src/app/lib/script.ts';
import { addPractice, keyOf, mark, newState, parseState } from '../src/app/lib/state.ts';
import { helpOf, linesOf, minutesOf, phasesOf, totalOf, type Exam, type ReadingPaper } from '../src/app/lib/types.ts';
import { skilled } from './fixture/content.ts';

const exam = skilled(), real = JSON.parse(readFileSync(new URL('../content/ise-2.json', import.meta.url), 'utf8')) as Exam, MIN = 60_000, none = () => 0;
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const long = exam.reading!.papers[0]!, set = exam.texts!.papers[0]!;
/** Every right answer of a paper. */
const right = (p: ReadingPaper) => Object.fromEntries(p.questions.flatMap(q => (q.type === 'truths' ? [[q.id, q.options.filter(o => o.correct).map(o => o.letter).join('')]] : (q.type === 'gaps' ? q.groups.flatMap(g => g.items) : q.items).map(i => [i.id, i.answer]))));

describe('an exam with reading and writing', () => {
  it('has content in the agreed format', () => { expect(checkExam(exam)).toEqual([]); expect(checkExam(real)).toEqual([]); expect(checkContent(real)).toEqual([]); });
  it('has the official parts and times, in two sittings', () => {
    expect(real.mock.parts.map(p => [p.phase, p.minutes])).toEqual([['topic', 4], ['interactive', 4], ['conversation', 2], ['report', 8]]); expect(real.mock.minutes).toBe(20);
    expect(real.paper!.parts.map(p => [p.phase, p.minutes])).toEqual([['reading', 20], ['texts', 20], ['sources', 40], ['writing', 40]]); expect(real.paper!.minutes).toBe(120); expect(totalOf(real)).toBe(140); expect(minutesOf(real, 'sources')).toBe(40);
    expect(phasesOf(real).map(p => nameOf(real, p))).toEqual(['Topic', 'Collaborative task', 'Conversation', 'Independent listening', 'Long reading', 'Multi-text reading', 'Reading into writing', 'Extended writing']); expect(nameOf(null, 'reading')).toBe('Long reading');
    expect([timeOf(real, 'topic'), timeOf(real, 'writing')]).toEqual(['up to 4', 'about 40']); expect(lengthOf(real)).toBe('The speaking and listening takes 20 minutes, and the reading and writing two hours.');
  });
  it('has thirty questions for every pair of papers, and words to write that fit', () => {
    for (const p of [...real.reading!.papers, ...real.texts!.papers]) expect(scoreOf(p, right(p)), p.id).toEqual([15, 15]);
    for (const t of [...real.sources!.tasks, ...real.writing!.tasks]) { expect(t.words).toEqual([150, 180]); expect(t.model.length).toBeLessThan(TEXT_MAX / 3); expect(t.checklist.length).toBeLessThanOrEqual(30); }
  });
  const wrong: [string, (e: any) => void, RegExp][] = [
    ['a proof that is not in its text', e => { e.texts.papers[0].questions[0].items[0].proof = 'Fake sentence with factB.'; }, /items\[0\]\.proof: is not in its text/],
    ['a proof from another paragraph', e => { e.reading.papers[0].questions[0].items[0].proof = 'Fake paragraph 2 with fact2.'; }, /is not in its paragraph/],
    ['a title used twice', e => { e.reading.papers[0].questions[0].items[0].answer = 'B'; }, /five of the titles/],
    ['a sixth true statement', e => { e.reading.papers[0].questions[1].options[7].correct = true; }, /five true ones/],
    ['an answer that is not accepted', e => { e.reading.papers[0].questions[2].groups[0].items[0].accept = ['x']; }, /does not hold the answer/],
    ['four words for a gap', e => { e.reading.papers[0].questions[2].groups[0].items[0].accept.push('one two three four'); }, /more than three words/],
    ['two gaps in a sentence', e => { e.reading.papers[0].questions[2].groups[0].items[0].sentence = 'a ___ b ___'; }, /one gap/],
    ['a sentence that gives the answer', e => { e.reading.papers[0].questions[2].groups[0].items[0].sentence = 'The fact1 is ___.'; }, /gives the answer/],
    ['wrong numbers', e => { e.texts.papers[0].questions[0].items[0].n = 1; }, /must be numbered 16 to 30/],
    ['three texts', e => { e.texts.papers[0].texts.pop(); }, /has 3, but needs 4/],
    ['a task from texts that are not there', e => { e.sources.tasks[0].set = 'gone'; }, /no paper “gone”/],
    ['times that do not add up', e => { e.paper.minutes = 100; }, /parts together/],
    ['a paper part among the spoken ones', e => { e.mock.parts[0].phase = 'reading'; }, /unknown part “reading”/],
    ['a point that nobody says', e => { e.report.recordings[0].points[0].items[0].proof = 'not said'; }, /is not in the text/],
    ['a step without a full stop', e => { e.topic.steps[0].title = 'Fake step'; }, /needs a full stop/],
    ['markup', e => { e.writing.tasks[0].prompt = 'Write <b>this</b>.'; }, /symbols/],
    ['an unknown field', e => { e.reading.papers[0].level = 'x'; }, /unknown field “level”/],
  ];
  it.each(wrong)('refuses content with %s', (_, change, says) => { const e = structuredClone(exam); change(e); expect(checkExam(e).join('\n')).toMatch(says); });
  const odd: [string, (e: any) => void, RegExp][] = [
    ['answers that are easy to guess', e => { for (const p of e.texts.papers) for (const i of p.questions[0].items) i.answer = 'A'; }, /which text”: are not spread evenly/],
    ['a text that is too short', e => { e.reading.papers[0].texts[0].text = 'Short.'; }, /in words: has 1, but needs 470 to 530/],
    ['a model answer that is too long', e => { e.writing.tasks[0].model += ' word'.repeat(60); }, /but needs 150 to 180/],
    ['a short form in a formal text', e => { const t = e.writing.tasks.find((x: any) => x.genre === 'report'); t.model = t.model.replace(/\w+/, "don't"); }, /short form/],
    ['a model answer that copies', e => { const t = e.sources.tasks[0], p = e.texts.papers.find((x: any) => x.id === t.set); t.model = `${p.texts.find((x: any) => x.text).text.split(' ').slice(0, 12).join(' ')} ${t.model}`; }, /copies “/],
    ['shares that are not a whole', e => { for (const p of e.texts.papers) for (const t of p.texts) for (const s of t.facts?.sections ?? []) if (s.rows[0].value.endsWith('%')) s.rows[0].value = '1%'; }, /in per cent/],
  ];
  it.each(odd)('finds %s', (_, change, says) => { const e = structuredClone(real); change(e); expect(checkContent(e).join('\n')).toMatch(says); });
});

describe('marking the reading', () => {
  it('counts one for each right answer', () => {
    for (const p of [long, set]) { const all = right(p); expect(scoreOf(p, all)).toEqual([15, 15]); expect(answered(p, all)).toBe(15); expect(scoreOf(p, {})).toEqual([0, 15]); expect(answered(p, {})).toBe(0); }
    expect(p1({ 'long-1-q1': 'B', 'long-1-q2': 'B' })).toEqual([1, 15]);
  });
  const p1 = (a: Record<string, string>) => scoreOf(long, a);
  it('takes true statements in any order, and gives nothing for a wrong one', () => {
    const q = long.questions[1]!; expect(marksOf(q, { 'long-1-true': 'EDCBA' })).toEqual({ right: 5, of: 5 }); expect(marksOf(q, { 'long-1-true': 'ABCFG' })).toEqual({ right: 3, of: 5 }); expect(marksOf(q, { 'long-1-true': 'FGH' })).toEqual({ right: 0, of: 5 });
    expect(toggled('', 'C', 5)).toBe('C'); expect(toggled('CA', 'B', 5)).toBe('ABC'); expect(toggled('ABC', 'B', 5)).toBe('AC'); expect(toggled('ABCDE', 'F', 5)).toBe('ABCDE'); expect(toggled('ABCDE', 'A', 5)).toBe('BCDE');
  });
  it('does not mind capitals, spaces and full stops in a gap, and minds the spelling', () => {
    for (const t of ['fact1', ' FACT1. ', 'the  Fact1', '“fact1”']) expect(p1({ 'long-1-q11': t }), t).toEqual([1, 15]);
    for (const t of ['', '   ', '.', 'fakt1', 'fact1 fact2', 'a fact1']) expect(p1({ 'long-1-q11': t }), t).toEqual([0, 15]);
    expect(fits("ten o'clock", ['ten o’clock'])).toBe(true); expect(fits('', [''])).toBe(false);
  });
  it('copes with anything that can be typed', () => { for (const t of ['<img src=x onerror=alert(1)>', '__proto__', 'constructor', '\u0000\u202e', '٣', 'a'.repeat(100_000)]) expect(p1({ 'long-1-q11': t, 'long-1-true': t, constructor: t })[1]).toBe(15); });
});

describe('writing', () => {
  it('counts words as a person would', () => { for (const [t, n] of [['', 0], ['  \n ', 0], ['One two  three.', 3], ['well-known – and it’s 5 pm', 5], ['a - b', 2], ['— … !', 0], ['¿Qué? été', 2]] as const) expect(wordCount(t), t).toBe(n); });
  it('is done with a few words, or on paper', () => {
    const s = sheetOf(exam, 'writing', 'own-1')!, w = (written: string, hand = false): Work => ({ ...noWork(), written: { 'own-1': written }, hand: { 'own-1': hand }, used: { writing: 90_400 } });
    expect(isDone(s, w('too short'))).toBe(false); expect(practiceOn(s, w('too short'))).toBe(null); const p = practiceOn(s, w('word '.repeat(160)), 5)!; expect(p).toMatchObject({ at: 5, phase: 'writing', about: ['own-1'], secs: 90, turns: 0, words: 160 }); expect('score' in p).toBe(false);
    const paper = practiceOn(s, w('', true))!; expect(paper.secs).toBe(90); expect('words' in paper).toBe(false); expect(Object.keys(helpOf(exam, 'writing'))).toEqual(['checklist', 'phrases']); expect(helpOf(exam, 'writing').checklist).toHaveLength(5);
  });
});

describe('what is saved', () => {
  const work: Work = { answers: { ...right(long), 'long-1-q11': 'my secret answer' }, written: { 'own-1': `my secret text ${'word '.repeat(20)}` }, hand: {}, used: { reading: 600_000, writing: 9e9 } };
  it('is numbers, never an answer and never the text, in a state that this version and a copy of it accept', () => {
    let s = newState(1); for (const p of [practiceOn(sheetOf(exam, 'reading', 'long-1')!, work, 7)!, practiceOn(sheetOf(exam, 'writing', 'own-1')!, work, 8)!]) s = mark(addPractice(s, exam.id, p), exam.id, p.id, [keyOf('writing', 'Fake writing check 1')], []);
    const text = JSON.stringify(s), kept = s.exams[exam.id]!.practices; expect(text).not.toContain('secret'); expect(kept.map(p => [p.phase, p.score, p.words, p.secs])).toEqual([['reading', [14, 15], undefined, 600], ['writing', undefined, 23, 4 * 3600]]);
    expect(parseState(JSON.parse(text)).exams[exam.id]!.practices).toEqual(kept); expect(spokenSecs(kept)).toBe(0); expect(onPaper(kept)).toHaveLength(2); expect(aboutNames(exam, ['long-1', 'own-1', 'told-1'])).toEqual(['Fake reading long-1', 'Fake writing own-1', 'Fake recording 1']);
  });
  it('is nothing when nothing was done', () => { for (const { phase: p } of exam.paper!.parts) expect(practiceOn(sheetOf(exam, p, chosenFor(exam, none, chance(1))[p])!, noWork())).toBe(null); });
  it('leads to every part, on paper too', () => { let s = newState(1), at = 1; const seen: string[] = []; s = addPractice(s, exam.id, { id: 'x', at: at++, phase: 'topic', about: [], secs: 60, turns: 1, ticked: [], missed: [], markedAt: 0 }); for (let i = 0; i < 7; i++) { const p = nextStep(s, exam); seen.push(p); s = addPractice(s, exam.id, { id: `p${i}`, at: at++, phase: p, about: [], secs: 60, turns: 0, ticked: [], missed: [], markedAt: 0 }); } expect(seen).toEqual(phasesOf(exam).slice(1)); });
});

describe('the sitting on paper', () => {
  it('writes from the same texts that were read, and takes what was done least', () => {
    for (let i = 0; i < 20; i++) { const c = chosenFor(real, none, chance(i)); expect(real.sources!.tasks.find(t => t.id === c.sources)!.set).toBe(c.texts); for (const { phase: p } of real.paper!.parts) expect(sheetOf(real, p, c[p]), p).not.toBe(null); expect(sheetOf(real, 'sources', c.sources)!.texts).toBe(sheetOf(real, 'texts', c.texts)!.texts); expect(sheetOf(real, 'writing', c.writing)!.texts).toEqual([]); }
    expect(chosenFor(exam, id => (id.endsWith('1') ? 1 : 0), chance(1))).toEqual({ reading: 'long-2', texts: 'set-2', sources: 'from-2', writing: 'own-2' }); expect(sheetOf(exam, 'reading', 'gone')).toBe(null); expect(sheetOf(exam, 'texts', undefined)).toBe(null);
  });
});

/** Somebody who does what is asked, with a clock of its own. */
class Play {
  t = 1_000_000; m: Mock; r: () => number;
  constructor(plan: Plan, seed = 1) { this.r = chance(seed); this.m = begin(plan, this.t, this.r); }
  wait(ms: number) { for (const till = this.t + ms; this.t < till;) { this.t = Math.min(till, this.t + 250); this.m = tick(this.m, this.t, this.r); } return this; }
  listen() { const { says } = this.m; says.lines.forEach((l, i) => { this.m = sounds(this.m, i, this.t); this.wait(l.id.endsWith('-text') ? 160_000 : 4000); }); this.m = heard(this.m, this.t, this.r); return this; }
  turn() { for (let i = 0; i < 40 && this.m.step !== 'ready' && this.m.step !== 'over'; i++) { if (this.m.step === 'examiner') this.listen(); else this.m = answer(this.m, partOf(this.m)?.phase === 'interactive' ? { about: null } : 'next', this.t, this.r); } return this; }
  talk() { this.m = opening(this.m, this.t); this.t += 1000; this.m = speaking(this.m, this.t); return this; }
  done(ms: number) { this.wait(ms); this.m = spoken(this.m, aloud(this.m, this.t), this.t, this.r); return this; }
}
const ids = (m: Mock) => m.says.lines.map(l => l.id), said = (m: Mock) => m.runs.flatMap(r => r.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])));

describe('a recording to report on', () => {
  it('is heard twice: first for the gist, then for notes and one minute of report', () => {
    const x = new Play(planOne(real, scriptOf(real, 'report', none, chance(1), 'old-pool')!)); expect(ids(x.m)).toEqual(['hear-first', 'old-pool-text']); x.listen(); expect(ids(x.m)).toEqual(['hear-ask']); x.turn().talk().done(15_000); expect(ids(x.m)).toEqual(['old-pool-again', 'old-pool-text']);
    x.listen(); expect(ids(x.m)).toEqual(['hear-tell']); x.turn().talk(); expect(turnLeft(x.m, x.t)).toBe(REPORT * 1000); x.done(50_000); expect(x.m.step).toBe('over'); expect(reached(x.m.plan.parts[0]!.script!, said(x.m))).toEqual(['old-pool']); expect(x.m.runs[1]!.used).toBeLessThan(8 * MIN);
  });
  it('leaves a whole minute for the report, however long the first answer was', () => { const x = new Play(planOne(real, scriptOf(real, 'report', none, chance(1))!)); x.turn().talk().done(170_000).turn(); expect(ids(x.m)).toEqual(['hear-tell']); expect(left(x.m, x.t)).toBeGreaterThanOrEqual(REPORT * 1000 - 4000); });
});

describe('the whole spoken sitting', () => {
  it.each(['exam', 'real'] as const)('goes through its four parts, about one subject: %s', which => {
    const e = which === 'exam' ? exam : real;
    for (let seed = 0; seed < 8; seed++) {
      const x = new Play(planOf(e, none, chance(seed)), seed); const seen: string[] = []; for (let i = 0; i < 60 && x.m.step !== 'over'; i++) { x.turn(); const p = partOf(x.m); if (x.m.step !== 'ready') break; if (p && seen.at(-1) !== p.phase) seen.push(p.phase); x.talk().done(15_000); }
      expect(seen).toEqual(['topic', 'interactive', 'conversation', 'report']); expect(x.m.runs.every(r => r.finished)).toBe(true); const lines = new Set(linesIn(x.m.plan)), all = new Set(linesOf(e).map(l => l.id)); for (const id of said(x.m)) { expect(lines.has(id), id).toBe(true); expect(all.has(id), id).toBe(true); } expect(x.m.course.areas).toHaveLength(1);
      expect(x.m.runs.reduce((n, r) => n + r.used, 0)).toBeLessThan(20 * MIN);
    }
  });
  it('lets the learner ask the examiner about the topic, and then goes on', () => {
    const x = new Play(planOf(exam, none, chance(2))); x.turn().talk().done(5000).turn(); expect(partOf(x.m)!.phase).toBe('topic'); x.talk(); x.m = asking(x.m); expect(x.m.asking).toBe(true); x.done(9000); expect(x.m.step).toBe('choose'); x.m = answer(x.m, { about: 'fake subject 2' }, x.t, x.r); expect(ids(x.m)).toEqual(['answer-2']);
    x.turn().talk().done(9000); expect(ids(x.m)[0]).toMatch(/^stop-/); // without a question, the examiner asks the next one
    x.turn().talk(); x.m = asking(x.m); x.done(9000); x.m = answer(x.m, 'next', x.t, x.r); expect(ids(x.m)[0]).toMatch(/^stop-/);
  });
});
