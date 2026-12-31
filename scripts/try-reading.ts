// Checks papers for the reading of LanguageCert General, of LanguageCert Academic, of IELTS for UKVI or of Skills for English before they are in the content. Usage: node scripts/try-reading.ts [--exam ielts-ukvi|languagecert-academic|skills-b1|skills-b2] <file.json> …
// A file has { "words": { "papers": […] }, "missing": …, "texts": …, "reading": … }, or, for IELTS, any of "everyday", "workplace" and "article", or for Academic of "factual", "research" and "argued". For Skills for English, any of "several", "inform" and "extended". The papers of several files are checked together. For LanguageCert Academic, a file may have only some of the parts. See docs/CONTENT.md.
import { existsSync, readFileSync } from 'node:fs';
import { READS, SECTIONS, STUDIES, TIERS, type Exam, type ReadPhase, type ReadingPaper } from '../src/app/lib/types.ts';
import { wordCount } from '../src/app/lib/paper.ts';
import { ALONE, alone } from './alone.ts';
import { checkContent } from './check-content.ts';
import { checkExam } from './check-exam.ts';
import { checkReading } from './check-reading.ts';
import { checkSections } from './check-sections.ts';

type Papers = Partial<Record<ReadPhase, { papers: ReadingPaper[] }>>;
const args = process.argv.slice(2), at = args.indexOf('--exam'), id = at < 0 ? 'languagecert-general' : args.splice(at, 2)[1] ?? '', KINDS: Record<string, readonly ReadPhase[]> = { 'languagecert-general': READS, 'languagecert-academic': READS, 'ielts-ukvi': [...SECTIONS, ...STUDIES], 'skills-b1': TIERS, 'skills-b2': TIERS }, kinds = Object.hasOwn(KINDS, id) ? KINDS[id]! : [];
if (!args.length || !kinds.length) { console.error(`Usage: node scripts/try-reading.ts [--exam ${Object.keys(KINDS).join('|')}] <file.json> …`); process.exit(1); }
const read = (f: string | URL): unknown => JSON.parse(readFileSync(f, 'utf8')), from = new URL(`../content/${id}.json`, import.meta.url), exam = (ALONE.includes(id) || !existsSync(from) ? { id } : read(from)) as Exam, files = args.map(f => read(f) as Papers), errors: string[] = [];
for (const [i, f] of files.entries()) for (const k of Object.keys(f)) if (!kinds.includes(k as ReadPhase)) errors.push(`${args[i]}: “${k}” is no part of this reading. Its parts are ${kinds.join(', ')}`);
const mine: Papers = Object.fromEntries(kinds.flatMap(k => { const papers = files.flatMap(f => f[k]?.papers ?? []); return papers.length ? [[k, { papers }]] : []; })), there = kinds.filter(k => mine[k]), papers = there.flatMap(k => mine[k]!.papers);
let stopped = '';
const tell = () => { if (!errors.length) for (const p of papers) console.log(`${p.id}: ${p.texts.map(t => wordCount(`${t.title ?? ''} ${t.text}`)).join(' + ')} words, ${p.questions.map(q => q.type).join(', ')}`); };
if (ALONE.includes(id)) { const all = alone(id, mine, checkReading); errors.push(...all.errors); stopped = all.stopped; tell(); }
else if (id === 'ielts-ukvi' || kinds === TIERS) {
  // What the exam already has of these parts is left out, and what is said about the whole exam too, so that one section can be tried alone.
  errors.push(...checkExam({ ...exam, ...Object.fromEntries(kinds.map(k => [k, mine[k]])) }).filter(e => there.some(k => e.startsWith(`${k}.`) || e.startsWith(`${k}:`))));
  const known = new Map(kinds.flatMap(k => (mine[k] ? [] : exam[k]?.papers ?? []).map(p => [p.subject.toLowerCase(), p.id] as const))); for (const p of papers) { const same = known.get(String(p.subject).toLowerCase()); if (same) errors.push(`${p.id}: is about “${p.subject}”, like ${same}`); }
  try { checkSections({ id, ...mine } as unknown as Exam, (p, what) => { errors.push(`${p}: ${what}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: has ${n}, but needs ${least === most ? least : `${least} to ${most}`}`); }); } catch { stopped = ' Not everything could be checked, because the form is not right yet.'; }
  tell();
} else {
  const whole = { ...exam, ...mine } as Exam, form = checkExam(whole); errors.push(...form.length ? form : checkContent(whole)); if (form.length) stopped = ' Lengths and balance are checked when the form is right.';
}
if (!papers.length) errors.push('There are no papers');
const all = [...new Set(errors)]; console.log(all.length ? `${all.join('\n')}\n\n${all.length} problems.${stopped}` : `No problems in ${papers.length} paper${papers.length === 1 ? '' : 's'}. A person must still answer every question without the key.`);
process.exitCode = all.length ? 1 : 0;
