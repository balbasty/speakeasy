// Checks tasks for the writing of LanguageCert General or of IELTS for UKVI before they are in the content. Usage: node scripts/try-writing.ts [--exam ielts-ukvi] <file.json>
// The file has { "sources": { "tasks": […] }, "writing": { "tasks": […] } }. See docs/CONTENT.md.
import { readFileSync } from 'node:fs';
import type { Exam, PaperPlan } from '../src/app/lib/types.ts';
import { checkContent } from './check-content.ts';
import { checkExam } from './check-exam.ts';
import { listed, skillsIn } from './skills.ts';

const PARTS: Record<string, PaperPlan['parts']> = {
  'languagecert-general': [{ phase: 'sources', minutes: 18, name: 'Write about a short text' }, { phase: 'writing', minutes: 27, name: 'Story, email or article' }],
  'ielts-ukvi': [{ phase: 'sources', minutes: 20, name: 'Write a letter' }, { phase: 'writing', minutes: 40, name: 'Write an essay' }],
};
const args = process.argv.slice(2), at = args.indexOf('--exam'), id = at < 0 ? 'languagecert-general' : args.splice(at, 2)[1] ?? '', file = args[0], own = Object.hasOwn(PARTS, id) ? PARTS[id] : undefined;
if (!file || !own) { console.error(`Usage: node scripts/try-writing.ts [--exam ${Object.keys(PARTS).join('|')}] <file.json>`); process.exit(1); }
const read = (f: string | URL) => JSON.parse(readFileSync(f, 'utf8')) as Exam, { partly, ...exam } = read(new URL(`../content/${id}.json`, import.meta.url)), tasks = read(file);
const parts = [...(exam.paper?.parts ?? []).filter(p => p.phase !== 'sources' && p.phase !== 'writing'), ...own], missing = (partly?.missing ?? []).filter(s => s !== 'writing');
const here = [...skillsIn({ ...exam, ...(partly && { partly }) } as Exam)!.filter(s => s !== 'writing'), 'writing'];
const whole = { ...exam, ...(missing.length && { partly: { ...partly, here: listed(here), missing } }), ...tasks, paper: { minutes: parts.reduce((n, p) => n + p.minutes, 0), each: true, parts } } as Exam;
const form = checkExam(whole), errors = form.length ? form : checkContent(whole);
console.log(errors.length ? `${errors.join('\n')}\n\n${errors.length} problems.${form.length ? ' Lengths, tone and variety are checked when the form is right.' : ''}` : `No problems in ${whole.sources!.tasks.length + whole.writing!.tasks.length} tasks. A person must still read every task and every model answer.`);
process.exitCode = errors.length ? 1 : 0;
