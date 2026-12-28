import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkContent } from '../scripts/check-content.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { again, aloud, answer, begin, heard, left, opening, partOf, planOf, planOne, sounds, speaking, spoken, tick, turnLeft, type Cue, type Mock, type Plan } from '../src/app/lib/mock.ts';
import { AGREED, chatNext, decideNext, linesInScript, reached, scriptOf } from '../src/app/lib/script.ts';
import { linesOf, type Exam, type Line, type Phase, type Recorded } from '../src/app/lib/types.ts';
import { duo, scripted } from './fixture/content.ts';

const none = () => 0, partner = (id: string): Line => ({ id, text: `Fake partner line ${id}.`, by: 'partner' });

describe('what an exam for two changes in the kinds that other exams have', () => {
  const e = scripted(), two: Exam = { ...e, partner: { name: 'Fake name' }, talk: { ...e.talk!, prepare: 60 }, decide: { ...e.decide!, tasks: e.decide!.tasks.map(t => ({ ...t, options: t.options.slice(0, 3), points: [1, 2, 3].map(n => ({ name: `Fake point ${n}`, line: partner(`${t.id}-point-${n}`) })) })) } };
  it('takes the time for notes from the content, and half a minute without it', () => { const secs = (x: Exam) => scriptOf(x, 'talk', none, none)!.moves[0]!.secs; expect([secs(e), secs(two)]).toEqual([30, 60]); });
  it('answers about a choice, and about what there is to plan after it', () => {
    const s = scriptOf(two, 'decide', none, none, 'plan-1')!, next = (about: string, said: string[] = []) => decideNext(s.plan!, about, said, 0.6, none);
    expect(s.plan!.options).toHaveLength(3); expect(next('Fake idea 2').lines[0]!.id).toBe('plan-1-2'); expect(next('Fake point 3')).toMatchObject({ lines: [{ id: 'plan-1-point-3', by: 'partner' }], about: ['Fake point 3'], then: 'answer' });
    expect(next('Fake point 3', ['plan-1-point-3']).lines[0]!.id).toMatch(/^plan-other-/); expect(next(AGREED).then).toBe('go');
    const ids = linesInScript(s).map(l => l.id), all = linesOf(two).map(l => l.id); expect(ids).toContain('plan-1-point-1'); for (const id of ids) expect(all).toContain(id);
  });
});

const real = JSON.parse(readFileSync(new URL('../content/ielts-life-b1.json', import.meta.url), 'utf8')) as Exam, chance = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
/** Somebody who does what is asked, with a clock of its own. Each line takes the time that it would really take. */
class Play {
  t = 1_000_000; m: Mock; r: () => number;
  constructor(plan: Plan, seed = 1) { this.r = chance(seed); this.m = begin(plan, this.t, this.r); }
  wait(ms: number) { for (const till = this.t + ms; this.t < till;) { this.t = Math.min(till, this.t + 250); this.m = tick(this.m, this.t, this.r); } return this; }
  turn() { for (let i = 0; i < 40 && !['ready', 'over', 'choose'].includes(this.m.step); i++) { if (this.m.step === 'examiner') { this.m.says.lines.forEach((l, i) => { this.m = sounds(this.m, i, this.t); this.wait(600 + l.text.split(' ').length * 420); }); this.m = heard(this.m, this.t, this.r); } else this.wait(5000); } return this; }
  say(ms = 6000) { this.m = opening(this.m, this.t); this.t += 500; this.m = speaking(this.m, this.t); this.wait(ms); this.m = spoken(this.m, aloud(this.m, this.t), this.t, this.r); return this; }
  tell(cue: Cue) { this.m = answer(this.m, cue, this.t, this.r); return this; }
  get said() { return this.m.runs.flatMap(r => r.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : []))); }
  get last() { return this.m.says.lines.map(l => l.id); }
}
const one = (e: Exam, p: Phase, pick?: string) => new Play(planOne(e, scriptOf(e, p, none, chance(3), pick)!));

describe('an exam for two', () => {
  const e = duo();
  it('has content in the agreed format', () => { expect(checkExam(e)).toEqual([]); expect(checkExam(real)).toEqual([]); });
  it('must say which lines are the partner’s, and only there', () => {
    const x = duo(); delete x.ask!.talks[0]!.text.by; x.talk!.topics[0]!.prompt.by = 'partner'; const wrong = checkExam(x).join('\n'); expect(wrong).toContain('ask.talks[0].text.by'); expect(wrong).toMatch(/talk\.topics\[0\]\.prompt.*by/);
    expect(linesOf(real).filter(l => l.by === 'partner').length).toBeGreaterThan(100); expect(linesOf(real).filter(l => /-(prompt|notes|begin|thanks|listen)$/.test(l.id)).every(l => !l.by)).toBe(true);
  });
  it('asks about the learner, and then the two find out about each other for two minutes', () => {
    const x = one(e, 'personal', 'two-2'); x.turn(); expect(x.last).toEqual(['your-name']); x.say().turn(); expect(x.last).toEqual(['your-home']); x.say().turn(); expect(x.last).toEqual(['two-2-prompt']);
    x.say(); expect(x.m.step).toBe('choose'); x.tell({ about: 'fake thing 3' }).turn(); expect(x.last).toEqual(['two-2-3']); x.say().tell({ about: 'fake thing 3' }).turn(); expect(x.last[0]).toMatch(/^two-2-[abc]$/); const other = x.last[0]; x.say().tell({ about: null }).turn(); expect(x.last[0]).toMatch(/^two-2-[abc]$/); expect(x.last[0]).not.toBe(other);
    let n = 0; while (x.m.step !== 'over' && n++ < 40) { if (x.m.step === 'ready') x.say(15_000); if (x.m.step === 'choose') x.tell({ about: null }); x.turn(); } expect(x.m.step).toBe('over'); expect(reached(x.m.plan.parts[0]!.script!, x.said)).toEqual(['two-2']);
  });
  it('gives a minute for notes, and after the talk the partner asks three questions', () => {
    const x = one(e, 'talk', 'say-1'); while (x.m.step === 'examiner') { x.m = heard(x.m, x.t, x.r); } expect(x.m.step).toBe('wait'); x.wait(59_000); expect(x.m.step).toBe('wait'); x.wait(1500); expect(x.m.step).toBe('examiner'); x.turn(); expect(x.last).toEqual(['talk-begin', 'say-1-prompt']); // the subject once more, as in the real exam
    x.say(80_000).turn(); expect(x.last).toEqual(['talk-thanks', 'say-1-1']); x.say().turn(); expect(x.last).toEqual(['say-1-2']); x.say().turn(); expect(x.last).toEqual(['say-1-3']); x.say().turn(); expect(x.m.step).toBe('over');
  });
  it('lets the learner ask the partner three questions, and no more', () => {
    const x = one(e, 'ask', 'told-2'); x.turn(); expect(x.said).toEqual(['told-2-prompt', 'ask-listen', 'told-2-text', 'ask-thanks']); x.say().tell({ about: 'fake thing 5' }).turn(); expect(x.last).toEqual(['told-2-5']); x.say().tell({ about: null }).turn(); expect(x.last[0]).toMatch(/^ask-other/); expect(x.m.step).toBe('ready'); x.say().tell({ about: 'fake thing 1' }).turn(); expect(x.said.at(-1)).toBe('told-2-1'); expect(x.m.step).toBe('over');
    const chat = scriptOf(e, 'ask', none, none, 'told-1')!.chat!; expect(chatNext(chat, 'fake thing 1', [], none).then).toBe('answer'); expect(chatNext(chat, 'fake thing 1', ['told-1-1', 'ask-other-1'], none)).toMatchObject({ then: 'go' });
  });
  it('plays two recordings twice, and lets the learner answer every question when practising alone', () => {
    const x = one(e, 'recordings', 'pair-2'), texts = () => x.said.filter(id => /-text-/.test(id)); x.turn(); expect(x.said).toEqual(['pair-2-intro', 'pair-2-text-1', 'pair-2-text-2', 'pair-first']); x.say().turn(); expect(x.last).toEqual(['pair-second']);
    x.say().turn(); expect(x.said.slice(5)).toEqual(['pair-again', 'pair-2-ask-1a', 'pair-2-ask-1b', 'pair-2-ask-2a', 'pair-2-ask-2b', 'pair-2-text-1', 'pair-2-text-2', 'pair-now', 'pair-2-ask-1a']); // the questions come before the second time
    for (const q of ['1b', '2a', '2b']) { x.say().turn(); expect(x.last).toEqual([`pair-2-ask-${q}`]); } x.say().turn(); expect(x.m.step).toBe('over'); expect(texts()).toHaveLength(4); expect(x.said.some(id => /partner|for-you/.test(id))).toBe(false);
  });
  it('shares the questions about the recordings with the partner in a full exam, and keeps one theme', () => {
    for (const exam of [e, real]) for (let seed = 0; seed < 10; seed++) {
      const parts = planOf(exam, none, chance(seed)).parts.map(p => p.script!), { pair, moves } = parts.find(s => s.pair)!, [a, b] = pair!.recordings, lines = moves.flatMap(m => m.lines.map(l => l.id));
      expect(moves.filter(m => m.then === 'answer').map(m => m.lines.at(-1)!.id)).toEqual([exam.recordings!.first.id, ...b!.questions.map(q => q.ask.id)]); // three answers each
      for (const l of [b!.partner!, ...a!.questions.map(q => q.partner!)]) expect(lines.filter(id => id === l.id)).toHaveLength(1); for (const r of [a!, b!]) expect(lines.filter(id => id === r.text.id)).toHaveLength(2);
      const plan = parts.find(s => s.plan)!.plan!; expect(plan.theme).toBe(pair!.theme); expect(exam.discuss!.talks.find(t => t.id === parts.at(-1)!.ids[0])!.theme).toBe(pair!.theme);
    }
  });
  it('lets the two discuss from one instruction, and the partner and the examiner take turns with something new', () => {
    const x = one(e, 'discuss', 'both-1'); x.turn(); expect(x.said).toEqual(['both-1-prompt']); x.say().tell({ about: 'fake thing 2' }).turn(); expect(x.last).toEqual(['both-1-2']);
    const next = () => { x.say().tell({ about: null }).turn(); return x.last[0]!; }; const all = Array.from({ length: 6 }, next); expect(all.map(id => id.startsWith('both-1-help'))).toEqual([false, true, false, true, false, false]); expect(new Set(all).size).toBe(6); expect([next(), next()].toSorted()).toEqual(['go-on-1', 'go-on-2']); x.say().tell({ about: 'fake thing 1' }).turn(); expect(x.last).toEqual(['both-1-1']);
  });
  it.each([6000, 10_000, 15_000])('says nothing twice in the parts for two while there is something new, with turns of %i ms', ms => {
    for (const phase of ['personal', 'decide', 'discuss'] as const) for (const taps of ['each once', 'something else'] as const) for (let seed = 0; seed < 6; seed++) {
      const x = new Play(planOne(real, scriptOf(real, phase, none, chance(seed))!), seed), s = x.m.plan.parts[0]!.script!, left = taps === 'each once' ? [...s.chat?.replies.map(r => r.about) ?? [...s.plan!.options, ...s.plan!.points!].map(o => o.name)] : []; let n = 0;
      while (x.turn().m.step !== 'over' && n++ < 80) if (x.m.step === 'choose') x.tell({ about: left.shift() ?? null }); else x.say(ms);
      const lines = new Map(linesOf(real).map(l => [l.id, l])), goOn = real.partner!.goOn!.map(l => l.id), partner = x.said.filter(id => lines.get(id)!.by); expect(new Set(partner).size, `${phase} ${partner}`).toBe(partner.length);
      const first = x.said.findIndex(id => goOn.includes(id)); if (first >= 0) expect(x.said.slice(first).every(id => goOn.includes(id)), `${phase} ${x.said}`).toBe(true); expect(x.m.step).toBe('over');
    }
  });
  it('asks both questions about the details, however long the learner took before, and repeats only the learner’s own', () => {
    for (const first of [6000, 100_000, 135_000, 200_000, 290_000]) {
      const plan = planOf(real, none, chance(4)), x = new Play({ ...plan, start: [], parts: plan.parts.filter(p => p.phase === 'recordings') }), [, b] = plan.parts.find(p => p.script?.pair)!.script!.pair!.recordings; x.turn().say(first).turn(); expect(x.last).toEqual(['rec-for-you', b!.questions[0]!.ask.id]);
      x.m = again(x.m, x.t); expect(x.last).toEqual(['rec-for-you', b!.questions[0]!.ask.id]); x.turn().say().turn(); expect(x.last).toEqual([b!.questions[1]!.ask.id]); x.say().turn(); expect(x.m.step).toBe('over');
    }
  });
  it('keeps the two minutes with the partner after a slow start', () => { const x = one(real, 'personal', 'two-home'); x.turn().say(175_000).turn(); expect(x.last).toEqual(['me-from']); x.say().turn().say().turn(); expect(x.last).toEqual(['two-home-prompt']); expect(left(x.m, x.t)).toBeGreaterThan(100_000); });
  it('gives time to read what a partner or a recording would have said, and only then', () => {
    const x = one(real, 'recordings', 'pair-flat'); x.m = heard(x.m, x.t, x.r, true); expect([x.m.step, x.m.words]).toEqual(['wait', true]); expect(x.last).toContain('pair-flat-text-1'); const secs = turnLeft(x.m, x.t)! / 1000; expect(secs).toBeGreaterThan(50); expect(secs).toBeLessThan(75); x.wait(secs * 1000 + 500); expect(x.last).toEqual(['rec-first']);
    const y = one(scripted(), 'listening'); y.wait(11_000); while (y.m.step !== 'examiner') y.wait(1000); if (y.m.says.move!.then === 'wait') { y.m = heard(y.m, y.t, y.r); y.wait(11_000); } expect(y.m.says.move!.then).toBe('go'); y.m = heard(y.m, y.t, y.r, true); expect(y.m.step).toBe('examiner'); // as before for the exams with an examiner alone
  });
  it('checks the recordings', () => {
    const wrong = (change: (x: Exam) => void) => { const x = duo(); change(x); return checkExam(x).join('\n'); };
    expect(wrong(x => { x.recordings!.pairs[0]!.recordings[0]!.answer = 'nothing'; })).toContain('is not one of the choices'); expect(wrong(x => { x.recordings!.pairs[0]!.recordings[1]!.questions[0]!.quote = 'zzz'; })).toContain('is not in the text'); expect(wrong(x => { x.decide!.tasks.pop(); })).toContain('has nothing for the theme “fake theme 3”');
    const all = (change: (x: Exam) => void) => { const x = structuredClone(real); change(x); return [...checkExam(x), ...checkContent(x)].join('\n'); }, [a, b] = [0, 1].map(n => (x: Exam) => x.recordings!.pairs[0]!.recordings[n]!) as [(x: Exam) => Recorded, (x: Exam) => Recorded]; expect(all(() => {})).toBe('');
    expect(all(x => { b(x).partner!.text = 'The second one’s about the keys.'; })).toContain('does not say “the furniture”'); expect(all(x => { a(x).questions[0]!.partner!.text = 'It closes at half past six.'; })).toContain('says “six”'); expect(all(x => { a(x).questions[1]!.partner!.text = 'It is his brother.'; })).toContain('has nothing of the answer'); expect(all(x => { b(x).questions[0]!.quote = 'the'; })).toContain('too short to prove');
  });
  it('checks the plan, and the order and the time of the parts', () => {
    const wrong = (change: (x: Exam) => void) => { const x = structuredClone(real); change(x); return checkExam(x).join('\n'); };
    expect(wrong(x => { const t = x.decide!.tasks[0]!; t.points![0]!.name = t.options[1]!.name; })).toContain('is the name of an idea too'); expect(wrong(x => { x.mock.parts.reverse(); })).toContain('must be in this order'); expect(wrong(x => { x.mock.parts[0]!.minutes = 2; })).toContain('must be the parts together');
  });
  it.each([['made up', e], ['real', real]] as const)('does the whole exam in its time and in its order: %s', (_, exam) => {
    for (let seed = 0; seed < 12; seed++) {
      const x = new Play(planOf(exam, none, chance(seed)), seed), all = new Set(linesOf(exam).map(l => l.id)), order: Phase[] = []; let n = 0;
      while (x.turn().m.step !== 'over' && n++ < 200) { const p = partOf(x.m)!; if (order.at(-1) !== p.phase) order.push(p.phase); if (x.m.step === 'choose') x.tell({ about: n % 3 ? (p.script!.chat?.replies.map(r => r.about) ?? [...p.script!.plan!.options, ...p.script!.plan!.points!].map(o => o.name))[n % 4]! : null }); else x.say(x.last.includes('talk-begin') ? 88_000 : 8000); }
      expect(order).toEqual(exam.mock.parts.map(p => p.phase)); expect(x.m.runs.every(r => r.finished)).toBe(true); for (const id of x.said) expect(all.has(id), id).toBe(true);
      expect(x.m.runs.reduce((s, r) => s + r.used, 0) / 60_000).toBeLessThan(exam.mock.parts.reduce((s, p) => s + p.minutes, 0) + 1);
      const of = (p: Phase) => x.m.plan.parts.find(y => y.phase === p)!.script!, told = of('ask').chat!; expect(of('talk').moves[0]!.lines.map(l => l.id)).toContain(told.prompt.id); expect(x.said.filter(id => id === told.prompt.id)).toHaveLength(2); // both subjects come before the minute for notes
    }
  });
});
