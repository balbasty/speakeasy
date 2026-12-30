import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkExam } from '../scripts/check-exam.ts';
import { only, skillsFrom, skillsIn, withSkills } from '../scripts/skills.ts';
import type { Skill } from '../src/config.ts';
import { hereOf, lengthOf, mockName, mockOf, wholeOf } from '../src/app/lib/phases.ts';
import { allFour, isHere } from '../src/app/lib/skills.ts';
import { HEARD, READS, phasesOf, sittingsOf } from '../src/app/lib/types.ts';
import { carded, fixture, general, hearing, reader, skilled, writer } from './fixture/content.ts';

const G = 'languagecert-general', ALL: Skill[] = ['speaking', 'listening', 'reading', 'writing'];
const page = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), have = (...skills: Skill[]) => only(writer(), skills, 142);

describe('the skills that the app has of an exam', () => {
  it('come from its content, and an exam that is taken as a whole has no such list', () => {
    expect([general(), hearing(), reader(), writer(), carded()].map(skillsIn)).toEqual([['speaking'], ['speaking', 'listening'], ['speaking', 'listening', 'reading'], ALL, ['speaking']]); expect([fixture(), skilled()].map(skillsIn)).toEqual([null, null]);
    expect(skillsFrom([fixture(), writer(), carded()])).toEqual({ [G]: ALL, 'ielts-ukvi': ['speaking'] });
  });
  it('can be fewer in a build for tests, or none', () => {
    const from = (said: string) => skillsFrom([fixture(), writer(), carded()], said); expect(from(`${G}:writing+speaking`)).toEqual({ [G]: ['speaking', 'writing'], 'ielts-ukvi': ['speaking'] }); expect(from(`ielts-ukvi:,${G}:speaking`)).toEqual({ [G]: ['speaking'] });
    for (const wrong of ['gese-7:speaking', 'ielts-ukvi', 'ielts-ukvi:speaking+writing', `${G}:reading`, `${G}:speaking+singing`]) expect(() => from(wrong), wrong).toThrow('It must be an exam');
  });
  it('leave out of the made-up exam what is not named, in any order', () => {
    expect(only(writer(), ALL, 142)).toEqual(writer()); expect(only(writer(), undefined, 142)).toEqual(writer()); expect(have('speaking')).toEqual(general()); expect(have('speaking', 'listening')).toEqual(hearing()); expect(have('speaking', 'listening', 'reading')).toEqual(reader());
    for (const [skills, minutes, left] of [[['speaking', 'writing'], 45, ['sources', 'writing']], [['speaking', 'reading'], 50, ['words', 'missing', 'texts', 'reading']], [['speaking', 'listening', 'writing'], 45, [...HEARD, 'sources', 'writing']]] as const) {
      const e = have(...skills); expect(checkExam(e), skills.join()).toEqual([]); expect(skillsIn(e)).toEqual(skills); expect(e.paper!.minutes).toBe(minutes); expect(phasesOf(e)).toEqual([...phasesOf(general()), ...left]); expect(hereOf(e)).toBe('speaking');
    }
    expect(READS.some(p => p in have('speaking', 'writing'))).toBe(false);
  });
  it('have a check that knows which of them are missing', () => {
    const e = have('speaking', 'writing'), said = (partly: object) => checkExam({ ...e, partly: { ...e.partly, ...partly } }).join('\n'); expect(e.partly).toEqual({ here: 'speaking and writing', missing: ['listening', 'reading'], minutes: 142 });
    expect(said({ here: 'speaking' })).toContain('must be “speaking and writing”'); expect(said({ missing: ['reading'] })).toContain('has 1, but needs 2'); expect(said({ missing: ['reading', 'writing'] })).toContain('partly.missing[1]: must be a skill that is not here'); expect(checkExam({ ...e, paper: { ...e.paper!, minutes: 95 } }).join()).toContain('paper.minutes: must be 45');
  });
  it('each have a mock exam of their own', () => { const e = have('speaking', 'writing'); expect([wholeOf(e), mockName(e), lengthOf(e)]).toEqual(['All of the speaking', 'Mock exam: speaking', 'The speaking takes 12 minutes, and the writing 45. The whole exam, with listening and reading, takes 142 minutes.']); expect(sittingsOf(e).map(s => mockOf(e, s))).toEqual([{ name: 'Mock exam: writing', path: 'paper/writing' }]); });
});

describe('what the app says of them', () => {
  // The words of LanguageCert General as they were while its skills came one by one.
  it.each<[Skill[], string, string]>([
    [['speaking'], 'This app has only the speaking part of this exam. Listening, reading and writing are not here yet.', 'only the speaking for now'],
    [['speaking', 'listening'], 'This app has the speaking and the listening of this exam. Reading and writing are not here yet.', 'only the speaking and the listening for now'],
    [['speaking', 'listening', 'reading'], 'This app has the speaking, the listening and the reading of this exam. Writing is not here yet.', 'speaking, listening and reading for now, and no writing yet'],
    [ALL, 'This app has exercises for all four skills of this exam: speaking, listening, reading and writing.', 'all four skills'],
    [['speaking', 'writing'], 'This app has the speaking and the writing of this exam. Listening and reading are not here yet.', 'only the speaking and the writing for now'],
  ])('%j', (skills, whole, site) => { expect(isHere(skills)).toBe(whole); expect(withSkills(`a{${G}}{ielts-ukvi} and b`, { [G]: skills })).toBe(`a, LanguageCert General SELT (${site}) and b`); });
  it('stands in a marked place of the description and of the terms', () => {
    for (const f of ['index.html', 'public/terms.html']) { expect(page(f)).toContain(`{${G}}{languagecert-academic}{ielts-ukvi}`); expect(withSkills(page(f), {})).not.toMatch(/(General|Academic) SELT|IELTS for UKVI|\{[a-z-]+\}/); expect(withSkills(page(f), { 'ielts-ukvi': ['speaking'] })).toContain('B1, IELTS for UKVI ('); expect(withSkills(page(f), { 'languagecert-academic': ['speaking'] })).toContain('B1, LanguageCert Academic SELT (only the speaking) and IELTS'); }
    expect(() => withSkills('LanguageCert General SELT', {})).toThrow('outside its marked place'); expect(() => withSkills('{gese-9}', {})).toThrow('no such exam');
  });
  it('knows if one of them is here with all four skills', () => { expect(allFour({})).toBe(false); expect(allFour({ a: ['speaking', 'listening', 'reading'], b: ['speaking'] })).toBe(false); expect(allFour({ a: ['speaking'], b: ['writing', 'reading', 'listening', 'speaking'] })).toBe(true); });
  it('leaves no pair behind of which only one is here', () => { const e = writer(), [a, b] = [e.talk!.topics[0]!.id, e.writing!.tasks[0]!.id], x = { ...e, apart: [...e.apart!, [a, b], [a, b, e.reading!.papers[0]!.id]] }; expect(only(x, ['speaking', 'listening'], 142).apart).toEqual(e.apart); expect(only(x, ['speaking', 'reading'], 142).apart).toEqual([...e.apart!, [a, e.reading!.papers[0]!.id]]); });
});
