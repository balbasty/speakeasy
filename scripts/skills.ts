import { skillsOfBank, touchedIn } from '../src/app/items/kinds.ts';
import { HEARD, ONCE, READS, SECTIONS, STUDIES, TIERS, TWICE, differs, sittingsOf, type Exam } from '../src/app/lib/types.ts';
import type { Skill } from '../src/config.ts'; // the type only: src/config.ts must not run before scripts/switch.ts

const ALL: readonly Skill[] = ['speaking', 'listening', 'reading', 'writing'];
export type Table = Record<string, readonly Skill[]>;
/** Exams whose content is still being written. Without its file, the build has nothing of such an exam: see SKILLS in src/config.ts. */
export const COMING: readonly string[] = ['ielts-ukvi', 'languagecert-academic', 'pte-academic', 'pte-home-a1', 'pte-home-a2', 'pte-home-b1', 'skills-b1', 'skills-b2'];

/** Which skills the content of an exam holds, or null for an exam that is not taken skill by skill. One of many short items can be here before any skill of it is whole: then none. */
export function skillsIn(e: Exam): Skill[] | null {
  if (e.bank) return skillsOfBank(e);
  if (!e.partly && !e.heard && !e.paper?.each) return null;
  const own = sittingsOf(e).map(s => s.skill); return ALL.filter(s => s === 'speaking' || (s === 'listening' ? !!e.heard : own.includes(s as 'reading')));
}

/** The skills of which an exam has something, but not all: see PARTLY in src/config.ts. */
export const partlyFrom = (exams: readonly Exam[], table: Table): Table => Object.fromEntries(exams.flatMap(e => { const has = e.bank && table[e.id], some = has ? touchedIn(e).filter(s => !has.includes(s)) : []; return some.length ? [[e.id, some]] : []; }));

/** The table of what Academic has, for `ACADEMIC` in src/config.ts. An exam without it is not in the table. */
export const academicFrom = (exams: readonly Exam[]): Table => Object.fromEntries(exams.flatMap(e => { const has = differs(e); return has.length ? [[e.id, has]] : []; }));

/**
 * The table of src/config.ts, from the content. `said` is for tests with the invented content, to build the app as it was before a skill came:
 * SKILLS=languagecert-general:speaking+listening,ielts-ukvi:speaking. An exam that is not named keeps all it has, and one without any skill is not in the app.
 */
export function skillsFrom(exams: readonly Exam[], said = ''): Table {
  const table: Table = Object.fromEntries(exams.flatMap(e => { const has = skillsIn(e); return has ? [[e.id, has]] : []; }));
  for (const one of said.split(',').filter(Boolean)) {
    const [id = '', list = ''] = one.split(':'), named = list.split('+').filter(Boolean), had = table[id];
    if (!had || !one.includes(':') || named.some(s => !had.includes(s as Skill)) || (named.length && had.includes('speaking') && !named.includes('speaking'))) throw new Error(`SKILLS has “${one}”. It must be an exam that is taken skill by skill, a colon, and skills that it has, with the speaking if it has that: ${Object.entries(table).map(([k, v]) => `${k}:${v.join('+')}`).join(',')}`);
    if (named.length) table[id] = had.filter(s => named.includes(s)); else delete table[id];
  }
  return table;
}

/** A made-up exam with only these skills, as if the others had not been written yet. `whole`: the minutes of the real exam. */
export function only(e: Exam, skills: readonly Skill[] | undefined, whole: number): Exam {
  const has = skillsIn(e) ?? [], left = ALL.filter(s => skills?.includes(s)), gone = has.filter(s => !left.includes(s)); if (!skills || !gone.length) return e;
  const x: Exam = { ...e, partly: { here: listed(left), missing: ALL.filter(s => !left.includes(s)), minutes: whole } }, drop = (...fields: (keyof Exam)[]) => { for (const f of fields) delete x[f]; };
  drop('whole'); if (gone.includes('listening')) drop('heard', ...HEARD, ...ONCE, ...TWICE); if (gone.includes('reading')) drop(...READS, ...SECTIONS, ...STUDIES, ...TIERS); if (gone.includes('writing')) drop('sources', 'writing', 'chart');
  const parts = (e.paper?.parts ?? []).filter(p => x[p.phase]), { academic, ...plan } = e.paper ?? { parts: [] }, other = differs(e).filter(s => !gone.includes(s)).length ? academic!.filter(p => x[p.phase]) : [];
  if (parts.length) x.paper = { ...plan, minutes: parts.reduce((n, p) => n + p.minutes, 0), parts, ...(other.length && { academic: other }) }; else drop('paper');
  if (e.apart) { const here = idsIn({ ...x, apart: [] }); x.apart = e.apart.map(g => g.filter(id => here.has(id))).filter(g => g.length > 1); } // what is alike with something that is gone
  return x;
}
/** Every id in the content. */
function idsIn(x: unknown, all = new Set<string>()): Set<string> {
  if (typeof x === 'object' && x) { if ('id' in x && typeof x.id === 'string') all.add(x.id); for (const v of Object.values(x)) idsIn(v, all); }
  return all;
}
/** “a, b and c” */
export const listed = (xs: readonly string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs.join());

/** What each exam is called in the description of the site and in the terms. */
const NAMES: Record<string, string> = { 'languagecert-general': 'LanguageCert General SELT', 'languagecert-academic': 'LanguageCert Academic SELT', 'ielts-ukvi': 'IELTS for UKVI', 'pte-academic': 'PTE Academic UKVI', 'pte-home-a1': 'PTE Home A1', 'pte-home-a2': 'PTE Home A2', 'pte-home-b1': 'PTE Home B1', 'skills-b2': 'Skills for English UKVI B2', 'skills-b1': 'Skills for English UKVI B1' };
/** Fills the places of a page that are marked with the id of such an exam, as in `{ielts-ukvi}`: “, IELTS for UKVI (…)”, with what the app has of it. Without the exam, nothing stands there. */
export function withSkills(html: string, table: Table): string {
  for (const [id, name] of Object.entries(NAMES)) if (html.includes(name)) throw new Error(`A page names ${name} outside its marked place, {${id}}`);
  const out = html.replace(/\{([a-z0-9-]+)\}/g, (_, id: string) => { const own = NAMES[id], has = table[id]; if (!own) throw new Error(`There is a place for “${id}”, which is no such exam`); return has ? `, ${own} (${amount(has)})` : ''; });
  return out;
}
const amount = (has: readonly Skill[]): string => (has.length === ALL.length ? 'all four skills' : has.length > 1 ? `only ${listed(has)}` : !has.length ? 'only a few exercises' : `only the ${listed(has)}`);
