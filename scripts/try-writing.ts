// Checks tasks for the writing of LanguageCert General before they are in the content. Usage: node scripts/try-writing.ts <file.json>
// The file has { "sources": { "tasks": […] }, "writing": { "tasks": […] } }. See docs/CONTENT.md.
import { readFileSync } from 'node:fs';
import type { Exam } from '../src/app/lib/types.ts';
import { checkContent } from './check-content.ts';
import { checkExam } from './check-exam.ts';

const file = process.argv[2]; if (!file) { console.error('Usage: node scripts/try-writing.ts <file.json>'); process.exit(1); }
const read = (f: string | URL) => JSON.parse(readFileSync(f, 'utf8')) as Exam, { partly: _, ...exam } = read(new URL('../content/languagecert-general.json', import.meta.url)), tasks = read(file);
const whole = { ...exam, ...tasks, paper: { minutes: 95, each: true, parts: [...exam.paper!.parts.slice(0, 4), { phase: 'sources', minutes: 18, name: 'Write about a short text' }, { phase: 'writing', minutes: 27, name: 'Story, email or article' }] } } as Exam;
const form = checkExam(whole), errors = form.length ? form : checkContent(whole);
console.log(errors.length ? `${errors.join('\n')}\n\n${errors.length} problems.${form.length ? ' Lengths, tone and variety are checked when the form is right.' : ''}` : `No problems in ${whole.sources!.tasks.length + whole.writing!.tasks.length} tasks. A person must still read every task and every model answer.`);
process.exitCode = errors.length ? 1 : 0;
