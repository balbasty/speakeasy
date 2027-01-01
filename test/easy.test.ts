import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkExam } from '../scripts/check-exam.ts';
import { nth, saidFor, spelt } from '../scripts/check-show.ts';
import { checkContent } from '../scripts/check-content.ts';
import { tappedOf } from '../src/app/lib/count.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { again, aloud, answer, begin, didIn, heard, leftOfAll, linesIn, opening, planOf, planOne, sounds, speaking, spoken, stop, tapped, tappedIn, tick, type Mock } from '../src/app/lib/mock.ts';
import { nextStep, withSound } from '../src/app/lib/next.ts';
import { reached, scriptOf } from '../src/app/lib/script.ts';
import { addPractice, newState, parseState } from '../src/app/lib/state.ts';
import { isEasy, isSpoken, isTapped, linesOf, numberOf, phasesOf, type Exam, type Phase } from '../src/app/lib/types.ts';
import { easy } from './fixture/gese-2.ts';
import { easyA2 } from './fixture/gese-3.ts';

const read = (id: string) => JSON.parse(readFileSync(new URL(`../content/${id}.json`, import.meta.url), 'utf8')) as Exam, fake = easy(), real = read('gese-2'), MIN = 60_000;
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
/** A whole exam with somebody who taps what `pick` says and speaks for `ms`. */
function play(e: Exam, seed: number, ms = 5000, pick = (right: string) => right, uses: (id: string) => number = () => 0) {
  const r = chance(seed); let t = 1_000_000, m = begin(planOf(e, uses, r), t, r); const wait = (n: number) => { for (const till = t + n; t < till;) { t = Math.min(till, t + 250); m = tick(m, t, r); } };
  for (let i = 0; i < 400 && m.step !== 'over'; i++) {
    if (m.step === 'examiner') { m.says.lines.forEach((_, j) => { m = sounds(m, j, t); wait(2500); }); m = heard(m, t, r); } else if (m.step === 'tap') { wait(2000); m = tapped(m, pick(m.says.move!.answer!), t, r); }
    else if (m.step === 'ready') { m = opening(m, t); t += 500; m = speaking(m, t); wait(ms); m = spoken(m, aloud(m, t), t, r); } else if (m.step === 'choose') m = answer(m, { about: m.plan.parts[m.at - 1]!.script!.chat!.replies[0]!.about }, t, r); else wait(1000);
  }
  return m;
}
const said = (m: Mock, at: number) => m.runs[at]!.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : []));
const drawn = (m: Mock) => m.plan.parts.flatMap(p => p.script!.ids);

describe.each([['GESE Grade 2', 'A1', 6, easy(), read('gese-2')], ['GESE Grade 3', 'A2', 7, easyA2(), read('gese-3')]] as const)('an exam that is one conversation: %s', (_name, level, minutes, fake, real) => {
  it('has content in the agreed format', () => { expect(checkExam(fake)).toEqual([]); expect(checkExam(real)).toEqual([]); expect(checkContent(real)).toEqual([]); expect(isEasy(real)).toBe(true); expect([real.level, fake.level]).toEqual([level, level]); });
  it('has no numbers for its parts, because they are only ours', () => { expect(real.mock.parts.map((_, i) => numberOf(real, i))).toEqual(['', '', '', '']); expect(phasesOf(real)).toEqual(['personal', 'show', 'look', 'question']); expect(real.mock.minutes).toBe(minutes); });
  it.each([['fake', fake], ['real', real]] as const)('goes from hello to goodbye: %s', (_, e) => {
    for (let seed = 1; seed < 20; seed++) {
      const m = play(e, seed), all = new Set(linesOf(e).map(l => l.id)), lines = new Set(linesIn(m.plan)); expect(m.step).toBe('over'); expect(m.runs.slice(1).every(r => r.finished && didIn(r))).toBe(true);
      for (const id of m.runs.flatMap((_, i) => said(m, i))) { expect(all.has(id), id).toBe(true); expect(lines.has(id), id).toBe(true); }
      expect(tappedIn(m.runs[2]!)).toHaveLength(e.show!.asks[0] + e.show!.asks[1]); expect(tappedIn(m.runs[2]!).every(t => t.right)).toBe(true);
      const [, show, look] = m.plan.parts.map(p => p.script!); expect(show!.sets!.map(s => !!s.scene)).toEqual([true, false]); expect(look!.scene).not.toBe(show!.sets![0]!.scene); // never the same picture twice
      expect(said(m, 4).at(-1)).toBe(e.question!.chats.find(c => c.id === m.plan.parts[3]!.script!.ids[0])!.replies[0]!.line.id); // the learner's question has its answer
    }
  });
  it('has one clock: what one part leaves goes to the next, and it never takes longer than the exam', () => {
    for (const ms of [3000, 9000, 20_000, 60_000]) { const m = play(real, 5, ms); expect(m.step).toBe('over'); expect(m.runs.slice(1).reduce((n, r) => n + r.used, 0)).toBeLessThan((minutes + 0.4) * MIN); }
    const quick = play(real, 2, 2000); expect(quick.extra).toBeGreaterThan(MIN); expect(quick.extra).toBeLessThan((minutes - 0.5) * MIN); const r = chance(2); expect(leftOfAll(begin(planOf(real, () => 0, r), 0, r), 0)).toBe((minutes + 0.5) * MIN); // with a minute for hello
  });
  it('repeats little in three exams', () => {
    const uses = new Map<string, number>(), seen: string[] = []; let all = 0;
    for (let seed = 1; seed < 4; seed++) { const m = play(real, seed, 5000, undefined, id => uses.get(id) ?? 0); const ids = drawn(m); all += ids.length; seen.push(...ids); for (const id of ids) uses.set(id, (uses.get(id) ?? 0) + 1); }
    expect(all - new Set(seen).size).toBe(0);
  });
});

describe('something to tap', () => {
  const r = chance(3), script = () => scriptOf(fake, 'show', () => 0, chance(3), 'easy-set-1')!;
  const start = () => { let m = begin(planOne(fake, script()), 0, r); m.says.lines.forEach((_, i) => { m = sounds(m, i, 0); }); return heard(m, 2000, r); };
  it('asks for everything in one set, in another order each time', () => { const s = script(); expect(s.ids).toEqual(['easy-set-1']); expect(s.moves).toHaveLength(4); expect(s.moves[0]!.lines[0]!.id).toBe('easy-picture'); expect(new Set(Array.from({ length: 9 }, (_, i) => scriptOf(fake, 'show', () => 0, chance(i), 'easy-set-1')!.moves.map(m => m.answer).join(''))).size).toBeGreaterThan(3); });
  it('counts only the first tap, and nothing while the examiner speaks', () => {
    const m = start(); expect(m.step).toBe('tap'); const a = tapped(m, m.says.move!.answer!, 3000, r); expect(tappedIn(a.runs[1]!)).toEqual([{ name: m.says.move!.answer, right: true }]); expect(a.step).toBe('examiner'); expect(tapped(a, 'F', 3100, r)).toBe(a);
    expect(tappedIn(tapped(m, 'F', 3000, r).runs[1]!)).toEqual([{ name: 'F', right: false }]);
  });
  it('can be heard again, and stopped', () => { const m = start(), x = again(m, 3000); expect(x.step).toBe('examiner'); expect(x.says.move).toBe(m.says.move); expect(stop(m, 'help', 3000).step).toBe('stopped'); });
  it('is counted by the app, and nothing tapped is nothing done', () => {
    expect(tappedOf('show', ['easy-set-1'], [true, false, true], 31.25)).toMatchObject({ phase: 'show', about: ['easy-set-1'], secs: 31.3, turns: 3, ticked: [], missed: [], score: [2, 3] }); expect(tappedOf('show', [], [], 3)).toBe(null); expect(tappedOf('look', [], [true], 3)).toBe(null);
    const s = addPractice(newState(), 'gese-2', tappedOf('show', ['two-show-pets'], [true], 20)!); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(aboutNames(real, ['two-show-pets', 'two-look-park', 'two-ask-home'])).toEqual(['Pets', 'In the park', 'The examiner\'s home']);
  });
  it('needs sound and no microphone, and is the only such part', () => { expect(phasesOf(real).filter(isTapped)).toEqual(['show']); expect(isSpoken('show')).toBe(false); expect(isSpoken('look')).toBe(true); const p = tappedOf('show', [], [true], 9)!; expect(withSound([p])).toEqual([p]); });
  it('says what was reached', () => { const s = script(); expect(reached(s, [])).toEqual([]); expect(reached(s, [s.moves[0]!.lines.at(-1)!.id])).toEqual(['easy-set-1']); });
  it('follows when everything else was done', () => { let s = newState(); const seen: string[] = []; for (let i = 0; i < 4; i++) { const p = nextStep(s, fake) as Phase; seen.push(p); s = addPractice(s, 'gese-2', { id: `p${i}`, at: Date.now(), phase: p, about: [], secs: 60, turns: 1, ticked: [], missed: [], markedAt: 0 }); } expect(seen).toEqual(['personal', 'show', 'look', 'question']); });
});

describe('the check of the content', () => {
  const wrong = (change: (e: Exam) => void) => { const e = structuredClone(real); change(e); return [...checkExam(e), ...checkContent(e)].join('\n'); }, pets = (e: Exam) => e.show!.sets.find(s => s.id === 'two-show-pets')!, numbers = (e: Exam) => e.show!.sets.find(s => s.id === 'two-show-numbers')!;
  it('finds an answer that is not there, or is given away', () => {
    expect(wrong(e => { pets(e).asks[0]!.answer = 'Z'; })).toContain('not among the things to tap'); expect(wrong(e => { pets(e).spots.find(s => s.name === 'F')!.tell = 'a white rabbit'; })).toContain('“rabbit” stands only in what is told of F');
    expect(wrong(e => { pets(e).asks.push({ ask: { id: 'x', text: 'Show me a ball.' }, answer: 'D' }); })).toContain('needs two more things to tap'); expect(wrong(e => { numbers(e).asks[0]!.answer = '3'; })).toContain('does not say “three”'); expect(wrong(e => { numbers(e).asks[0]!.ask.text = 'Point to number 13.'; })).toContain('figures');
  });
  it('finds letters that cover each other, and an exam with two clocks', () => { expect(wrong(e => { pets(e).spots[0]!.x = pets(e).spots[1]!.x; pets(e).spots[0]!.y = pets(e).spots[1]!.y; })).toContain('too near each other'); expect(wrong(e => { delete e.mock.one; })).toContain('mock.one: must be true'); expect(wrong(e => { e.look!.pictures[0]!.scene = 'moon' as never; })).toContain('there is no drawing'); });
  it('finds a place on a map, a time or a date that is given away, or is another one', () => {
    const three = (change: (e: Exam) => void) => { const e = structuredClone(read('gese-3')); change(e); return [...checkExam(e), ...checkContent(e)].join('\n'); }, set = (e: Exam, id: string) => e.show!.sets.find(s => s.id === `three-show-${id}`)!, tell = (e: Exam, id: string, name: string, text: string) => { set(e, id).spots.find(s => s.name === name)!.tell = text; };
    expect(three(() => {})).toBe(''); expect(three(e => { tell(e, 'town', 'A', 'a building opposite the station'); })).toContain('“opposite” is told of A too'); expect(three(e => { tell(e, 'town', 'D', 'a building behind the church'); tell(e, 'town', 'B', 'a building behind the station'); })).toContain('“behind” is told of D too'); // although another one says it too
    expect(three(e => { set(e, 'day').asks[0]!.answer = 'G'; })).toContain('says another time than G has'); expect(three(e => { set(e, 'quarters').asks[1]!.answer = '3:15'; })).toContain('names “2:45”, which is wrong'); expect(three(e => { set(e, 'month').asks[0]!.answer = '1st'; })).toContain('does not say “first”');
    expect(three(e => { set(e, 'dates').asks[0]!.ask.text = 'Point to the third of May.'; })).toContain('names “3 May”, which is wrong');
  });
  it('says times and dates as people say them', () => { expect(['3:00', '12:15', '6:30', '12:45', '7:45', '21st', '12 October', '13', 'Monday'].map(saidFor)).toEqual(["three o'clock", 'quarter past twelve', 'half past six', 'quarter to one', 'quarter to eight', 'twenty-first', 'twelfth of October', 'thirteen', null]); expect([2, 3, 5, 8, 9, 11, 20, 23, 30, 31].map(nth)).toEqual(['second', 'third', 'fifth', 'eighth', 'ninth', 'eleventh', 'twentieth', 'twenty-third', 'thirtieth', 'thirty-first']); });
  it('knows numbers as words', () => { expect([1, 12, 20, 28, 50].map(spelt)).toEqual(['one', 'twelve', 'twenty', 'twenty-eight', 'fifty']); });
});
