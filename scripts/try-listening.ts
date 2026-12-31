// Checks a set for the listening of IELTS for UKVI, of Skills for English or of LanguageCert Academic before it is in the content, and before it has any sound. Usage: node scripts/try-listening.ts [--exam ielts-ukvi|skills-b1|skills-b2|languagecert-academic] <file.json>
// The file has { "heard": …, "enquiry": { "items": […] }, "briefing": …, "tutorial": …, "lecture": … }. For Skills for English, the parts are "clips", "exchange" and "account", and "apart" can be there too. For LanguageCert Academic, it has any of "finish", "dialogues", "notes" and "debate", and "heard" once there is a whole set. See docs/CONTENT.md.
import { readFileSync } from 'node:fs';
import { wordCount } from '../src/app/lib/paper.ts';
import { HEARD, ONCE, TWICE, blocksOf, type Exam } from '../src/app/lib/types.ts';
import { ALONE, alone, strange } from './alone.ts';
import { checkHeard, saidIn } from './check-heard.ts';
import { RULES, checkExam } from './check-exam.ts';
import { checkOnce } from './check-once.ts';
import { checkTwice } from './check-twice.ts';
import { listed, skillsIn } from './skills.ts';

const args = process.argv.slice(2), at = args.indexOf('--exam'), id = at < 0 ? 'ielts-ukvi' : args.splice(at, 2)[1] ?? '', file = args[0], known = [...Object.entries(RULES).flatMap(([k, r]) => (r.once ?? r.twice ? [k] : [])), ...ALONE];
if (!file || !known.includes(id)) { console.error(`Usage: node scripts/try-listening.ts [--exam ${known.join('|')}] <file.json>`); process.exit(1); }
const read = (f: string | URL) => JSON.parse(readFileSync(f, 'utf8')) as Exam;
if (ALONE.includes(id)) {
  const mine = read(file), { errors, stopped } = alone(id, mine, checkHeard), all = [...strange(mine, ['heard', ...HEARD], 'listening'), ...errors], items = HEARD.flatMap(p => mine[p]?.items ?? []); if (!items.length) all.push('There are no recordings');
  if (!all.length) for (const x of items) console.log(`${x.id}: ${wordCount(saidIn(x.recording))} words, ${x.recording.turns.length} turns`);
  console.log(all.length ? `${all.join('\n')}\n\n${all.length} problems.${stopped}` : `No problems.${mine.heard ? '' : ' There is no “heard” yet, so the numbers of the questions and the balance of a whole set were not checked.'} A person must still read every question, and answer it from the page alone and from the words.`); process.exit(all.length ? 1 : 0);
}
const { partly, ...exam } = read(new URL(`../content/${id}.json`, import.meta.url)), mine = read(file);
const here = skillsIn({ ...exam, ...(partly && { partly }), heard: mine.heard ?? {} } as Exam)!, missing = (partly?.missing ?? []).filter(s => s !== 'listening');
const whole = { ...exam, ...(missing.length && { partly: { ...partly, here: listed(here), missing } }), ...mine } as Exam, errors = checkExam(whole);
// All of it at once, also what only a whole set can show. If the form is too far from right, the second half stops where it cannot go on.
let stopped = ''; try { (RULES[whole.id]!.twice ? checkTwice : checkOnce)(whole, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least === most ? least : `${least} to ${most}`}`); }); } catch { stopped = ' Not everything could be checked, because the form is not right yet.'; }
if (!errors.length) for (const p of RULES[whole.id]!.twice ? TWICE : ONCE) for (const x of whole[p]!.items) console.log(`${x.id}: ${wordCount(saidIn(x.recording))} words, ${blocksOf(x).map(q => q.type).join(' and ')}`);
console.log(errors.length ? `${[...new Set(errors)].join('\n')}\n\n${new Set(errors).size} problems.${stopped}` : 'No problems. A person must still read every question, and answer it from the page alone and from the words.');
process.exitCode = errors.length ? 1 : 0;
