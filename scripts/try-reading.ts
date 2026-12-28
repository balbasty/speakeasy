// Checks papers for the reading of LanguageCert General before they are in the content. Usage: node scripts/try-reading.ts <file.json>
// The file has { "words": { "papers": […] }, "missing": …, "texts": …, "reading": … }. See docs/CONTENT.md.
import { readFileSync } from 'node:fs';
import { READS, type Exam } from '../src/app/lib/types.ts';
import { checkContent } from './check-content.ts';
import { checkExam } from './check-exam.ts';

const file = process.argv[2]; if (!file) { console.error('Usage: node scripts/try-reading.ts <file.json>'); process.exit(1); }
const read = (f: string | URL) => JSON.parse(readFileSync(f, 'utf8')) as Exam, exam = read(new URL('../content/languagecert-general.json', import.meta.url)), papers = read(file);
const whole = { ...exam, ...papers };
const form = checkExam(whole), errors = form.length ? form : checkContent(whole);
console.log(errors.length ? `${errors.join('\n')}\n\n${errors.length} problems.${form.length ? ' Lengths and balance are checked when the form is right.' : ''}` : `No problems in ${READS.reduce((n, p) => n + whole[p]!.papers.length, 0)} papers. A person must still answer every question without the key.`);
process.exitCode = errors.length ? 1 : 0;
