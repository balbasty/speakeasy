import { describe, expect, it } from 'vitest';
import { checkExam } from '../scripts/check-exam.ts';
import { academicFrom, only, skillsIn } from '../scripts/skills.ts';
import { aboutNames } from '../src/app/lib/exams.ts';
import { MODULE_KEY, savedModule, saveModule } from '../src/app/lib/module.ts';
import { doneIn, nextStep } from '../src/app/lib/next.ts';
import { chosenFor } from '../src/app/lib/paper.ts';
import { mockOf, nameOf } from '../src/app/lib/phases.ts';
import { addPractice, newState, parseState, type Practice } from '../src/app/lib/state.ts';
import { SECTIONS, STUDIES, differs, inModule, partsHere, phasesOf, sittingsOf, totalOf, type Exam } from '../src/app/lib/types.ts';
import { complete, reader, studied } from './fixture/content.ts';

const e = studied(), study = inModule(e, 'academic'), phases = (x: Exam) => partsHere(x).map(p => p.phase);
const broken = (change: (x: any) => void) => { const x = structuredClone(e); change(x); return checkExam(x).join('\n'); };
const P = (phase: string, at: number, about: string[] = []): Practice => ({ id: `p-${at}`, at, phase, about, secs: 60, turns: 0, ticked: [], missed: [], markedAt: 0 }) as Practice;

describe('the reading of IELTS Academic', () => {
  it('has the right form, beside that of General Training', () => { expect(checkExam(e)).toEqual([]); expect(checkExam(complete())).toEqual([]); });
  it.each<[string, (x: any) => void, string]>([
    ['a section is not there', x => { delete x.argued; }, 'argued'],
    ['the plan leaves one out', x => { x.paper.academic.pop(); }, 'paper.academic'],
    ['a section has other minutes', x => { x.paper.academic[0].minutes = 25; }, 'paper.academic'],
    ['its papers are there, and no plan', x => { delete x.paper.academic; }, '“academic” is missing'],
    ['a text is short', x => { const t = x.factual.papers[0].texts[0]; t.text = t.text.split('\n\n').slice(0, 2).join('\n\n'); }, 'factual.papers[0]'],
    ['a question has another number', x => { const q = x.research.papers[0].questions[0]; (q.items ?? q.groups[0].items)[0].n = 13; }, 'research.papers[0]'],
  ])('is refused where %s', (_, change, says) => { expect(broken(change)).toContain(says); });
});

describe('General Training and Academic', () => {
  it('are not the same only where the content has both', () => { expect([differs(e), differs(complete()), differs(reader())]).toEqual([['reading'], [], []]); expect(academicFrom([e, complete(), reader()])).toEqual({ 'ielts-ukvi': ['reading'] }); });
  it('change the reading, and nothing else', () => {
    expect(inModule(e, 'general')).toBe(e); const plain = complete(); expect(inModule(plain, 'academic')).toBe(plain);
    expect(phases(study)).toEqual(phases(e).map(p => STUDIES[SECTIONS.indexOf(p as 'article')] ?? p)); expect(phases(inModule(study, 'general'))).toEqual(phases(study)); expect(totalOf(study)).toBe(totalOf(e));
    expect([e, study].map(x => sittingsOf(x).map(s => [s.minutes, mockOf(x, s)]))).toEqual(['Mock exam: reading', 'Mock exam: Academic reading'].map(name => [[60, { name, path: 'paper/reading' }], [60, { name: 'Mock exam: writing', path: 'paper/writing' }]]));
  });
  it('are both in the list of parts, whichever is chosen, and no name is there twice', () => { for (const x of [e, study]) { expect([...phasesOf(x)].sort()).toEqual([...phases(e), ...STUDIES].sort()); expect(new Set(phasesOf(x).map(p => nameOf(x, p))).size).toBe(phasesOf(x).length); } });
  it('go away together with the reading', () => {
    const all = skillsIn(e)!; expect(only(e, all, 165)).toEqual(e); const x = only(e, ['speaking', 'listening', 'writing'], 165); expect(differs(x)).toEqual([]); expect(x.paper).not.toHaveProperty('academic'); expect([...SECTIONS, ...STUDIES].filter(p => p in x)).toEqual([]); expect(checkExam(x)).toEqual([]);
    const y = only(e, ['speaking', 'reading'], 165); expect(differs(y)).toEqual(['reading']); expect(checkExam(y)).toEqual([]);
  });
});

describe('the choice between them', () => {
  const disk = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('is General Training until somebody changes it, and has a key of its own, which “Delete everything” takes', () => {
    const d = disk(), of = () => d; expect(savedModule(of)).toBe('general'); saveModule('academic', of); expect([...d.m]).toEqual([[MODULE_KEY, 'academic']]); expect(MODULE_KEY).toMatch(/^speakeasy:/); expect(savedModule(of)).toBe('academic'); saveModule('general', of); expect(d.m.size).toBe(0);
    d.m.set(MODULE_KEY, '<b>x</b>'); expect(savedModule(of)).toBe('general');
  });
  it('does no harm where the device keeps nothing', () => { const no = () => { throw new Error('no'); }; expect(savedModule(no)).toBe('general'); expect(() => saveModule('academic', no)).not.toThrow(); });
  it('gives the next step from the parts of that one', () => {
    const own = phases(e).filter(p => !SECTIONS.includes(p as 'article')), s = own.reduce((x, p, i) => addPractice(x, e.id, P(p, 10 + i)), newState(1)); expect(SECTIONS).toContain(nextStep(s, e)); expect(STUDIES).toContain(nextStep(s, study));
  });
});

describe('what was practised', () => {
  const s = [P('everyday', 5, ['daily-1']), P('factual', 6, ['facts-1'])].reduce((x, p) => addPractice(x, e.id, p), newState(1));
  it('stays in sight in both, each with its own part', () => { for (const x of [e, study]) expect(doneIn(s, e.id, x).map(p => p.phase)).toEqual(['everyday', 'factual']); expect(aboutNames(e, ['facts-1'])).toEqual([e.factual!.papers[0]!.title]); });
  it('is saved as before', () => { expect(s.v).toBe(5); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); });
  it('decides which paper comes next, in each section', () => { const next = chosenFor(study, () => 0); for (const p of STUDIES) expect(next, p).toHaveProperty(p); });
});
