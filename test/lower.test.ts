import { describe, expect, it } from 'vitest';
import { checkCards } from '../scripts/check-cards.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { checkSections } from '../scripts/check-sections.ts';
import { checkWriting } from '../scripts/check-writing.ts';
import { skillsIn } from '../scripts/skills.ts';
import { byName, byProvider, otherLevels, type Offered } from '../src/app/lib/exams.ts';
import { scoreOf } from '../src/app/lib/paper.ts';
import { lengthOf, nameOf, shortOf, tiersIn } from '../src/app/lib/phases.ts';
import { scriptOf } from '../src/app/lib/script.ts';
import { flags } from '../src/app/screens/Choose.tsx';
import { ABOUT } from '../src/app/screens/abouts.tsx';
import { BRIEF } from '../src/app/screens/brief.tsx';
import { addPractice, chooseExam, newState, prepOf } from '../src/app/lib/state.ts';
import { has } from '../src/app/lib/skills.ts';
import { TIERS } from '../src/app/lib/types.ts';
import { lower, recorded } from './fixture/content.ts';
import { withTiers } from './fixture/tiers.ts';

// Skills for English at B1, and one exam that comes at two levels.
const e = lower(), upper = withTiers(recorded());
const said = (change: (x: any) => void) => {
  const x = structuredClone(e) as any; change(x); const errors = checkExam(x), bad = (p: string, what: string) => { errors.push(`${p}: ${what}`); }, amount = (p: string, n: number, least: number, most = least) => { if (n < least || n > most) bad(p, `has ${n}, but needs ${least} to ${most}`); };
  if (!errors.length) { checkSections(x, bad, amount); checkWriting(x, bad, amount); } return errors.join('\n');
};
const paper = (x: any, part: string, n = 0) => x[part].papers[n], box = (x: any) => paper(x, 'extended').questions[0];
/** The words of something that is drawn. */
const wordsIn = (x: any): string => (typeof x === 'string' ? x : Array.isArray(x) ? x.map(wordsIn).join(' ') : x?.props ? wordsIn(x.props.children) : '');

describe('Skills for English at B1', () => {
  it('has the times, the lengths and the texts of its level', () => {
    expect(said(() => {})).toBe(''); expect(skillsIn(e)).toEqual(['speaking', 'reading', 'writing']); expect(lengthOf(e)).toBe('The speaking takes 14 minutes, the reading 60, and the writing 60. The whole exam, with listening, takes 174 minutes.');
    expect(tiersIn(e)).toEqual({ texts: 10, each: 1, lettered: 0, typed: false }); expect(tiersIn(upper)).toEqual({ texts: 5, each: 2, lettered: 7, typed: true });
    expect(TIERS.map(p => nameOf(e, p))).toEqual(['Ten short texts', 'A text with information', 'A longer text']); expect(shortOf(e, 'several')).toBe('You read ten short texts, such as messages and notices, and answer one question about each.'); expect(shortOf(e, 'extended')).toBe('You read an article or a story, and answer ten questions.');
    expect([shortOf(upper, 'several'), shortOf(upper, 'extended')]).toEqual(['You read five short texts, such as reviews and blog posts, and answer two questions about each.', 'You read an article or a story with seven paragraphs, and answer ten questions.']);
  });
  it('gives 20 seconds for each answer, and four minutes for the talk', () => {
    const s = scriptOf(e, 'personal', () => 0, () => 0.4, undefined, { full: true })!; expect(s.moves.map(m => m.most)).toEqual([...Array(5).fill(10), ...Array(10).fill(20)]); expect(scriptOf(e, 'talk', () => 0, () => 0.4)!.moves.at(-1)!.most).toBe(240);
  });
  it('counts one mark for each word that completes a sentence', () => { const p = paper(e, 'extended'), right = Object.fromEntries(p.questions.flatMap((q: any) => q.items.map((i: any) => [i.id, i.answer]))); expect([scoreOf(p, right), scoreOf(p, { ...right, 'tale-1-q1': 'A' })]).toEqual([[10, 10], [9, 10]]); });
  it.each<[string, (x: any) => void, string]>([
    ['nine texts', x => { paper(x, 'several').texts.pop(); }, 'has 9, but needs 10'], ['two questions about a text', x => { const q = paper(x, 'several').questions[0]; q.items.push(q.items[0]); }, 'has 2, but needs 1'], ['a text of 90 words', x => { paper(x, 'several').texts[9].text += ' word'.repeat(40); }, 'ten-1 text 10, in words'],
    ['the times of B2', x => { x.personal.every.secs = [30, 30, 30, 30, 40]; }, 'must be [20,20,20,20,20]'], ['a talk of five minutes', x => { x.talk.most = 300; }, 'must be 240'], ['the length of a B2 essay', x => { x.writing.tasks[0].words = [150, 200]; }, 'must be [110, 130]'], ['a second text as long as at B2', x => { paper(x, 'inform').texts[0].text += ' word'.repeat(120); }, 'sheet-1, in words'],
    ['nine words to choose from', x => { box(x).options.length = 9; box(x).unused = box(x).unused.filter((u: any) => u.letter < 'J'); }, 'has 9, but needs 10 to 15'], ['a word that is not in the text', x => { box(x).options[11].text = 'zebra'; }, '“zebra”: is not a word of the text'], ['words in another order', x => { const o = box(x).options; [o[0].text, o[2].text] = [o[2].text, o[0].text]; }, 'the order of the alphabet'],
    ['a word that can come twice', x => { delete box(x).once; delete box(x).unused; }, 'each word completes one sentence at most'], ['a proof without the word', x => { box(x).items[0].proof = 'There was talk of bridge'; }, 'does not have “grandmother”'], ['a sentence with one of the words', x => { box(x).items[1].text = 'The kettle is a ___.'; }, 'among the words to choose from'],
  ])('stops at %s', (_, change, says) => { expect(said(change)).toContain(says); });
  it('has answers that fit into 20 seconds', () => { const x = structuredClone(e) as any, errors: string[] = []; x.personal.areas[0].questions[0].model = 'word '.repeat(60).trim(); checkCards(x, (p, w) => { errors.push(`${p}: ${w}`); }, (p, n, least, most = least) => { if (n < least || n > most) errors.push(`${p}: ${n}, not ${least} to ${most}`); }, () => {}, 26); expect(errors.join('\n')).toContain('near-1-1 model, in words: 60, not 34 to 50'); });
  it('says no more about the test than is known, and never speaks of an examiner', () => {
    const about = JSON.stringify(ABOUT['skills-b1']), brief = wordsIn([BRIEF['skills-b1']!.how, BRIEF['skills-b1']!.first, BRIEF['skills-b1']!.doubt]); expect(about + brief).not.toMatch(/examiner|you will pass|for now\b|undefined/i); expect(brief).toContain('speaking and listening only'); expect(brief).toContain('only outside the UK');
    for (const t of ['20 seconds', 'four minutes', ...(has('skills-b1', 'reading') ? ['ten short texts', 'between 70 and 100 words', 'between 110 and 130 words'] : [])]) expect(about).toContain(t); for (const t of ['30 seconds for', 'five minutes', '140', '200 words']) expect(about).not.toContain(t); expect(JSON.stringify(ABOUT['skills-b2'])).toContain('between 100 and 140 words');
  });
});

describe('an exam at two levels', () => {
  const one = (id: string, level: Offered['level'], name = 'Skills for English UKVI', provider = 'PSI', where?: string): Offered => ({ id, provider, name, level, skills: [], minutes: 1, listed: true, load: () => Promise.reject(), ...(where && { where }) }), b1 = one('x-1', 'B1', undefined, undefined, 'Far away'), b2 = one('x-2', 'B2', undefined, undefined, 'Far away'), other = one('y', 'B2', 'Another'), twin = one('z', 'B1', undefined, 'Else');
  it('is one entry with a button for each level, and each level knows the other', () => {
    const [psi] = byProvider([b2, other, b1, twin]).filter(g => g.provider === 'PSI'); expect(byName(psi!.exams).map(g => g.map(x => x.id))).toEqual([['x-1', 'x-2'], ['y']]);
    expect(otherLevels(b2, [b2, other, b1, twin])).toEqual([b1]); expect(otherLevels(other, [b2, other, b1, twin])).toEqual([]); expect(flags(b1, ['listening'])).toEqual(['Incomplete', 'Far away']); expect(flags(b2, [])).toEqual(['Far away']);
  });
  it('keeps what was done for each level, and nobody who has chosen one of them is moved', () => {
    const p = (id: string) => ({ id, at: 5, phase: 'talk' as const, about: [], secs: 60, turns: 1, ticked: [], missed: [], markedAt: 0 }), s = addPractice(chooseExam(newState(1), 'skills-b2'), 'skills-b2', p('a')), t = addPractice(chooseExam(s, 'skills-b1'), 'skills-b1', p('b'));
    expect(s.exam).toBe('skills-b2'); expect(t.exam).toBe('skills-b1'); expect([prepOf(t, 'skills-b2'), prepOf(t, 'skills-b1')].map(x => x.practices.map(y => y.id))).toEqual([['a'], ['b']]); expect(chooseExam(t, 'skills-b2').exams).toEqual(t.exams);
  });
});
