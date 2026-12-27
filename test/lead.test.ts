import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerTo, covered, invites, ledNotes, newLead, nextLead, pointNow, type Lead } from '../src/app/lib/lead.ts';
import type { Exam } from '../src/app/lib/types.ts';
import { fixture, led } from './fixture/content.ts';

const { topic } = JSON.parse(readFileSync(new URL('../content/gese-5.json', import.meta.url), 'utf8')) as Exam & Required<Pick<Exam, 'topic'>>, FIVE = ['one', 'two', 'three', 'four', 'five'];
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
/** Plays a topic with answers of a certain length, for as long as the exam lasts. `asks`: after which turn the learner asks something. */
function play(secs: (turn: number) => number, { points = FIVE, seed = 1, asks = -1, limit = 300, hint = true } = {}) {
  const r = chance(seed), said: string[] = [], about: (string | undefined)[] = []; let lead = { ...newLead(topic, points, r)!, hint }, t = secs(0), turn = 0;
  while (t < limit && turn < 60) {
    if (turn === asks || invites(topic, { id: said.at(-1) ?? '', text: '' })) { const a = answerTo(topic, topic.answers![0]!.about, said, r)!; said.push(a.id); lead = { ...lead, asked: true }; }
    const n = nextLead(topic, lead, t / limit, said, r); lead = n.lead; said.push(n.line.id); about.push(n.about); t += 4 + secs(++turn);
  }
  return { said, about, lead };
}

describe('a topic that the examiner leads', () => {
  const picks = (said: string[]) => said.filter(id => topic.openers!.some(o => o.id === id));
  it('picks every point once, in any order, with the lines in theirs', () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 40; seed++) { const { said, about } = play(() => 15, { seed }); expect(picks(said)).toEqual(topic.openers!.map(o => o.id)); const asked = about.filter(Boolean); expect([...asked].sort()).toEqual(FIVE.map(p => `“${p}”`).sort()); orders.add(asked.join()); }
    expect(orders.size).toBeGreaterThan(20);
  });
  it('covers at least four, however the learner shares the time', () => {
    for (let seed = 0; seed < 40; seed++) { const r = chance(seed + 100); for (const secs of [() => 3, () => 30, () => 45, () => 55, () => 5 + r() * 55, (n: number) => (n % 2 ? 60 : 10)]) expect(covered(play(secs, { seed }).lead)).toBeGreaterThanOrEqual(4); }
  });
  it('asks more about a point only while there is time', () => {
    const quick = play(() => 8).said, slow = play(() => 52, { seed: 3 }).said; expect(quick.slice(0, 4).map(id => topic.openers!.some(o => o.id === id))).toEqual([true, false, false, true]); expect(picks(slow).length).toBe(slow.length - slow.filter(id => id === topic.invite).length);
  });
  it('gives time for a question once, after enough points, and not to somebody who has asked', () => {
    for (let seed = 0; seed < 20; seed++) for (const secs of [5, 15, 25, 40]) {
      const { said } = play(() => secs, { seed }), at = said.indexOf(topic.invite!); expect(said.filter(id => id === topic.invite)).toHaveLength(1); expect(picks(said.slice(0, at)).length).toBeGreaterThanOrEqual(4); expect([topic.answers![0]!.line.id, undefined]).toContain(said[at + 1]);
      expect(play(() => secs, { seed, asks: 2 }).said).not.toContain(topic.invite);
    }
  });
  it('leaves the invitation out in about half of all topics, and then says afterwards that the question was missing', () => {
    const hints = Array.from({ length: 200 }, (_, i) => { const r = chance(i * 7919); for (let k = 0; k < 5; k++) r(); return newLead(topic, FIVE, r)!.hint; }).filter(Boolean).length; expect(hints).toBeGreaterThan(60); expect(hints).toBeLessThan(140);
    for (let seed = 0; seed < 20; seed++) { const { said, lead } = play(() => 15, { seed, hint: false }); expect(said).not.toContain(topic.invite); expect(ledNotes(topic, lead)[1]).toMatch(/did not ask/); expect(play(() => 3, { seed }).said.slice(0, 30)).not.toContain(topic.invite); } // and never early, however short the answers are
  });
  it('says nothing twice before everything has been said', () => { const { said } = play(() => 5), all = topic.interruptions.filter(l => l.id !== topic.invite), more = said.filter(id => all.some(l => l.id === id)); expect(more.length).toBeGreaterThan(all.length); expect(new Set(more.slice(0, all.length)).size).toBe(all.length); });
  it('works with fewer points, and never says that there were more', () => {
    for (const n of [1, 2, 3, 4]) { const { lead, about } = play(() => 20, { points: [...FIVE.slice(0, n), ' ', ''] }); expect(covered(lead)).toBe(n); expect(about.filter(Boolean)).toHaveLength(n); expect(ledNotes(topic, lead)[0]).toContain(`${n} of your ${n} points`); }
    expect(newLead(topic, ['', ' '])).toBe(null); expect(newLead(fixture().topic, FIVE)).toBe(null); expect(newLead(topic, [...FIVE, 'six'])!.points).toEqual(FIVE);
  });
  it('shows the point on the form, never in the words of the examiner', () => {
    const l = newLead(topic, FIVE, chance(5))!; expect(pointNow(l)).toBe(null); const n = nextLead(topic, l, 0, []); expect(FIVE[pointNow(n.lead)!]).toBe(n.about!.slice(1, -1)); for (const line of topic.openers!) expect(line.text).not.toMatch(/\d|\b(one|two|three|four|five) of\b/);
  });
  it('answers what was asked, and the same thing in another way the second time', () => {
    const a = topic.answers![1]!; expect(answerTo(topic, a.about, [])).toEqual(a.line); const again = answerTo(topic, a.about, [a.line.id])!; expect(again.id).not.toBe(a.line.id); expect(topic.answers!.map(x => x.line.id)).toContain(again.id); expect(answerTo(topic, 'nonsense', [])).not.toBe(null); expect(answerTo(fixture().topic, 'x', [])).toBe(null);
  });
  it('is looked back at with the rules of the exam', () => {
    const l: Lead = { points: FIVE, order: [0, 1, 2, 3, 4], at: 2, more: 0, asked: false, hint: true, invited: false }; expect(ledNotes(topic, l)).toEqual(['The examiner asked about 3 of your 5 points. In the real exam it is at least 4. Shorter answers leave time for more points.', 'You did not ask the examiner a question. In this exam, you must ask at least one in each part.']);
    expect(ledNotes(topic, { ...l, at: 3, asked: true })).toEqual(['The examiner asked about 4 of your 5 points.', 'You asked the examiner a question.']); expect(ledNotes(topic, { ...l, at: 3, unsure: true })).toHaveLength(1); expect(led().topic.least).toBe(4);
  });
});
