import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { sittingsOf, totalOf, type Exam } from '../src/app/lib/types.ts';
import { reader, writer } from './fixture/content.ts';

const e = writer();

describe('the content of a writing', () => {
  const said = (change: (x: any) => void) => { const x = structuredClone(e) as any; change(x); return checkExam(x).join('\n'); };
  const found = (change: (x: any) => void) => { const x = structuredClone(e) as any; change(x); return checkContent(x as Exam).join('\n'); }, before = checkContent(e);
  it('is right in the made-up exam, with all four skills, and an exam without it stays as it was', () => { expect(checkExam(e)).toEqual([]); expect(before.filter(x => /reply-|free-|sources|writing/.test(x))).toEqual([]); expect(checkExam(reader())).toEqual([]); expect(sittingsOf(e).map(s => [s.skill, s.minutes, s.parts.length])).toEqual([['reading', 50, 4], ['writing', 45, 2]]); expect(totalOf(e)).toBe(142); });
  it.each<[string, (x: any) => void, string]>([
    ['a word that something is missing', x => { x.partly = reader().partly; }, 'unknown field “partly”'], ['a writing without its second part', x => { delete x.writing; }, '“writing” is missing'], ['a plan for the reading only', x => { x.paper = reader().paper; }, 'paper.minutes: must be 95'], ['other minutes', x => { x.paper.parts[4].minutes = 20; }, 'must be 18'],
    ['a second part with a text', x => { x.writing.tasks[0].given = { title: 'a', text: 'b' }; }, 'unknown field “given”'], ['a first part without one', x => { delete x.sources.tasks[0].given; }, '“given” is missing'], ['two points', x => { x.sources.tasks[0].cover.pop(); }, 'has 2, but needs 3'], ['a proof that is not in the model answer', x => { x.sources.tasks[0].cover[0].proof = 'Nobody wrote this one'; }, 'is not in the model answer'], ['a point with a full stop', x => { x.sources.tasks[0].cover[0].point += '.'; }, 'needs no full stop'],
    ['an informal kind in part 1', x => { x.sources.tasks[0].genre = 'story'; }, 'must be “formal email”'], ['a formal kind in part 2', x => { x.writing.tasks[0].genre = 'report'; }, 'must be “informal email”'], ['other lengths', x => { x.writing.tasks[0].words = [150, 180]; }, 'must be [150, 200]'], ['a short checklist', x => { x.writing.tasks[0].checklist.length = 4; }, 'has 4, but needs 5 to 8'], ['the texts of a paper', x => { x.sources.tasks[0].set = 'four-1'; }, 'unknown field “set”'],
  ])('stop at %s', (_, change, says) => { expect(said(change)).toContain(says); });
  it.each<[string, (x: any) => void, string]>([
    ['a model answer that is too short', x => { x.writing.tasks[0].model = "Hi you,\n\nI've no news."; }, 'model, in words'], ['a short form in a formal text', x => { const t = x.sources.tasks.find((k: any) => k.genre === 'report'); t.model = t.model.replace('So we go', "So we don't go"); }, 'this text is formal'], ['a stiff text to a friend', x => { const t = x.writing.tasks.find((k: any) => k.genre === 'informal email'); t.model = t.model.replace("I've got", 'I have'); }, 'this text is informal'], ['no hello', x => { const t = x.sources.tasks.find((k: any) => k.genre === 'formal letter'); t.model = t.model.replace('Dear', 'To'); }, 'saying hello'],
    ['a model answer that copies', x => { const t = x.sources.tasks[0]; t.given.text += ' So we go on, bit by bit.'; }, 'from the task'], ['one subject twice', x => { x.writing.tasks[0].subject = x.sources.tasks[0].subject; }, 'one exam could have both'], ['too few tasks', x => { x.writing.tasks.pop(); }, 'writing.tasks'], ['a long text', x => { x.sources.tasks[0].given.text += ' word'.repeat(60); }, 'given, in words'], ['the number of words in the prompt', x => { x.writing.tasks[0].prompt += ' Write 150 to 200 words.'; }, 'the app does that'], ['an address', x => { x.sources.tasks[0].given.text += ' Write to me@home.example.'; }, 'has an address'],
    ['one kind of text only', x => { for (const t of x.writing.tasks) t.genre = 'story'; }, 'kinds of text'],
  ])('find %s', (_, change, says) => { expect(found(change)).toContain(says); });
});
