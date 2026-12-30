import type { Choosing, Exam, Listen, Questions, ReadingPaper, Turn, WritingTask } from '../../src/app/lib/types.ts';
import { FIGURES } from './charts.ts';

/** A made-up LanguageCert Academic, for tests: the made-up LanguageCert General, with all that is different here, in the amounts of scripts/check-heard.ts, check-reading.ts and check-writing.ts. */
type Of<T extends Questions['type']> = Extract<Questions, { type: T }>;
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1)), count = (t: string) => t.split(/\s+/).length;
const MORE = ' So we go on, bit by bit.', filled = (t: string, least: number) => { while (count(t) < least) t += MORE; return t; };
const longer = (turns: Turn[], least: number): Turn[] => { const all = turns.map(t => ({ ...t })); for (let i = 1; all.reduce((n, t) => n + count(t.text), 0) < least; i++) all[i % all.length]!.text += MORE; return all; };

/* ---------- Listening ---------- */
const heardFor = (x: Listen, least: number): Listen => ({ ...x, recording: { ...x.recording, turns: longer(x.recording.turns, least) } });
/** Whole sentences, and two of the lines have no gap. */
const padded = (x: Listen): Listen => {
  const q = x.questions as Of<'gaps'>, items = q.groups[0]!.items.map((i, k) => ({ ...i, sentence: `Fake fact ${k + 1} names the ___ here.` })), lines = items.map(i => i.sentence.replace('___', `[${i.n}]`));
  return { ...heardFor(x, 590), questions: { ...q, groups: [{ heading: q.groups[0]!.heading!, text: ['This fake line has no gap.', ...lines.slice(0, 4), 'Nor has this fake one.', ...lines.slice(4)].join('\n'), items }] } };
};
/** Somebody leads the talk of a woman and a man, and has the voice of one of the two kinds. */
const three = (x: Listen, k: number): Listen => heardFor({ ...x, recording: { ...x.recording, speakers: [{ sex: k % 2 ? 'm' : 'f', as: k % 2 ? 'tutor' : 'presenter' }, { sex: 'f' }, { sex: 'm' }], turns: x.recording.turns.map((t, i) => ({ ...t, by: i % 3 })) } }, 640);

/* ---------- Reading ---------- */
const one = <T extends Questions['type']>(p: ReadingPaper, type: T) => p.questions.find(q => q.type === type) as Of<T>;
const words = (p: ReadingPaper): ReadingPaper => ({ ...p, texts: p.texts.map(t => ({ ...t, text: filled(t.text!, 150) })) });
/** Two sentences are left over, others in each paper, and each of them is in the reasons of some gap. */
const missing = (p: ReadingPaper, k: number): ReadingPaper => {
  const q = one(p, 'insert'), swap = k ? 'B' : '', spare = k ? ['D', 'B'] : ['E', 'H'];
  return { ...p, texts: p.texts.map(t => ({ ...t, text: t.text!.split('\n\n').map(x => filled(x, 64)).join('\n\n') })), questions: [{ ...q, options: [...'ABCDEFGH'].map(letter => ({ letter, text: `Fake lost sentence ${letter} belongs to set ${k + 1}.` })),
    items: q.items.map((i, n) => ({ ...i, answer: i.answer === swap ? 'H' : i.answer, not: { [spare[n % 2]!]: `Fake reason why this does not fit in ${i.n}.` } })), unused: spare.map(letter => ({ letter, why: `Fake reason why ${letter} fits nowhere.` })) }] };
};
const texts = (p: ReadingPaper): ReadingPaper => ({ ...p, texts: p.texts.map(t => ({ ...t, text: filled(t.text!, 150) })) });
const FRUIT = ['lemon', 'melon', 'grape', 'peach', 'berry', 'mango'], RIGHT = ['dacbda', 'cdabcd'];
/** Four answers for each question. */
const long = (p: ReadingPaper, k: number): ReadingPaper => ({ ...p, texts: p.texts.map(t => ({ ...t, text: t.text!.split('\n\n').map(x => filled(x, 112)).join('\n\n') })), questions: [{ type: 'choose', items: one(p, 'choose').items.map((i, n): Choosing => {
  const answer = RIGHT[k]![n]!; return { ...i, answer, why: `Fake reason why ${answer} is right in ${i.n}.`, options: [...'abcd'].map((l, at) => (l === answer ? `Tick ${['these', 'this one here', 'this'][i.n % 3]} for number ${i.n}` : `Fake ${FRUIT[(i.n + at) % 6]} for number ${i.n}`)), not: Object.fromEntries([...'abcd'].filter(l => l !== answer).map(l => [l, `Fake reason why ${l} is wrong in ${i.n}.`])) };
}) }] });

/* ---------- Writing ---------- */
const NAME = 'abcdefgh', list = (id: string) => times(5, i => `Fake check ${i} for ${id}.`);
/** Two points or three, and some tasks have a short text too. */
const report = (i: number): WritingTask => {
  const letter = NAME[i - 1]!, id = `report-${letter}`, cover = ['main change', 'likely reason', 'likely future'].slice(0, i % 3 ? 3 : 2).map(w => ({ point: `the ${w} in fake report ${letter}`, proof: `This is the ${w} of report ${letter}` }));
  const features = ['an overview of the whole', 'the first difference', 'the last difference'].map(w => ({ point: `${w} in fake report ${letter}`, proof: `Here I name ${w} of report ${letter}` }));
  return { id, title: `Fake report ${letter}`, subject: `fake report ${letter}`, genre: 'report', prompt: 'You study at a fake college. Look at the fake figure below, and write a report about it for the head of the fake library.', figures: FIGURES[i - 1]!, features, ...(i % 2 && { given: { title: 'Fake news', text: times(6, n => `Fake sentence ${NAME[n]!} is about the fake college.`).join(' ') } }), cover, words: [150, 200], checklist: list(id),
    model: `${features[0]!.proof}.\n\n${filled(features.slice(1).map(f => `${f.proof}.`).join(' '), 70)}\n\n${filled(cover.map(c => `${c.proof}.`).join(' '), 75)}` };
};
const essay = (i: number): WritingTask => {
  const letter = NAME[i - 1]!, id = `view-${letter}`;
  return { id, title: `Fake view ${letter}`, subject: `fake view ${letter}`, genre: 'essay', prompt: `Some fake people think that every student needs the letter ${letter}. Others do not. Discuss both fake views, and give your own opinion.`, words: [250], about: true, checklist: list(id),
    model: `The letter ${letter} is a fake letter.\n\n${filled('One reason is easy to see.', 115)}\n\n${filled('Another reason is not.', 115)}\n\nIn short, it is only a letter.` };
};

/** The same exam as LanguageCert Academic. */
export function withFigures(e: Exam): Exam {
  const minutes = (all: readonly { minutes: number }[], ...ms: number[]) => all.map((p, i) => ({ ...p, minutes: ms[i]! })) as never, each = (x: { items: Listen[] }, f: (y: Listen, k: number) => Listen) => ({ items: x.items.map(f) }), papers = (x: { papers: ReadingPaper[] }, f: (p: ReadingPaper, k: number) => ReadingPaper) => ({ papers: x.papers.map(f) });
  const heard = e.heard!; if (!('numbers' in heard.lines)) throw new Error('Only for a listening that is heard twice');
  return {
    ...e, id: 'languagecert-academic', name: 'Fake exam with figures', source: 'https://selt.languagecert.org/academic-b1-c2-test',
    mock: { ...e.mock, minutes: 14, parts: minutes(e.mock.parts, 3, 2, 4, 5) },
    talk: { ...e.talk!, prepare: 60, topics: e.talk!.topics.map((t, i) => ({ ...t, figures: FIGURES[i * 2]! })) },
    heard: { ...heard, minutes: 40, parts: minutes(heard.parts, 5, 14, 10, 11) } as typeof heard,
    finish: each(e.finish!, x => heardFor(x, 28)), dialogues: each(e.dialogues!, x => heardFor(x, 150)), notes: each(e.notes!, padded), debate: each(e.debate!, three),
    paper: { minutes: 100, each: true, parts: [...e.paper!.parts.filter(p => p.phase !== 'sources' && p.phase !== 'writing'), { phase: 'sources', minutes: 20, name: 'Report on figures' }, { phase: 'writing', minutes: 30, name: 'Essay' }] },
    words: papers(e.words!, words), missing: papers(e.missing!, missing), texts: papers(e.texts!, texts), reading: papers(e.reading!, long),
    sources: { tasks: times(8, report) }, writing: { tasks: times(8, essay) },
  };
}
