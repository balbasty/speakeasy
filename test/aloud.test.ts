import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check-content.ts';
import { only } from '../scripts/skills.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { answer, aloud as said, begin, heard, kindOf, linesIn, mostSecs, opening, planOf, planOne, sounds, speaking, spoken, tick, turnLeft, type Mock, type Plan } from '../src/app/lib/mock.ts';
import { inLetters, inList, inMinutes, lengthOf, mockName, mockTime, shortOf, wholeOf } from '../src/app/lib/phases.ts';
import { linesInScript, reached, scriptOf } from '../src/app/lib/script.ts';
import { ABOUT } from '../src/app/screens/abouts.tsx';
import { asMinutes, linesOf, phasesOf, type Exam, type Phase, type ReadOut } from '../src/app/lib/types.ts';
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
  it('is a look at the text, the reading, what the text is about, and three questions that are never left out', () => {
    expect(s.moves.map(m => [m.lines.map(l => l.id), m.then, m.secs ?? null, !!m.reads, m.most ?? null, m.must ?? null])).toEqual([
      [['aloud-look'], 'wait', 20, false, null, null], [['aloud-begin'], 'answer', null, true, 150, null], [['aloud-thanks', 'aloud-main'], 'answer', null, false, null, 20], [['aloud-1-1'], 'answer', null, false, null, 20], [['aloud-1-2'], 'answer', null, false, null, 20], [['aloud-1-3'], 'answer', null, false, null, 20]]);
    expect([s.ids, s.passage!.id, reached(s, [])]).toEqual([['aloud-1'], 'aloud-1', ['aloud-1']]);
  });
  it('takes the chosen text, and otherwise the one that was used least', () => { expect(scriptOf(e, 'aloud', none, first, 'aloud-3')!.ids).toEqual(['aloud-3']); expect(scriptOf(e, 'aloud', id => (id === 'aloud-2' ? 0 : 1), first)!.ids).toEqual(['aloud-2']); });
  it('gets the example ready, although the examiner never says it', () => {
    expect(linesInScript(s).map(l => l.id)).toContain('aloud-1-text'); expect(linesIn(planOne(e, s))).toContain('aloud-1-text'); expect(linesOf(e).filter(l => l.id === 'aloud-1-text')).toHaveLength(1);
    expect(course(planOne(e, s), 30).seen.flat()).not.toContain('aloud-1-text');
  });
  it('waits longer for a pause while somebody reads, and stops somebody who has forgotten to tap', () => {
    let m = begin(planOne(e, s), 0, first); m = heard(sounds(m, 0, 0), 0, first); expect([m.step, turnLeft(m, 0)]).toEqual(['wait', 20_000]);
    for (let t = 0; t <= 20_000; t += 500) m = tick(m, t, first);
    expect(ids(m)).toEqual(['aloud-begin']); expect(kindOf(m)).toBe('talk'); m = speaking(opening(heard(m, 20_000, first), 20_000), 20_000); expect(turnLeft(m, 21_000)).toBe(149_000);
    m = spoken(m, said(m, 80_000), 80_000, first); expect(ids(m)).toEqual(['aloud-thanks', 'aloud-main']); expect(kindOf(m)).toBe('answer');
  });
  it('asks what the text is about and all three questions, however slowly somebody reads and answers', () => { for (const secs of [1, 20, 60, 170, 400]) expect(course(planOne(e, s), secs, 8).seen.map(x => x.at(-1)), `${secs} s`).toEqual(['aloud-look', 'aloud-begin', 'aloud-main', 'aloud-1-1', 'aloud-1-2', 'aloud-1-3']); });
  it('says what to do', () => {
    expect([waitOf(s).says, turnOf(s, s.moves[1]), turnOf(s, s.moves[2])]).toEqual(['Look at the text', 'Your turn: read the text aloud', 'Your turn: answer']); expect(waitOf(s, true).says).toBe('Read what was said');
    expect(shortOf(e, 'aloud')).toBe('You look at a short text and read it aloud. Then you say what it is about, and answer three more questions.'); expect(KINDS.aloud.of(e).map(x => x.title)).toEqual(['Fake passage 1', 'Fake passage 2', 'Fake passage 3']); expect(aboutNames(e, ['aloud-2'])).toEqual(['Fake passage 2']);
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

describe('LanguageCert General, speaking', () => {
  const real = JSON.parse(readFileSync(new URL('../content/languagecert-general.json', import.meta.url), 'utf8')) as Exam;
  const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  it.each([4, 12, 30, 200])('does the whole exam in its order, asks every question, and says nothing twice but the subject of the talk: turns of %i seconds', secs => {
    for (let seed = 1; seed <= 12; seed++) {
      const plan = planOf(real, none, chance(seed)), { seen, m } = course(plan, secs, 6), said = seen.flat(), of = (p: Phase) => plan.parts.find(x => x.phase === p)!.script!, twice = said.filter((x, i) => said.indexOf(x) !== i);
      expect(plan.parts.flatMap(p => p.phase ?? [])).toEqual(['personal', 'roleplay', 'aloud', 'talk']); expect(m.runs.every(r => r.finished)).toBe(true); expect(twice).toEqual([`${of('talk').ids[0]}-prompt`]);
      expect(said.filter(x => /^(role|aloud|speech)-/.test(x))).toEqual(['roleplay', 'aloud', 'talk'].flatMap(p => of(p as Phase).moves.flatMap(x => x.lines.map(l => l.id))).filter(x => /^(role|aloud|speech)-/.test(x))); // nothing is left out, at the end of a part either
      const spoken = said.filter(x => /^ask-\w+-\d-ask$/.test(x)); expect(new Set(spoken.map(x => x.split('-')[1])).size).toBe(spoken.length); expect(spoken.length).toBeLessThanOrEqual(5); if (secs <= 12) expect(spoken).toHaveLength(5);
      if (secs <= 30) expect(m.runs.reduce((s, r) => s + r.used, 0) / 60_000).toBeLessThan(real.mock.minutes + 1);
    }
  });
  it('never has two parts about the same thing, whatever was practised before', () => {
    const areaOf = (id: string) => real.personal!.areas.find(a => a.questions.some(q => q.id === id))?.id ?? id, met = new Set<string>();
    for (let seed = 1; seed <= 1500; seed++) {
      const random = chance(seed), done = new Map<string, number>(), ids = planOf(real, id => { if (!done.has(id)) done.set(id, seed % 3 ? Math.floor(random() * 40) : 0); return done.get(id)!; }, chance(seed + 7000)).parts.flatMap(p => p.script!.ids), all = new Set([...ids, ...ids.map(areaOf)]); expect(ids).toHaveLength(9);
      for (const g of real.apart!) { const both = g.filter(x => all.has(x)); expect(both.length, both.join(' and ')).toBeLessThanOrEqual(1); for (const x of both) met.add(x); }
    }
    for (const x of only(real, ['speaking'], 142).apart!.flat()) expect(met.has(x), `${x} still comes`).toBe(true);
    const apart = { ...real }; delete apart.apart; let clash = 0; for (let seed = 1; seed <= 300; seed++) { const ids = planOf(apart, none, chance(seed)).parts.flatMap(p => p.script!.ids), all = new Set([...ids, ...ids.map(areaOf)]); if (real.apart!.some(g => g.filter(x => all.has(x)).length > 1)) clash++; } expect(clash).toBeGreaterThan(30); // without the list they do meet
  });
  it('says the same times on its page as in its content', () => {
    const { parts, not = [] } = ABOUT['languagecert-general']!, times = real.mock.parts.map(p => asMinutes(p.minutes)); expect(parts.aloud!.text).toContain(`${real.aloud!.prepare} seconds`); expect(parts.talk!.text).toContain(`up to ${inMinutes(real.talk!.most!)}`); expect(parts.personal!.text).toContain(`up to ${inLetters(real.personal!.subjects)} questions`); expect(not.join(' ')).toContain(`${times.slice(0, -1).join(', ')} and ${times.at(-1)} minutes`);
    expect(KINDS.personal.steps(real)[1]).toContain('up to five questions'); expect(KINDS.personal.steps(scripted())[1]).toContain('up to two questions'.replace('two', inLetters(scripted().personal!.subjects))); expect([mockTime(real), mockTime(scripted())]).toEqual(['12 to 15', `about ${scripted().mock.minutes}`]);
  });
  it('comes to every subject, situation, text and topic', () => {
    const seen = new Set<string>(), used = (id: string) => (seen.has(id) ? 1 : 0); for (let i = 0; i < 30; i++) for (const p of planOf(real, used, chance(i + 1)).parts) for (const id of p.script!.ids) seen.add(id);
    for (const x of [...real.roleplay!.plays, ...real.aloud!.passages, ...real.talk!.topics]) expect(seen.has(x.id), x.id).toBe(true); for (const a of real.personal!.areas!) expect(a.questions.some(q => seen.has(q.id)), a.id).toBe(true);
  });
  const all = (change: (x: Exam) => void) => { const x = structuredClone(real); change(x); const errors = checkExam(x); return (errors.length ? errors : checkContent(x)).join('\n'); }; // in the order of validate.ts
  it('passes its checks', () => { expect(all(() => {})).toBe(''); });
  /** As before it had a writing, whether the content has one now or not. */
  const less = (x: Exam) => { delete x.sources; delete x.writing; x.paper!.minutes = 50; x.paper!.parts.splice(4); x.apart = x.apart!.filter(g => !g.some(id => /^(answer|free)-/.test(id))); x.partly = { here: 'speaking, listening and reading', missing: ['writing'], minutes: 142 }; return x; };
  it('passes them without a writing too', () => { expect(all(less)).toBe(''); });
  it.each<[string, (x: Exam) => void, string]>([
    ['says no longer that something is missing', x => { delete less(x).partly; }, 'partly'], ['other minutes for the whole exam', x => { less(x).partly!.minutes = 13; }, 'partly.minutes'], ['another skill than the one it has', x => { less(x).partly!.here = 'listening'; }, 'partly.here'], ['speaking as a skill that is missing', x => { less(x).partly!.missing = ['speaking']; }, 'partly.missing'],
    ['other minutes for the parts, with the same sum', x => { x.mock.parts[2]!.minutes = 1; x.mock.parts[3]!.minutes = 6.5; }, 'mock.parts[2].minutes'], ['a part that is announced as another', x => { x.mock.parts[2]!.opening = ['to-talk']; }, 'must be “to-aloud”'],
    ['a talk that is shorter than the examiner says', x => { x.talk!.most = 90; }, 'one and a half minutes'], ['a longer look than the examiner says', x => { x.aloud!.prepare = 30; }, '30 seconds'], ['a question about beliefs', x => { x.aloud!.passages[0]!.asks[2]!.ask.text = 'Which religion do you belong to?'; }, 'too personal'], ['a question about money', x => { x.personal!.areas[0]!.questions[0]!.ask.text = 'How much money do you earn each month?'; }, 'too personal'],
    ['no example of what the text is about', x => { delete (x.aloud!.passages[3] as Partial<ReadOut>).main; }, 'aloud.passages[3]'], ['a short one', x => { x.aloud!.passages[3]!.main = 'It is about names.'; }, 'main, in words'], ['no question about the whole text', x => { delete (x.aloud as Partial<NonNullable<Exam['aloud']>>).main; }, 'main'],
    ['a list of what is alike with something that is not there', x => { x.apart!.push(['aloud-bakery', 'speech-nowhere']); }, 'there is no “speech-nowhere”'], ['two of the same part in it', x => { x.apart!.push(['aloud-bakery', 'aloud-cafe']); }, 'two of the same part'], ['no such list', x => { delete x.apart; }, 'apart'],
    ['role plays that may lose their end', x => { delete x.roleplay!.whole; }, 'roleplay.whole'], ['no time to look at the text', x => { x.aloud!.prepare = 0; }, 'aloud.prepare'], ['a text with two questions', x => { x.aloud!.passages[0]!.asks.pop(); }, 'aloud.passages[0].asks'],
    ['a text too few', x => { x.aloud!.passages.pop(); x.apart!.splice(1); }, 'aloud.passages'], ['no texts', x => { x.aloud!.passages = []; }, 'aloud.passages'], ['a text that is too long', x => { x.aloud!.passages[0]!.text.text += ' And so it goes on, day after day, and week after week.'; }, 'in words'], ['a text that is too short', x => { x.aloud!.passages[0]!.text.text = 'It is short.'; }, 'in words'],
    ['a number that can be read in two ways', x => { x.aloud!.passages[0]!.text.text = x.aloud!.passages[0]!.text.text.replace(/\w+/, '350'); }, 'number in figures'], ['a question about a text that is not one', x => { x.aloud!.passages[1]!.asks[0]!.ask.text = 'Tell me more.'; }, 'is not a question'], ['no example answer', x => { x.aloud!.passages[1]!.asks[0]!.model = 'Yes.'; }, 'model'],
    ['a talk without its time', x => { delete x.talk!.most; }, 'talk.most'], ['a time that has no name', x => { x.talk!.most = 100; }, 'talk.most'], ['a talk with two questions', x => { x.talk!.topics[2]!.asks!.pop(); }, 'talk.topics[2].asks'], ['a talk too few', x => { x.talk!.topics.pop(); x.apart!.splice(1); }, 'talk'], ['a short example talk', x => { x.talk!.topics[0]!.model.text = 'It is short.'; }, 'model'],
    ['the same id twice', x => { x.aloud!.passages[1]!.id = x.aloud!.passages[0]!.id; }, 'aloud.passages[1].id'], ['another order', x => { x.mock.parts.reverse(); }, 'must be in this order'], ['other minutes', x => { x.mock.parts[0]!.minutes = 2; }, 'must be the parts together'], ['no reading at all', x => { delete x.aloud; }, 'aloud'],
  ])('stops at %s', (_, change, says) => { expect(all(change)).toContain(says); });
  it('lets no other exam have what is only for this one', () => { const x = scripted(); expect(checkExam(x)).toEqual([]); x.partly = less(structuredClone(real)).partly!; expect(checkExam(x).join()).toContain('partly'); });
});
