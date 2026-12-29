import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { chosenFor, noWork, practiceOn, sheetOf } from '../src/app/lib/paper.ts';
import { hereOf, lengthOf, mockName, mockOf, nameOf, onPaperIn, shortOf, timeOf, wholeOf, writes } from '../src/app/lib/phases.ts';
import { phasesOf, sittingsOf, type Exam } from '../src/app/lib/types.ts';
import { carded, penned, reader, skilled, writer } from './fixture/content.ts';

const e = penned();
describe('the content of a writing with a letter and an essay', () => {
  const changed = (change: (x: any) => void) => { const x = structuredClone(e) as any; change(x); return x as Exam; }, said = (change: (x: any) => void) => checkExam(changed(change)).join('\n'), found = (change: (x: any) => void) => checkContent(changed(change)).join('\n');
  const formal = (x: any) => x.sources.tasks.find((t: any) => t.style === 'formal'), personal = (x: any) => x.sources.tasks.find((t: any) => t.style === 'personal');
  it('is right in the made-up exam', () => { expect(checkExam(e)).toEqual([]); expect(checkContent(e).filter(x => /letter|essay|sources|writing/.test(x))).toEqual([]); expect(checkExam(carded())).toEqual([]); });
  it.each<[string, (x: any) => void, string]>([
    ['a speaking that says it is alone', x => { x.partly = carded().partly; }, 'partly.here: must be “speaking and writing”'], ['a writing without its plan', x => { delete x.paper; }, '“paper” is missing'], ['a writing without its essay', x => { delete x.writing; }, '“writing” is missing'], ['another clock', x => { x.paper.minutes = 45; }, 'paper.minutes: must be 60'], ['other minutes', x => { x.paper.parts[0].minutes = 18; }, 'must be 20'], ['a part without a name', x => { delete x.paper.parts[1].name; }, '“name” is missing'],
    ['a letter with a most', x => { x.sources.tasks[0].words = [150, 200]; }, 'must be [150]'], ['an essay of 150 words', x => { x.writing.tasks[0].words = [150]; }, 'must be [250]'], ['a letter without a style', x => { delete x.sources.tasks[0].style; }, '“style” is missing'], ['another style', x => { x.sources.tasks[0].style = 'friendly'; }, 'must be “personal”'], ['an essay with a style', x => { x.writing.tasks[0].style = 'formal'; }, 'unknown field “style”'], ['a letter with a short text', x => { x.sources.tasks[0].given = { title: 'a', text: 'b' }; }, 'unknown field “given”'],
    ['two points', x => { x.sources.tasks[0].cover.pop(); }, 'has 2, but needs 3'], ['a point with a capital', x => { x.sources.tasks[0].cover[0].point = 'Explain it now'; }, 'small letter'], ['a proof that is not there', x => { x.sources.tasks[0].cover[0].proof = 'Nobody wrote this one'; }, 'is not in the model answer'], ['an email', x => { x.sources.tasks[0].genre = 'formal email'; }, 'must be “letter”'], ['another kind of id', x => { x.writing.tasks[0].id = 'text-1'; }, 'must begin with “essay-”'],
  ])('stop at %s', (_, change, says) => { expect(said(change)).toContain(says); });
  it.each<[string, (x: any) => void, string]>([
    ['a letter that is too short', x => { x.sources.tasks[0].model = 'Dear you,\n\nNo news.\n\nBye'; }, 'needs 150 to 210'], ['an essay that is too short', x => { x.writing.tasks[0].model = 'One.\n\nTwo.\n\nThree.\n\nFour.'; }, 'needs 250 to 330'], ['a formal letter with a short form', x => { const t = formal(x); t.model = t.model.replace('So we go', "So we don't go"); }, 'this text is formal'], ['an essay with one', x => { const t = x.writing.tasks[0]; t.model = t.model.replace('So we go', "So we don't go"); }, 'this text is formal'], ['a stiff letter to a friend', x => { const t = personal(x); t.model = t.model.replace("I've got", 'I have'); }, 'this text is informal'],
    ['a formal letter that says hi', x => { const t = formal(x); t.model = t.model.replace('Dear', 'Hi'); }, 'must begin with “Dear”'], ['a prompt that names the style', x => { formal(x).prompt += ' Write a formal letter.'; }, 'names the style'], ['a prompt that says how long', x => { x.writing.tasks[0].prompt += ' You have 40 minutes.'; }, 'the app does that'], ['notes', x => { const t = x.writing.tasks[0]; t.model = t.model.replace('One reason', '- One reason'); }, 'has notes'], ['curly marks', x => { x.writing.tasks[0].title = 'It’s fake'; }, 'straight marks'], ['two spaces', x => { x.writing.tasks[0].prompt += '  So.'; }, 'two spaces'],
    ['one style only', x => { for (const t of x.sources.tasks) t.style = 'semi-formal'; }, 'sources.tasks, formal: has 0'], ['one subject twice', x => { x.writing.tasks[0].subject = x.sources.tasks[0].subject; }, 'one exam could have both'], ['too few essays', x => { x.writing.tasks.pop(); }, 'has 7'], ['a model answer that copies its task', x => { const t = x.writing.tasks[0]; t.model = t.model.replace('One reason is easy to see.', t.prompt.split('.')[0]!); }, 'from the task'],
  ])('find %s', (_, change, says) => { expect(found(change)).toContain(says); });
});

describe('an exam with this writing', () => {
  it('has two mock exams, and one clock for both texts', () => {
    expect([hereOf(e), wholeOf(e), mockName(e), writes(e)]).toEqual(['speaking', 'All of the speaking', 'Mock exam: speaking', true]); expect(phasesOf(e)).toEqual(['personal', 'talk', 'conversation', 'sources', 'writing']); expect(sittingsOf(e).map(s => [s.skill, s.minutes, mockOf(e, s)])).toEqual([['writing', 60, { name: 'Mock exam: writing', path: 'paper/writing' }]]);
    expect(lengthOf(e)).toBe('The speaking takes 13 minutes, and the writing 60. The whole exam, with listening and reading, takes 165 minutes.'); expect((['sources', 'writing'] as const).map(p => `${nameOf(e, p)}, ${timeOf(e, p)}`)).toEqual(['Write a letter, about 20', 'Write an essay, about 40']);
  });
  it('says what its own parts are, and leaves those of the others as they were', () => {
    expect(shortOf(e, 'sources')).toBe('You read about a situation, and write a letter about it, with three given points.'); expect(shortOf(e, 'writing')).toBe('You write an essay about an opinion, an argument or a problem.'); expect(shortOf(writer(), 'sources')).toContain('short text, such as an advertisement'); expect(shortOf(writer(), 'writing')).toContain('to somebody you know'); expect(shortOf(skilled(), 'writing')).toContain('about a subject that you know');
    expect([e, reader(), writer(), skilled()].map(x => onPaperIn(x, 'or'))).toEqual(['writing', 'reading', 'reading or writing', 'reading or writing']);
  });
  it('takes what was written least, and saves how many words, never which', () => {
    const c = chosenFor(e, id => (['letter-3', 'essay-5'].includes(id) ? 0 : 1), () => 0); expect([c.sources, c.writing, c.words, c.texts]).toEqual(['letter-3', 'essay-5', undefined, undefined]); const s = sheetOf(e, 'sources', 'letter-3')!; expect([s.texts, s.minutes]).toEqual([[], 20]);
    const p = practiceOn(s, { ...noWork(), written: { 'letter-3': `<b>secret</b> ${'word '.repeat(400)}` }, used: { sources: 60_000 } }, 5)!; expect(p).toMatchObject({ phase: 'sources', words: 401, about: ['letter-3'], secs: 60 }); expect(JSON.stringify(p)).not.toContain('secret'); expect('score' in p).toBe(false);
  });
});
