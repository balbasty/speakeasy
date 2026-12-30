import type { Exam, PaperPart, Questions, ReadingPaper } from '../../src/app/lib/types.ts';
import { ROMAN, asker, filled, talk, times } from './sections.ts';

/** A made-up reading like that of IELTS Academic, for tests: two papers of each section, in the amounts and the balance that scripts/check-sections.ts asks for. */
const LETTERS = (n: number) => [...'ABCDEFGH'].slice(0, n), upTo = (from: number, to: number) => times(to - from + 1, i => from + i - 1);
/** `about`: the numbers of the questions about each paragraph. */
const paper = (id: string, title: string, said: Map<number, string>, about: number[][], questions: Questions[], lettered = true): ReadingPaper => (
  { id, title, subject: title.toLowerCase(), texts: [{ title, ...(lettered && { lettered: true as const }), text: about.map(ns => filled(`${ns.map(n => said.get(n)).join(' ')} ${talk}`, Math.ceil(730 / about.length))).join('\n\n') }], questions });

const factual = (s: number): ReadingPaper => {
  const id = `facts-${s}`, { said, gap, agree } = asker(id, s), nouns = upTo(7, 13), before = (n: number) => (s === 1 ? `Fake part ${n}: a ` : `In fake year ${n} they made a `), items = nouns.map((n, i) => gap(n, i, `${before(n)}___`));
  const questions: Questions[] = [agree(1, s === 1 ? 'tfxtxf' : 'xtfxft'), { type: 'gaps', as: s === 1 ? 'notes' : 'sentences', limit: { words: 1, number: true }, groups: [s === 1 ? { heading: 'A fake machine', text: ['A fact that is given', ...nouns.map(n => `${before(n)}[${n}]`)].join('\n'), items } : { items }] }];
  return paper(id, `Fake facts ${s}`, said, [upTo(1, 3), upTo(4, 6), upTo(7, 9), upTo(10, 11), upTo(12, 13)], questions, false);
};
const research = (s: number): ReadingPaper => {
  const id = `study-${s}`, { said, gap, match, choose } = asker(id, s);
  const questions: Questions[] = s === 1 ? [
    match(14, [...'CAEFB'], 'Which paragraph has this information?', LETTERS(6).map(letter => ({ letter })), n => `a fake example of number ${n}`),
    match(19, [...'BACA'], 'Who found it?', ['Ana Fake', 'Ben Fake', 'Cy Fake'].map((text, i) => ({ letter: LETTERS(3)[i]!, text })), n => `Something fake of number ${n} went wrong.`),
    { type: 'gaps', as: 'summary', limit: { words: 1 }, groups: [{ heading: 'A fake summary', text: 'It began with a [23]. Later they saw a [24]. Then there was a [25]. It ended with a [26].', items: [gap(23, 0, 'It began with a ___.'), gap(24, 1, 'Later they saw a ___.'), gap(25, 2, 'Then there was a ___.'), gap(26, 4, 'It ended with a ___.')] }] },
  ] : [
    match(14, 'v ii vii iv i viii'.split(' '), 'Which heading is right for each paragraph?', ROMAN.map((letter, i) => ({ letter, text: `Fake heading ${i + 1} about things that nobody knew` })), (_, i) => `Paragraph ${LETTERS(6)[i]}`, true),
    match(20, [...'CAEB'], 'How does each sentence end?', LETTERS(6).map((letter, i) => ({ letter, text: `was found by fake team ${i + 1} in the end` })), n => `The fake thing with number ${n} ___`, true),
    choose(24, 'dbc'),
  ];
  return paper(id, `Fake study ${s}`, said, s === 1 ? [[15, 19], [18, 20, 23], [14, 21, 24], [22, 25], [16, 26], [17]] : [[14, 20], [15, 21], [16, 22], [17, 23, 24], [18, 25], [19, 26]], questions);
};
const argued = (s: number): ReadingPaper => {
  const id = `view-${s}`, { said, gap, agree, match, choose } = asker(id, s), four = s === 2;
  const questions: Questions[] = four ? [choose(27, 'bdca'), agree(31, 'nyxny', true), { type: 'gaps', as: 'answers', limit: { words: 1 }, groups: [{ items: upTo(36, 40).map((n, i) => gap(n, i < 3 ? i : i + 1, `What is at point ${n}? ___`)) }] }]
    : [choose(27, 'cabda'), agree(32, 'ynxyx', true), match(37, [...'DAFB'], 'How does each sentence end?', LETTERS(6).map((letter, i) => ({ letter, text: `is what fake reader ${i + 1} thinks about it` })), n => `The fake idea with number ${n} ___`, true)];
  return paper(id, `Fake view ${s}`, said, four ? [[27, 28, 31], [29, 32], [30, 33], [34, 36], [35, 37, 38], [39, 40]] : [[27, 28, 32], [29, 33], [30, 34], [31, 35, 37], [36, 38], [39, 40]], questions);
};
export const ACADEMIC = { factual: { papers: times(2, factual) }, research: { papers: times(2, research) }, argued: { papers: times(2, argued) } };
/** The same exam, now with the reading of Academic too. */
export function withStudies<T extends Pick<Exam, 'name' | 'paper'>>(e: T): T {
  const academic: PaperPart[] = (['factual', 'research', 'argued'] as const).map(phase => ({ phase, minutes: 20 }));
  return { ...e, name: e.name.replace('General Training', 'General Training or Academic'), paper: { ...e.paper!, academic }, ...ACADEMIC };
}
