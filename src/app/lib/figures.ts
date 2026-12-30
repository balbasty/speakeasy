/** What a writing task shows: a line graph, a bar chart, a pie chart, a table, or the steps of a process. src/app/ui/Figures.tsx draws it. */
export interface Series { name: string; values: number[] }
/** Only where the labels are times. `from`: the index of the first label that is a forecast, so “now” is the one before it. `events`: what happened, in their order. `at` is the index of a label, or the half between two, such as 1.5. */
export interface Course { from?: number; events?: { at: number; text: string }[] }
export type Figure =
  | { type: 'line'; title: string; unit: string; across: string[]; series: Series[] } & Course
  | { type: 'bar'; title: string; unit: string; across: string[]; series: Series[] } & Course // unit: “%”, or what is counted, such as “thousand visitors”
  | { type: 'pie'; title: string; unit: string; parts: { name: string; value: number }[] }
  | { type: 'table'; title: string; head: string[]; rows: string[][] }
  | { type: 'steps'; title: string; steps: { name: string; text: string }[]; round?: true }; // round: the last one leads back to the first

/** Whether a value is a forecast. */
export const isAhead = ({ from }: Course, k: number): boolean => from !== undefined && k >= from;
/** When an event was, in the words of the labels. */
export const whenOf = (across: readonly string[], at: number): string => (Number.isInteger(at) ? across[at]! : `between ${across[Math.floor(at)]} and ${across[Math.ceil(at)]}`);
/** A number as people write it: 1,250 and 12.5. */
export const sayAs = (n: number, unit = ''): string => `${String(n).replace(/^\d+/, w => w.replace(/\B(?=(\d{3})+$)/g, ','))}${unit === '%' ? '%' : ''}`;
/** Four to six even steps from 0 to a little more than the most, in round numbers. */
export function ticksFor(most: number): number[] {
  if (!(most > 0)) return [0, 1]; const raw = most / 5, ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * ten).find(s => s >= raw - 1e-9)!, n = Math.ceil(most / step - 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => Number((i * step).toFixed(6)));
}
/** Every number in some words: “1,250” is 1250, and “2005” is 2005. */
export const numbersIn = (text: string): number[] => (text.match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) ?? []).map(x => Number(x.replaceAll(',', '')));
/** The values of a figure, which may be added and compared, and every other number in its words, such as a year. */
export function numbersOf(f: Figure): { values: number[]; others: number[] } {
  if (f.type === 'line' || f.type === 'bar') return { values: f.series.flatMap(s => s.values), others: [f.title, f.unit, ...f.across, ...f.series.map(s => s.name), ...(f.events ?? []).map(e => e.text)].flatMap(numbersIn) };
  if (f.type === 'pie') return { values: f.parts.map(p => p.value), others: [f.title, ...f.parts.map(p => p.name)].flatMap(numbersIn) };
  if (f.type === 'table') return { values: f.rows.flatMap(r => r.slice(1).flatMap(numbersIn)), others: [f.title, ...f.head, ...f.rows.map(r => r[0]!)].flatMap(numbersIn) };
  return { values: f.steps.flatMap(s => numbersIn(s.text)), others: [f.title, ...f.steps.map(s => s.name)].flatMap(numbersIn).concat(f.steps.map((_, i) => i + 1), f.steps.length) };
}
