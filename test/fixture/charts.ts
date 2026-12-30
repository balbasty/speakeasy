import type { Figure } from '../../src/app/lib/figures.ts';
import type { Exam, WritingTask } from '../../src/app/lib/types.ts';

/** Made-up tasks for the first part of the writing of IELTS Academic: every kind of figure, small and as large as the rules allow. */
const count = (t: string) => t.split(/\s+/).length, filled = (t: string, least: number) => { while (count(t) < least) t += ' So the fake story goes on, bit by bit.'; return t; };
const wide = (n: number, of: string, long = 22) => Array.from({ length: n }, (_, i) => `${of} ${i + 1} `.padEnd(long, 'mnopqrst').slice(0, long));
export const FIGURES: Figure[][] = [
  [{ type: 'line', title: 'Fake tea in one fake office', unit: '%', across: ['2005', '2010', '2015', '2020'], series: [{ name: 'green', values: [20, 30, 45, 50] }, { name: 'black', values: [60, 50, 35, 25] }] }],
  [{ type: 'line', title: 'Visitors to four fake gardens on the fake island of Nowhere, in eight fake years', unit: 'thousand fake visitors', across: ['Jan 2001', 'Feb 2002', 'Mar 2003', 'Apr 2004', 'May 2005', 'Jun 2006', 'Jul 2007', 'Aug 2008'], series: wide(4, 'Garden').map((name, i) => ({ name, values: Array.from({ length: 8 }, (_, k) => 1200 + 400 * i + (k % 3) * 250) })) }],
  [{ type: 'bar', title: 'Fake bread in three fake towns', unit: 'fake loaves', across: ['Aville', 'Beton', 'Ceham'], series: [{ name: 'white', values: [12.5, 0, 40] }, { name: 'brown', values: [30, 22, 8] }] },
    { type: 'pie', title: 'Who eats the fake bread', unit: '%', parts: [{ name: 'children', value: 55 }, { name: 'adults', value: 30 }, { name: 'birds', value: 15 }] }],
  [{ type: 'bar', title: 'Fake hours in six fake jobs', unit: 'fake hours a week', across: wide(6, 'Job'), series: wide(3, 'Group').map((name, i) => ({ name, values: [40, 38.5, 1250, 20, 1, 9].map(v => v + i) })) }],
  [{ type: 'pie', title: 'Fake rubbish in the year 2010', unit: '%', parts: wide(6, 'Rubbish').map((name, i) => ({ name, value: [40, 25, 15, 10, 7.5, 2.5][i]! })) }, { type: 'pie', title: 'Fake rubbish in the year 2020', unit: '%', parts: wide(6, 'Rubbish').map((name, i) => ({ name, value: [2, 3, 5, 10, 20, 60][i]! })) }],
  [{ type: 'table', title: 'Fake trains', head: ['Line', ...wide(3, 'Column')], rows: wide(7, 'Train').map((t, i) => [t, `${i + 1},250`, ...wide(2, 'Cell')]) }],
  [{ type: 'steps', title: 'How a fake hat is made', steps: ['Wash', 'Dry', 'Press', 'Cut', 'Sew'].map(name => ({ name, text: `The fake wool goes through the part called ${name.toLowerCase()}.` })) }],
  [{ type: 'steps', title: 'The life of a fake bottle', round: true, steps: wide(9, 'Step', 24).map(name => ({ name, text: 'The fake bottle is moved from one very large fake building to another one, which is.'.replace('is.', 'is far.').slice(0, 90) })) }],
];
const chart = (figures: Figure[], i: number): WritingTask => {
  const id = `chart-${i + 1}`, points = ['an overview of the whole', 'the first change', 'the last change'].map((point, k) => ({ point: `${point} in fake report ${'abc'[k]}`, proof: `Here comes point ${'abc'[k]} of the fake report` }));
  return { id, title: `Fake chart ${'abcdefgh'[i]}`, subject: `fake chart ${'abcdefgh'[i]}`, genre: 'report', prompt: 'The picture shows some fake facts. Describe what matters most in it, and compare the fake figures where that is useful.', figures, features: points, words: [150], checklist: Array.from({ length: 5 }, (_, k) => `Fake check ${k + 1} for ${id}.`),
    model: `${points[0]!.proof}.\n\n${filled(`${points[1]!.proof}.`, 75)}\n\n${filled(`${points[2]!.proof}.`, 75)}` };
};
/** The same exam, now with the writing of Academic too. */
export const withCharts = (e: Exam): Exam => ({ ...e, name: e.name.replace(/General Training(?! or)/, 'General Training or Academic'), paper: { ...e.paper!, academic: [...(e.paper!.academic ?? []), { phase: 'chart', minutes: 20 }, { phase: 'writing', minutes: 40, name: 'Write an essay' }] }, chart: { tasks: FIGURES.map(chart) } });
