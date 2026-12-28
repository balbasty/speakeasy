import { describe, expect, it } from 'vitest';
import { answer, aloud as said, begin, heard, kindOf, linesIn, mostSecs, opening, planOf, planOne, sounds, speaking, spoken, tick, turnLeft, type Mock, type Plan } from '../src/app/lib/mock.ts';
import { inList, inMinutes, lengthOf, mockName, shortOf, wholeOf } from '../src/app/lib/phases.ts';
import { linesInScript, reached, scriptOf } from '../src/app/lib/script.ts';
import { linesOf, phasesOf } from '../src/app/lib/types.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { KINDS, turnOf, waitOf } from '../src/app/screens/Kinds.tsx';
import { readingIn } from '../src/app/screens/ReadBack.tsx';
import type { Turn } from '../src/app/screens/Talk.tsx';
import { fixture, general, scripted, skilled } from './fixture/content.ts';

const none = () => 0, first = () => 0, e = general(), ids = (m: Mock) => m.says.lines.map(l => l.id);
/** Plays a plan with a learner who always speaks for `secs`, or as long as `most` allows. The examiner's words take `line` seconds each. */
function course(plan: Plan, secs: number, line = 5) {
  let t = 1_000_000, m = begin(plan, t, first); const seen: string[][] = [];
  const wait = (s: number) => { for (const till = t + s * 1000; t < till;) { t = Math.min(till, t + 250); m = tick(m, t, first); } };
  for (let n = 0; m.step !== 'over' && n < 300; n++) {
    if (m.step === 'examiner') { seen.push(ids(m)); const { says } = m; says.lines.forEach((_, i) => { m = sounds(m, i, t); wait(line); }); if (m.says === says) m = heard(m, t, first); }
    else if (m.step === 'wait') wait(1);
    else if (m.step === 'ready') { m = speaking(opening(m, t), t); wait(Math.min(secs, mostSecs(m, t))); m = spoken(m, said(m, t), t, first); }
    else m = answer(m, 'next', t, first);
  }
  return { seen, m };
}

describe('reading aloud', () => {
  const s = scriptOf(e, 'aloud', none, first, 'aloud-1')!;
  it('is a look at the text, the reading, and three questions that are never left out', () => {
    expect(s.moves.map(m => [m.lines.map(l => l.id), m.then, m.secs ?? null, !!m.reads, m.most ?? null, m.must ?? null])).toEqual([
      [['aloud-look'], 'wait', 20, false, null, null], [['aloud-begin'], 'answer', null, true, null, null], [['aloud-thanks', 'aloud-1-1'], 'answer', null, false, null, 20], [['aloud-1-2'], 'answer', null, false, null, 20], [['aloud-1-3'], 'answer', null, false, null, 20]]);
    expect([s.ids, s.passage!.id, reached(s, [])]).toEqual([['aloud-1'], 'aloud-1', ['aloud-1']]);
  });
  it('takes the chosen text, and otherwise the one that was used least', () => { expect(scriptOf(e, 'aloud', none, first, 'aloud-3')!.ids).toEqual(['aloud-3']); expect(scriptOf(e, 'aloud', id => (id === 'aloud-2' ? 0 : 1), first)!.ids).toEqual(['aloud-2']); });
  it('gets the example ready, although the examiner never says it', () => {
    expect(linesInScript(s).map(l => l.id)).toContain('aloud-1-text'); expect(linesIn(planOne(e, s))).toContain('aloud-1-text'); expect(linesOf(e).filter(l => l.id === 'aloud-1-text')).toHaveLength(1);
    expect(course(planOne(e, s), 30).seen.flat()).not.toContain('aloud-1-text');
  });
  it('waits longer for a pause while somebody reads, and the reading has no limit of its own', () => {
    let m = begin(planOne(e, s), 0, first); m = heard(sounds(m, 0, 0), 0, first); expect([m.step, turnLeft(m, 0)]).toEqual(['wait', 20_000]);
    for (let t = 0; t <= 20_000; t += 500) m = tick(m, t, first);
    expect(ids(m)).toEqual(['aloud-begin']); expect(kindOf(m)).toBe('talk'); m = speaking(opening(heard(m, 20_000, first), 20_000), 20_000); expect(turnLeft(m, 21_000)).toBe(null);
    m = spoken(m, said(m, 80_000), 80_000, first); expect(ids(m)).toEqual(['aloud-thanks', 'aloud-1-1']); expect(kindOf(m)).toBe('answer');
  });
  it('asks all three questions, however slowly somebody reads and answers', () => { for (const secs of [1, 20, 60, 170, 400]) expect(course(planOne(e, s), secs, 8).seen.map(x => x.at(-1)), `${secs} s`).toEqual(['aloud-look', 'aloud-begin', 'aloud-1-1', 'aloud-1-2', 'aloud-1-3']); });
  it('says what to do', () => {
    expect([waitOf(s).says, turnOf(s, s.moves[1]), turnOf(s, s.moves[2])]).toEqual(['Look at the text', 'Your turn: read the text aloud', 'Your turn: answer']); expect(waitOf(s, true).says).toBe('Read what was said');
    expect(shortOf(e, 'aloud')).toBe('You look at a short text and read it aloud. Then you answer three questions about its subject.'); expect(KINDS.aloud.of(e).map(x => x.title)).toEqual(['Fake passage 1', 'Fake passage 2', 'Fake passage 3']); expect(aboutNames(e, ['aloud-2'])).toEqual(['Fake passage 2']);
  });
  it('finds what was recorded while reading, and nothing else', () => {
    const you = (n: string): Turn => ({ who: 'you', secs: 3, take: { blob: n as never, secs: 3 } as never }), ex = (id: string): Turn => ({ who: 'examiner', line: { id, text: id } });
    expect(readingIn('aloud-begin', [ex('aloud-look'), ex('aloud-begin'), you('a'), you('b'), ex('aloud-thanks'), ex('aloud-1-1'), you('c')])).toEqual(['a', 'b']);
    expect(readingIn('aloud-begin', [ex('aloud-look'), ex('aloud-begin'), { who: 'you', secs: 3, take: null }, ex('aloud-thanks'), you('c')])).toEqual([]); expect(readingIn('aloud-begin', [ex('aloud-look')])).toEqual([]); expect(readingIn('aloud-begin', [you('a')])).toEqual([]);
    expect(readingIn('aloud-begin', [ex('aloud-begin'), ex('aloud-begin'), you('a')])).toEqual(['a']); // asked to hear it again
  });
});

describe('a talk whose time comes from the content', () => {
  const s = scriptOf(e, 'talk', none, first, 'about-1')!, old = scriptOf(scripted(), 'talk', none, first)!;
  it('lasts two minutes, and the subject is said again before the time for notes', () => {
    expect(s.moves[0]!.lines.map(l => l.id)).toEqual(['about-1-prompt', 'talk-notes', 'about-1-prompt']); expect(s.moves[1]).toMatchObject({ lines: [{ id: 'talk-begin' }], most: 120 }); expect(s.moves.slice(2).map(m => m.must)).toEqual([15, 15, 15]);
    expect(old.moves[1]!.most).toBe(90); expect(old.moves[0]!.lines).toHaveLength(2);
  });
  it('is described with its own time', () => {
    expect(shortOf(e, 'talk')).toMatch(/up to two minutes\.$/); expect(shortOf(scripted(), 'talk')).toBe('You get a subject, make notes for 30 seconds, and talk for up to one and a half minutes.'); expect([60, 90, 120, 150].map(inMinutes)).toEqual(['one minute', 'one and a half minutes', 'two minutes', 'two and a half minutes']);
    expect(KINDS.talk.steps(e).join(' ')).not.toMatch(/half|just heard/); expect(KINDS.talk.steps(scripted())[2]).toBe('Talk for up to one and a half minutes. Then the examiner stops you.');
  });
  it('keeps all of its questions after a talk that takes all the time', () => { expect(course(planOne(e, s), 200, 8).seen.slice(2).map(x => x.at(-1))).toEqual(['about-1-1', 'about-1-2', 'about-1-3']); });
});

describe('an exam of which the app has only the speaking', () => {
  it('says so in every name', () => {
    expect([mockName(e), wholeOf(e)]).toEqual(['Mock exam: speaking', 'All of the speaking']); expect(lengthOf(e)).toBe('The speaking takes 12 minutes. The whole exam, with listening, reading and writing, takes 142 minutes.');
    expect([mockName(fixture()), mockName(skilled()), mockName(skilled(), true), wholeOf(fixture()), wholeOf(skilled()), lengthOf(fixture())]).toEqual(['Full mock exam', 'Full mock exam: speaking and listening', 'Full mock exam: reading and writing', 'The whole exam', 'All of the speaking and listening', `It takes ${fixture().mock.minutes} minutes.`]);
    expect([['a'], ['a', 'b'], ['a', 'b', 'c']].map(inList)).toEqual(['a', 'a and b', 'a, b and c']);
  });
  it('goes through its four parts, with five questions about the learner', () => { const { seen, m } = course(planOf(e, none, first), 12, 3); expect(phasesOf(e)).toEqual(['personal', 'roleplay', 'aloud', 'talk']); expect(m.runs.every(r => r.finished)).toBe(true); expect(seen.flat().filter(x => /^ask-\d-\d-ask$/.test(x))).toHaveLength(5); expect(KINDS.personal.any(e)).toBe('Five subjects, chosen for me'); expect(KINDS.personal.any(scripted())).toBe('Four subjects, chosen for me'); });
  it('never leaves out the last words of a role play, where the content asks for that', () => {
    const last = (x: typeof e) => { const s = scriptOf(x, 'roleplay', none, first)!; return course(planOne(x, s), 55, 10).seen.map(l => l.at(-1)); };
    expect(last(e).filter(x => x!.endsWith('-reply'))).toHaveLength(2); expect(last(scripted()).filter(x => x!.endsWith('-reply'))).toHaveLength(1);
  });
});
