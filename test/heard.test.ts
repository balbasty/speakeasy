import { describe, expect, it } from 'vitest';
import * as old from './fixture/state-5.ts';
import * as now from '../src/app/lib/state.ts';
import { checkContent } from '../scripts/check-content.ts';
import { checkAudio, checkExam } from '../scripts/check-exam.ts';
import { checkHeard, heardWords, numberInWords, unheard } from '../scripts/check-heard.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { nextStep, onPaper, spoken, withSound } from '../src/app/lib/next.ts';
import { answered, fits, heardScore, marksOf, oneOff, practiceHeard, typedAs } from '../src/app/lib/paper.ts';
import { lengthOf, mockName, nameOf, shortOf, takesOf, timeOf, wholeOf } from '../src/app/lib/phases.ts';
import { HEARD, heardLinesOf, helpOf, isSpoken, linesOf, phasesOf, heardHere, totalOf } from '../src/app/lib/types.ts';
import { general, hearing, skilled } from './fixture/content.ts';
import type { Twice as Exam } from './fixture/heard.ts';

const e = hearing(), talk = e.notes!.items[0]!, row = (n: number) => e.finish!.items[n]!;

describe('what a speech model heard', () => {
  const { recording } = talk, said = recording.turns.map(t => t.text).join(' ');
  it('holds every answer and its proof, whether numbers are words or figures', () => { expect(unheard(e, recording.id, said)).toEqual([]); expect(unheard(e, recording.id, said.toUpperCase().replaceAll('FIFTEEN', '15'))).toEqual([]); expect(heardWords('At 1,250 – twenty-five!')).toBe(heardWords('at one thousand two hundred and fifty 25')); });
  it('shows what is lost', () => { expect(unheard(e, recording.id, said.replaceAll('garden', 'pardon'))).toEqual(['garden', expect.stringContaining('garden')]); expect(unheard(e, recording.id, said.replaceAll('garden', 'gardens'))).toHaveLength(2); expect(unheard(e, 'hello', '')).toEqual([]); const c = e.dialogues!.items[0]!; expect(unheard(e, c.recording.id, 'Nothing.')).toHaveLength(2); });
});

describe('a typed answer in the listening', () => {
  it.each<[string, string[], string]>([
    ['Garden', ['garden'], 'right'], ['the garden', ['garden'], 'right'], ['garden', ['the garden'], 'right'], ['A  garden.', ['garden'], 'right'], ['an apple', ['apple'], 'right'], ['neighbours fence', ["neighbour's fence"], 'right'], ['15', ['fifteen', '15'], 'right'], ['fifteen', ['fifteen', '15'], 'right'], ['9:30', ['9.30', 'half past nine'], 'right'],
    ['gardn', ['garden'], 'almost'], ['gardens', ['garden'], 'almost'], ['gadren', ['garden'], 'almost'], ['gerden', ['garden'], 'almost'], ['the sliver spoon', ['silver spoon'], 'almost'], ['fiveteen', ['fifteen', '15'], 'wrong'], ['fiften', ['fifteen', '15'], 'almost'],
    ['gordin', ['garden'], 'wrong'], ['16', ['fifteen', '15'], 'wrong'], ['1234', ['12345'], 'wrong'], ['dor', ['door'], 'wrong'], ['silver', ['silver spoon'], 'wrong'], ['sliver spon', ['silver spoon'], 'wrong'], ['in the old garden', ['garden'], 'wrong'], ['the the garden', ['garden'], 'wrong'],
    ['', ['garden'], 'none'], [' . ', ['garden'], 'none'], ['the', ['garden'], 'wrong'], ['<b>garden</b>', ['garden'], 'wrong'],
  ])('“%s” for %j is %s', (typed, accept, is) => { expect(typedAs(typed, accept)).toBe(is); });
  it('is one letter off, or it is not', () => { for (const [a, b, is] of [['aab', 'ab', true], ['abc', 'abc', false], ['abcd', 'acbd', true], ['abcd', 'dbca', false], ['abc', 'abcde', false], ['', 'a', true], ['kitten', 'mitten', true], ['ab', 'ba', true]] as const) { expect(oneOff(a, b), `${a} ${b}`).toBe(is); expect(oneOff(b, a), `${b} ${a}`).toBe(is); } });
  it('leaves the reading papers as they were: there an article counts', () => { expect(fits('the garden', ['garden'])).toBe(false); expect(fits('Garden.', ['garden'])).toBe(true); expect(marksOf(talk.questions, { 'pad-1-q18': 'the garden' }).right).toBe(0); expect(heardScore(talk, { 'pad-1-q18': 'the garden' })).toEqual([1, 7]); });
});

describe('what is marked and saved', () => {
  it('counts the right choices, and what has an answer', () => { const { questions: q } = e.dialogues!.items[0]!; if (q.type !== 'choose') throw q; const [a, b] = q.items; expect(marksOf(q, { [a!.id]: a!.answer, [b!.id]: b!.answer === 'a' ? 'b' : 'a' })).toEqual({ right: 1, of: 2 }); expect(answered({ questions: [q] } as never, { [a!.id]: 'c' })).toBe(1); });
  it('is a count, the ids and the time, and grows under one id', () => {
    const id = (n: number) => `${row(n).id}-q${n + 1}`, answers = { [id(0)]: 'a', [id(1)]: 'a' }, one = practiceHeard('finish', [row(0)], answers, 20_400, null, 1000)!, two = practiceHeard('finish', [row(0), row(1)], answers, 20_700, one, 9000)!;
    expect(one).toMatchObject({ at: 1000, phase: 'finish', about: ['next-1-1'], secs: 20, score: [1, 1], turns: 0 }); expect(two).toMatchObject({ id: one.id, at: 1000, secs: 21, score: [1, 2] }); expect(practiceHeard('finish', [], {}, 5000)).toBe(null);
    const s = now.addPractice(now.newState(1), e.id, one), more = now.addPractice(s, e.id, two); for (const x of [more, now.addPractice(more, e.id, one), now.mergeStates(s, more), now.mergeStates(more, s), old.mergeStates(s as never, more as never)]) expect(x.exams[e.id]!.practices).toEqual([two]);
    expect(aboutNames(e, two.about)).toEqual(['Fake short talk 1.1', 'Fake short talk 1.2']);
  });
  it('is read, joined and written unchanged by the version before', () => {
    let s = now.newState(1); HEARD.forEach((p, i) => { s = now.addPractice(s, e.id, practiceHeard(p, e[p]!.items.slice(0, 9), {}, 300_000, null, 1e12 + i)!); });
    const read = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown, was = old.parseState(read(s)); expect(was).toEqual(s); expect(was.v).toBe(5); expect(now.parseState(read(old.mergeStates(was, old.newState(1))))).toEqual(s); expect(now.parseState(read(s)).exams[e.id]!.practices.map(p => p.score)).toEqual([[0, 9], [0, 18], [0, 14], [0, 12]]);
  });
  it('is never speaking time', () => { const ps = [...HEARD, 'talk' as const, 'reading' as const].map((phase, i) => ({ ...practiceHeard('notes', [talk], {}, 60_000)!, id: String(i), phase })); expect(spoken(ps)).toBe(60); expect([withSound(ps).length, onPaper(ps).length]).toEqual([4, 1]); expect(phasesOf(skilled()).filter(p => !isSpoken(p))).toEqual(['reading', 'texts', 'sources', 'writing']); });
});

describe('an exam with this listening', () => {
  it('has its parts after those with the examiner, each with a name, a time and a sentence', () => {
    expect(phasesOf(e)).toEqual(['personal', 'roleplay', 'aloud', 'talk', ...HEARD]); expect(totalOf(e)).toBe(47); expect(nameOf(e, 'finish')).toBe('Choose the next line'); expect(timeOf(e, 'debate')).toBe('about 9'); expect([takesOf(e, 'debate'), takesOf(e, 'talk'), heardHere(e)]).toEqual(['about 9', timeOf(e, 'talk'), 35]);
    const own = hearing(); own.heard!.parts[3]!.here = 8; expect([takesOf(own, 'debate'), timeOf(own, 'debate'), heardHere(own), totalOf(own)]).toEqual(['about 8', 'about 9', 33, 47]); for (const p of HEARD) { expect(shortOf(e, p)).toMatch(/^You hear .*\.$/); expect(helpOf(e, p)).toEqual({ checklist: [], phrases: [] }); }
    expect([mockName(e), mockName(e, 'heard'), wholeOf(e)]).toEqual(['Mock exam: speaking', 'Mock exam: listening', 'All of the speaking']); expect(lengthOf(e)).toBe('The speaking takes 12 minutes, and the listening about 35. The whole exam, with reading and writing, takes 142 minutes.');
    expect(nextStep({ ...now.newState(1), exams: { [e.id]: { ...now.prepOf(now.newState(1), e.id), practices: ['personal', 'roleplay', 'aloud', 'talk'].map((phase, i) => ({ ...practiceHeard('notes', [talk], {}, 1)!, id: String(i), phase })) } } }, e)).toBe('finish');
  });
  it('has a sound for each line of the narrator and each recording, by names without a folder', () => { const own = heardLinesOf(e), ids = linesOf(e).map(l => l.id); expect(own).toHaveLength(4 + 6 + 7 + 4 + 1 + 28 + 10); expect(new Set(ids).size).toBe(ids.length); expect(ids.join()).not.toContain('/'); expect(own.find(l => l.id === 'next-1-1-heard')).toMatchObject({ text: expect.stringMatching(/^Hello.*lemon.*now\?$/), turns: [{ by: 0 }, { by: 1 }, { by: 0 }] }); expect(checkAudio(e, new Map()).filter(x => x.includes('pad-1-heard'))).toHaveLength(1); expect(heardLinesOf(general())).toEqual([]); });
});

/** Everything that the two checks say about the listening after a change. */
const said = (change: (x: Exam) => void) => { const x = structuredClone(e); change(x); const errors = checkExam(x); if (!errors.length) checkHeard(x, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least} to ${most}`); }); return errors.join('\n'); };
const ask = (x: Exam, n = 0, i = 0) => { const q = x.dialogues!.items[n]!.questions; if (q.type !== 'choose') throw q; return q.items[i]!; }, next = (x: Exam, n = 0) => { const q = x.finish!.items[n]!.questions; if (q.type !== 'choose') throw q; return q.items[0]!; }, gap = (x: Exam, i = 0) => { const q = x.notes!.items[0]!.questions; if (q.type !== 'gaps') throw q; return q.groups[0]!.items[i]!; };
describe('the checks of the content', () => {
  it('pass the made-up sets, and an exam without any', () => { expect(said(() => {})).toBe(''); expect(checkExam(general())).toEqual([]); });
  it('are part of the checks before a build', () => { const x = structuredClone(e); x.finish!.items[0]!.recording.turns[1]!.text = 'No.'; expect(checkContent(x).join('\n')).toContain('next-1-1, in words: has'); expect(checkContent(e).filter(m => /next-|pair-|pad-|views-|heard/.test(m))).toEqual([]); });
  it('know numbers in words', () => { expect([7, 15, 40, 58, 120, 1250, 2000].map(numberInWords)).toEqual(['seven', 'fifteen', 'forty', 'fifty-eight', 'one hundred and twenty', 'one thousand two hundred and fifty', 'two thousand']); });
  it.each<[string, (x: Exam) => void, string]>([
    ['a conversation too few', x => { x.heard!.sets[0]!.finish.pop(); }, 'heard.sets[0].finish: has 6'], ['one that is in no set', x => { x.heard!.sets.pop(); }, 'is in no set'], ['one in two sets', x => { x.heard!.sets[1]!.notes = 'pad-1'; }, 'is already in heard-1'], ['one that is not there', x => { x.heard!.sets[1]!.debate = 'nothing'; }, 'there is no “nothing”'],
    ['another number', x => { next(x).n = 9; }, 'must be numbered 1 to 7'], ['a question too few', x => { (x.debate!.items[0]!.questions as { items: unknown[] }).items.pop(); }, 'has 5, but needs 6'], ['a fourth choice', x => { ask(x).options.push('Another one'); }, 'options: has 4'],
    ['no reason for a wrong choice', x => { delete ask(x).not.a; }, '“a” is missing'], ['a reason why the right one is wrong', x => { ask(x).not.b = 'It is not.'; }, 'unknown field “b”'], ['a proof that nobody says', x => { ask(x).proof = 'nobody says this'; }, 'is not in one turn of the recording'], ['no proof', x => { delete ask(x).proof; }, '“proof” is missing'],
    ['a man and another man', x => { x.dialogues!.items[0]!.recording.speakers[0]!.sex = 'm'; }, 'must be a woman and a man'], ['the same speaker twice in a row', x => { x.dialogues!.items[0]!.recording.turns[1]!.by = 0; }, 'the same speaker as the turn before'], ['somebody who is not there', x => { x.dialogues!.items[0]!.recording.turns[1]!.by = 2; }, 'is not one of the speakers'], ['a sound in a folder', x => { x.finish!.items[0]!.recording.id = 'a/b'; }, 'needs an id'], ['a sound twice', x => { x.finish!.items[0]!.recording.id = 'hello'; }, 'is already used'],
    ['a recording that is too long', x => { x.finish!.items[0]!.recording.turns[1]!.text += ' This goes on for so many more words that nobody could still call it a short one.'; }, 'next-1-1, in words'], ['a choice that is much longer', x => { ask(x).options[0] = 'Fake lemon that goes on and on for number 8'; }, 'much longer'], ['a wrong choice that nobody could hear', x => { ask(x).options[0] = 'Quite another thing here'; }, 'no word that is heard'], ['a right choice in the words of the recording', x => { ask(x).options[1] = 'Fake lemon grape for this'; }, 'can be picked by its words'],
    ['one letter that is right too often', x => { for (const i of [0, 1, 2, 3]) { const q = ask(x, i), was = q.answer; if (was === 'a') continue; q.answer = 'a'; q.not = Object.fromEntries(['b', 'c'].map(l => [l, 'Fake reason.'])); } }, 'times that “a” is right'], ['right choices that are always longer', x => { for (const i of x.finish!.items) { const q = i.questions; if (q.type === 'choose') q.items[0]!.options['abc'.indexOf(q.items[0]!.answer)] += ' and here'; } }, 'the right choice is the longest'],
    ['two that ask for the same', x => { next(x, 1).focus = next(x).focus!; }, 'and 1 is the most'], ['two about the same subject', x => { x.debate!.items[0]!.subject = 'Fake theme 1'; }, 'are both about'], ['absolute words only in wrong choices', x => { for (const i of [0, 1, 2, 3, 4, 5]) { const q = next(x, i); q.options = q.options.map((o, k) => ('abc'[k] === q.answer ? o : o.replace('Fake', 'Always'))); } }, 'give something away'],
    ['a gap in its own label', x => { gap(x).sentence = 'Fake garden: ___'; }, 'is in its own label'], ['a gap in another label', x => { gap(x, 3).sentence = 'Fake garden: ___'; }, 'is in the label'], ['a gap in the title', x => { x.notes!.items[0]!.title = 'A garden'; }, 'is in the title'], ['a gap in another answer', x => { Object.assign(gap(x, 6), { answer: 'garden spoon', accept: ['garden spoon'] }); }, 'is in another answer'], ['two gaps in one label', x => { gap(x).sentence = '___: ___'; }, 'one gap'],
    ['an answer of four words', x => { gap(x).accept.push('a very big old garden'); }, 'more than three words'], ['figures without words', x => { Object.assign(gap(x, 3), { accept: ['fifteen', '15', '16'] }); }, 'needs the words too: “sixteen”'], ['words without figures', x => { gap(x, 3).accept.pop(); }, 'never in figures'], ['an answer that nobody says', x => { Object.assign(gap(x), { answer: 'forest', accept: ['forest'] }); }, 'does not hold the answer'], ['another first answer', x => { gap(x).accept.unshift('gardens'); }, 'must begin with the answer'], ['an answer that counts already', x => { gap(x).accept.push('The Garden'); }, 'counts already'],
    ['no other thing of the same kind', x => { gap(x).decoys = []; }, 'decoys: has 0'], ['one that nobody says', x => { gap(x).decoys = ['forest']; }, '“forest” is not in the recording'], ['labels in another order', x => { const q = x.notes!.items[0]!.questions; if (q.type === 'gaps') { const [a, b] = q.groups[0]!.items; Object.assign(a!, { n: 19 }); Object.assign(b!, { n: 18 }); q.groups[0]!.items = [b!, a!, ...q.groups[0]!.items.slice(2)]; } }, 'in the order of the talk'],
    ['other minutes', x => { x.heard!.parts[1]!.minutes = 13; }, 'heard.parts[1].minutes'], ['another order of the parts', x => { x.heard!.parts.reverse(); }, 'must be “finish”'], ['no word about the time to read', x => { x.heard!.lines.rules[2]!.pop(); }, 'thirty seconds'], ['speaking only, in its words', x => { x.partly!.here = 'speaking'; }, 'speaking and listening'], ['listening among what is missing', x => { x.partly!.missing.push('listening'); }, 'partly.missing[2]'],
    ['a listening without its plan', x => { delete x.heard; }, 'unknown field “finish”'], ['a plan without its listening', x => { delete x.debate; }, '“debate” is missing'], ['a recording for ISE II', x => { x.id = 'ise-2'; }, 'unknown field “heard”'],
  ])('stop at %s', (_, change, says) => { expect(said(change)).toContain(says); });
});
