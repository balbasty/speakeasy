// Checks new texts for the speaking of IELTS for UKVI before they are in the content, and without sounds. Usage: node scripts/try-speaking.ts <file.json>
// The file is the whole exam, as it will be in content/ielts-ukvi.json. See docs/CONTENT.md.
import { readFileSync, readdirSync } from 'node:fs';
import { linesOf, type Exam } from '../src/app/lib/types.ts';
import { checkContent } from './check-content.ts';
import { checkExam } from './check-exam.ts';

const file = process.argv[2]; if (!file) { console.error('Usage: node scripts/try-speaking.ts <file.json>'); process.exit(1); }
const read = (f: string | URL) => JSON.parse(readFileSync(f, 'utf8')) as Exam, whole = read(file), folder = new URL('../content/', import.meta.url);
/** The ids that progress is stored by. No two exams may share one. Those of lines do not count, because each exam has its own sounds. */
const idsOf = (x: unknown): string[] => (Array.isArray(x) ? x.flatMap(idsOf) : x && typeof x === 'object' ? [...('id' in x && typeof x.id === 'string' && !('text' in x) ? [x.id] : []), ...Object.values(x).flatMap(idsOf)] : []);
const form = whole.id === 'ielts-ukvi' ? checkExam(whole) : ['id: must be “ielts-ukvi”'], errors = form.length ? form : checkContent(whole);
if (!form.length) { const mine = new Set(idsOf([whole.personal, whole.talk, whole.conversation])); for (const f of readdirSync(folder).filter(f => f.endsWith('.json') && f !== 'ielts-ukvi.json' && f !== 'general.json')) for (const id of new Set(idsOf(read(new URL(f, folder))))) if (mine.has(id)) errors.push(`“${id}” is also an id in content/${f}`); }
console.log(errors.length ? `${errors.join('\n')}\n\n${errors.length} problems.${form.length ? ' Lengths, amounts and wording are checked when the form is right.' : ''}` : `No problems in ${whole.personal!.areas.length} subjects, ${whole.talk!.topics.length} cards and ${whole.conversation!.areas.length} discussions, with ${linesOf(whole).length} lines to record. A person must still read every question after “yes”, “no”, “it depends” and “I don't know”.`);
process.exitCode = errors.length ? 1 : 0;
