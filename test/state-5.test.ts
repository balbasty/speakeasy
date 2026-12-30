import { describe, expect, it } from 'vitest';
import * as old from './fixture/state-5.ts';
import * as now from '../src/app/lib/state.ts';
import { doneIn, nextStep, uses } from '../src/app/lib/next.ts';
import { inUse } from '../src/app/lib/exams.ts';
import { phasesOf } from '../src/app/lib/types.ts';
import { carded, complete, duo, general, hearing, penned, scholar, scripted, single, writer } from './fixture/content.ts';

/** A device with the version of commit e8e1a0c, which has never heard of the exams by LanguageCert and IELTS, and one with this version. */
const T = Date.UTC(2026, 11, 20);
type Practice = now.Practice;
const practice = (id: string, at: number, phase: string, more: Partial<Practice> = {}): Practice => ({ id, at, phase, about: [], secs: 60, turns: 3, ticked: [], missed: [], markedAt: 0, ...more });
const text = (s: unknown) => JSON.stringify(s), read = (s: unknown) => JSON.parse(text(s)) as unknown;
/** Written by the older version, with everything it can hold. */
function written(): old.State {
  let s = old.newState(T);
  s = old.addPractice(s, 'gese-7', practice('a', T + 1, 'topic')); s = old.addPractice(s, 'gese-7', practice('b', T + 2, 'interactive', { about: ['dog'] })); s = old.addPractice(s, 'gese-5', practice('c', T + 3, 'conversation', { about: ['festivals', 'festivals-1'] }));
  s = old.mark(s, 'gese-7', 'a', [old.keyOf('topic', 'one')], [old.keyOf('topic', 'two')]); s = old.changeTopic(s, 'gese-7', 'Bees', ['wax', 'honey']); s = old.changeDate(s, 'gese-5', '2027-02-03'); s = old.chooseExam(s, 'gese-5');
  s = old.addResult(s, 'hear/th-s-1', true, T + 4); s = old.addPractised(s, 'hear/th-s-2', T + 5); return old.changeSettings(s, { theme: 'dark', text: 'large' });
}
describe.each([['languagecert-b1', scripted()], ['ielts-life-b1', duo()], ['languagecert-general', general()], ['languagecert-general', hearing()], ['languagecert-general', writer()], ['languagecert-academic', scholar()], ['ielts-ukvi', carded()], ['ielts-ukvi', penned()], ['ielts-ukvi', single()], ['ielts-ukvi', complete()]])('with %s', (NEW, exam) => {
  /** What this version adds for the new exam, with every one of its parts. */
  function added(from: now.State): now.State {
    let s = now.chooseExam(from, NEW);
    phasesOf(exam).forEach((phase, i) => { const about = [`${phase}-1`, `${phase}-2`]; s = now.addPractice(s, NEW, practice(`n-${phase}`, T + 100 + i, phase, { about })); s = now.mark(s, NEW, `n-${phase}`, [now.keyOf(phase, 'did')], [now.keyOf(phase, 'did not')]); });
    return now.changeDate(s, NEW, '2027-03-01');
  }

  describe('progress from the version before it', () => {
    it('loads unchanged, to the letter', () => { const was = written(); expect(now.VERSION).toBe(old.VERSION); expect(text(now.parseState(read(was)))).toBe(text(old.parseState(read(was)))); expect(now.parseState(read(was))).toEqual(was); expect(inUse(now.parseState(read(was)))).toBe('gese-5'); });
    it('is still all there after the new exam is chosen and practised', () => { const was = now.parseState(read(written())), s = added(was); for (const e of ['gese-5', 'gese-7']) expect(s.exams[e]).toEqual(was.exams[e]); expect([s.general, s.settings, s.v]).toEqual([was.general, was.settings, 5]); });
  });

  describe('an older version that syncs with this one', () => {
    const base = written(), is = added(now.parseState(read(base)));
    it('reads the new exam and its parts, and writes them back unchanged', () => { expect(text(old.parseState(read(is)))).toBe(text(now.parseState(read(is)))); expect(old.parseState(read(is)).exams[NEW]).toEqual(is.exams[NEW]); expect(old.fits(is)).toBe(true); });
    it('keeps all of it while it goes on with its own exams, in either order', () => {
      let mine = old.addPractice(base, 'gese-7', practice('d', T + 500, 'topic')); mine = old.changeTopic(mine, 'gese-5', 'Boats', ['oars']);
      for (const joined of [old.mergeStates(mine, old.parseState(read(is))), old.mergeStates(old.parseState(read(is)), mine)]) {
        let s = old.parseState(read(joined)); expect(s.exams[NEW]).toEqual(is.exams[NEW]); expect(s.exam).toBe(NEW);
        s = old.changeSettings(old.addPractice(s, 'gese-5', practice('e', T + 600, 'conversation')), { text: 'larger' }); s = old.sound(s); s = old.changeDate(s, 'gese-7', '2027-05-05');
        // Back on the device that has the exam
        const back = now.mergeStates(is, now.parseState(read(s))); expect(back.exams[NEW]).toEqual(is.exams[NEW]); expect(back.exams['gese-7']!.practices.map(p => p.id)).toEqual(['a', 'b', 'd']); expect(back.exams['gese-5']!.practices.map(p => p.id)).toEqual(['c', 'e']); expect(doneIn(back, NEW, exam).map(p => p.phase)).toEqual(phasesOf(exam)); expect(uses(back, exam, 'personal-2')).toBe(1); expect(nextStep(back, exam)).toBe('personal');
      }
    });
    it('can choose another exam, put a copy back, or delete everything, as for the exams that it knows', () => {
      const s = old.chooseExam(old.parseState(read(is)), 'gese-7'); expect(s.exams[NEW]).toEqual(is.exams[NEW]); expect(now.mergeStates(is, now.parseState(read(s))).exam).toBe('gese-7');
      for (const f of [old.combineWith, old.replaceWith]) expect(now.parseState(read(f(written(), old.parseState(read(is))))).exams[NEW]!.practices).toEqual(is.exams[NEW]!.practices);
      const gone = old.erase(old.parseState(read(is))); expect(now.mergeStates(is, now.parseState(read(gone))).exams[NEW]?.practices ?? []).toEqual([]);
    });
    it('gives the same answer as this version, whichever of them joins two devices', () => { const a = read(written()), b = read(is); expect(text(old.mergeStates(old.parseState(a), old.parseState(b)))).toBe(text(now.mergeStates(now.parseState(a), now.parseState(b)))); });
  });
  it('never holds a note, an answer or a score of the new parts', () => { expect(text(added(now.newState(T))).replace(/"(?:n-)?(?:notes|words)(?:-\d)?"(?!:)|"(?:notes|words):/g, '"')).not.toMatch(/score|words|notes|answer/); });
});
