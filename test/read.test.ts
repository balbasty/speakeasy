import { describe, expect, it } from 'vitest';
import * as old from './fixture/state-5.ts';
import * as now from '../src/app/lib/state.ts';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { checkReading, wholeText } from '../scripts/check-reading.ts';
import { isGeneral } from '../src/app/general/names.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { doneIn, onPaper, spoken } from '../src/app/lib/next.ts';
import { answered, around, chosenFor, cutAt, inGaps, marksOf, noWork, placed, practiceOn, scoreOf, sheetOf, wordCount, type Answers, type Work } from '../src/app/lib/paper.ts';
import { lengthOf, mockName, mockOf, nameOf, shortOf, skillOf, timeOf, wholeOf, writes } from '../src/app/lib/phases.ts';
import { PHASES, READS, helpOf, linesOf, phasesOf, sittingsOf, totalOf, type Exam, type Questions, type ReadPhase, type ReadingPaper } from '../src/app/lib/types.ts';
import { hearing, reader, skilled } from './fixture/content.ts';

const e = reader(), first = (p: ReadPhase, x = e, n = 0) => x[p]!.papers[n]!;
const kind = <T extends Questions['type']>(x: ReadingPaper, type: T) => x.questions.find(q => q.type === type) as Extract<Questions, { type: T }>;
const right = (p: ReadingPaper): Answers => Object.fromEntries(p.questions.flatMap(q => (q.type === 'truths' || q.type === 'gaps' ? [] : q.items.map(i => [i.id, i.answer]))));
const work = (answers: Answers): Work => ({ ...noWork(), answers, used: { words: 60_000, missing: 61_000, texts: 62_000, reading: 63_000 } });

describe('a text with gaps', () => {
  it('shows the words around one, as far as the sentence goes', () => {
    const t = 'One is here. Two has [7] in it, and [8] too! Three.\n\nFour? [9] Five “ends.” Six.\n\n[10] Seven.';
    expect([around(t, 7), around(t, 8)]).toEqual([['Two has ', ' in it, and (8) too!'], ['Two has (7) in it, and ', ' too!']]); expect([around(t, 9, true), around(t, 10, true), around(t, 9), around(t, 99)]).toEqual([['Four?', 'Five “ends.”'], ['', 'Seven.'], ['', ' Five “ends.”'], ['', '']]);
  });
  it('is cut at them, and can be filled', () => { expect(cutAt('[7] One [12]. Two (3) [x] [123].')).toEqual(['', 7, ' One ', 12, '. Two (3) [x] [123].']); expect(cutAt('No gap.')).toEqual(['No gap.']); expect(inGaps('A [7] b [8].', n => `<${n}>`)).toBe('A <7> b <8>.'); });
  it('is whole with the right answers', () => { for (const p of READS) expect(wholeText(first(p))).not.toMatch(/\[/); expect(wholeText(first('words'))).toContain('Fake thing 1 has rain in the middle.'); expect(wholeText(first('missing'))).toContain('here. Fake lost sentence D belongs to set 1. Then'); });
});

describe('a sentence for a gap', () => {
  const q = kind(first('missing'), 'insert'), [a, b] = q.items.map(i => i.id) as [string, string];
  it('goes in, and leaves the gap where it was', () => { const one = placed(q, { other: 'x' }, a, 'C'); expect(one).toEqual({ other: 'x', [a]: 'C' }); expect(placed(q, one, b, 'C')).toEqual({ other: 'x', [a]: '', [b]: 'C' }); expect(placed(q, one, a, 'D')).toEqual({ other: 'x', [a]: 'D' }); expect(one).toEqual({ other: 'x', [a]: 'C' }); });
  it('is taken out by the same one again, or by none, and no other gap changes', () => { const two = { [a]: 'C', [b]: 'D' }; expect(placed(q, two, a, 'C')).toEqual({ [a]: '', [b]: 'D' }); expect(placed(q, { ...two, [a]: '' }, b, '')).toEqual({ [a]: '', [b]: '' }); });
});

describe('what is marked and saved', () => {
  it('is thirty questions, one mark each', () => {
    const papers = READS.map(p => first(p)); expect(papers.map(p => scoreOf(p, right(p)))).toEqual([[11, 11], [6, 6], [6, 6], [7, 7]]); expect(papers.map(p => scoreOf(p, {})[0])).toEqual([0, 0, 0, 0]); expect(papers.map(p => answered(p, right(p)))).toEqual([11, 6, 6, 7]);
    expect(papers.flatMap(p => p.questions.flatMap(q => (q.type === 'truths' || q.type === 'gaps' ? [] : q.items.map(i => i.n)))).sort((x, y) => x - y)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });
  it('counts only the right letter', () => { for (const p of READS) for (const q of first(p).questions) { if (q.type === 'truths' || q.type === 'gaps') throw q; const [i] = q.items; for (const x of ['', 'z', i!.answer + i!.answer, i!.answer === i!.answer.toUpperCase() ? i!.answer.toLowerCase() : i!.answer.toUpperCase()]) expect(marksOf(q, { [i!.id]: x }).right).toBe(0); expect(marksOf(q, { [i!.id]: i!.answer }).right).toBe(1); } });
  it('is a count, an id and the time, which the version before reads, joins and writes unchanged', () => {
    let s = now.newState(1); READS.forEach((p, i) => { const sheet = sheetOf(e, p, first(p).id)!; expect(sheet.texts).toBe(first(p).texts); s = now.addPractice(s, e.id, practiceOn(sheet, work(right(first(p))), 1e12 + i)!); });
    const kept = s.exams[e.id]!.practices; expect(kept.map(p => [p.phase, p.about, p.score, p.secs])).toEqual([['words', ['word-1'], [11, 11], 60], ['missing', ['lost-1'], [6, 6], 61], ['reading', ['page-1'], [6, 6], 63], ['texts', ['four-1'], [7, 7], 62]]); expect(JSON.stringify(s)).not.toMatch(/-q\d/);
    const read = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown, was = old.parseState(read(s)); expect(was).toEqual(s); expect(was.v).toBe(5); expect(now.parseState(read(old.mergeStates(was, old.newState(1))))).toEqual(s);
    expect(doneIn(s, e.id, hearing())).toEqual([]); expect(doneIn(s, e.id, e)).toHaveLength(4); expect(spoken(kept)).toBe(0); expect(onPaper(kept)).toHaveLength(4); expect(aboutNames(e, kept.flatMap(p => p.about))).toEqual(['Fake words 1', 'Fake text with holes 1', 'Fake long page 1', 'Fake four texts 1']);
  });
  it('takes the papers that were done least, each part by itself', () => { expect(chosenFor(e, id => (id.endsWith('1') ? 1 : 0), () => 0)).toEqual({ words: 'word-2', missing: 'lost-2', reading: 'page-2', texts: 'four-2' }); });
});

describe('an exam with this reading', () => {
  it('has its parts last, in the order of the exam, with names, times and words of their own', () => {
    expect(phasesOf(e)).toEqual([...phasesOf(hearing()), 'words', 'missing', 'texts', 'reading']); expect(totalOf(e)).toBe(97); expect(phasesOf(e).slice(-4).map(p => `${nameOf(e, p)}, ${timeOf(e, p)}`)).toEqual(['Choose the word, about 10', 'Missing sentences, about 12', 'Which text?, about 12', 'Long text, about 16']);
    for (const p of READS) { expect(helpOf(e, p)).toEqual({ checklist: [], phrases: [] }); expect(shortOf(e, p)).toMatch(/^(?:You|Six) .*\.$/); } expect(shortOf(e, 'reading')).toContain('six questions'); expect(shortOf(skilled(), 'reading')).toContain('fifteen questions'); expect(shortOf(skilled(), 'texts')).toContain('answer fifteen questions');
    expect(linesOf(e)).toEqual(linesOf(hearing()));
  });
  it('is a sitting with a clock of its own, and the writing can be another', () => {
    const times = (x: Exam) => sittingsOf(x).map(s => [s.skill, s.minutes, s.parts.length]); expect(times(e)).toEqual([['reading', 50, 4]]); expect(times(skilled())).toEqual([['both', 120, 4]]); expect(times(hearing())).toEqual([]);
    expect(times({ ...e, paper: { minutes: 95, each: true, parts: [...e.paper!.parts, { phase: 'sources', minutes: 18 }, { phase: 'writing', minutes: 27 }] } })).toEqual([['reading', 50, 4], ['writing', 45, 2]]);
  });
  it('names its mock exam, its length and its skill, and ISE II keeps its own', () => {
    const [own] = sittingsOf(e), [both] = sittingsOf(skilled()); expect([mockOf(e, own!), skillOf(own!), writes(e), mockName(e), mockName(e, 'heard'), wholeOf(e)]).toEqual([{ name: 'Mock exam: reading', path: 'paper/reading' }, 'reading', false, 'Mock exam: speaking', 'Mock exam: listening', 'All of the speaking']);
    expect([mockOf(skilled(), both!), skillOf(both!), writes(skilled()), writes(hearing())]).toEqual([{ name: 'Full mock exam: reading and writing', path: 'paper' }, 'reading and writing', true, false]);
    expect(lengthOf(e)).toBe('The speaking takes 12 minutes, the listening about 35, and the reading 50. The whole exam, with writing, takes 142 minutes.');
  });
  it('has no part with the address of a page of the general practice', () => { expect(PHASES.filter(isGeneral)).toEqual([]); });
});

/** Everything that the two checks say about the reading after a change. */
const said = (change: (x: any) => void) => { const x = structuredClone(e); change(x); const errors = checkExam(x); if (!errors.length) checkReading(x, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least} to ${most}`); }); return errors.join('\n'); };
const text = (x: any, p: ReadPhase, i = 0) => x[p].papers[0].texts[i], item = (x: any, p: ReadPhase, i = 0, q = 0) => x[p].papers[0].questions[q].items[i];
/** Another right answer, with the reasons that go with it. */
const answer = (i: any, letter: string) => { if (i.answer === letter) return; i.not[i.answer] = 'Fake reason.'; delete i.not[letter]; i.answer = letter; };
describe('the checks of the content', () => {
  it('pass the made-up papers', () => { expect(said(() => {})).toBe(''); });
  it('are part of the checks before a build', () => { const x = structuredClone(e), mine = (y: Exam) => checkContent(y).filter(m => /word-|lost-|four-|page-|paper/.test(m)); expect(mine(x)).toEqual([]); x.reading!.papers[0]!.texts[0]!.text += ' word'.repeat(100); expect(mine(x).join()).toContain('page-1, in words'); expect(wordCount(x.reading!.papers[0]!.texts[0]!.text!)).toBeGreaterThan(550); });
  it.each<[string, (x: any) => void, string]>([
    ['a part that is missing', x => { delete x.missing; }, '“missing” is missing'], ['a plan that is missing', x => { delete x.paper; }, 'unknown field “words”'], ['a reading without a listening', x => { delete x.heard; }, 'unknown field “paper”'], ['a reading among what is missing', x => { x.partly.missing.push('reading'); }, 'partly.missing[1]'], ['words that forget the reading', x => { x.partly.here = 'speaking and listening'; }, 'speaking, listening and reading'],
    ['one clock for both skills', x => { x.paper.each = false; }, 'paper.each'], ['other minutes', x => { x.paper.parts[0].minutes = 11; }, 'must be 10'], ['another order', x => { x.paper.parts.reverse(); }, 'must be “words”'], ['a part without its name', x => { delete x.paper.parts[2].name; }, '“name” is missing'],
    ['a gap too few', x => { const t = text(x, 'words'); t.text = t.text.replace('[8]', 'it'); }, 'gaps [7] to [11]'], ['gaps in another order', x => { const t = text(x, 'missing'); t.text = t.text.replace('[12]', '[0]').replace('[13]', '[12]').replace('[0]', '[13]'); }, 'in this order'], ['a gap where none belongs', x => { text(x, 'reading').text += ' [30]'; }, 'must have no gaps'], ['another bracket', x => { text(x, 'texts').text += ' [sic]'; }, 'a bracket that is not a gap'],
    ['a gap inside a sentence', x => { const t = text(x, 'missing'); t.text = t.text.replace('[12] Then', '[12] then'); }, 'between whole sentences'], ['two gaps side by side', x => { const t = text(x, 'missing'); t.text = t.text.replace(' [13]', '').replace('[12] Then', '[12] [13] Then'); }, 'right after another gap'],
    ['a proof that is not in the text', x => { item(x, 'reading').proof = 'not in this text'; }, 'word for word'], ['a proof from another text', x => { item(x, 'texts').proof = 'The clue for 19 is here.'; }, 'word for word'], ['a proof over two paragraphs', x => { const t = text(x, 'reading').text; item(x, 'reading').proof = t.slice(t.indexOf('\n\n') - 9, t.indexOf('\n\n') + 9); }, 'is not in one paragraph'], ['a proof without its gap', x => { item(x, 'words', 0, 1).proof = 'So we go on'; }, 'must have the gap in it, [7]'], ['a proof with the gap of a sentence', x => { item(x, 'missing').proof = 'here. [12] Then'; }, 'without the gap'], ['a proof far away', x => { item(x, 'missing').proof = 'The clue for 15 is here.'; }, 'too far from its gap'],
    ['no reason for a wrong choice', x => { delete item(x, 'reading').not.a; }, '“a” is missing'], ['a reason against the right one', x => { item(x, 'words').not.d = 'No.'; }, 'unknown field “d”'], ['no other text to think of', x => { item(x, 'texts').not = {}; }, 'at least one other answer'], ['an extra sentence that tempts nobody', x => { for (const i of x.missing.papers[0].questions[0].items) { delete i.not.E; i.not[i.answer === 'A' ? 'B' : 'A'] = 'Fake reason.'; } }, 'somebody must be able to think'],
    ['a fourth choice for a gap', x => { item(x, 'words', 0, 1).options.push('hail'); }, 'has 4, but needs 3'], ['a marked word that is not there', x => { item(x, 'words').mark = 'forest'; }, 'in the sentence once'], ['a part of a word', x => { item(x, 'words').mark = 'garde'; }, 'in the sentence once'], ['the marked word as a choice', x => { item(x, 'words').options[0] = 'Garden'; }, 'has the marked word itself'], ['an article that gives it away', x => { const i = item(x, 'words'); i.ask = i.ask.replace('the garden', 'a garden'); i.options[1] = 'oven'; }, 'does not fit after “a”'],
    ['a sentence used twice', x => { item(x, 'missing').answer = item(x, 'missing', 1).answer; }, 'once, and leave one'], ['a question that is none', x => { item(x, 'texts').text = 'A text about it.'; }, 'must begin with “Which text”'], ['other numbers', x => { item(x, 'texts').n = 17; }, 'must be numbered 18 to 24'], ['a kind that names the text', x => { text(x, 'texts').kind = 'review'; }, 'unknown field “kind”'], ['three texts', x => { x.texts.papers[0].texts.pop(); }, 'has 3, but needs 4'], ['questions of another kind', x => { x.reading.papers[0].questions[0].type = 'fill'; }, 'must be “choose”'], ['markup', x => { text(x, 'reading').text += ' <b>x</b>'; }, 'symbols'],
  ])('stop at %s', (_, change, says) => { expect(said(change)).toContain(says); });
  it.each<[string, (x: any) => void, string]>([
    ['a paper more in one part', x => { x.words.papers.pop(); }, 'missing.papers: has 2'], ['a text that is too short', x => { text(x, 'texts', 2).text = text(x, 'texts', 2).text.slice(0, 300); }, 'four-1 C, in words'], ['a text that is too long', x => { text(x, 'words').text += ' more'.repeat(30); }, 'word-1, in words'], ['two papers about the same', x => { x.reading.papers[1].subject = 'Fake words 1'; }, 'one exam could have both'], ['the same marked word twice', x => { const i = x.words.papers[1].questions[0].items[0]; i.ask = i.ask.replace('kitchen', 'garden'); i.mark = 'garden'; }, 'is already the marked word'],
    ['a letter that is right too often', x => { for (const i of [0, 1, 2]) answer(item(x, 'words', i * 2, 0), 'a'); }, 'times that “a” is right'], ['the same letter three times in a row', x => { for (const i of [0, 1, 2]) answer(item(x, 'reading', i), 'b'); }, 'three times in a row'], ['a text that answers nothing', x => { for (const i of x.texts.papers[0].questions[0].items) if (i.answer === 'C') { answer(i, 'A'); text(x, 'texts').text += ` ${i.proof}`; } }, 'times that “C” is right: has 0'],
    ['right choices that are always longest', x => { for (const i of x.reading.papers[0].questions[0].items) i.options['abc'.indexOf(i.answer)] = 'Tick this one here for number x'; }, 'the right choice is the longest in'], ['a choice that is much longer', x => { item(x, 'reading').options[0] = 'Fake lemon that goes on and on for number 25'; }, 'much longer'], ['a wrong choice that nobody thinks of', x => { item(x, 'reading').options[0] = 'Quite another matter indeed'; }, 'has no word of the text'], ['a right choice in the words of the text', x => { item(x, 'reading').options[1] = 'Fake lemon grape peach talk'; }, 'can be picked by its words'],
    ['no question about what is only meant', x => { item(x, 'reading', 5).focus = 'fake focus 9'; }, '“inferred”: has 0'], ['questions in another order', x => { const [a, b] = x.reading.papers[0].questions[0].items; [a.proof, b.proof] = [b.proof, a.proof]; }, 'not in the order of the text'], ['a sentence in the words of the text', x => { x.missing.papers[0].questions[0].options[0].text = 'Later we go on, bit by bit, too.'; }, 'can be placed by its words'], ['an extra sentence that is longer than all', x => { x.missing.papers[0].questions[0].options[4].text = 'Fake lost sentence E belongs to a very long set 1.'; }, 'the longest or the shortest'],
    ['sentences in the order of the gaps', x => { const { items, options, unused } = x.missing.papers[0].questions[0]; unused.letter = 'G'; items.forEach((i: any, k: number) => { i.answer = 'ABCDEF'[k]; i.not = { G: 'Fake reason.' }; }); expect(options).toHaveLength(7); }, 'nearly in the order'], ['the same letter left over', x => { const { items, unused } = x.missing.papers[1].questions[0]; for (const i of items) { if (i.answer === 'E') i.answer = 'D'; i.not = { [i.answer === 'A' ? 'B' : 'A']: 'Fake reason.' }; } items[0].not = { E: 'Fake reason.' }; unused.letter = 'E'; }, 'leaves over E, like lost-1'], ['questions with the words of one text', x => { for (const i of [0, 1, 2, 3]) { const q = item(x, 'texts', i); q.text = `Which text has the word special${q.answer}?`.replace('special', `${q.answer}${q.answer}special`); text(x, 'texts', 'ABCD'.indexOf(q.answer)).text += ` ${q.answer}${q.answer}special${q.answer}`; } }, 'more words of the question'],
  ])('stop at %s', (_, change, says) => { expect(said(change)).toContain(says); });
  it('stop at a letter that is right too often over all papers, though not in one', () => { expect(said(x => { for (const n of [0, 1]) { x.words.papers[n].questions[1].items.forEach((i: any, k: number) => { answer(i, 'abacb'[k]!); }); x.reading.papers[n].questions[0].items.forEach((i: any, k: number) => { answer(i, 'abacab'[k]!); }); } })).toContain('“a” is right in 45% of the questions with three choices'); });
});
