// Checks new texts for the speaking of IELTS for UKVI or of LanguageCert Academic before they are in the content, and without sounds. Usage: node scripts/try-speaking.ts [--exam ielts-ukvi|languagecert-academic] <file.json>
// The file is the whole exam, as it will be in content/<exam>.json. For LanguageCert Academic, it can also have only some of "personal", "roleplay", "aloud" and "talk". See docs/CONTENT.md.
import { readFileSync, readdirSync } from 'node:fs';
import { linesOf, type Exam } from '../src/app/lib/types.ts';
import { ALONE, alone, strange } from './alone.ts';
import { checkContent } from './check-content.ts';
import { RULES, checkExam } from './check-exam.ts';

const args = process.argv.slice(2), at = args.indexOf('--exam'), id = at < 0 ? 'ielts-ukvi' : args.splice(at, 2)[1] ?? '', file = args[0], EXAMS = ['ielts-ukvi', ...ALONE];
if (!file || !EXAMS.includes(id)) { console.error(`Usage: node scripts/try-speaking.ts [--exam ${EXAMS.join('|')}] <file.json>`); process.exit(1); }
const read = (f: string | URL) => JSON.parse(readFileSync(f, 'utf8')) as Exam, whole = read(file), folder = new URL('../content/', import.meta.url);
/** The ids that progress is stored by. No two exams may share one. Those of lines do not count, because each exam has its own sounds. */
const idsOf = (x: unknown): string[] => (Array.isArray(x) ? x.flatMap(idsOf) : x && typeof x === 'object' ? [...('id' in x && typeof x.id === 'string' && !('text' in x) ? [x.id] : []), ...Object.values(x).flatMap(idsOf)] : []);
/** Some parts only. What would count the others is left out. */
const COUNTS: Record<string, string> = { personal: 'personal.areas', roleplay: 'plays that', aloud: 'aloud.passages', talk: 'talk.topics' };
if (ALONE.includes(id) && !('id' in whole)) {
  const frame = { greeting: [], closing: [], mock: { minutes: 0, start: [], end: [], parts: [] }, partly: { here: 'speaking', missing: [], minutes: 0 } }, others = Object.entries(COUNTS).flatMap(([k, n]) => (k in whole ? [] : [`${id} ${n}`]));
  const { errors, stopped } = alone(id, whole, (e, bad) => { for (const x of checkContent({ ...frame, ...e })) if (!others.some(n => x.startsWith(n))) bad(...(x.slice(id.length + 1).split(/: (.*)/s) as [string, string])); }), all = [...strange(whole, RULES[id]!.phases, 'speaking'), ...errors];
  console.log(all.length ? `${all.join('\n')}\n\n${all.length} problems.${stopped}` : `No problems in ${Object.keys(whole).join(', ')}. A person must still read every question after “yes”, “no”, “it depends” and “I don't know”.`); process.exit(all.length ? 1 : 0);
}
const form = whole.id === id ? checkExam(whole) : [`id: must be “${id}”`], errors = form.length ? form : checkContent(whole);
if (!form.length) { const mine = new Set(idsOf([whole.personal, whole.roleplay, whole.aloud, whole.talk, whole.conversation])); for (const f of readdirSync(folder).filter(f => f.endsWith('.json') && f !== `${id}.json` && f !== 'general.json')) for (const id of new Set(idsOf(read(new URL(f, folder))))) if (mine.has(id)) errors.push(`“${id}” is also an id in content/${f}`); }
console.log(errors.length ? `${errors.join('\n')}\n\n${errors.length} problems.${form.length ? ' Lengths, amounts and wording are checked when the form is right.' : ''}` : `No problems in ${whole.personal!.areas.length} subjects, ${whole.talk!.topics.length} ${whole.conversation ? `cards and ${whole.conversation.areas.length} discussions` : `talks and ${whole.aloud!.passages.length} texts to read aloud`}, with ${linesOf(whole).length} lines to record. A person must still read every question after “yes”, “no”, “it depends” and “I don't know”.`);
process.exitCode = errors.length ? 1 : 0;
