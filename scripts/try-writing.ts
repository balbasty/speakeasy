// Checks tasks for the writing of LanguageCert General, of LanguageCert Academic, of IELTS for UKVI or of Skills for English before they are in the content. Usage: node scripts/try-writing.ts [--exam ielts-ukvi|languagecert-academic|skills-b1|skills-b2] <file.json>
// The file has { "sources": { "tasks": […] }, "writing": { "tasks": […] } }. For LanguageCert Academic, one of the two is enough. See docs/CONTENT.md.
import { readFileSync } from 'node:fs';
import type { Exam, PaperPlan } from '../src/app/lib/types.ts';
import { ALONE, alone, strange } from './alone.ts';
import { checkContent } from './check-content.ts';
import { checkExam } from './check-exam.ts';
import { checkWriting } from './check-writing.ts';
import { listed, skillsIn } from './skills.ts';

const MESSAGE_ESSAY: PaperPlan['parts'] = [{ phase: 'sources', minutes: 20, name: 'Write an email or a post' }, { phase: 'writing', minutes: 40, name: 'Write an essay' }];
const PARTS: Record<string, PaperPlan['parts']> = {
  'languagecert-general': [{ phase: 'sources', minutes: 18, name: 'Write about a short text' }, { phase: 'writing', minutes: 27, name: 'Story, email or article' }],
  'ielts-ukvi': [{ phase: 'sources', minutes: 20, name: 'Write a letter' }, { phase: 'writing', minutes: 40, name: 'Write an essay' }],
  'skills-b1': MESSAGE_ESSAY, 'skills-b2': MESSAGE_ESSAY,
};
const args = process.argv.slice(2), at = args.indexOf('--exam'), id = at < 0 ? 'languagecert-general' : args.splice(at, 2)[1] ?? '', file = args[0], own = Object.hasOwn(PARTS, id) ? PARTS[id] : undefined;
if (!file || !(own || ALONE.includes(id))) { console.error(`Usage: node scripts/try-writing.ts [--exam ${[...Object.keys(PARTS), ...ALONE].join('|')}] <file.json>`); process.exit(1); }
const read = (f: string | URL) => JSON.parse(readFileSync(f, 'utf8')) as Exam;
if (!own) {
  const mine = read(file), { errors, stopped } = alone(id, mine, checkWriting), all = [...strange(mine, ['sources', 'writing'], 'writing'), ...errors], tasks = [mine.sources, mine.writing].flatMap(x => x?.tasks ?? []); if (!tasks.length) all.push('There are no tasks');
  console.log(all.length ? `${all.join('\n')}\n\n${all.length} problems.${stopped}` : `No problems in ${tasks.length} task${tasks.length === 1 ? '' : 's'}. A person must still read every task and every model answer.`); process.exit(all.length ? 1 : 0);
}
const { partly, ...exam } = read(new URL(`../content/${id}.json`, import.meta.url)), tasks = read(file);
const parts = [...(exam.paper?.parts ?? []).filter(p => p.phase !== 'sources' && p.phase !== 'writing'), ...own], missing = (partly?.missing ?? []).filter(s => s !== 'writing');
const here = [...skillsIn({ ...exam, ...(partly && { partly }) } as Exam)!.filter(s => s !== 'writing'), 'writing'];
const whole = { ...exam, ...(missing.length && { partly: { ...partly, here: listed(here), missing } }), ...tasks, paper: { minutes: parts.reduce((n, p) => n + p.minutes, 0), each: true, parts } } as Exam;
const form = checkExam(whole), errors = form.length ? form : checkContent(whole);
console.log(errors.length ? `${errors.join('\n')}\n\n${errors.length} problems.${form.length ? ' Lengths, tone and variety are checked when the form is right.' : ''}` : `No problems in ${whole.sources!.tasks.length + whole.writing!.tasks.length} tasks. A person must still read every task and every model answer.`);
process.exitCode = errors.length ? 1 : 0;
