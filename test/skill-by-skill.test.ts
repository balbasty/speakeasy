import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { only } from '../scripts/skills.ts';
import { inSet, pickSet } from '../src/app/lib/listen.ts';
import { areaOf, planOf } from '../src/app/lib/mock.ts';
import { chosenFor } from '../src/app/lib/paper.ts';
import { legsOf, shortOf } from '../src/app/lib/phases.ts';
import { phasesOf, sittingsOf, type Exam } from '../src/app/lib/types.ts';
import { avoiding } from '../src/app/lib/whole.ts';
import type { Skill } from '../src/config.ts';
import { scholar } from './fixture/content.ts';

/** LanguageCert Academic, whose skills come one by one. All of this has to be right before and after each of them. */
const A = 'languagecert-academic', ALL: Skill[] = ['speaking', 'listening', 'reading', 'writing'], real = JSON.parse(readFileSync(new URL(`../content/${A}.json`, import.meta.url), 'utf8')) as Exam;
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

describe('the pages about the exam', () => {
  afterAll(() => { vi.doUnmock('../src/config.ts'); vi.resetModules(); });
  /** What they would say with these skills. */
  const pages = async (have: Skill[]) => { vi.resetModules(); vi.doMock('../src/config.ts', async load => { const c = await load<typeof import('../src/config.ts')>(); return { ...c, SKILLS: { ...c.SKILLS, [A]: have } }; }); return { about: (await import('../src/app/screens/abouts.tsx')).ABOUT[A]!, how: (await import('../src/app/screens/brief.tsx')).BRIEF[A]!.how }; };
  it.each<[Skill[], string]>([[['speaking'], 'One examiner, on a screen. You are at a test centre.'], [['speaking', 'reading'], 'The reading is on a computer.'], [['speaking', 'writing'], 'The writing is on a computer.'], [['speaking', 'reading', 'writing'], 'The reading and the writing are on a computer.'], [ALL, 'The listening, the reading and the writing are on a computer.']])('have the parts of %j and no others', async (have, where) => {
    const { about, how } = await pages(have), said = JSON.stringify(about); expect(how).toContain(where); expect(Object.keys(about.parts).sort()).toEqual([...phasesOf(only(scholar(), have, 154))].sort()); expect(!!about.pen).toBe(have.includes('writing'));
    expect(said).not.toMatch(/undefined|false|for now|not here yet/); expect(/30 questions/.test(about.marks)).toBe(have.length > 2 || have.includes('reading')); expect(about.marks.includes('Listening and reading have 30 questions each')).toBe(have.length === 4);
    expect(about.not!.some(n => /only British/.test(n))).toBe(have.includes('listening')); expect(about.not!.some(n => /real events/.test(n))).toBe(have.includes('reading')); expect(about.not!.some(n => /checks your spelling/.test(n))).toBe(have.includes('writing')); expect(new Set(about.not).size).toBe(about.not!.length);
  });
});

describe('the whole mock exam', () => {
  it('is offered only with all four skills', () => { expect(legsOf(real).length).toBe(real.partly ? 0 : 4); expect(legsOf(only(scholar(), ['speaking', 'reading', 'writing'], 154))).toEqual([]); expect(sittingsOf(real).map(s => [s.skill, s.minutes])).toEqual([['reading', 50], ['writing', 50]]); });
  it('is never about the same thing twice, in whatever skills are here', () => {
    /** Everything that one exam draws, one skill after the other. `free`: without the list of what is alike. */
    const drawn = (seed: number, free: boolean) => {
      const taken: string[] = [], often = () => (free ? () => 0 : avoiding(real, () => 0, [...taken])), random = chance(seed); if (real.heard) taken.push(...inSet(real, pickSet(real, often(), [], random)).map(t => t.item.id));
      for (const s of sittingsOf(real)) { const c = chosenFor(real, often(), random); taken.push(...s.parts.map(p => c[p.phase]!)); }
      taken.push(...planOf(free ? { ...real, apart: undefined } : real, often(), random).parts.flatMap(p => p.script?.ids ?? [])); return new Set([...taken, ...taken.flatMap(id => areaOf(real, id) ?? [])]);
    };
    const met = new Set<string>(), alike = (all: Set<string>) => real.apart!.filter(g => g.filter(id => all.has(id)).length > 1); let clash = 0;
    for (let seed = 1; seed <= 400; seed++) { const all = drawn(seed, false); expect(alike(all), String(seed)).toEqual([]); for (const id of all) met.add(id); if (alike(drawn(seed, true)).length) clash++; }
    for (const id of real.apart!.flat()) expect(met.has(id), `${id} still comes`).toBe(true); expect(clash).toBeGreaterThan(100); // without the list they do meet
  });
});

it('says in Practise what its reading and its writing are', () => {
  expect(shortOf(real, 'missing')).toContain('from eight'); expect(shortOf(real, 'sources')).toContain('write a report'); expect(shortOf(real, 'writing')).toBe('You write an essay about an opinion, an argument or a problem.');
  expect(real.paper!.parts.map(p => p.name ?? '')).toEqual(['', '', 'Which text?', 'Long text', 'Report on figures', 'Essay']); expect(JSON.stringify(real)).not.toMatch(/[“”‘’]/);
});
