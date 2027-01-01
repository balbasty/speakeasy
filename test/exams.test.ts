import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { withAcademic, withListening } from '../scripts/check-parts.ts';
import { BANKED } from '../scripts/check-items.ts';
import { skillsIn } from '../scripts/skills.ts';
import { worker } from '../scripts/worker.ts';
import { ALL, EXAMS, LIST, aboutNames, byProvider, inUse, levelOf, loadExam, offered, type Offered } from '../src/app/lib/exams.ts';
import { shortOf } from '../src/app/lib/phases.ts';
import { formOf } from '../src/app/items/forms.ts';
import { KIND_IDS } from '../src/app/items/types.ts';
import { FOUR, academicIn, isIn, missing, partlyOf, skillsOf, testedIn } from '../src/app/lib/skills.ts';
import { isPrepared, nextStep, oftenMissed } from '../src/app/lib/next.ts';
import { addPractice, changeDate, changeTopic, chooseExam, erase, keyOf, mergeStates, newState, parseState, preparing } from '../src/app/lib/state.ts';
import { SIGNS } from '../src/app/lib/topic.ts';
import { HEARD, ONCE, READS, SECTIONS, STUDIES, TIERS, TWICE, isRead, LEVELS, PAPERS, PHASES, SYLLABUS, helpOf, isLed, linesOf, minutesOf, phasesOf, totalOf, type Exam } from '../src/app/lib/types.ts';
import { ABOUT } from '../src/app/screens/abouts.tsx';
import { BRIEF } from '../src/app/screens/brief.tsx';
import { flags, listed, unlisted } from '../src/app/screens/Choose.tsx';
import { DOES } from '../src/app/screens/Models.tsx';
import { banked } from './fixture/bank.ts';
import { fixture, led, scripted, short, skilled } from './fixture/content.ts';

const PTE = isIn('pte-academic'), HOME = isIn('pte-home-b1'), HOME_A1 = isIn('pte-home-a1'), HOME_A2 = isIn('pte-home-a2'), UKVI = skillsOf('ielts-ukvi').length > 0, LCA = skillsOf('languagecert-academic').length > 0, SFE = skillsOf('skills-b2').length > 0, SFE_B1 = skillsOf('skills-b1').length > 0;
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the exams that the app offers', () => {
  it('gives each part of each exam its colour', () => { const css = read('../src/app/styles.css'); expect(PHASES.filter(p => !css.includes(`.part-${p} { --part: var(`))).toEqual([]); });
  it('are listed once each, and are not a set of the service worker', () => { const ids = EXAMS.map(e => e.id); expect(new Set(ids).size).toBe(ids.length); for (const id of ids) { expect(id).toMatch(/^[a-z][a-z0-9-]*$/); expect(['more', 'sounds', 'app']).not.toContain(id); } });
  it.each(EXAMS.filter(e => !BANKED.includes(e.id)))('has all that $id needs', ({ id, level, provider, minutes }) => {
    const e = JSON.parse(read(`../content/${id}.json`)) as Exam, syllabus = SYLLABUS[id]!, about = ABOUT[id]!, voice = new Set(readdirSync(new URL(`../public/audio/${id}/`, import.meta.url)));
    expect([e.id, e.level, syllabus.level]).toEqual([id, level, level]); expect(LEVELS).toContain(level); expect(e.name).toContain(provider); expect(BRIEF[id]!.settlement).toBeTruthy();
    expect(minutes).toBe(e.partly?.minutes ?? totalOf(e)); expect(`${e.name} `).toMatch(new RegExp(`^${provider} ${(e.paper?.academic ? offered(id).name : offered(id).name.replace(' or Academic', '')).replace(/[()]/g, '\\$&')} `)); expect((e.conversation?.areas ?? []).length).toBeGreaterThanOrEqual(e.conversation?.subjects ?? 0); for (const p of phasesOf(e)) expect(shortOf(e, p).replace('30 seconds', '')).not.toMatch(/undefined|\d/);
    expect(phasesOf(e).length).toBeGreaterThan(0); for (const p of phasesOf(e)) { expect(e[p], p).toBeDefined(); expect(about.parts[p]?.text, p).toBeTruthy(); expect(minutesOf(e, p)).toBeGreaterThan(0); }
    expect(Object.keys(about.parts).filter(p => (e.heard || ![...HEARD, ...ONCE, ...TWICE].includes(p as never)) && (phasesOf(e).some(isRead) || ![...READS, ...SECTIONS, ...STUDIES, ...TIERS].includes(p as never)) && (e.factual || !(STUDIES as readonly string[]).includes(p)) && (e.chart || p !== 'chart') && (e.sources || !['sources', 'writing'].includes(p))).sort()).toEqual(phasesOf(e).sort()); expect(BRIEF[id]!.how + about.marks + (about.pages ?? '')).not.toContain('undefined');
    const areas = (e.conversation?.areas ?? []).filter(a => !a.after); expect(areas.map(a => a.id).sort()).toEqual([...syllabus.areas].sort()); expect(Object.entries(SIGNS[id] ?? {}).map(([k, x]) => [k, x.name])).toEqual(id === 'ise-2' ? [] : syllabus.areas.map(a => [a, areas.find(x => x.id === a)!.title])); // the guide of ISE II has no rule against a topic from its areas
    for (const f of syllabus.functions) expect(DOES[f], f).toBeTruthy(); expect(linesOf(e).filter(l => !voice.has(`${l.id}.mp3`))).toEqual([]);
  });
  it('come from a file of their own, loaded when needed', async () => {
    expect((await loadExam('gese-7'))!.name).toBe(fixture().name); expect((await loadExam('gese-5'))!.name).toBe(led().name);
    expect(read('../src/app/lib/exams.ts')).not.toMatch(/^import .*#content/m); // or all of them would be in the first file that a visitor waits for
  });
});

describe('choosing an exam', () => {
  const S = (exam: string | null) => ({ ...newState(1), exam, examAt: exam ? 5 : 0 }), P = (at: number) => ({ id: `p-${at}`, at, phase: 'topic', about: [], secs: 60, turns: 2, ticked: [], missed: [], markedAt: 0 });
  it('is left to the learner while nothing says which one it is', () => { expect(preparing(newState())).toBe(null); expect(inUse(newState())).toBe(null); expect(preparing(changeTopic(newState(), 'gese-7', ' ', []))).toBe(null); });
  it('is not asked of somebody who has done something for one exam only', () => {
    for (const s of [addPractice(newState(), 'gese-5', P(3)), changeTopic(newState(), 'gese-5', 'Bees', []), changeDate(newState(), 'gese-5', '2027-01-01')]) { expect(inUse(s)).toBe('gese-5'); expect(s.exam).toBe(null); }
    expect(preparing(addPractice(changeTopic(newState(), 'gese-5', 'Bees', []), 'gese-7', P(3)))).toBe(null); // two exams: only the learner knows
    expect(inUse(parseState({ v: 1, createdAt: 1, updatedAt: 1, backupAt: null, resetAt: 0, practices: [P(3)], topic: { title: '', points: [], at: 0 }, prefsAt: 0, settings: { theme: 'system', text: 'normal', examDate: null } }))).toBe('gese-7');
  });
  it('keeps everything, and one that this version does not have stays chosen', () => {
    const s = changeTopic(addPractice(S('gese-7'), 'gese-7', P(3)), 'gese-7', 'Bees', ['wax']), t = chooseExam(s, 'gese-5'); expect(t.exams).toEqual(s.exams); expect(t.examAt).toBeGreaterThan(s.examAt); expect(inUse(t)).toBe('gese-5'); expect(chooseExam(t, 'gese-7')).toMatchObject({ exam: 'gese-7', exams: s.exams });
    expect([preparing(S('new-exam')), inUse(S('new-exam'))]).toEqual(['new-exam', null]);
  });
  it('is the last choice of any device, and is asked again after a deletion', () => {
    const a = chooseExam(S(null), 'gese-5'), b = chooseExam({ ...S(null), examAt: a.examAt }, 'gese-7'); expect(mergeStates(a, b).exam).toBe('gese-7'); expect(mergeStates(b, a).exam).toBe('gese-7');
    const gone = erase(a); expect(preparing(mergeStates(a, gone))).toBe(null); expect(preparing(mergeStates(chooseExam(gone, 'gese-7'), a))).toBe('gese-7');
  });
  it('from a long list, goes by who gives the exam and then by level', () => {
    const one = (id: string, provider: string, level: Offered['level']): Offered => ({ ...EXAMS[0]!, id, provider, level }), all = [one('a', 'Zed', 'C1'), one('b', 'Trinity', 'B2'), one('c', 'Alpha', 'B1'), one('d', 'Trinity', 'A1'), one('e', 'Alpha', 'B1')];
    expect(byProvider(all).map(g => [g.provider, g.exams.map(e => e.id)])).toEqual([['Alpha', ['c', 'e']], ['Trinity', ['d', 'b']], ['Zed', ['a']]]);
    expect(byProvider().map(g => [g.provider, g.exams.map(e => e.name)])).toEqual([['IELTS', ['Life Skills B1', ...(UKVI ? [academicIn('ielts-ukvi').length ? 'General Training or Academic (for UKVI)' : 'General Training (for UKVI)'] : [])]], ['LanguageCert', ['International ESOL SELT B1', 'General SELT', ...(LCA ? ['Academic SELT'] : [])]], ...(PTE || HOME || HOME_A1 || HOME_A2 ? [['Pearson', [...(HOME_A1 ? ['PTE Home'] : []), ...(HOME_A2 ? ['PTE Home'] : []), ...(HOME ? ['PTE Home'] : []), ...(PTE ? ['PTE Academic UKVI'] : [])]]] : []), ...(SFE ? [['PSI', [...(SFE_B1 ? ['Skills for English UKVI'] : []), 'Skills for English UKVI']]] : []), ['Trinity', ['GESE Grade 2', 'GESE Grade 3', 'GESE Grade 5', 'ISE II', 'GESE Grade 7']]]);
  });
  it('has a tag only for what is unusual: a skill that is missing, or not on the list of GOV.UK', () => {
    const on = offered('gese-5'), off = offered('gese-7'); expect([flags(on, []), flags(on, ['reading']), flags(off, []), flags(off, ['reading'])]).toEqual([[], ['Incomplete'], ['Not yet on the GOV.UK list'], ['Incomplete', 'Not yet on the GOV.UK list']]);
    for (const e of EXAMS) { expect(flags(e).some(f => f.includes('GOV.UK')), e.id).toBe(!e.listed); expect(flags(e).includes('Incomplete'), e.id).toBe(missing(e.id).length > 0 || academicIn(e.id).length === 1); expect(e.skills).toEqual(FOUR.filter(s => e.skills.includes(s))); }
    expect(missing('x', { x: ['speaking', 'writing'] })).toEqual(['listening', 'reading']); expect(missing('x', { x: FOUR })).toEqual([]); expect(missing('gese-5')).toEqual([]);
  });
  it('shows all that are finished, and knows each', () => { expect(ALL.filter(e => e.hidden)).toEqual([]); expect(EXAMS).toEqual(ALL); for (const e of ALL) expect(inUse(S(e.id))).toBe(e.id); });
  it('warns first where the level will soon not be enough for most people who want to settle, or where a part is missing', () => { expect(EXAMS.filter(e => BRIEF[e.id]!.first).map(e => e.id)).toEqual(['gese-2', 'gese-3', 'ielts-life-b1', 'languagecert-general', ...(LCA ? ['languagecert-academic'] : []), ...(UKVI ? ['ielts-ukvi'] : []), ...(PTE ? ['pte-academic'] : []), ...(HOME_A1 ? ['pte-home-a1'] : []), ...(HOME_A2 ? ['pte-home-a2'] : []), ...(HOME ? ['pte-home-b1'] : []), ...(SFE_B1 ? ['skills-b1'] : []), ...(SFE ? ['skills-b2'] : [])]); });
  it('says on Home too what the short text about settling may not leave out', () => { const doubts = EXAMS.filter(e => BRIEF[e.id]!.doubt).map(e => e.id); expect(doubts).toEqual(EXAMS.filter(e => e.skills.length === 4).map(e => e.id)); });
  it('says before anything else what is missing, where the app has only a part of an exam', async () => {
    for (const o of EXAMS) { const e = await o.load(); expect(!!o.levels, o.id).toBe(!!o.scores); if (e.bank) { expect(BRIEF[o.id]!.first).toBeTruthy(); expect(skillsIn(e), o.id).toEqual(skillsOf(o.id)); continue; } expect(e.partly?.missing ?? [], o.id).toEqual(missing(o.id)); expect(o.minutes, o.id).toBe(e.partly?.minutes ?? totalOf(e)); if (e.partly) { expect(BRIEF[o.id]!.first).toBeTruthy(); expect(skillsIn(e), o.id).toEqual(skillsOf(o.id)); } }
    expect(offered('languagecert-general').scores).toBe('For B2 you need 60 or more in each skill.'); expect([levelOf(offered('languagecert-general')), levelOf(offered('gese-7'))]).toEqual(['levels A2 to C1', 'level B2']);
  });
  it.runIf(UKVI)('claims no more about IELTS for UKVI than is known', () => {
    const o = offered('ielts-ukvi'), about = JSON.stringify(ABOUT['ielts-ukvi']), page = read('../src/app/screens/brief.tsx'), own = page.slice(page.indexOf("'ielts-ukvi': {"), page.indexOf("'ise-2': {")) + page.slice(page.indexOf('  ukvi: <>'), page.indexOf('  ielts: <>'));
    expect(o.scores).toBe('For B2 you need 5.5 in each skill.'); expect(own).toContain('The speaking and the listening are the same in both.'); expect(levelOf(o)).toBe('levels B1 to C2');
    expect(about).toContain('This one asks prepared questions.'); expect(about).toContain('unofficial'); expect(own).toContain('We found no date.'); expect(own).toContain('We do not know if your scores for reading and writing count too.'); expect(own).toContain('ask them before you book');
    expect(about + own).not.toMatch(/\bbands?\b|you will pass|ready for|you need (?:General|Academic)/i);
  });
  it.runIf(PTE)('claims no more about PTE Academic UKVI than is known', () => {
    const o = offered('pte-academic'), page = read('../src/app/screens/brief.tsx'), own = page.slice(page.indexOf("'pte-academic': {"), page.indexOf("'ise-2': {")) + page.slice(page.indexOf('  pte: <>'), page.indexOf('  ielts: <>')), all = own + read('../src/app/items/Pages.tsx') + read('../src/app/items/Round.tsx');
    expect([o.provider, o.scores, levelOf(o), o.minutes]).toEqual(['Pearson', 'For B2 you need 59 or more in each skill.', 'levels B1 to C2', 120]);
    for (const said of ['We do not know if your scores for reading and writing count too.', 'This app does not know if your scores for reading and writing count too.', 'for work and study visas', '26 March 2027', 'We found no date.', 'before you book']) expect(own).toContain(said);
    expect(all).not.toMatch(/you would pass|ready for the test|for now\b|your PTE score is/i); expect(read('../public/terms.html')).toContain('Pearson');
  });
  it.runIf(HOME)('claims no more about PTE Home than is known, and warns about the level first', () => {
    const o = offered('pte-home-b1'), page = read('../src/app/screens/brief.tsx'), pages = read('../src/app/items/Pages.tsx'), first = page.slice(page.indexOf("'pte-home-b1': {"), page.indexOf("'skills-b1': {")), last = page.slice(page.indexOf("  'pte-home': <>"), page.indexOf('  psi: <>')), said = pages.slice(pages.indexOf("'pte-home-b1': {"), pages.indexOf("'pte-home-a1': easySaid")), all = first + last + said;
    expect([o.provider, o.name, levelOf(o), o.minutes, o.listed, o.where, o.computer]).toEqual(['Pearson', 'PTE Home', 'level B1', 22, true, undefined, true]); expect(flags(o)).toEqual([]);
    expect(first.indexOf('most people need level B2')).toBeGreaterThan(0); expect(first.indexOf('most people need level B2')).toBeLessThan(first.indexOf('<Here')); for (const says of ['if they apply on 26 March 2027 or later', 'level B1 is accepted', 'For citizenship', 'BN(O)', 'We found no date.', 'The times here are our choice.', 'not in what']) expect(all).toContain(says);
    expect(all.replace('No examiner:', '')).not.toMatch(/examiner|PTE score|you will pass|ready for|for now\b|silence|reading|writing|on GOV\.UK list/i); expect(page.slice(page.indexOf('  pte: <>'), page.indexOf("  'pte-home': <>"))).toContain('PTE Home, which goes up to level B1');
  });
  it.each([
    ['A1', 22, ['for people who want their first family visa', 'GOV.UK asks for level A1 or higher', 'Some people do not need a test.', 'the sportsperson visa', 'asks for level A2', 'level A1 is not enough', 'https://www.gov.uk/sportsperson-visa/knowledge-of-english', 'https://www.gov.uk/representative-overseas-business/knowledge-of-english', 'We chose the time to speak.']],
    ['A2', 25, ['for people who have a family visa and want to stay longer', 'after two and a half years', 'GOV.UK asks for level A1', 'level A2 is not enough', 'We chose the times in this app.']],
  ] as const)('says who PTE Home %s is for, in easy words, and claims no more', (level, minutes, list) => {
    const id = `pte-home-${level.toLowerCase()}`; if (!isIn(id)) return; const o = offered(id), page = read('../src/app/screens/brief.tsx'), pages = read('../src/app/items/Pages.tsx'), cut = (t: string, a: string, b: string) => { const i = t.indexOf(a); expect(i, a).toBeGreaterThan(0); return t.slice(i, t.indexOf(b, i)); };
    const all = cut(page, 'const LOW', "';") + cut(page, `const USE_${level}`, ';\n') + cut(page, `const FIRST_${level}`, '</>;\n') + cut(page, `const SETTLE_${level}`, '</>;\n') + cut(page, `'${id}': { how`, '/></> },') + cut(page, `  '${id}': <>`, '</>,\n') + cut(pages, 'const easySaid', '});') + cut(pages, `'${id}': easySaid`, '),\n');
    expect([o.provider, o.name, levelOf(o), o.minutes, o.listed, o.where, o.computer]).toEqual(['Pearson', 'PTE Home', `level ${level}`, minutes, true, undefined, true]); expect(flags(o)).toEqual([]); expect(BRIEF[o.id]!.use).toBeTruthy();
    for (const says of [...list, 'https://www.gov.uk/uk-family-visa/knowledge-of-english', 'The facts are from Pearson’s website']) expect(all).toContain(says);
    expect(all.replace('speak with an examiner', '').replace('25 seconds to get ready for', '')).not.toMatch(/examiner|PTE score|(?<!if )you will pass|ready for|for now\b|silence|experimental|publish/i);
  });
  it('of many short items test the skills that stand in the list, and in the sentence about what is missing', () => { for (const e of EXAMS.filter(x => BANKED.includes(x.id))) { expect(formOf(e).tests, e.id).toEqual(e.skills); expect(testedIn(e.id), e.id).toEqual(e.skills); expect([...skillsOf(e.id), ...partlyOf(e.id)].every(s => e.skills.includes(s)), e.id).toBe(true); } });
  it.runIf(PTE)('has a name, a colour and a picture for each kind of item, and only the real ones in the content', () => {
    const css = read('../src/app/styles.css'), bank = JSON.parse(read('../content/pte-academic.json')) as { bank: { id: string }[] }; expect([...KIND_IDS, 'mixed'].filter(k => !css.includes(`.part-${k} { --part: var(`))).toEqual([]);
    const made = new Set(banked().bank.map(i => i.id)); expect(bank.bank.filter(i => made.has(i.id))).toEqual([]);
  });
  it.runIf(SFE)('claims no more about Skills for English than is known, and says where it can be taken', () => {
    const o = offered('skills-b2'), about = JSON.stringify(ABOUT[o.id]), page = read('../src/app/screens/brief.tsx'), own = page.slice(page.indexOf("'skills-b2': {"), page.indexOf("'ise-2': {")) + page.slice(page.indexOf('  psi: <>'), page.indexOf('  ielts: <>'));
    expect([o.provider, o.where, levelOf(o), o.minutes, o.computer]).toEqual(['PSI', 'Only outside the UK', 'level B2', 190, true]); expect(flags(o)).toEqual(['Only outside the UK']); expect(EXAMS.filter(e => e.where).map(e => e.id)).toEqual([...(SFE_B1 ? ['skills-b1'] : []), 'skills-b2']);
    for (const said of ['You can take this test only outside the UK.', 'We do not know if your results for reading and writing count too.', '26 March 2027', 'We found no date.', 'before you book']) expect(own).toContain(said); expect(about).toContain('unofficial'); expect(about).toContain('except the five fixed questions');
    expect(about + own).not.toMatch(/examiner|you will pass|ready for|for now\b/i); expect(read('../public/terms.html')).toContain('PSI');
  });
  it.runIf(LCA)('claims no more about LanguageCert Academic than is known', () => {
    const o = offered('languagecert-academic'), about = JSON.stringify(ABOUT[o.id]), page = read('../src/app/screens/brief.tsx'), own = page.slice(page.indexOf("'languagecert-academic': {"), page.indexOf("'ielts-ukvi': {")) + page.slice(page.indexOf('  academic: <>'), page.indexOf('  ukvi: <>'));
    expect([o.scores, levelOf(o), o.minutes]).toEqual(['For B2 you need 60 or more in each skill.', 'levels B1 to C2', 154]); expect(about).toContain('says 30 seconds to look at the text. All six'); expect(about).toContain('We do not know which comes first.');
    for (const said of ['does not say that the test is only for students', 'does not know if your scores for reading and writing count too', 'We found no date.', 'before you book']) expect(own).toContain(said); expect(about + own).not.toMatch(/you will pass|ready for|you need (?:this|Academic)/i);
  });
  it('says what the list on GOV.UK said, and when', () => {
    expect(EXAMS.map(e => [e.id, e.listed])).toEqual([['gese-2', true], ['gese-3', true], ['gese-5', true], ['languagecert-b1', true], ['ielts-life-b1', true], ['ise-2', true], ['languagecert-general', true], ...(LCA ? [['languagecert-academic', true]] : []), ...(UKVI ? [['ielts-ukvi', true]] : []), ...(PTE ? [['pte-academic', true]] : []), ...(HOME_A1 ? [['pte-home-a1', true]] : []), ...(HOME_A2 ? [['pte-home-a2', true]] : []), ...(HOME ? [['pte-home-b1', true]] : []), ...(SFE_B1 ? [['skills-b1', true]] : []), ...(SFE ? [['skills-b2', true]] : []), ['gese-7', false]]); expect(LIST.checked).toBe('2026-12-31'); expect(LIST.url).toMatch(/^https:\/\/www\.gov\.uk\//); expect(listed(offered('gese-5'))).toBe('On the GOV.UK list'); expect(listed(offered('gese-7'))).toBe('Not yet on the GOV.UK list');
    expect(unlisted(offered('gese-5'))).toBe(null); expect(unlisted(offered('gese-7'))).toBe('Trinity offers it for settlement applications from 26 March 2027, but the GOV.UK list of approved tests did not include it on 31 December 2026. Check the list before you book.'); expect(offered('gese-7').awaited!.url).toMatch(/^https:\/\/www\.trinitycollege\.com\//);
    const other = { ...offered('gese-7'), awaited: undefined }; expect(listed(other)).toBe('Not on the GOV.UK list'); expect(unlisted(other)).toMatch(/^It is good practice, but the GOV\.UK list/);
  });
});

describe('an exam with other parts', () => {
  const e = short(), done = (phase: 'topic' | 'interactive' | 'conversation', at: number, missed: string[] = [], about: string[] = []) => ({ id: `${phase}-${at}`, at, phase, about, secs: 60, turns: 2, ticked: [], missed: missed.map(m => keyOf(phase, m)), markedAt: 0 });
  it('names only its own', () => {
    expect(phasesOf(e)).toEqual(['topic', 'conversation']); expect([...phasesOf(fixture()), ...phasesOf(scripted()), 'report', 'ask', 'recordings', 'discuss', 'aloud', 'show', 'look', 'question', ...HEARD, ...ONCE, ...TWICE, ...PAPERS]).toEqual(PHASES); expect(phasesOf(skilled())).toEqual([...phasesOf(fixture()), 'report', 'reading', 'texts', 'sources', 'writing']); expect([minutesOf(e, 'topic'), minutesOf(e, 'interactive')]).toEqual([5, 0]); expect(helpOf(e, 'interactive')).toEqual({ checklist: [], phrases: [] });
    expect(linesOf(e).some(l => l.id.startsWith('task-'))).toBe(false); expect(aboutNames(e, ['task-1', 'education', 'gone'])).toEqual(['Fake area education']); expect(aboutNames(fixture(), ['task-1'])).toEqual(['Fake situation 1']); expect(aboutNames(null, ['education'])).toEqual([]);
  });
  it('asks for a whole form before the first practice, where the examiner needs one', () => {
    const l = led(), g = fixture(), five = ['a', 'b', 'c', 'd', 'e']; let s = changeTopic(changeTopic(newState(), l.id, 'Bees', ['wax', ' ', 'honey']), g.id, 'Bees', []);
    expect([isLed(l), isLed(g)]).toEqual([true, false]); expect(nextStep(s, l)).toBe('prepare'); expect(nextStep(s, g)).toBe('topic'); s = changeTopic(s, l.id, 'Bees', five); expect(nextStep(s, l)).toBe('topic'); expect(isPrepared({ title: '', points: five, at: 1 }, l)).toBe(true); expect(nextStep(newState(), scripted())).toBe('personal'); // nobody brings a topic to this one
    expect(nextStep(addPractice(changeTopic(newState(), l.id, 'Bees', []), l.id, done('topic', 5)), l)).toBe('conversation');
  });
  it('is never led to a part that it does not have', () => {
    let s = changeTopic(newState(), e.id, 'Bees', []); expect(nextStep(s, e)).toBe('topic'); s = addPractice(s, e.id, done('topic', 5)); expect(nextStep(s, e)).toBe('conversation'); s = addPractice(s, e.id, done('conversation', 6)); expect(nextStep(s, e)).toBe('topic');
    for (const at of [7, 8]) s = addPractice(s, e.id, done('interactive', at, ['Fake interactive check 1'])); expect(nextStep(s, e)).toBe('topic'); expect(oftenMissed(s, e)).toEqual([]); expect(oftenMissed(s, { ...fixture(), id: e.id })).toHaveLength(1);
  });
});

describe('the voices in the service worker', () => {
  /** Runs the worker with a store in memory. `say` is a message from a page. */
  function run() {
    const bytes = (n: number) => new Uint8Array(n).fill(n), voices = { 'gese-7': { 'audio/gese-7/a.mp3': bytes(1), 'audio/gese-7/b.mp3': bytes(2) }, other: { 'audio/other/a.mp3': bytes(3) } }, more = { 'audio/general/x.mp3': bytes(4) }, all: Record<string, Uint8Array> = { ...voices['gese-7'], ...voices.other, ...more };
    const on: Record<string, (e: unknown) => void> = {}, kept = new Map<string, unknown>(), told: Record<string, unknown>[] = [], asked: string[] = [], page = { postMessage: (m: Record<string, unknown>) => told.push(m) };
    const store = { put: async (k: string, v: unknown) => { kept.set(k, v); }, keys: async () => [...kept.keys()].map(url => ({ url })), match: async (k: string) => kept.get(k), delete: async (r: { url: string }) => kept.delete(r.url), addAll: async () => {} };
    const self = { addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; }, clients: { matchAll: async () => [page], claim: async () => {} }, registration: {}, navigator: {} };
    runInNewContext(worker(read('../src/app/sw.js'), 'v', [''], voices, more), { self, caches: { open: async () => store, keys: async () => [] }, location: { href: 'https://app.example/sw.js', origin: 'https://app.example' }, URL, Response, Request, crypto, Uint8Array, AbortSignal, fetch: async (url: string) => { asked.push(url.slice('https://app.example/'.length)); return new Response(all[asked.at(-1)!] as BodyInit); } });
    const wait = async (type: string, e: object) => { const jobs: Promise<unknown>[] = []; on[type]!({ ...e, waitUntil: (p: Promise<unknown>) => jobs.push(p) }); await Promise.all(jobs); };
    return { asked, told, kept, say: (data: object) => wait('message', { data, source: page }), activate: () => wait('activate', {}), tidy: () => wait('message', { data: { tidy: ['https://app.example/'] }, source: page }) };
  }
  it('are stored one at a time: only the one that the page asks for', async () => {
    const w = run(); await w.say({ other: 'fill' }); expect(w.asked).toEqual(['audio/other/a.mp3']); expect(w.told.at(-1)).toEqual({ other: { have: 1, total: 1, state: 'done', why: undefined } });
    await w.say({ 'gese-7': 'look' }); expect(w.told.at(-1)).toMatchObject({ 'gese-7': { have: 0, total: 2, state: 'part' } }); expect(w.asked).toHaveLength(1);
  });
  it('stay when another exam is chosen, and through an update', async () => { const w = run(); await w.say({ 'gese-7': 'fill' }); await w.say({ other: 'fill' }); expect(w.kept.size).toBe(3); w.kept.set('https://app.example/audio/gone.mp3?0', 0); await w.activate(); expect(w.kept.size).toBe(4); await w.tidy(); expect(w.kept.size).toBe(3); expect([...w.kept.keys()].every(k => /audio\/(gese-7|other)\//.test(k))).toBe(true); });
  it('still answer a page of the version before, which knows one voice', async () => {
    const w = run(); await w.say({ sounds: 'fill' }); expect(w.asked.sort()).toEqual(['audio/gese-7/a.mp3', 'audio/gese-7/b.mp3']); expect(w.told.at(-1)!.sounds).toEqual({ have: 2, total: 2, state: 'done', why: undefined });
    const n = w.told.length; await w.say({ 'gese-7': 'look', sounds: 'look' }); expect(w.told).toHaveLength(n + 1); // a new page says both, for a worker of the version before, and hears one answer
  });
});

describe('the listening with marked answers, in the notices', () => {
  const page = readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8');
  it('is there only when the content has it', () => { const on = withListening(page, true), off = withListening(page, false); expect(on).toContain('What you choose or type is never saved.'); expect(on).not.toContain('data-listening'); expect(off).not.toMatch(/listening with questions|listening mock/); expect(() => withListening('<p>For listening</p>', false)).toThrow(/speaks of/); });
  it('names the choice of Academic only when the app has it', () => { expect(withAcademic(page, true)).toContain('If you practise the Academic version of IELTS'); expect(withAcademic(page, true)).not.toContain('data-academic'); expect(withAcademic(page, false)).not.toContain('Academic'); });
});
