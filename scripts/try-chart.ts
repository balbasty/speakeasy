// Checks tasks for the first writing part of IELTS Academic before they are in the content. Usage: node scripts/try-chart.ts <file.json> …
// A file has { "chart": { "tasks": […] } }. The tasks of several files are checked together. See docs/CONTENT.md.
import { readFileSync } from 'node:fs';
import type { Exam, WritingTask } from '../src/app/lib/types.ts';
import { checkCharts } from './check-charts.ts';
import { checkExam } from './check-exam.ts';

const args = process.argv.slice(2); if (!args.length) { console.error('Usage: node scripts/try-chart.ts <file.json> …'); process.exit(1); }
const read = (f: string | URL): unknown => JSON.parse(readFileSync(f, 'utf8')), exam = read(new URL('../content/ielts-ukvi.json', import.meta.url)) as Exam, errors: string[] = [], known = new Set((exam.chart?.tasks ?? []).map(t => t.id));
const tasks = args.flatMap(f => { const x = read(f) as Partial<Record<'chart', { tasks?: WritingTask[] }>>; for (const k of Object.keys(x)) if (k !== 'chart') errors.push(`${f}: “${k}” does not belong here`); return Array.isArray(x.chart?.tasks) ? x.chart.tasks : []; });
errors.push(...checkExam({ ...exam, chart: { tasks } }).filter(e => /^chart\b/.test(e))); const form = errors.length;
if (!form) checkCharts({ ...exam, chart: { tasks } }, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least === most ? least : `${least} to ${most}`}`); }, true);
for (const t of tasks) if (known.has(t.id)) console.log(`${t.id} is in the app already. This one was checked in its place.`);
if (!tasks.length) errors.push('There are no tasks');
console.log(errors.length ? `${errors.join('\n')}\n\n${errors.length} problems.${form ? ' Lengths and numbers are checked when the form is right.' : ''}` : `No problems in ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}. A person must still read every task and every model answer.`);
process.exitCode = errors.length ? 1 : 0;
