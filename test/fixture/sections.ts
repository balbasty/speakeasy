import type { Choosing, Exam, Passage, Questions, ReadingPaper, Verdict } from '../../src/app/lib/types.ts';

/** A made-up reading like that of IELTS for UKVI, for tests: two papers of each section with every kind of question, in the amounts and the balance that scripts/check-sections.ts asks for. */
type Of<T extends Questions['type']> = Extract<Questions, { type: T }>;
type Gap = Of<'gaps'>['groups'][number]['items'][number];
export const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const FRUIT = ['lemon', 'melon', 'grape', 'peach', 'berry', 'mango'], THING = [['garden', 'window', 'ladder', 'fifteen', 'basket', 'candle', 'blanket', 'saddle', 'ribbon', 'lantern', 'pepper', 'marble', 'copper'], ['kitchen', 'mirror', 'hammer', 'sixteen', 'bucket', 'pencil', 'pillow', 'bridle', 'button', 'torch', 'ginger', 'granite', 'silver']];
const VERDICT: Record<string, Verdict> = { t: 'true', f: 'false', y: 'yes', n: 'no', x: 'not given' };
export const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'];
/** Which answers are right: as often as each other, and never in a long row. */
const RIGHT = [{ facts: 'tfxtxf', which: '2313', ends: 'DAC', work: 'bdac', heads: 'v ii vii iv', choose: 'cab', views: '', where: '', who: 'BAB' }, { facts: 'xtfxft', which: '3121', ends: 'BDA', work: 'dacb', heads: '', choose: 'bdca', views: 'ynxyx', where: 'CAEC', who: '' }];
const count = (t: string) => t.split(/\s+/).length;
/** Makes a text longer, a sentence at a time, until it has enough words. */
export const filled = (t: string, least: number) => { while (count(t) < least) t += ' So we go on, bit by bit.'; return t; };
const clue = (n: number) => `The clue for ${n} is here.`, why = (n: number) => `Fake reason for ${n}.`;
export const talk = `There was talk of ${FRUIT.join(', ')}.`;

/** The questions of one paper. What the text has to say for each of them goes into `said`, by the number of the question. */
export function asker(id: string, set: number) {
  const said = new Map<number, string>(), base = (n: number, proof = clue(n)) => { said.set(n, proof); return { id: `${id}-q${n}`, n, why: why(n), proof }; };
  const gap = (n: number, k: number, sentence: string): Gap => { const answer = THING[set - 1]![k]!; return { ...base(n, `At point ${n} there is a ${answer} on the wall.`), sentence, answer, accept: [answer, ...({ fifteen: ['15'], sixteen: ['16'] }[answer] ?? [])] }; };
  return { said, gap,
    agree: (first: number, right: string, views?: true): Of<'agree'> => ({ type: 'agree', ...(views && { views }), items: [...right].map((l, i) => ({ ...base(first + i), text: `Statement number ${first + i} is a fake one.`, answer: VERDICT[l]! })) }),
    choose: (first: number, right: string, letters = 'abcd'): Of<'choose'> => ({ type: 'choose', items: [...right].map((answer, i): Choosing => { const n = first + i; return { ...base(n), ask: `Fake question number ${n}?`, options: [...letters].map((l, k) => (l === answer ? `Tick ${['these two', 'this one here', 'this'][n % 3]} for number ${n}` : `Take the ${FRUIT[(n + k) % 6]} for number ${n}`)), answer, not: Object.fromEntries([...letters].filter(l => l !== answer).map(l => [l, `Fake reason why ${l} is wrong in ${n}.`])) }; }) }),
    match: (first: number, right: string[], ask: string, options: Of<'match'>['options'], name: (n: number, i: number) => string, once?: true): Of<'match'> => ({ type: 'match', ask, options, items: right.map((answer, i) => ({ ...base(first + i), text: name(first + i, i), answer })), ...(once && { once, unused: options.filter(o => !right.includes(o.letter)).map(o => ({ letter: o.letter, why: `Fake reason why nobody needs ${o.letter}.` })) }) }),
  };
}
/** The clues from one number to another, in one paragraph. */
const told = (said: Map<number, string>, from: number, to: number) => times(to - from + 1, i => said.get(from + i - 1)).join(' ');

const everyday = (s: number): ReadingPaper => {
  const id = `daily-${s}`, r = RIGHT[s - 1]!, { said, gap, agree, match } = asker(id, s), places = [...r.which].map(Number);
  const questions: Questions[] = [
    { ...agree(1, r.facts), from: '1' },
    { type: 'gaps', from: '2', as: 'answers', limit: { words: 2, number: true }, groups: [{ items: times(4, i => gap(6 + i, i - 1, `What is at point ${6 + i}? ___`)) }] },
    match(11, places.map(String), 'Which text is right for each person?', times(3, i => ({ letter: String(i) })), n => `Fake person number ${n} is looking for something cheap.`),
  ], here = (t: number) => places.flatMap((p, i) => (p === t ? [said.get(11 + i)] : [])).join(' ');
  const text = (t: number, all: string): Passage => ({ letter: String(t), kind: ['notice', 'advertisement', 'email'][t - 1]!, title: `Fake short text ${s}.${t}`, text: `Hello from text ${t}.\n\n# Good to know\n${filled(`${all} ${here(t)}`, 215)}\nOpen on Mondays\nClosed on Sundays` });
  return { id, title: `Fake everyday texts ${s}`, subject: `fake everyday ${s}`, texts: [text(1, told(said, 1, 6)), text(2, told(said, 7, 10)), text(3, 'Bye.')], questions };
};
const workplace = (s: number): ReadingPaper => {
  const id = `job-${s}`, r = RIGHT[s - 1]!, { said, gap, match, choose } = asker(id, s);
  const questions: Questions[] = [
    { type: 'gaps', from: '1', as: 'table', limit: { words: 1, number: true }, groups: [{ heading: 'Fake courses', text: 'Course | Where it takes place | Bring\nBeginners | near the [15] | one [16]\nEverybody else, also in the evening | £[17] by train | nothing', items: [gap(15, 4, 'Beginners, where it takes place: near the ___'), gap(16, 5, 'Beginners, bring: one ___'), gap(17, 3, 'Everybody else, where it takes place: £___ by train')] }] },
    { ...match(18, [...r.ends], 'How does each sentence end?', [...'ABCDE'].map((letter, i) => ({ letter, text: `it is agreed with fake manager ${i + 1} before the first day` })), n => `Fake rule ${n} is not broken if ___.`, true), from: '1' },
    { type: 'gaps', from: '2', as: 'notes', limit: { words: 1 }, groups: [{ heading: 'Before you start', text: 'A fact that is given\nAsk for: [21]\nLeave behind: every [22]', items: [gap(21, 6, 'Ask for: ___'), gap(22, 7, 'Leave behind: every ___')] }, { text: 'At the end, find the [23].', items: [gap(23, 8, 'At the end, find the ___.')] }] },
    { ...choose(24, r.work), from: '2' },
  ];
  return { id, title: `Fake work texts ${s}`, subject: `fake work ${s}`, texts: [{ letter: '1', title: `Fake rules ${s}`, text: times(3, i => filled(`# Fake rule ${i}\n${told(said, 13 + 2 * i, 14 + 2 * i)}`, 122)).join('\n\n') }, { letter: '2', title: `Fake first day ${s}`, text: filled(`${told(said, 21, 27)} ${talk}`, 360) }], questions };
};
const article = (s: number): ReadingPaper => {
  const id = `story-${s}`, r = RIGHT[s - 1]!, { said, gap, agree, match, choose } = asker(id, s);
  /** The numbers of the questions about each of the six paragraphs. */
  let about: number[][]; let questions: Questions[];
  if (s === 1) {
    about = [[28, 32], [29], [30, 33, 34], [31, 35], [36, 37, 38], [39, 40]];
    const line = (n: number, k: number, a: string, b = '') => gap(n, k, `${a}___${b}`);
    questions = [match(28, r.heads.split(' '), 'Which heading is right for each paragraph?', ROMAN.map((letter, i) => ({ letter, text: `Fake heading ${i + 1} about things that nobody knew` })), (_, i) => `Paragraph ${'ABCD'[i]}`, true), choose(32, r.choose),
      { type: 'gaps', as: 'summary', limit: { words: 1 }, groups: [{ heading: 'A fake summary', text: 'It began with a [35], which was a surprise. Later there was a [36] in one room and a [37] in another. Nobody knows why.', items: [line(35, 9, 'It began with a ', ', which was a surprise.'), line(36, 10, 'Later there was a ', ' in one room and a (37) in another.'), line(37, 11, 'Later there was a (36) in one room and a ', ' in another.')] }] },
      match(38, [...r.who], 'Who says it?', ['Ana Fake', 'Ben Fake', 'Cy Fake'].map((text, i) => ({ letter: 'ABC'[i]!, text })), n => `Something fake of number ${n} went wrong.`)];
  } else {
    about = [[29, 32], [33, 34], [28, 31, 35], [36, 37], [30, 38], [39, 40]];
    questions = [match(28, [...r.where], 'Which paragraph has this information?', [...'ABCDEF'].map(letter => ({ letter })), n => `a fake example of number ${n}`), agree(32, r.views, true), choose(37, r.choose)];
  }
  return { id, title: `Fake long story ${s}`, subject: `fake story ${s}`, texts: [{ title: `Fake story ${s}`, lettered: true, text: about.map(ns => filled(`${ns.map(n => said.get(n)).join(' ')} ${talk}`, 134)).join('\n\n') }], questions };
};
/** The same exam, now with a reading. With the listening and the writing, nothing is missing then. */
export function withSections<T extends Pick<Exam, 'partly' | 'paper'>>(e: T): T {
  const { partly, ...rest } = e, missing = (partly?.missing ?? []).filter(s => s !== 'reading'), here = ['speaking', 'listening', 'reading', 'writing'].filter(s => !missing.includes(s)), parts = [...(['everyday', 'workplace', 'article'] as const).map(phase => ({ phase, minutes: 20 })), ...(e.paper?.parts ?? [])];
  return { ...rest, ...(missing.length ? { partly: { ...partly!, here: here.join(', ').replace(/, (\w+)$/, ' and $1'), missing } } : { whole: 165 }), paper: { minutes: parts.reduce((n, p) => n + p.minutes, 0), each: true, parts }, everyday: { papers: times(2, everyday) }, workplace: { papers: times(2, workplace) }, article: { papers: times(2, article) } } as unknown as T;
}
