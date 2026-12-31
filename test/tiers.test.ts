import { describe, expect, it } from 'vitest';
import * as old from './fixture/state-5.ts';
import * as now from '../src/app/lib/state.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { checkSections } from '../scripts/check-sections.ts';
import { checkContent } from '../scripts/check-content.ts';
import { checkWriting } from '../scripts/check-writing.ts';
import { only, skillsIn } from '../scripts/skills.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { answered, chosenFor, gapsOf, noWork, placeOf, practiceOn, scoreOf, sheetOf, type Answers } from '../src/app/lib/paper.ts';
import { lengthOf, mockOf, nameOf, shortOf } from '../src/app/lib/phases.ts';
import { TIERS, phasesOf, sittingsOf, type ReadingPaper, type Section } from '../src/app/lib/types.ts';
import { ABOUT } from '../src/app/screens/abouts.tsx';
import { FAKE, recorded, single } from './fixture/content.ts';
import { withTiers } from './fixture/tiers.ts';

// The reading and the writing of Skills for English at B2.
const e = withTiers(recorded()), itemsOf = (p: ReadingPaper) => p.questions.flatMap((q): { id: string; n: number; answer: string; proof?: string }[] => (q.type === 'gaps' ? gapsOf(q) : q.type === 'truths' ? [] : q.items));
const right = (p: ReadingPaper): Answers => Object.fromEntries(itemsOf(p).map(i => [i.id, i.answer]));

describe('the reading of Skills for English', () => {
  it('is three parts with questions 1 to 10, one mark each', () => { for (const p of TIERS) for (const x of e[p]!.papers) { expect(itemsOf(x).map(i => i.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); expect([scoreOf(x, right(x)), scoreOf(x, {}), answered(x, right(x))]).toEqual([[10, 10], [0, 10], 10]); } });
  it('has five texts with two questions each, and says in which text an answer stands', () => { const [p] = e.several!.papers; expect(p!.questions.map(q => 'from' in q && q.from)).toEqual(['1', '2', '3', '4', '5']); expect(itemsOf(p!).map(i => placeOf(p!, i.proof!))).toEqual(['1', '1', '2', '2', '3', '3', '4', '4', '5', '5'].map(n => `Text ${n}`)); });
  it('saves a count, an id and the time, which the version before keeps unchanged', () => {
    let s = now.newState(1); TIERS.forEach((p, i) => { const x = e[p]!.papers[0]!; s = now.addPractice(s, e.id, practiceOn(sheetOf(e, p, x.id)!, { ...noWork(), answers: right(x), used: { [p]: 60_000 } }, 1e12 + i)!); });
    const kept = s.exams[e.id]!.practices; expect(kept.map(p => [p.phase, p.about, p.score])).toEqual([['several', ['short-1'], [10, 10]], ['inform', ['guide-1'], [10, 10]], ['extended', ['long-1'], [10, 10]]]); expect(old.parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); expect(JSON.stringify(s)).not.toMatch(/garden|-q\d/);
    expect(aboutNames(e, kept.flatMap(p => p.about))).toEqual(['Fake short texts 1', 'Fake guide 1', 'Fake long piece 1']);
  });
  it('takes what was done least', () => { expect(chosenFor(e, id => (['short-1', 'guide-2'].includes(id) ? 1 : 0), () => 0)).toMatchObject({ several: 'short-2', inform: 'guide-1' }); });
});

describe('an exam with these parts', () => {
  it('has three skills, and the listening is missing', () => {
    expect(checkExam(e)).toEqual([]); expect(skillsIn(e)).toEqual(['speaking', 'reading', 'writing']); expect(lengthOf(e)).toBe('The speaking takes 15 minutes, the reading 75, and the writing 60. The whole exam, with listening, takes 190 minutes.');
    expect(sittingsOf(e).map(s => [mockOf(e, s).path, s.minutes, s.parts.length])).toEqual([['paper/reading', 75, 3], ['paper/writing', 60, 2]]); expect(only(e, ['speaking'], 190)).toEqual(recorded());
  });
  it('says what the texts and the tasks are', () => {
    expect(TIERS.map(p => nameOf(e, p))).toEqual(['Five short texts', 'A text with information', 'A longer text']); for (const p of phasesOf(e)) expect(shortOf(e, p), p).toMatch(/^(?:You |Fake ).*\.$/);
    expect(shortOf(e, 'sources')).toBe('You read about a situation, and write an email or a post about it, with three given points.'); expect(shortOf(e, 'writing')).toBe('You write an essay about a statement, with three given points.');
    const ielts = single(); expect([shortOf(ielts, 'sources'), shortOf(ielts, 'writing')]).toEqual(['You read about a situation, and write a letter about it, with three given points.', 'You write an essay about an opinion, an argument or a problem.']); expect(ABOUT['ielts-ukvi']!.advice).toBeUndefined();
  });
});

const tell = (check: typeof checkSections | typeof checkWriting, x: any, errors: string[]) => check(x, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least} to ${most}`); });
const said = (change: (x: any) => void) => { const x = structuredClone(e); change(x); const errors = checkExam(x); if (!errors.length) { tell(checkSections, x, errors); tell(checkWriting, x, errors); } return errors.join('\n'); };
const at = (x: any, s: Section, n = 0) => x[s].papers[n], item = (x: any, s: Section, k: number, i = 0, n = 0) => { const q = at(x, s, n).questions[k]; return (q.items ?? q.groups[0].items)[i]; };
describe('the checks of the content', () => {
  it('pass the made-up papers and tasks, and are part of the checks before a build', () => { expect(said(() => {})).toBe(''); const x = structuredClone(e) as any; at(x, 'extended').texts[0].text += ' word'.repeat(200); x.writing.tasks[0].model += ' word'.repeat(99); expect(checkContent(x).join()).toMatch(/long-1, in words.*essay-1 model, in words/s); });
  it.each<[string, (x: any) => void, string]>([
    ['a part that is missing', x => { delete x.inform; }, '“inform” is missing'], ['other minutes', x => { x.paper.parts[0].minutes = 20; }, 'must be 25'], ['the parts of another exam', x => { x.everyday = x.several; }, 'unknown field “everyday”'], ['four texts', x => { at(x, 'several').texts.pop(); }, 'has 4, but needs 5'], ['three questions about a text', x => { const q = at(x, 'several').questions[0]; q.items.push(q.items[1]); }, 'has 3, but needs 2'],
    ['a text without questions', x => { at(x, 'several').questions[1].from = '1'; }, 'must be “choose”, about text 2'], ['four choices', x => { item(x, 'several', 0).options.push('Take the pear'); }, 'has 4, but needs 3'], ['a fourth letter', x => { item(x, 'several', 0).answer = 'd'; }, 'must be a, b or c'], ['six paragraphs', x => { const t = at(x, 'extended').texts[0]; t.text = t.text.replace('\n\n', ' '); }, 'must have 7 paragraphs with letters'],
    ['paragraphs without letters', x => { delete at(x, 'extended').texts[0].lettered; }, 'must have 7 paragraphs with letters'], ['only one kind of question', x => { at(x, 'inform').questions.pop(); }, 'has 1, but needs 2'], ['two questions of a kind', x => { at(x, 'extended').questions[1].items.length = 2; }, 'has 2, but needs'],
    ['a short text that is too long', x => { at(x, 'several').texts[0].text += ' word'.repeat(99); }, 'short-1 text 1, in words'], ['a paper about the same', x => { at(x, 'inform', 1).subject = at(x, 'extended').subject; }, 'one exam could have both'], ['the same answer three times', x => { const [a, b, c] = [item(x, 'several', 0), item(x, 'several', 0, 1), item(x, 'several', 1)]; for (const i of [a, b, c]) { i.answer = 'a'; i.not = { b: 'Fake.', c: 'Fake.' }; } }, 'three times in a row'],
    ['no answer that is not given', x => { for (const i of at(x, 'inform').questions[0].items) if (i.answer === 'not given') i.answer = 'true'; }, 'times that “not given” is right'], ['a gap that the page fills', x => { item(x, 'inform', 0).text = 'There is a garden in this statement.'; }, 'stands on the page'],
    ['a letter in place of an email', x => { x.sources.tasks[0].genre = 'letter'; }, 'must be “email”'], ['more words than the test takes', x => { x.sources.tasks[0].words = [100, 150]; }, 'must be [100, 140]'], ['an essay without points', x => { delete x.writing.tasks[0].cover; }, '“cover” is missing'], ['too few tasks', x => { x.writing.tasks.pop(); }, 'has 5, but needs 6'], ['a model that is too long', x => { x.sources.tasks[0].model += ' word'.repeat(60); }, 'message-1 model, in words'], ['a short form in an essay', x => { x.writing.tasks[0].model = x.writing.tasks[0].model.replace('it is only', "it isn't only"); }, 'is a short form'], ['an email without a hello', x => { const t = x.sources.tasks.find((y: any) => y.genre === 'email'); t.model = t.model.replace('Dear', 'To'); }, 'saying hello'],
  ])('stop at %s', (_, change, says) => { expect(said(change)).toContain(says); });
  it('ask nothing new of the reading of IELTS', () => { const errors: string[] = []; tell(checkSections, FAKE['ielts-ukvi']!(), errors); expect(errors).toEqual([]); });
});
