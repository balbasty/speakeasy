import { describe, expect, it } from 'vitest';
import { unready } from '../scripts/audio-lines.ts';
import { ALONE, alone } from '../scripts/alone.ts';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { checkHeard } from '../scripts/check-heard.ts';
import { checkReading } from '../scripts/check-reading.ts';
import { checkWriting } from '../scripts/check-writing.ts';
import { COMING, only, skillsFrom, skillsIn } from '../scripts/skills.ts';
import { legsOf, lengthOf, lostIn, peopleIn, shortOf } from '../src/app/lib/phases.ts';
import type { Figure } from '../src/app/lib/figures.ts';
import { sparesOf, type Exam, type Questions, type Spare } from '../src/app/lib/types.ts';
import { scholar, writer } from './fixture/content.ts';

const e = scholar(), g = writer(), A = 'languagecert-academic';
/** Everything that the checks say about the three marked skills after a change. */
const said = (change: (x: Exam) => void, from = e) => {
  const x = structuredClone(from); change(x); const errors = checkExam(x); if (errors.length) return errors.join('\n');
  for (const check of [checkHeard, checkReading, checkWriting]) check(x, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least} to ${most}`); }); return errors.join('\n');
};
const of = <T extends Questions['type']>(q: Questions, type: T) => { if (q.type !== type) throw new Error(q.type); return q as Extract<Questions, { type: T }>; };
const debate = (x: Exam) => x.debate!.items[0]!.recording, notes = (x: Exam) => of(x.notes!.items[0]!.questions, 'gaps').groups[0]!, lost = (x: Exam) => of(x.missing!.papers[0]!.questions[0]!, 'insert'), long = (x: Exam) => of(x.reading!.papers[0]!.questions[0]!, 'choose').items[0]!, report = (x: Exam) => x.sources!.tasks[0]!, essay = (x: Exam) => x.writing!.tasks[0]!;

describe('the checks of LanguageCert Academic', () => {
  it('pass the made-up exam', () => { expect(said(() => {})).toBe(''); });
  it.each<[string, (x: Exam) => void, string]>([
    ['two speakers', x => { x.debate!.items[0] = { ...x.debate!.items[0]!, recording: structuredClone(g.debate!.items[0]!.recording) }; }, 'speakers: has 2, but needs 3'],
    ['three without a name', x => { delete debate(x).speakers[0]!.as; }, 'must be somebody with “as”'], ['a presenter twice', x => { debate(x).speakers[1]!.as = 'presenter'; }, 'must be somebody with “as”'],
    ['two women as the guests', x => { debate(x).speakers[2]!.sex = 'f'; }, 'must be somebody with “as”'], ['somebody who says nothing', x => { debate(x).turns.forEach((t, i) => { t.by = i % 2; }); }, 'has a speaker who says nothing'],
    ['a short discussion', x => { for (const t of debate(x).turns) t.text = t.text.replaceAll(' So we go on, bit by bit.', ''); }, 'but needs 640 to 750'],
    ['notes with no free line', x => { const y = notes(x); y.text = y.text!.split('\n').filter(l => l.includes('[')).join('\n'); }, 'needs at least one line without a gap'], ['no text for the notes', x => { delete notes(x).text; }, '“text” is missing'],
    ['a line that is not its question', x => { notes(x).text = notes(x).text!.replace('Fake fact 1 names', 'Fake fact 1 has'); }, 'must have the sentences of the questions'], ['a gap that is missing', x => { const y = notes(x); y.text = y.text!.split('\n').filter(l => !l.includes('fact 7')).join('\n'); }, 'must have the sentences of the questions'],
    ['a line that is no sentence', x => { notes(x).text = notes(x).text!.replace('has no gap.', 'has no gap'); }, 'is not a whole sentence'], ['an answer in a free line', x => { const y = notes(x); y.text = y.text!.replace('has no gap', `has ${y.items[0]!.answer}`); }, 'in a line without a gap'],
    ['seven sentences', x => { lost(x).options.pop(); }, 'has 7, but needs 8'], ['one spare', x => { (lost(x).unused as Spare[]).pop(); }, 'unused: has 1, but needs 2'], ['a spare that is no list', x => { lost(x).unused = sparesOf(lost(x))[0]!; }, 'unused: must be a list'],
    ['a spare in no reason', x => { for (const i of lost(x).items) i.not = { E: 'Fake reason.' }; }, 'unused[1]: is in no “not”'], ['a spare that is right', x => { (lost(x).unused as Spare[])[0]!.letter = lost(x).items[0]!.answer; }, 'must use six of the sentences A to H once, and leave two'],
    ['three choices for the long text', x => { long(x).options.pop(); }, 'has 3, but needs 4'], ['a short long text', x => { const t = x.reading!.papers[0]!.texts[0]!; t.text = t.text!.replaceAll(' So we go on, bit by bit.', ''); }, 'but needs 650 to 750'],
    ['a report with no figure', x => { delete report(x).figures; }, '“figures” is missing'], ['one point to write about', x => { report(x).cover!.splice(1); }, 'cover: has 1, but needs 2 to 3'], ['a figure that is wrong', x => { (report(x).figures![0] as Extract<Figure, { type: 'line' }>).series[0]!.values.pop(); }, 'sources.tasks[0].figures[0]'],
    ['a number that the figure does not show', x => { report(x).model += ' It is 77.'; }, 'has 77, which the figures do not show'], ['no overview', x => { report(x).features![0]!.point = 'the whole of fake report a'; }, 'must be the overview'], ['an essay without “about”', x => { delete essay(x).about; }, '“about” is missing'], ['a figure in an essay', x => { essay(x).figures = report(x).figures; }, 'figures'],
    ['a talk without its figure', x => { delete x.talk!.topics[0]!.figures; }, '“figures” is missing'], ['half a minute for notes', x => { x.talk!.prepare = 30; }, 'talk.prepare: must be 60'], ['other minutes', x => { x.heard!.minutes = 35; }, 'must be 40'],
  ])('refuse %s', (_, change, what) => { expect(said(change)).toContain(what); });
  it('let a report use the numbers of its short text', () => { expect(said(x => { report(x).given!.text += ' It has 77 rooms.'; report(x).model = report(x).model.replace(/bit by bit\.$/, '77 rooms.'); })).toBe(''); });
  it('want the minute for notes to be said, and the numbers of a talk to be in its figure', () => {
    const y = structuredClone(e); y.talk!.notes.text = 'Take thirty seconds now.'; y.talk!.topics[0]!.model.text += ' It was 77.'; const all = checkContent(y).join('\n'); expect(all).toContain('does not say how long the learner can prepare: 60 seconds'); expect(all).toMatch(/about-1 model: has [\d, ]*77, which the figures/);
    for (const t of ['You have one minute.', 'Take sixty seconds now.']) { y.talk!.notes.text = t; expect(checkContent(y).join('\n')).not.toContain('can prepare'); }
  });
});

describe('the questions of LanguageCert Academic', () => {
  const found = (change: (x: Exam) => void) => { const x = structuredClone(e); change(x); return checkContent(x).filter(p => p.includes('too personal')).join(); }, rent = 'Should the government lower the rent?';
  it('may be about society after a figure or a text', () => { expect(found(x => { x.talk!.topics[0]!.asks![0]!.text = rent; x.aloud!.passages[0]!.asks[0]!.ask.text = rent; })).toBe(''); expect(found(x => { x.talk!.topics[0]!.asks![0]!.text = 'Are you ill?'; })).toContain('too personal'); });
  it('may not in the rest, nor in another exam', () => {
    for (const change of [x => { x.personal!.areas[0]!.questions[0]!.ask.text = rent; }, x => { x.roleplay!.plays[0]!.scene.text = rent; }, x => { x.talk!.topics[0]!.prompt.text = rent; }] as ((x: Exam) => void)[]) expect(found(change)).toContain('too personal');
    const x = structuredClone(g); x.talk!.topics[0]!.asks![0]!.text = rent; expect(checkContent(x).join()).toContain('too personal');
  });
});

describe('LanguageCert General', () => {
  it('still passes', () => { expect(said(() => {}, g)).toBe(''); });
  it.each<[string, (x: Exam) => void, string]>([
    ['three speakers', x => { x.debate!.items[0]!.recording = structuredClone(debate(e)); }, 'speakers: has 3, but needs 2'], ['notes with a text', x => { notes(x).text = 'Fake.'; }, '“text”'], ['eight sentences', x => { lost(x).options.push({ letter: 'H', text: 'Fake sentence.' }); }, 'has 8, but needs 7'],
    ['a list of spares', x => { lost(x).unused = [lost(x).unused as Spare]; }, 'unused: must be an object'], ['four choices for the long text', x => { long(x).options.push('Fake'); }, 'has 4, but needs 3'], ['a figure to write about', x => { report(x).figures = report(e).figures; }, 'figures'],
    ['about so many words', x => { essay(x).about = true; }, 'about'], ['two points to write about', x => { report(x).cover!.pop(); }, 'has 2, but needs 3'], ['a figure to talk about', x => { x.talk!.topics[0]!.figures = report(e).figures; }, 'figures'], ['a minute for notes', x => { x.talk!.prepare = 60; }, 'prepare'],
  ])('refuses %s', (_, change, what) => { expect(said(change, g)).toContain(what); });
});

describe('the exam in the app', () => {
  it('has four skills in 154 minutes', () => { expect(skillsIn(e)).toEqual(['speaking', 'listening', 'reading', 'writing']); expect(legsOf(e).map(l => [l.skill, l.minutes])).toEqual([['listening', 40], ['reading', 50], ['writing', 50], ['speaking', 14]]); expect(lengthOf(e)).toContain('154 minutes'); });
  it('is named only where it is there', () => { expect(COMING).toContain(A); expect(ALONE).toContain(A); expect(skillsFrom([g])).not.toHaveProperty(A); expect(skillsFrom([g, e], `languagecert-general:,${A}:speaking`)).toEqual({ [A]: ['speaking'] }); expect(checkExam(only(e, ['speaking', 'reading'], 154))).toEqual([]); });
  it('says what its content has', () => {
    expect([peopleIn(e), peopleIn(g)]).toEqual([3, 2]); expect([lostIn(e), lostIn(g)]).toEqual([{ of: 8, over: 2 }, { of: 7, over: 1 }]);
    expect(shortOf(e, 'debate')).toBe('You hear three people discussing something, and answer six questions.'); expect(shortOf(g, 'debate')).toContain('two people'); expect(shortOf(e, 'missing')).toContain('from eight'); expect(shortOf(g, 'missing')).toContain('from seven'); expect(shortOf(e, 'talk')).toContain('one minute'); expect(shortOf(e, 'sources')).toContain('figure'); expect(shortOf(g, 'sources')).not.toContain('figure');
  });
  it('has a voice for each of three people', () => {
    const r = debate(e), one = { ...e, finish: undefined, dialogues: undefined, notes: undefined, debate: { items: [e.debate!.items[0]!] } } as unknown as Exam, from = (...v: string[]) => unready(one, { speed: 1, loudness: -18, lines: {}, beeps: { beep: { hz: 880, secs: 0.5 } }, casts: { [r.id]: v } });
    expect(from('bf_a', 'bf_b', 'bm_c')).toEqual([]); expect(from('bf_a', 'bf_a', 'bm_c')).toEqual([`${r.id} has the same voice twice`]); expect(from('bf_a', 'bm_c')).toEqual([`${r.id} has 3 speakers and 2 voices in \`casts\``]);
  });
});

describe('a draft of only some parts', () => {
  const tried = (mine: object, check = checkReading) => alone(A, mine, check).errors;
  it('is checked for what it has', () => { const one = { missing: { papers: [e.missing!.papers[0]!] } }; expect(tried(one)).toEqual([]); expect(tried({ debate: { items: [e.debate!.items[0]!] } }, checkHeard)).toEqual([]); expect(tried({ sources: { tasks: [report(e)] } }, checkWriting)).toEqual([]); });
  it('is refused for what is wrong in it', () => { const y = structuredClone(e); (lost(y).unused as Spare[]).pop(); expect(tried({ missing: y.missing }).join()).toContain('unused: has 1, but needs 2'); const z = structuredClone(e); report(z).model = 'Too short.'; expect(tried({ sources: { tasks: [report(z)] } }, checkWriting).join()).toContain('report-a'); });
});
