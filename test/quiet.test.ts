import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkGeneral } from '../scripts/check-general.ts';
import { ANSWER_MAX, inOrder, marks, plainly } from '../src/app/general/answers.ts';
import { allTexts, everything, inGaps, inPairs, inPoints, opening, quietRound, reviewRound, shuffle } from '../src/app/general/choose.ts';
import { general } from '../src/app/general/content.ts';
import { labelOf, taskOf } from '../src/app/general/label.ts';
import { mixRound } from '../src/app/general/mix.ts';
import { after, isQuiet, isTextOnly, type Memory } from '../src/app/general/schedule.ts';
import { around, clipsOf, filled, gapsOf } from '../src/app/general/types.ts';
import { MAX_GENERAL, parseState } from '../src/app/lib/state.ts';
import { newState } from '../src/app/lib/state.ts';

const dice = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const known = everything(general), writes = general.texts.flatMap(t => t.items).filter(x => x.type === 'write'), orders = general.texts.flatMap(t => t.items).filter(x => x.type === 'order');

describe('typed answers', () => {
  it('are compared without capitals, apostrophes, full stops and extra spaces', () => { for (const x of ["Haven't seen HER", 'haven’t  seen her.', ' havent seen her ']) expect(marks({}, ["haven't seen her"], [x])).toEqual([true]); expect(marks({}, ['had'], ['have'])).toEqual([false]); expect(marks({ also: [['were'], []] }, ['was', 'to'], ['were', 'too'])).toEqual([true, false]); });
  it('are only text: markup, special names and long input are simply wrong', () => { for (const x of ['', '   ', '...', '<img src=x onerror=alert(1)>', '__proto__', 'constructor', 'a'.repeat(1e6), '\u0000', '(((((', 'had'.repeat(500)]) expect(marks({}, ['had'], [x])).toEqual([false]); expect(marks({}, ['had'], [])).toEqual([false]); expect(plainly('x'.repeat(1e6)).length).toBeLessThanOrEqual(ANSWER_MAX * 2); });
  it('fit in the field, and every right one is accepted', () => { for (const x of [...general.gaps, ...writes]) { const right = gapsOf(x.text); expect(marks(x, right, right)).toEqual(right.map(() => true)); for (const a of [...right, ...(x.also?.flat() ?? [])]) expect(a.length).toBeLessThanOrEqual(ANSWER_MAX); for (const w of x.wrong) expect(marks(x, right, w).every(Boolean), `${x.id}: ${w}`).toBe(false); } });
  it('come from the text', () => { expect([gapsOf('a [b] c [d e].'), around('a [b] c [d e].'), filled('a [b] c [d e].')]).toEqual([['b', 'd e'], ['a ', ' c ', '.'], 'a b c d e.']); });
});
describe('words in order', () => {
  it('are right in one order, whichever of two equal words comes first', () => { expect(inOrder(['a', 'b', 'a'], [2, 1, 0])).toBe(true); expect(inOrder(['a', 'b'], [1, 0])).toBe(false); expect(inOrder(['a', 'b'], [0])).toBe(false); for (const x of orders) expect(new Set(x.parts).size).toBe(x.parts.length); });
});
describe('rounds without speaking', () => {
  it('never hold anything to say', () => { for (let s = 1; s < 40; s++) for (const sound of [true, false]) { const round = mixRound(general, sound, [], 0, dice(s)); expect(round.length).toBeGreaterThan(9); expect(new Set(round.map(x => x.id)).size).toBe(round.length); expect(round.every(x => isQuiet(x.id))).toBe(true); if (!sound) expect(round.every(x => isTextOnly(x.id) && opening(x) === null)).toBe(true); else expect(new Set(round.map(x => x.kind))).toEqual(new Set(['hear', 'point', 'gap', 'text'])); } });
  it('show what is new before what is known', () => { const all: Memory[] = general.points.slice(5).map((p, i) => ({ id: `point/${p.id}`, at: i + 1, times: 1, missed: 0, step: 0, due: 0 })); expect(quietRound(general, inPoints(general), 5, all, 9, dice()).map(x => x.id).sort()).toEqual(general.points.slice(0, 5).map(p => `point/${p.id}`).sort()); });
  it('can review only what needs no microphone, or no sound', () => { const all = [...known.keys()].filter((_, i) => i % 9 === 0).map((id, i): Memory => ({ id, at: i + 1, times: 1, missed: 1, step: 1, due: i + 2 })); for (const which of [isQuiet, isTextOnly]) { const round = reviewRound(general, known, all.filter(m => which(m.id)), 1e9, dice()); expect(round.length).toBeGreaterThan(5); expect(round.every(x => which(x.id))).toBe(true); } });
  it('put the right choice in each place equally often', () => { const n = [0, 0, 0], r = dice(5); for (let i = 0; i < 6000; i++) n[shuffle(['right', 'b', 'c'], r).indexOf('right')]!++; for (const x of n) expect(Math.abs(x - 2000)).toBeLessThan(150); });
  it('open with a sound that exists, and have a name in every list', () => { const clips = new Set(clipsOf(general).map(c => c.id)); for (const x of quietRound(general, [...inPoints(general), ...inGaps(general), ...inPairs(general), ...allTexts(general)], 999, [], 0, dice())) { const o = opening(x); if (o !== null) expect(clips).toContain(o); } for (const x of known.values()) { expect(labelOf(x)).toMatch(/\S/); expect(labelOf(x)).not.toMatch(/undefined|___|\[/); expect(taskOf(x)).toMatch(/: /); } });
  it('are saved like the others', () => { const s = { ...newState(1), general: [...known.keys()].map(id => after(undefined, id, false, 5)) }; expect(s.general.length).toBeLessThan(MAX_GENERAL / 2); expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s); });
});
describe('the content without speaking', () => {
  const file = () => JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8'));
  const wrong: [string, (g: any) => void, RegExp][] = [
    ['no reason', g => { g.points[0].next.wrong[0] = ['x']; }, /needs 2 to 2/], ['the same choice twice', g => { g.points[0].point.wrong[0][0] = g.points[0].point.right; }, /same choice twice/], ['an unknown kind', g => { g.points[0].kind = 'x'; }, /situation or opinion/], ['a text without a gap', g => { g.gaps[0].text = 'I called.'; }, /missing pieces/],
    ['open brackets', g => { g.gaps[0].text = 'I [should [have] called.'; }, /missing pieces/], ['a right answer among the wrong ones', g => { g.gaps[0].wrong[0] = ['Should have']; }, /is right/], ['an unknown type', g => { g.texts[0].items[0].type = 'x'; }, /choose, order or write/], ['two gaps to choose', g => { g.texts[0].items[1].text = '___ and ___'; }, /more than one gap/], ['an id used twice', g => { g.texts[1].items[0].id = g.texts[0].items[0].id; }, /already used/],
    ['markup', g => { g.points[0].text = '<b>x</b>'; }, /symbols/], ['right choices that are always the longest', g => { for (const p of g.points) for (const k of ['point', 'next']) p[k].right = `${'very '.repeat(18)}long.`; }, /longest/],
    ['right choices that are always the shortest', g => { for (const p of g.points) p.next.right = 'So?'; }, /shortest/], ['choices that have slipped to the next text', g => { const n = g.points.map((p: any) => p.next); g.points.forEach((p: any, i: number) => { if (i) p.next = n[i - 1]; }); }, /do not fit the text/], ['choices of two texts changed over', g => { const [a, b] = g.points; [a.point, b.point] = [b.point, a.point]; }, /do not fit the text/],
  ];
  it.each(wrong)('is refused with %s', (_, change, says) => { const g = file(); change(g); expect(checkGeneral(g).join('\n')).toMatch(says); });
  it('does not repeat what the exam practice says', () => { const exam = readFileSync(new URL('../content/gese-7.json', import.meta.url), 'utf8'); for (const p of general.points) for (const s of p.text.split(/(?<=[.?!]) /)) expect(exam).not.toContain(s); });
});
