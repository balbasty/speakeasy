import type { Choosing, Exam, ReadingPaper } from '../../src/app/lib/types.ts';

/** A made-up reading like that of LanguageCert General, for tests: two papers of each part, in the amounts and the balance that scripts/check-reading.ts asks for. */
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const FRUIT = ['lemon', 'melon', 'grape', 'peach', 'berry', 'mango'], MARK = [['garden', 'window', 'ladder', 'basket', 'candle', 'pencil'], ['kitchen', 'mirror', 'hammer', 'bucket', 'kettle', 'saddle']];
/** Which letters are right: as often as each other, and never in a long row. */
const RIGHT = [{ swap: 'dbaccb', fill: 'abcab', insert: 'DAFBGC', rest: 'E', which: 'BADCDAB', choose: 'bcacba' }, { swap: 'adcbda', fill: 'cabca', insert: 'FCAEBG', rest: 'D', which: 'CABDCBC', choose: 'acbbca' }];
const count = (t: string) => t.split(' ').length;
/** Makes a text longer, a sentence at a time, until it has enough words. */
const filled = (t: string, least: number) => { while (count(t) < least) t += ' So we go on, bit by bit.'; return t; };
const clue = (n: number) => `The clue for ${n} is here.`;
const choice = (id: string, n: number, letters: string, answer: string, option: (letter: string, at: number) => string): Omit<Choosing, 'ask'> => ({ id: `${id}-q${n}`, n, options: [...letters].map(option), answer, why: `Fake reason why ${answer} is right in ${n}.`, not: Object.fromEntries([...letters].filter(l => l !== answer).map(l => [l, `Fake reason why ${l} is wrong in ${n}.`])) });

const words = (s: number): ReadingPaper => {
  const id = `word-${s}`, { swap, fill } = RIGHT[s - 1]!;
  return { id, title: `Fake words ${s}`, subject: `fake words ${s}`, texts: [{ title: `Fake short text ${s}`, text: filled(times(5, i => `Fake thing ${i} has [${i + 6}] in the middle.`).join(' '), 140) }], questions: [
    { type: 'swap', items: times(6, n => ({ ...choice(id, n, 'abcd', swap[n - 1]!, (_, k) => ['tile', 'lamp', 'desk', 'door'][k]!), ask: `Fake sentence ${n} has the ${MARK[s - 1]![n - 1]} in it, and it goes on.`, mark: MARK[s - 1]![n - 1]! })) },
    { type: 'fill', items: times(5, i => ({ ...choice(id, i + 6, 'abc', fill[i - 1]!, (_, k) => ['rain', 'snow', 'wind'][k]!), proof: `thing ${i} has [${i + 6}] in the middle` })) },
  ] };
};
const missing = (s: number): ReadingPaper => {
  const id = `lost-${s}`, { insert, rest } = RIGHT[s - 1]!;
  return { id, title: `Fake text with holes ${s}`, subject: `fake holes ${s}`, texts: [{ title: `Fake holes ${s}`, text: times(6, i => filled(`${clue(i + 11)} [${i + 11}] Then it goes on.`, 52)).join('\n\n') }], questions: [
    { type: 'insert', options: [...'ABCDEFG'].map(l => ({ letter: l, text: `Fake lost sentence ${l} belongs to set ${s}.` })), items: times(6, i => ({ id: `${id}-q${i + 11}`, n: i + 11, answer: insert[i - 1]!, why: `Fake reason for gap ${i + 11}.`, not: { [i % 2 ? rest : insert[i % 6]!]: `Fake reason why this does not fit in ${i + 11}.` }, proof: clue(i + 11) })), unused: { letter: rest, why: 'Fake reason why it fits nowhere.' } },
  ] };
};
const texts = (s: number): ReadingPaper => {
  const id = `four-${s}`, { which } = RIGHT[s - 1]!, items = times(7, i => ({ id: `${id}-q${i + 17}`, n: i + 17, text: `Which text says something fake about number ${i + 17}?`, answer: which[i - 1]!, why: `Fake reason for ${i + 17}.`, not: { [which[i - 1] === 'A' ? 'B' : 'A']: `Fake reason why it is not this one in ${i + 17}.` }, proof: clue(i + 17) }));
  return { id, title: `Fake four texts ${s}`, subject: `fake four ${s}`, texts: [...'ABCD'].map(l => ({ letter: l, text: filled(`Fake text ${l} of ${s}. ${items.filter(i => i.answer === l).map(i => i.proof).join(' ')}`, 114) })), questions: [{ type: 'which', items }] };
};
const long = (s: number): ReadingPaper => {
  const id = `page-${s}`, { choose } = RIGHT[s - 1]!;
  return { id, title: `Fake long page ${s}`, subject: `fake page ${s}`, texts: [{ title: `Fake page ${s}`, text: times(6, i => filled(`${clue(i + 24)} Fake talk of ${FRUIT.join(', ')}.`, 78)).join('\n\n') }], questions: [
    { type: 'choose', items: times(6, i => { const n = i + 24, answer = choose[i - 1]!; return { ...choice(id, n, 'abc', answer, (l, k) => (l === answer ? `Tick ${['these', 'this one here', 'this'][n % 3]} for number ${n}` : `Fake ${FRUIT[(n + k) % 6]} for number ${n}`)), ask: `Fake question number ${n}?`, proof: clue(n), focus: i === 6 ? 'inferred' : `fake focus ${n % 3}` }; }) },
  ] };
};
/** The same exam, now with a reading. Its writing comes later. */
export const withReading = (e: Exam): Exam => ({
  ...e, partly: { ...e.partly!, here: 'speaking, listening and reading', missing: ['writing'] },
  paper: { minutes: 50, each: true, parts: [{ phase: 'words', minutes: 10 }, { phase: 'missing', minutes: 12 }, { phase: 'texts', minutes: 12, name: 'Which text?' }, { phase: 'reading', minutes: 16, name: 'Long text' }] },
  words: { papers: times(2, words) }, missing: { papers: times(2, missing) }, texts: { papers: times(2, texts) }, reading: { papers: times(2, long) },
});
