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

/* ---------- The same for IELTS for UKVI: a letter without a short text, and an essay. “At least” so many words. ---------- */
const STYLES = ['personal', 'semi-formal', 'formal'] as const;
const letter = (i: number): WritingTask => {
  const id = `letter-${i}`, style = STYLES[i % 3]!, points = ['first', 'second', 'third'].map(n => ({ point: `explain the ${n} fake thing in ${id}`, proof: `Here comes the ${n} thing of ${id}` }));
  return { id, title: `Fake letter ${i}`, subject: `fake letter ${i}`, genre: 'letter', style, prompt: `The fake parcel number ${i} has come to the wrong house, and nobody knows why. Write a letter to its fake owner.`, cover: points, words: [150], checklist: list(id),
    model: `Dear Fake Owner ${i},\n\n${filled(`${style === 'personal' ? "I've got news. " : ''}${points.map(p => `${p.proof}.`).join(' ')}`, 150)}\n\nYours,\nFake Person` };
};
const essay = (i: number): WritingTask => {
  const id = `essay-${i}`;
  return { id, title: `Fake essay ${i}`, subject: `fake essay ${i}`, genre: 'essay', prompt: `Some fake people think that number ${i} is the best of all numbers. Do you agree with them? Give fake reasons, and some examples from your own fake life.`, words: [250], checklist: list(id),
    model: `Number ${i} is a fake number.\n\n${filled('One reason is easy to see.', 125)}\n\n${filled('Another reason is not.', 125)}\n\nIn short, it is only a number.` };
};
/** An exam with the speaking and this writing. */
export const withLetters = (e: Exam): Exam => ({
  ...e, partly: { here: 'speaking and writing', missing: ['listening', 'reading'], minutes: 165 }, paper: { minutes: 60, each: true, parts: [{ phase: 'sources', minutes: 20, name: 'Write a letter' }, { phase: 'writing', minutes: 40, name: 'Write an essay' }] },
  sources: { tasks: times(8, letter) }, writing: { tasks: times(8, essay) },
});
