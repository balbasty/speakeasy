import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GRACE, elapsed } from '../src/app/lib/clock.ts';
import { Ends } from '../src/app/lib/ends.ts';
import { covered, pointNow } from '../src/app/lib/lead.ts';
import { GAP, GREETING, LAST, LINE_MOST, again, aloud, answer, asking, begin, blocked, end, goOn, heard, kindOf, left, linesIn, mostSecs, nextFor, noMic, opening, partOf, planOf, sounds, speaking, spoken, spokenIn, stop, takeBack, tick, tooLate, unsaid, type Cue, type Mock, type Plan } from '../src/app/lib/mock.ts';
import { PHASE } from '../src/app/lib/phases.ts';
import type { Turn } from '../src/app/screens/Talk.tsx';
import { helpOf, linesOf, minutesOf, type Exam, type Phase } from '../src/app/lib/types.ts';
import { fixture, short, type Talked } from './fixture/content.ts';

const exam = fixture(), real = JSON.parse(readFileSync(new URL('../content/gese-7.json', import.meta.url), 'utf8')) as ReturnType<typeof fixture>;
const chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const MIN = 60_000;

/** Plays an exam: a clock of its own, and somebody at the other side who does what is asked. */
class Play {
  t = 1_000_000; m: Mock; r: () => number;
  constructor(plan: Plan, seed = 1) { this.r = chance(seed); this.m = begin(plan, this.t); }
  /** Time passes as in the app, in small steps. */
  wait(ms: number, watch?: () => void) { for (const till = this.t + ms; this.t < till;) { this.t = Math.min(till, this.t + 250); this.m = tick(this.m, this.t, this.r); watch?.(); } return this; }
  listen(each = 4000) { const { says } = this.m; says.lines.forEach((_, i) => { this.m = sounds(this.m, i, this.t); this.wait(each); }); this.m = heard(this.m, this.t, this.r); return this; }
  talk() { this.m = opening(this.m, this.t); this.t += 3000; this.m = speaking(this.m, this.t); return this; }
  done(ms: number) { this.wait(ms); this.m = spoken(this.m, aloud(this.m, this.t), this.t, this.r); return this; }
  tell(cue: Cue) { this.m = answer(this.m, cue, this.t, this.r); return this; }
  /** Up to the learner's turn in a part. */
  to(at: number) { this.listen(); while (this.m.at < at) { if (this.m.step === 'examiner') this.listen(); else if (this.m.step === 'choose') this.tell('next'); else this.talk().done(30_000); } if (this.m.step === 'examiner') this.listen(); return this; }
  get left() { return left(this.m, this.t); }
}
const ids = (m: Mock) => m.says.lines.map(l => l.id);
const planWith = (e: Exam, parts: Exam['mock']['parts']) => planOf({ ...e, mock: { ...e.mock, parts } }, () => 0, chance(3));
const plan = () => planOf(exam, () => 0, chance(3));

describe('the plan of the exam', () => {
  it('comes from the content, with its minutes', () => {
    for (const p of planOf(real, () => 0).parts) expect(p.limit, p.phase).toBe(minutesOf(real, p.phase) * MIN);
    expect(real.mock.parts.map(p => p.phase)).toEqual(['topic', 'interactive', 'conversation']); expect(real.mock.minutes).toBe(15);
    const p = planOf(real, () => 0); expect([...p.start, ...p.end, ...p.parts.flatMap(x => [...x.opening, ...(x.between ? [x.between] : [])])].map(l => l.id).sort()).toEqual([...real.greeting, ...real.closing].map(l => l.id).sort());
  });
  it('takes what was practised least', () => {
    for (let i = 0; i < 20; i++) { const p = planOf(real, id => (['dog', 'education'].includes(id) ? 1 : id === real.interactive.tasks[4]!.id || ['places', 'memories'].includes(id) ? 0 : 2), chance(i)); expect(p.task!.id).toBe(real.interactive.tasks[4]!.id); expect(p.areas.map(a => a.id).sort()).toEqual(['memories', 'places']); }
  });
  it('has a sound for every line of every possible exam', () => {
    const files = new Set(readdirSync(new URL('../public/audio/gese-7/', import.meta.url))), p = planOf(real, () => 0, chance(1)), { tasks } = real.interactive, { areas } = real.conversation, used = new Set<string>(); let plans = 0;
    for (const task of tasks) for (const a of areas) for (const b of areas) if (a !== b) { plans++; for (const id of linesIn({ ...p, task, areas: [a, b] })) used.add(id); }
    expect(plans).toBe(tasks.length * areas.length * (areas.length - 1)); expect(used.size).toBeGreaterThan(200); expect([...used].filter(id => !files.has(`${id}.mp3`))).toEqual([]);
  });
  it('knows every line that may be needed', () => {
    const all = new Set(linesOf(real).map(l => l.id));
    for (let i = 0; i < 30; i++) { const p = planOf(real, () => 0, chance(i)), mine = new Set(linesIn(p)); for (const id of mine) expect(all.has(id)).toBe(true); const x = new Play(p, i); x.to(4); for (const t of x.m.runs.flatMap(r => r.turns)) if (t.who === 'examiner') expect(mine.has(t.line.id), t.line.id).toBe(true); }
  });
});

describe('the course of the exam', () => {
  it('greets, does every part and says goodbye, with the right words between', () => {
    const x = new Play(plan()); expect(ids(x.m)).toEqual(['hello']); x.listen(); expect([x.m.step, partOf(x.m)]).toEqual(['ready', null]);
    x.talk().done(5000); expect([x.m.at, x.m.step, ids(x.m)]).toEqual([1, 'examiner', ['begin']]); x.listen(); expect([x.m.step, x.left]).toEqual(['ready', 5 * MIN]);
    x.talk().done(20_000); expect(ids(x.m)[0]).toMatch(/^stop-/); expect(x.m.step).toBe('examiner');
    x.to(2); expect(ids(x.m)).toEqual(['to-talk', `${x.m.plan.task!.id}-prompt`]); expect(x.m.step).toBe('ready');
    x.talk().done(9000); expect(x.m.step).toBe('choose'); x.tell({ about: 'fake thing 2' }); expect(ids(x.m)).toEqual([`${x.m.plan.task!.id}-reply-2`]);
    x.to(3); expect(ids(x.m)[0]).toBe('to-chat'); expect(x.m.course.asked).toHaveLength(1);
    x.talk().done(9000).tell('back'); expect(ids(x.m)[0]).toMatch(/-back$/); expect(x.m.course.back).toBe(null);
    x.to(4); expect(ids(x.m)).toEqual(['bye']); expect(x.m.step).toBe('over'); expect(x.m.runs.every(r => r.finished && r.used > 0)).toBe(true); expect(x.m.early).toBe(false);
  });
  const all: Phase[] = ['topic', 'interactive', 'conversation'], orders = all.flatMap(a => [[a], ...all.filter(b => b !== a).flatMap(b => [[a, b], [a, b, all.find(c => c !== a && c !== b)!]])]);
  it.each(orders.map(o => [o.join(', '), o] as const))('works with these parts: %s', (_, order) => {
    const x = new Play(planWith(exam, order.map(p => exam.mock.parts.find(q => q.phase === p)!)), 7), seen: string[] = [];
    for (let i = 1; i <= order.length; i++) { x.to(i); seen.push(partOf(x.m)!.phase); } x.to(order.length + 1); expect(seen).toEqual(order); expect(x.m.step).toBe('over'); expect(x.m.runs).toHaveLength(order.length + 1);
  });
  it('starts the clock of a part only after the words that lead to it', () => {
    const x = new Play(plan()); x.to(1).talk().done(290_000 + 1000); expect([x.m.at, x.m.step]).toEqual([2, 'examiner']);
    x.m = sounds(x.m, 0, x.t); x.wait(12_000); expect(x.left).toBe(4 * MIN); x.m = sounds(x.m, 1, x.t); x.wait(6000); expect(x.left).toBe(4 * MIN - 6000);
  });
  it('gives both subjects their share, however long the answers are', () => {
    for (let i = 0; i < 20; i++) { const x = new Play(planOf(real, () => 0, chance(i)), i); x.to(3); x.talk().done(160_000).tell('next'); expect(ids(x.m)[0]).toBe('closing-next-subject'); expect(x.m.says.lines).toHaveLength(2); expect(x.m.plan.areas[1]!.questions.map(q => q.ask.id)).toContain(ids(x.m)[1]); x.listen(); x.talk().done(20_000).tell('next'); expect(ids(x.m)).toHaveLength(1); }
  });
  it('goes on to the next part when there is nothing left to ask', () => {
    const x = new Play(plan()); x.to(3); let n = 0; while (x.m.at === 3) { x.talk().done(500); if (x.m.step === 'choose') x.tell('next'); if (x.m.step === 'examiner') x.listen(500); expect(++n).toBeLessThan(40); } expect([x.m.at, x.m.step]).toEqual([4, 'over']);
  });
  it('says again only what was asked', () => {
    const x = new Play(plan()); x.to(2); const at = x.m.runs[2]!.turns.length; x.m = again(x.m, x.t); expect(ids(x.m)).toEqual([`${x.m.plan.task!.id}-prompt`]); expect(x.m.runs[2]!.turns).toHaveLength(at); const before = x.left; x.listen(5000); expect(x.left).toBe(before - 5000); expect([x.m.step, x.m.runs[2]!.again]).toEqual(['ready', 1]);
    const y = new Play(plan()); y.to(1); y.m = again(y.m, y.t); expect(ids(y.m)).toEqual(['begin']);
  });
  it('ignores what does not belong to the moment', () => {
    const x = new Play(plan()), { m, t, r } = x; for (const f of [() => again(m, t), () => opening(m, t), () => speaking(m, t), () => noMic(m, t), () => spoken(m, null, t, r), () => answer(m, 'next', t, r), () => goOn(m, t)]) expect(f()).toBe(m);
    x.listen(); expect(heard(x.m, x.t, x.r)).toBe(x.m); expect(sounds(x.m, 0, x.t)).toBe(x.m); expect(blocked(x.m)).toBe(x.m);
  });
});

describe('when time runs out', () => {
  it('lets a turn be finished, then goes on', () => {
    const x = new Play(plan()); x.to(1).talk().wait(5 * MIN + 5000); expect([x.m.at, x.m.step, x.left]).toEqual([1, 'speaking', -5000]); expect(tooLate(x.m, x.t)).toBe(false); x.wait(GRACE * 1000); expect(tooLate(x.m, x.t)).toBe(true);
    x.done(0); expect([x.m.at, x.m.step]).toEqual([2, 'examiner']); expect(spokenIn(x.m.runs[1]!)).toBe(5 * 60 + 5 + GRACE); expect(x.m.runs[1]!.used).toBe(5 * MIN + 5000 + GRACE * 1000);
  });
  it('lets the examiner finish, and gives no turn after that', () => {
    const x = new Play(plan()); x.to(2).talk().done(x.left - LAST - 1000).tell({ about: null }); x.m = sounds(x.m, 0, x.t); x.wait(LAST + 3000); expect([x.m.at, x.m.step]).toEqual([2, 'examiner']); x.m = heard(x.m, x.t, x.r); expect([x.m.at, ids(x.m)[0]]).toEqual([3, 'to-chat']);
  });
  it('goes on by itself while the learner is silent or chooses, exactly at the end', () => {
    const x = new Play(plan()); x.to(1).wait(5 * MIN - 250); expect(x.m.at).toBe(1); x.wait(250); expect([x.m.at, x.m.step]).toEqual([2, 'examiner']); expect(x.m.runs[1]).toMatchObject({ used: 5 * MIN, finished: true });
    x.listen().talk().done(10_000); expect(x.m.step).toBe('choose'); x.wait(x.left - 250); expect([x.m.at, x.m.step]).toEqual([2, 'choose']); x.wait(250); expect(x.m.at).toBe(3);
  });
  it('a turn that ends exactly at the change, or just before it, brings no new question', () => {
    for (const [rest, at] of [[0, 2], [LAST - 250, 2], [LAST, 1], [-1000, 2]] as const) { const x = new Play(plan()); x.to(1).talk().done(5 * MIN - rest); expect(x.m.at, String(rest)).toBe(at); expect(x.m.step).toBe('examiner'); }
  });
  it('does not wait for ever for a greeting, a sound that never ends, or a browser that says nothing', () => {
    const x = new Play(plan()); x.wait(LINE_MOST + 500); expect(x.m.step).toBe('ready'); x.wait(GREETING); expect(x.m.at).toBe(1);
    const y = new Play(plan()); y.m = blocked(y.m); y.wait(5 * MIN); expect([y.m.step, y.m.blocked]).toEqual(['examiner', true]); y.m = sounds(y.m, 0, y.t); expect(y.m.blocked).toBe(false);
  });
  it('stands still while the browser asks for the microphone', () => {
    const x = new Play(plan()); x.to(1); const before = x.left; x.m = opening(x.m, x.t); x.wait(60_000); expect(x.left).toBe(before); x.m = noMic(x.m, x.t); expect(x.m.step).toBe('ready'); x.wait(1000); expect(x.left).toBe(before - 1000);
  });
});

describe('an interruption', () => {
  it('stops the clock in every step, and goes on from the start of the turn', () => {
    const steps: [string, (x: Play) => void, string][] = [['ready', () => {}, 'ready'], ['opening', x => { x.m = opening(x.m, x.t); }, 'ready'], ['speaking', x => { x.talk().wait(20_000); }, 'ready'], ['choose', x => { x.talk().done(8000); }, 'choose'], ['examiner', x => { x.talk().done(8000).tell({ about: null }); x.m = sounds(x.m, 0, x.t); x.wait(1000); }, 'examiner']];
    for (const [name, get, then] of steps) {
      const x = new Play(plan()); x.to(2).wait(3000); const early = x.left; get(x); expect(x.m.step).toBe(name); const now = x.left, turns = x.m.runs[2]!.turns.length, { says } = x.m;
      x.m = stop(x.m, 'hidden', x.t); expect(x.m.step).toBe('stopped'); x.t += 10 * MIN; x.wait(5000); expect(x.left, name).toBe(now); expect(x.m.at).toBe(2);
      x.m = goOn(x.m, x.t); expect(x.m.step, name).toBe(then); expect(x.m.stops).toEqual([{ at: 2, why: 'hidden' }]); expect(x.m.runs[2]!.turns).toHaveLength(turns);
      if (name === 'speaking') expect(x.left).toBe(early); if (name === 'examiner') { expect(x.left).toBe(now + 1000); expect(x.m.says).not.toBe(says); expect(ids(x.m)).toEqual(says.lines.map(l => l.id)); }
      x.wait(1000); expect(x.left).toBeLessThan(now + 21_000); if (x.m.step === 'examiner') x.listen(); if (x.m.step === 'choose') x.tell({ about: null }).listen(); x.to(4); expect(x.m.step).toBe('over');
    }
  });
  it('says a whole opening again, and only then starts the clock', () => {
    const x = new Play(plan()); x.to(1).talk().done(5 * MIN); x.m = sounds(x.m, 0, x.t); x.wait(2000); x.m = sounds(x.m, 1, x.t); x.wait(3000); x.m = stop(x.m, 'sound', x.t); x.m = goOn(x.m, x.t); expect(ids(x.m)).toHaveLength(2); expect(x.left).toBe(4 * MIN); x.wait(2000); expect(x.left).toBe(4 * MIN);
  });
  it('drops half a turn that is said again, and keeps it if the exam ends there', () => {
    const half = (x: Play) => { x.to(1).talk().wait(30_000); x.m = stop(x.m, 'mic', x.t); x.m = spoken(x.m, aloud(x.m, x.t), x.t, x.r); return x; };
    const x = half(new Play(plan())); expect(x.m.step).toBe('stopped'); x.m = goOn(x.m, x.t); expect(spokenIn(x.m.runs[1]!)).toBe(0); expect(x.m.held).toBe(null); x.talk().done(7000); expect(spokenIn(x.m.runs[1]!)).toBe(7);
    const y = half(new Play(plan())); y.m = end(y.m, y.t); expect(spokenIn(y.m.runs[1]!)).toBe(30); expect(y.m).toMatchObject({ step: 'over', early: true }); expect(y.m.runs[1]).toMatchObject({ finished: false, used: 30_000 });
  });
  it('notices a device that was asleep, and does not count that time', () => {
    const x = new Play(plan()); x.to(1).wait(10_000); const before = x.left; x.t += GAP + 1; x.m = tick(x.m, x.t, x.r); expect([x.m.step, x.left]).toEqual(['stopped', before]); expect(x.m.stops[0]!.why).toBe('gap');
    const y = new Play(plan()); y.to(1); y.t += GAP; y.m = tick(y.m, y.t, y.r); expect(y.m.step).toBe('ready');
  });
  it('during the goodbye, the exam is simply over', () => { const x = new Play(plan()); x.to(3); while (x.m.at < 4) { if (x.m.step === 'examiner') x.listen(); else if (x.m.step === 'choose') x.tell('next'); else x.talk().done(60_000); } const m = stop(x.m, 'hidden', x.t); expect([m.step, m.stops, m.early]).toEqual(['over', [], false]); });
  it('is noted once, however often the page says so', () => { const x = new Play(plan()); x.to(1); const m = stop(x.m, 'hidden', x.t); expect(stop(m, 'mic', x.t)).toBe(m); });
});

describe('an early end', () => {
  it('leaves the finished parts finished, and the others not', () => {
    const x = new Play(plan()); x.to(2).talk().wait(9000); x.m = end(x.m, x.t, aloud(x.m, x.t)); expect(x.m.runs.map(r => r.finished)).toEqual([true, true, false, false]); expect(spokenIn(x.m.runs[2]!)).toBe(9); expect(x.m.runs[3]!.turns).toEqual([]); expect(end(x.m, x.t)).toBe(x.m); expect(tick(x.m, x.t + 1e6, x.r)).toBe(x.m);
  });
  it('from the first moment', () => { const x = new Play(plan()); x.m = end(x.m, x.t); expect([x.m.step, x.m.early, x.m.runs.some(r => r.finished)]).toEqual(['over', true, false]); });
});

it('shows the words from a sound that is missing until the next one', () => {
  const x = new Play(plan()); x.to(1); x.talk().done(5000); x.m = heard(x.m, x.t, x.r, true); expect([x.m.step, x.m.words, x.m.runs[1]!.lost, x.m.runs[2]!.lost]).toEqual(['ready', true, true, false]); x.talk().done(5000); expect(x.m.words).toBe(false);
});
it('has nothing of a part that the exam does not have', () => {
  const e = short(), p = planOf(e, () => 0, chance(2)), x = new Play(p, 2), lines = linesIn(p); expect(p.task).toBe(null); expect(p.parts.map(y => [y.phase, y.limit])).toEqual([['topic', 5 * MIN], ['conversation', 5 * MIN]]);
  expect(lines.filter(id => /^task-|^to-talk$/.test(id))).toEqual([]); const all = linesOf(e).map(l => l.id); expect(lines.filter(id => !all.includes(id))).toEqual([]);
  x.to(2); expect(ids(x.m)[0]).toBe('to-chat'); x.to(3); expect([ids(x.m), x.m.step]).toEqual([['bye'], 'over']); for (const t of x.m.runs.flatMap(r => r.turns)) if (t.who === 'examiner') expect(lines).toContain(t.line.id);
});
it('counts the time from the start of the turn, not of the part', () => { const x = new Play(plan()); x.to(1).wait(20_000); x.talk().wait(4000); expect(aloud(x.m, x.t)).toEqual({ who: 'you', secs: 4, take: null }); expect(elapsed(x.m.clock, x.t)).toBe(24_000); });

it('suggests one or two exercises for what was not ticked', () => {
  for (const part of real.mock.parts) {
    const { checklist } = helpOf(real, part.phase); expect(nextFor(part, checklist, checklist)).toEqual([]); expect(nextFor(part, checklist, [])).toHaveLength(2);
    for (const item of checklist) { const n = nextFor(part, checklist, checklist.filter(c => c !== item)); expect(n).toHaveLength(1); expect(n[0]).toEqual((({ go, name }) => ({ go, name }))(part.next.find(x => x.item === item) ?? { go: `practise/${part.phase}`, name: `${PHASE[part.phase].name}, on its own` })); }
  }
});

describe('an exam where the examiner leads the topic', () => {
  const five = JSON.parse(readFileSync(new URL('../content/gese-5.json', import.meta.url), 'utf8')) as Talked, POINTS = ['a', 'b', 'c', 'd', 'e'], start = (seed: number, points = POINTS) => new Play(planOf(five, () => 0, chance(seed), points), seed), { topic } = five;
  const isOpener = (id: string) => topic.openers!.some(l => l.id === id), about = topic.answers![0]!;
  /** Speaks until the part is over, and asks one thing in the `asks`th turn. */
  const speak = (x: Play, at: number, secs: number, asks = -1) => { for (let n = 0; x.m.at === at; n++) { if (x.m.step === 'examiner') x.listen(); if (x.m.at !== at) break; if (x.m.step === 'ready') { x.talk(); if (n === asks) x.m = asking(x.m); x.done(secs * 1000); } if (x.m.at === at && x.m.step === 'choose') x.tell(at === 1 ? { about: about.about } : 'back'); } return x; };
  it('goes from the greeting to the goodbye in ten minutes, with both parts and at least four points', () => {
    for (let i = 0; i < 25; i++) {
      const x = start(i), from = x.t; expect(ids(x.m)).toEqual(five.mock.start); x.to(1); expect(ids(x.m)).toEqual(['greeting-start']); expect([x.m.step, x.m.lead!.at]).toEqual(['ready', -1]);
      speak(x, 1, 8 + i * 2, i % 2 ? 3 : -1); expect(covered(x.m.lead!)).toBeGreaterThanOrEqual(4); expect(ids(x.m)[0]).toBe('closing-to-conversation'); expect(ids(x.m)[1]).toMatch(/-intro$/); expect(ids(x.m)[2]).toMatch(/-ask$/); expect(x.m.says.opening).toBe(1);
      speak(x, 2, 20); expect(ids(x.m)).toEqual(five.mock.end); x.listen(); expect([x.m.step, x.m.early]).toEqual(['over', false]); expect((x.t - from) / MIN).toBeLessThan(13); expect(x.m.runs.every(r => r.finished)).toBe(true);
      const said = x.m.runs.flatMap(r => r.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : []))), files = new Set(linesIn(x.m.plan)); for (const id of said) expect(files.has(id), id).toBe(true);
      expect(said.filter(id => id.endsWith('-intro'))).toHaveLength(five.conversation.subjects); expect(said.filter(id => id === 'closing-next-subject')).toHaveLength(five.conversation.subjects - 1);
    }
  });
  it('answers a question and goes on in the same breath', () => {
    const x = start(2); x.to(1).talk().done(8000); expect(ids(x.m)).toEqual(['topic-point-1']); expect(x.m.runs[1]!.turns.at(-1)).toMatchObject({ about: `“${POINTS[pointNow(x.m.lead!)!]}”` });
    x.listen().talk(); x.m = asking(x.m); x.done(9000); expect(x.m.step).toBe('choose'); x.tell({ about: about.about }); expect(ids(x.m)[0]).toBe(about.line.id); expect(ids(x.m)).toHaveLength(2); expect(x.m.lead!.asked).toBe(true); expect(x.m.asking).toBe(false);
    expect(x.m.runs[1]!.turns.slice(-2).map(t => t.who === 'examiner' && t.about)).toEqual(['your question', undefined]); x.listen().talk().done(9000); expect(x.m.step).toBe('examiner'); // no question, so nothing to tap
  });
  it('waits for a tap after giving time for a question, and goes on when there was none', () => {
    const x = start(4); x.m = { ...x.m, lead: { ...x.m.lead!, hint: true } }; x.to(1); while (!ids(x.m).includes(topic.invite!)) { if (x.m.step === 'examiner') x.listen(); x.talk().done(12_000); } x.listen().talk().done(6000); expect([x.m.at, x.m.step]).toEqual([1, 'choose']); x.tell('next'); expect(x.m.step).toBe('examiner'); expect(x.m.lead!.asked).toBe(false); speak(x, 1, 10); expect(x.m.runs[1]!.turns.filter(t => t.who === 'examiner' && t.line.id === topic.invite)).toHaveLength(1);
  });
  it('does not understand one long answer in some conversations, and then goes on where it was', () => {
    const clear = new Set(five.conversation.clarify!.map(l => l.id)), first = new Set<number>(); let n = 0;
    for (let i = 0; i < 60; i++) {
      const x = speak(start(i).to(2), 2, 15), turns = x.m.runs[2]!.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])), at = turns.findIndex(id => clear.has(id)); expect(turns.filter(id => clear.has(id)).length).toBeLessThan(2); if (at >= 0) { n++; first.add(at); expect(turns[at + 1]).not.toMatch(/-intro$/); }
      expect(speak(start(i).to(2), 2, 5).m.runs[2]!.turns.some(t => t.who === 'examiner' && clear.has(t.line.id)), 'not after a short one').toBe(false);
    }
    expect(n).toBeGreaterThan(15); expect(n).toBeLessThan(45); expect(first.size).toBeGreaterThan(2);
  });
  it('gets no more than the learner has', () => { const x = start(5, ['a', 'b']); speak(x.to(1), 1, 15); expect(covered(x.m.lead!)).toBe(2); expect(x.m.runs[1]!.turns.filter(t => t.who === 'examiner' && isOpener(t.line.id))).toHaveLength(2); expect(planOf(five, () => 0).lead).toBe(null); });
  it('does not change an exam where the learner leads', () => { const x = new Play(planOf(exam, () => 0, chance(1), POINTS)); expect(x.m.lead).toBe(null); x.to(1).talk(); expect(asking(x.m)).toBe(x.m); expect(linesIn(x.m.plan).some(id => /-intro$|^point-|^answer-/.test(id))).toBe(false); });
  it('draws as many subjects as the exam has', () => { for (const n of [1, 2, 3]) { const e = { ...five, conversation: { ...five.conversation, subjects: n } }, x = new Play(planOf(e, () => 0, chance(n), POINTS), n); expect(x.m.plan.areas).toHaveLength(n); x.to(2); speak(x, 2, 12); expect(x.m.runs[2]!.turns.filter(t => t.who === 'examiner' && t.line.id.endsWith('-intro'))).toHaveLength(n); } });
});

describe('an exam in which the examiner hears the end of a turn', () => {
  /** What useExam does with the sound, without a page: the ear decides when a turn is over, and nobody taps but for the tiles. */
  class Ears extends Play {
    taps = 0; steps: string[] = [];
    /** One turn: so long nothing, then speech, then nothing until the app ends it. */
    turn(talk: number, wait = 700, cue: Cue = 'next', kind = kindOf(this.m)) {
      expect(this.m.step).toBe('ready'); this.m = speaking(opening(this.m, this.t), this.t); const ear = new Ends(kind), power = (ms: number) => (ms < wait || ms >= wait + talk || (ms - wait) % 300 >= 200 ? 1e-7 : 1e-2), most = mostSecs(this.m, this.t) * 1000; let at = 0;
      while (ear.hear(power(at)) !== 'ended' && ear.now !== 'nobody' && at < most) { at += 20; this.t += 20; if (at % 260 === 0) this.m = tick(this.m, this.t, this.r); }
      this.was = this.m; this.steps.push(`${partOf(this.m)?.phase ?? 'greeting'} ${ear.now}`); if (ear.now === 'nobody') { this.m = unsaid(this.m, this.t); return ear.now; }
      this.said = { who: 'you', secs: at / 1000, take: null }; this.ended = this.t; this.m = spoken(this.m, this.said, this.t, this.r);
      if (this.m.step === 'choose') { const p = partOf(this.m)!; if (p.phase !== 'conversation') this.taps++; this.tell(p.phase === 'conversation' ? 'next' : cue); } return ear.now;
    }
    was!: Mock; said!: Turn; ended = 0;
    /** The examiner speaks, or it is quiet. */
    until() { while (this.m.step === 'examiner' || this.m.step === 'wait') { if (this.m.step === 'examiner') this.listen(2500); else this.wait(500); } return this; }
  }
  const exams = ['gese-7', 'gese-5', 'languagecert-b1', 'ise-2', 'ielts-life-b1', 'languagecert-general'].map(id => [id, JSON.parse(readFileSync(new URL(`../content/${id}.json`, import.meta.url), 'utf8')) as Exam] as const);
  it.each(exams)('needs no tap but for the tiles, keeps the order and says nothing twice: %s', (_, e) => {
    for (let seed = 1; seed <= 3; seed++) {
      const x = new Ears(planOf(e, () => 0, chance(seed), ['One', 'Two', 'Three', 'Four', 'Five']), seed); let n = 0;
      while (x.until().m.step !== 'over') { const p = partOf(x.m)?.phase, about = p === 'interactive' ? { about: x.m.plan.task!.replies[n % 6]!.about } : p === 'decide' ? { about: partOf(x.m)!.script!.plan!.options[n % partOf(x.m)!.script!.plan!.options.length]!.name } : partOf(x.m)?.script?.chat ? { about: partOf(x.m)!.script!.chat!.replies[n % 4]!.about } : 'next'; expect(x.turn(p === 'topic' ? 24_000 : 5000 + (n % 4) * 3000, 700, about)).toBe('ended'); expect(++n).toBeLessThan(120); }
      expect(x.m.runs.every(r => r.finished)).toBe(true); const tiles = x.m.plan.parts.filter(p => p.phase === 'interactive' || p.phase === 'decide' || !!p.script?.chat || (p.phase === 'topic' && x.m.plan.lead)); if (!x.m.plan.lead) expect(x.taps > 0).toBe(tiles.length > 0); if (!tiles.length) expect(x.taps).toBe(0);
      for (const r of x.m.runs) { const ids = r.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])), asked = ids.filter(id => /-(ask|scene|reply|back)$|-reply-\d$/.test(id)); expect(new Set(asked).size).toBe(asked.length); }
    }
  }, 60_000);
  it('listens for what the part needs', () => {
    const kinds = (e: Exam, points: string[] = []) => { const x = new Ears(planOf(e, () => 0, chance(2), points), 2), seen = new Map<string, Set<string>>(); while (x.until().m.step !== 'over') { const p = partOf(x.m)?.phase ?? 'greeting'; seen.set(p, (seen.get(p) ?? new Set()).add(kindOf(x.m))); x.turn(20_000, 500, { about: null }); } return Object.fromEntries([...seen].map(([k, v]) => [k, [...v].sort().join(' ')])); };
    expect(kinds(exams[0]![1])).toEqual({ greeting: 'answer', topic: 'topic', interactive: 'answer', conversation: 'answer' });
    expect(kinds(exams[1]![1], ['One', 'Two']).topic).toBe('answer'); // the examiner leads
    expect(kinds(exams[2]![1])).toEqual({ personal: 'answer', roleplay: 'answer', decide: 'answer', listening: 'answer', talk: 'answer talk' });
    expect(kinds(exams[3]![1]).report).toBe('answer talk');
    expect(kinds(exams[4]![1])).toEqual({ personal: 'answer', talk: 'answer talk', ask: 'answer', recordings: 'answer', decide: 'answer', discuss: 'answer' });
    expect(kinds(exams[5]![1])).toEqual({ personal: 'answer', roleplay: 'answer', aloud: 'answer talk', talk: 'answer talk' }); // somebody who reads stops for longer than somebody who answers
  });
  it('keeps the clock running when nobody speaks, and goes on when the time is up', () => {
    const x = new Ears(planOf(real, () => 0, chance(1)), 1); x.until(); x.turn(4000); x.until(); expect(x.m.at).toBe(1); const before = x.left; expect(x.turn(0)).toBe('nobody'); expect(x.m.step).toBe('ready'); expect(Math.abs(before - x.left - 20_000)).toBeLessThan(50); expect(x.m.runs[1]!.turns.filter(t => t.who === 'you')).toHaveLength(0);
    x.wait(5 * MIN); expect(x.m.at).toBe(2);
  });
  it('takes back a wrong end: the words, the course, the points and the clock', () => {
    for (const [name, e] of exams) for (let seed = 1; seed <= 2; seed++) {
      const x = new Ears(planOf(e, () => 0, chance(seed), ['One', 'Two', 'Three', 'Four', 'Five']), seed); let n = 0;
      while (x.until().m.step !== 'over') {
        const cue: Cue = n % 3 ? 'next' : { about: null }, start = x.m; x.turn(6000 + (n % 3) * 9000, 600, cue); const { was, said, ended } = x, spent = left(was, ended); x.wait(n % 5000);
        // Whatever came after it, even another part or the end of the exam, has never been.
        const back = takeBack(was, said, ended, x.t + 4000); expect([back.at, back.step, back.lead, back.course, back.moves, back.extra], name).toEqual([start.at, 'opening', start.lead, start.course, start.moves, start.extra]);
        expect(back.runs[back.at]!.turns.slice(0, -1)).toEqual(start.runs[start.at]!.turns); expect(back.runs[back.at]!.turns.at(-1)).toBe(said); expect(back.runs[back.at]!.finished).toBe(false); expect(left(back, x.t + 60_000)).toBe(spent); expect(kindOf(back)).toBe(kindOf(start));
        if (n++ % 4 === 0) { x.m = speaking(back, x.t + 4000); x.t += 4000; const most = x.m.says.move?.most; if (most) expect(most).toBeCloseTo(Math.max(1, start.says.move!.most! - (said.who === 'you' ? said.secs : 0)), 0); x.m = spoken(x.m, { who: 'you', secs: 2, take: null }, x.t, x.r); if (x.m.step === 'choose') x.tell(cue); }
        expect(n).toBeLessThan(150);
      }
      expect(x.m.runs.every(r => r.finished)).toBe(true);
    }
  }, 60_000);
});
