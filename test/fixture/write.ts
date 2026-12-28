import type { Exam, WritingTask } from '../../src/app/lib/types.ts';

/** A made-up writing like that of LanguageCert General, for tests: eight tasks of each part, in the amounts that scripts/check-writing.ts asks for. */
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const FORMAL = ['formal email', 'review', 'report', 'formal letter'], FREE = ['informal email', 'story', 'article', 'description'];
const count = (t: string) => t.split(/\s+/).length;
const filled = (t: string, least: number) => { while (count(t) < least) t += ' So we go on, bit by bit.'; return t; };
const list = (id: string) => times(5, i => `Fake check ${i} for ${id}.`);

const first = (i: number): WritingTask => {
  const id = `reply-${i}`, genre = FORMAL[i % 4]!, points = ['first', 'second', 'third'].map(n => ({ point: `the ${n} fake thing in ${id}`, proof: `Here comes the ${n} thing of ${id}` }));
  return { id, title: `Fake reply ${i}`, subject: `fake reply ${i}`, genre, prompt: `You have read this fake notice. Write a ${genre} about it to the fake owner.`, given: { title: `Fake notice ${i}`, text: filled(`Fake fair number ${i} opens today.\n${times(9, k => `Fake rule ${k}: be kind.`).join(' ')}`, 40) }, cover: points,
    words: [100, 150], checklist: list(id), model: `Dear Fake Owner ${i},\n\n${filled(points.map(p => `${p.proof}.`).join(' '), 100)}\n\nYours, Fake Person` };
};
const second = (i: number): WritingTask => {
  const id = `free-${i}`, genre = FREE[i % 4]!;
  return { id, title: `Fake free text ${i}`, subject: `fake free ${i}`, genre, prompt: `Write a fake ${genre} about the day when number ${i} came to stay.`, words: [150, 200], checklist: list(id), model: `Hi Fake Friend ${i},\n\n${filled(`I've got fake news about number ${i}.`, 150)}\n\nBye for now` };
};
/** The same exam with a writing too. Nothing is missing then. */
export const withWriting = ({ partly: _, ...e }: Exam): Exam => ({
  ...e, paper: { minutes: 95, each: true, parts: [...e.paper!.parts, { phase: 'sources', minutes: 18, name: 'Write about a short text' }, { phase: 'writing', minutes: 27, name: 'Story, email or article' }] },
  sources: { tasks: times(8, first) }, writing: { tasks: times(8, second) },
});
