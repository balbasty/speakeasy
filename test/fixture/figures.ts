import type { Figure } from '../../src/app/lib/figures.ts';
import type { Exam, Surprise, WritingTask } from '../../src/app/lib/types.ts';

/** Made-up figures with a forecast and with events, for a report with reasons and for a talk: small ones, and as large as the rules allow. */
const line: Figure = { type: 'line', title: 'Fake letters sent from one fake town', unit: 'fake letters a year', across: ['2005', '2010', '2015', '2020', '2025', '2030', '2035'], from: 5, events: [{ at: 1, text: 'The fake post office closes' }, { at: 2.5, text: 'Fake stamps cost twice as much' }, { at: 4.5, text: 'A new fake town is ready' }],
  series: [{ name: 'by hand', values: [900, 820, 610, 400, 310, 240, 200] }, { name: 'printed', values: [300, 450, 700, 880, 760, 700, 650] }] };
const bar: Figure = { type: 'bar', title: 'Fake seats in one fake library', unit: '%', across: ['2015', '2020', '2025', '2030', '2035'], from: 3, events: [{ at: 0.5, text: 'A fake café opens on the ground floor' }, { at: 2, text: 'The library stays open at night' }],
  series: [{ name: 'taken in the morning', values: [20, 35, 40, 55, 60] }, { name: 'taken at night', values: [0, 5, 30, 45, 0] }] };
const wide = (n: number, of: string, long: number) => Array.from({ length: n }, (_, i) => `${of} ${i + 1} `.padEnd(long, 'mnopqrst').slice(0, long));
const most: Figure = { type: 'line', title: 'Visitors to four fake gardens on the fake island of Nowhere, now and later', unit: 'thousand fake visitors', across: ['Jan 2001', 'Feb 2002', 'Mar 2003', 'Apr 2004', 'May 2005', 'Jun 2006', 'Jul 2007', 'Aug 2008'], from: 4, events: [0, 1, 3, 6.5].map((at, i) => ({ at, text: `Fake thing ${i + 1} with a very long name happens on all of the fake island`.slice(0, 70) })),
  series: wide(4, 'Garden', 22).map((name, i) => ({ name, values: Array.from({ length: 8 }, (_, k) => 1200 + 400 * i + (k % 3) * 250) })) };
const bars: Figure = { type: 'bar', title: 'Fake hours in six fake years', unit: 'fake hours a week', across: wide(6, 'Year', 22), from: 4, events: [0, 1.5, 3.5, 5].map((at, i) => ({ at, text: `Fake rule ${i + 1} begins` })), series: wide(3, 'Group', 22).map((name, i) => ({ name, values: [40, 38.5, 1250, 20, 1, 900].map(v => v + i) })) };
const one: Figure = { type: 'bar', title: 'Fake bread sold in a week', unit: 'fake loaves', across: ['2020', '2025', '2030'], from: 1, series: [{ name: 'bread', values: [120, 90, 60] }] };
const table: Figure = { type: 'table', title: 'What fake people say about it', head: ['They say', 'Share'], rows: [['I like it', '45%'], ['I do not mind', '35%'], ['I have no idea', '20%']] };
export const FIGURES: Figure[][] = [[line, table], [bar], [most], [bars], [one]];
/** What is given with the report. The second task has two points and no text. */
const given = { title: 'From a fake newspaper', text: 'Fake people say that the old way was better.\n\n“Nobody asked us,” says one of them.' };
const reports = (tasks: readonly WritingTask[]): WritingTask[] => tasks.slice(0, FIGURES.length).map((t, i) => {
  const cover = ['the most important changes', 'what the reasons may be', 'whether you agree with the forecast'].slice(0, i === 1 ? 2 : 3).map((point, k) => ({ point, proof: `Here comes fake point ${'abc'[k]}` }));
  const { given: _, style: __, ...rest } = t; return { ...rest, title: `Fake report ${'abcde'[i]}`, genre: 'report', prompt: 'Your fake tutor wants a report on this figure. Use what is given here.', words: [150, 200], cover, ...(i !== 1 && { given }), figures: FIGURES[i]!, features: cover.map(({ point, proof }, k) => ({ point: k ? `what matters in ${point}` : 'an overview of the whole', proof })), model: `${cover.map(c => `${c.proof}.`).join('\n\n')} ${'So the fake story goes on. '.repeat(24)}`.trim() };
});
/** An exam like LanguageCert General, but its talks and its first writing task are about figures. The lines keep their ids, so that they have sounds. */
export const withFigures = (e: Exam): Exam => ({ ...e,
  talk: { ...e.talk!, prepare: 60, topics: e.talk!.topics.map((t, i): Surprise => ({ ...t, figures: FIGURES[i % FIGURES.length]! })) },
  ...(e.sources && { sources: { tasks: reports(e.sources.tasks) } }) });
