import type { Exam, Passage, Questions, ReadingPaper, WritingTask } from '../../src/app/lib/types.ts';
import { asker, filled, talk, times } from './sections.ts';

/** A made-up reading and writing like those of Skills for English, for tests: two papers of each part and six tasks of each, in the amounts that scripts/check-sections.ts and scripts/check-writing.ts ask for. */
const several = (s: number): ReadingPaper => {
  const id = `short-${s}`, { said, choose } = asker(id, s), right = ['bacabcacbb', 'cabbcabaca'][s - 1]!;
  const questions = times(5, (t): Questions => ({ ...choose(2 * t - 1, right.slice(2 * t - 2, 2 * t), 'abc'), from: String(t) })), KIND = ['review', 'news', 'web page', 'blog', 'travel log'];
  return { id, title: `Fake short texts ${s}`, subject: `fake short ${s}`, questions, texts: times(5, (t): Passage => ({ letter: String(t), kind: KIND[t - 1]!, title: `Fake piece ${s}.${t}`, text: filled(`${said.get(2 * t - 1)} ${talk}\n\n${said.get(2 * t)}`, 185) })) };
};
const inform = (s: number): ReadingPaper => {
  const id = `guide-${s}`, { said, gap, agree } = asker(id, s), verdicts = agree(1, ['tfxtx', 'xtfft'][s - 1]!), items = times(5, i => gap(5 + i, i - 1, `In fake step ${i} you need a ___.`));
  return { id, title: `Fake guide ${s}`, subject: `fake guide ${s}`, texts: [{ kind: 'guide', title: `Fake guide ${s}`, text: times(5, i => filled(`# Fake step ${i}\n${said.get(i)} ${said.get(5 + i)}`, 96)).join('\n\n') }], questions: [verdicts, { type: 'gaps', as: 'sentences', limit: { words: 2, number: true }, groups: [{ items }] }] };
};
const extended = (s: number): ReadingPaper => {
  const id = `long-${s}`, { said, choose, match } = asker(id, s), where = ['CAFCB', 'EBGAE'][s - 1]!, letters = [...'ABCDEFG'];
  const questions: Questions[] = [match(1, [...where], 'Which paragraph has this information?', letters.map(letter => ({ letter })), n => `a fake example of number ${n}`), choose(6, ['cabac', 'bcacb'][s - 1]!, 'abc')];
  const about = letters.map((l, i) => [...[...where].flatMap((x, k) => (x === l ? [said.get(k + 1)] : [])), ...(i < 5 ? [said.get(6 + i)] : []), talk].join(' '));
  return { id, title: `Fake long piece ${s}`, subject: `fake piece ${s}`, texts: [{ title: `Fake piece ${s}`, lettered: true, text: about.map(t => filled(t, 92)).join('\n\n') }], questions };
};
const list = (id: string) => times(5, i => `Fake check ${i} for ${id}.`), cover = (id: string) => ['first', 'second', 'third'].map(n => ({ point: `explain the ${n} fake thing in ${id}`, proof: `Here comes the ${n} thing of ${id}` }));
const message = (i: number): WritingTask => {
  const id = `message-${i}`, points = cover(id);
  return { id, title: `Fake message ${i}`, subject: `fake message ${i}`, genre: ['email', 'forum post', 'blog post'][i % 3]!, prompt: `The fake parcel number ${i} has come to the wrong house. Write to its fake owner.`, cover: points, words: [100, 140], checklist: list(id), model: `Dear Fake Owner ${i},\n\n${filled(points.map(p => `${p.proof}.`).join(' '), 100)}\n\nYours, Fake Person` };
};
const essay = (i: number): WritingTask => {
  const id = `essay-${i}`, points = cover(id);
  return { id, title: `Fake essay ${i}`, subject: `fake essay ${i}`, genre: 'essay', prompt: `Some fake people think that number ${i} is the best of all numbers. Write an essay about it.`, cover: points, words: [150, 200], checklist: list(id), model: `Number ${i} is a fake number.\n\n${filled(points.map(p => `${p.proof}.`).join(' '), 150)}\n\nIn short, it is only a number.` };
};
/** The same exam, now with the reading and the writing. */
export const withTiers = (e: Exam): Exam => ({
  ...e, partly: { here: 'speaking, reading and writing', missing: ['listening'], minutes: 190 }, paper: { minutes: 135, each: true, parts: [...(['several', 'inform', 'extended'] as const).map(phase => ({ phase, minutes: 25 })), { phase: 'sources', minutes: 20, name: 'Write an email or a post' }, { phase: 'writing', minutes: 40, name: 'Write an essay' }] },
  several: { papers: times(2, several) }, inform: { papers: times(2, inform) }, extended: { papers: times(2, extended) }, sources: { tasks: times(6, message) }, writing: { tasks: times(6, essay) },
});
