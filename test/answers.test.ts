import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withAnswers, withCheck } from '../scripts/check-parts.ts';
import { checkExam } from '../scripts/check-exam.ts';
import { EXAMINER_ANSWERS } from '../src/config.ts';
import type { QuestionAnswer, TurnAnswer } from '../src/examiner/turns.ts';
import { Mark, MOST_STOPS, answers, countStop, readAnswers, readSofar, setAnswers } from '../src/app/examiner/answers.ts';
import { savedWay, saveWay } from '../src/app/examiner/choice.ts';
import { MOST_AGAIN, afterAnswer, afterTurn, goesOn, inOrder, mayDoubt, type Now } from '../src/app/examiner/decide.ts';
import { listensIn } from '../src/app/examiner/mind.ts';
import { answer, begin, goOn, heard, linesIn, opening, planOf, speaking, spoken, stop, type Mock } from '../src/app/lib/mock.ts';
import { allPractices } from '../src/app/lib/state.ts';
import { store } from '../src/app/lib/store.ts';
import { linesOf, type Exam } from '../src/app/lib/types.ts';
import { fillLines, lastAsked } from '../src/app/lib/fill.ts';
import { unfinished } from '../src/understand/text.ts';
import { fixture, led } from './fixture/content.ts';

const exam = fixture(), task = exam.interactive.tasks[0]!, fill = exam.fill!, question = exam.conversation.areas[0]!.questions[0]!;
const now = (o: Partial<Now> = {}): Now => ({ again: 0, fill, here: () => true, said: [], random: () => 0, ...o }), none = now({ fill: null }), silent = now({ here: () => false });
const turn = (o: Partial<TurnAnswer>): TurnAnswer => ({ heard: 'x', say: null, kind: 'unsure', ...o }), reply = (o: Partial<QuestionAnswer> = {}): QuestionAnswer => ({ kind: 'answer', heard: 'x', again: false, back: false, next: question.followUps.map(l => l.id), ...o });

describe('after a turn that the app has listened to', () => {
  it('the chosen line is said, with what it is about', () => {
    expect(afterTurn(task, turn({ kind: 'reply', say: 'task-1-reply-2' }), now())).toEqual({ is: 'say', line: task.replies[1]!.line, about: 'fake thing 2' }); expect(afterTurn(task, turn({ kind: 'general', say: 'task-1-other-1' }), none)).toEqual({ is: 'say', line: task.other[0] });
  });
  it('an id that is not of this task is never said', () => { for (const say of ['task-2-reply-1', 'bye', '<b>', 'constructor']) expect(afterTurn(task, turn({ kind: 'reply', say }), none)).toEqual({ is: 'tap' }); });
  it('danger always stops the exam, in every part, whatever lines there are', () => { for (const n of [now(), none, silent]) for (const fixed of ['distress', 'threat'] as const) for (const d of [afterTurn(task, { kind: 'fixed', fixed }, n), afterAnswer({ kind: 'fixed', fixed }, n)]) expect(d).toEqual({ is: 'help', why: fixed }); });
  it('unkind words get one calm sentence, or without its sound what a tap would bring', () => {
    for (const fixed of ['sexual', 'insult'] as const) { expect(afterTurn(task, { kind: 'fixed', fixed }, now())).toEqual({ is: 'say', line: fill[fixed] }); expect(afterAnswer({ kind: 'fixed', fixed }, now())).toEqual({ is: 'on', order: [], back: false, first: fill[fixed] }); for (const n of [none, silent]) { expect(afterTurn(task, { kind: 'fixed', fixed }, n)).toEqual({ is: 'tap' }); expect(afterAnswer({ kind: 'fixed', fixed }, n)).toEqual({ is: 'tap' }); } }
  });
  it('without the lines, or without their sound, everything unclear is a tap, as with “hears when you stop”', () => { for (const n of [none, silent]) { for (const kind of ['unsure', 'nothing'] as const) expect(afterTurn(task, turn({ kind }), n)).toEqual({ is: 'tap' }); expect(afterAnswer(reply({ heard: '' }), n)).toMatchObject({ is: 'on', back: false }); } });
  it('with them the examiner asks again, at most twice in a part, and then goes on', () => {
    for (let again = 0; again < MOST_AGAIN; again++) { expect(afterTurn(task, turn({}), now({ again }))).toEqual({ is: 'say', line: fill.again![again]!.line, again: true }); expect(afterTurn(task, turn({ kind: 'again', say: task.prompt.id }), now({ again }))).toEqual({ is: 'say', line: task.prompt, again: true }); expect(afterAnswer(reply({ again: true }), now({ again }))).toEqual({ is: 'repeat' }); }
    const over = now({ again: MOST_AGAIN, said: ['task-1-other-1'] }); expect(afterTurn(task, turn({}), over)).toEqual({ is: 'say', line: task.other[1] }); expect(afterTurn(task, turn({ kind: 'again' }), over)).toEqual({ is: 'tap' }); expect(afterAnswer(reply({ again: true }), over)).toEqual({ is: 'tap' });
  });
  it('without an answer from the models it is a tap', () => { for (const without of ['wait', 'busy', 'off', 'late', 'failed'] as const) { expect(afterTurn(task, turn({ without }), now())).toEqual({ is: 'tap' }); expect(afterAnswer(reply({ without }), now())).toEqual({ is: 'tap' }); } });
  it('a sentence without an end gets “Yes…”, and only there', () => {
    for (const t of ['I like it because.', 'We went to the sea and', 'It was cheap, but...', 'Maybe um', 'I am not sure, I think', 'There are many, for example.']) expect(unfinished(t), t).toBe(true);
    for (const t of ['', 'Um.', 'And', 'I think so.', 'I hope so', 'That is what I think.', 'We talked, and so on.', 'What about you?', 'What do you think, or?', 'I like it a lot.', 'I do not know why or why not.']) expect(unfinished(t), t).toBe(false);
    const on = { is: 'say', line: fill.goOn![0]!.line, more: true }, open = 'I like it because.'; expect(goesOn(turn({ heard: open }), 'interactive', now())).toEqual(on); expect(goesOn(reply({ heard: open }), 'conversation', now())).toEqual(on);
    for (const x of [turn({ heard: 'I like it.' }), turn({ heard: open, without: 'late' }), turn({ heard: open, kind: 'again' }), reply({ heard: open, again: true }), { kind: 'fixed', fixed: 'distress' } as const]) expect(goesOn(x, 'conversation', now())).toBeNull(); expect(goesOn(turn({ heard: open }), 'topic', now())).toBeNull(); for (const n of [none, silent]) expect(goesOn(turn({ heard: open }), 'interactive', n)).toBeNull();
  });
  it('the last question is said again, not what came in between', () => { const at = (line: { id: string; text: string }) => ({ who: 'examiner' as const, line }), you = { who: 'you' as const }; expect(lastAsked([at(question.ask), you, at(fill.goOn![0]!.line), you, at(fill.again![2]!.line), you], fill)).toBe(question.ask); expect(lastAsked([you], fill)).toBeNull(); });
  it('puts the follow-ups in order, and loses and adds none', () => { const [a, b] = question.followUps; expect(inOrder(question.followUps, [b!.id, 'odd', a!.id])).toEqual([b, a]); expect(inOrder(question.followUps, [])).toEqual([a, b]); });
  it('is only for conversations, and for an Interactive part with examples', () => { expect([listensIn(exam, 'interactive'), listensIn(exam, 'conversation'), listensIn(exam, 'topic'), listensIn(led(), 'conversation'), listensIn({ ...exam, id: 'ise-2' }, 'interactive'), listensIn(exam, undefined)]).toEqual([true, true, false, true, false, false]); });
});

describe('in a mock exam', () => {
  const at = (phase: string): Mock => { let m = begin(planOf(exam, () => 0, () => 0.9), 0, () => 0.9); m = { ...m, at: exam.mock.parts.findIndex(p => p.phase === phase) }; m = heard({ ...m, step: 'examiner', says: { lines: [], opening: 0 } }, 0, () => 0.9); m = { ...m, at: m.at + 1, step: 'ready', says: { lines: [task.prompt], opening: 0 }, clock: { used: 0, since: 0 } }; if (phase === 'conversation') m = { ...m, course: { ...m.course, now: question, left: question.followUps, back: question.back! } }; return spoken(speaking(opening(m, 10), 10), { who: 'you', secs: 3, take: null }, 3000, () => 0.9); }, r = () => 0.9;
  const last = (m: Mock) => m.says.lines.map(l => l.id);
  it('the examiner says the line that was chosen', () => { const m = answer(at('interactive'), { line: task.replies[2]!.line, about: 'fake thing 3' }, 3000, r); expect([m.step, last(m)]).toEqual(['examiner', ['task-1-reply-3']]); expect(m.runs[m.at]!.turns.at(-1)).toMatchObject({ who: 'examiner', about: 'fake thing 3' }); });
  it('says the last words again, and counts that', () => { const m = at('conversation'), n = answer(m, 'repeat', 3000, r); expect(last(n)).toEqual(last(m)); expect(n.runs[n.at]!.again).toBe(m.runs[m.at]!.again + 1); });
  it('goes on with the follow-up that fits best, after a calm sentence if there is one, and answers a question asked back', () => {
    const m = at('conversation'), [a, b] = question.followUps.map(l => l.id), n = answer(m, { order: [b!, a!], back: false, first: fill.insult! }, 3000, r); expect(last(n)).toEqual([fill.insult!.id, b]); expect(n.course.left.map(l => l.id)).toEqual([a]);
    const q = answer(m, { order: [b!, a!], back: true }, 3000, r); expect(last(q)).toEqual([question.back!.id]); expect(q.course.left.map(l => l.id)).toEqual([b, a]);
  });
  it('“That is not what I asked” ends with the part, so that it cannot open the part again', () => {
    const { limit } = at('interactive').plan.parts.find(p => p.phase === 'interactive')!, was = at('interactive'), late = { ...was, clock: { used: limit - 15_000, since: 3000 } }, told = answer(late, { line: task.replies[0]!.line, about: 'x' }, 3000, r); expect([told.step, mayDoubt(late, told)]).toEqual(['examiner', true]);
    const over = heard(told, 3000 + 16_000, r); expect(over.at).toBe(was.at + 1); expect(over.runs[was.at]!.finished).toBe(true); expect(over.step).toBe('examiner'); expect(mayDoubt(told, over)).toBe(false);
    const more = heard(answer(was, { line: task.replies[0]!.line }, 3000, r), 5000, r); expect([more.at, mayDoubt(was, more)]).toEqual([was.at, true]); expect(mayDoubt(was, stop(was, 'help', 4000))).toBe(false); expect(mayDoubt(null, was)).toBe(false);
  });
  it('stands still while help is shown, and then goes on in the same place with nothing lost', () => {
    const m = at('conversation'), s = stop(m, 'help', 4000), g = goOn(s, 900_000); expect([s.step, s.clock.since, g.step]).toEqual(['stopped', null, 'choose']); expect(g.runs).toEqual(m.runs); expect(g.clock.used).toBe(s.clock.used); expect(answer(g, 'next', 900_001, r).step).toBe('examiner');
  });
  it('gets the sound of the lines ready with the others, only in a build that uses them', () => { expect(linesIn(planOf(exam, () => 0)).includes('fill-kindly')).toBe(EXAMINER_ANSWERS); });
});

describe('what the device keeps', () => {
  let kept: Map<string, string>;
  beforeEach(() => { kept = new Map(); const disk = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }; vi.stubGlobal('localStorage', disk); vi.stubGlobal('window', { localStorage: disk }); vi.stubGlobal('dispatchEvent', () => true); });
  afterEach(() => { vi.unstubAllGlobals(); });
  const BUSY = 'speakeasy:examiner:busy', PART = 'speakeasy:examiner:part', part = (secs: number[]) => ({ exam: 'gese-7', phase: 'conversation' as const, about: ['fake'], secs, at: 5 });
  it('is nothing odd', () => {
    for (const x of [null, '', '[]', '7', '{"stops":-1,"careful":1}', '{']) expect(readAnswers(x)).toEqual({ got: false, stops: 0, careful: false, told: false, tried: false }); expect(readAnswers('{"stops":99,"tried":true,"x":1}')).toEqual({ got: false, stops: MOST_STOPS, careful: false, told: false, tried: true });
    for (const x of [null, '{}', JSON.stringify({ ...part([1]), phase: 'x' }), JSON.stringify({ ...part([1]), secs: ['1'] }), JSON.stringify({ ...part([1]), secs: [-1] }), JSON.stringify({ ...part([1]), about: [{}] })]) expect(readSofar(x)).toBeNull(); expect(readSofar(JSON.stringify({ ...part([1]), heard: 'secret' }))).toEqual(part([1]));
  });
  it('says what a part has come to first, then that the model is there, and takes both away at once', () => {
    const order: string[] = [], set = kept.set.bind(kept); kept.set = (k, v) => { order.push(k); return set(k, v); };
    const m = new Mark(); m.note(part([])); expect(kept.size).toBe(0); m.set(); expect(order).toEqual([PART, BUSY]); m.note(part([4])); expect(JSON.parse(kept.get(PART)!)).toEqual(part([4])); m.clear(); expect(kept.size).toBe(0); m.note(part([5])); expect(kept.size).toBe(0); countStop(); expect(answers().stops).toBe(0);
  });
  it('after one crash the app is careful, after two it only hears when you stop, and what was done is counted', () => {
    const before = allPractices(store.state).length, crash = (secs: number[]) => { const m = new Mark(); m.note(part([])); m.set(); m.note(part(secs)); };
    saveWay('match'); crash([4, 6]); countStop(); expect(answers()).toMatchObject({ stops: 1, careful: true }); expect(kept.get('speakeasy:examiner')).toBe('match'); expect(kept.has(BUSY) || kept.has(PART)).toBe(false);
    const saved = allPractices(store.state); expect(saved.length).toBe(before + 1); expect(saved.find(p => p.secs === 10)).toMatchObject({ phase: 'conversation', about: ['fake'], turns: 2, at: 5 });
    crash([1]); countStop(); expect(answers()).toMatchObject({ stops: 2, told: false }); if (EXAMINER_ANSWERS) expect(kept.get('speakeasy:examiner')).toBe('listen'); expect(allPractices(store.state).length).toBe(before + 1); // too short to count
  });
  it('a crash is noticed by the next part too, before it sets its own mark', () => { new Mark().set(); const m = new Mark(); m.set(); expect(answers().stops).toBe(1); m.clear(); expect(kept.has(BUSY)).toBe(false); });
  it('a good part in between begins the count again, and stays careful', () => { new Mark().set(); countStop(); setAnswers({ stops: 0 }); new Mark().set(); countStop(); expect(answers()).toMatchObject({ stops: 1, careful: true }); });
  it('the way is only there in a build that has it', () => { saveWay('match'); expect([savedWay(undefined, true), savedWay(undefined, false)]).toEqual(['match', 'tap']); });
});

describe('a build without it', () => {
  const page = (f: string) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  it('says nothing of it', () => { for (const f of ['privacy.html', 'terms.html']) { const on = withAnswers(withCheck(page(f), true), true), off = withAnswers(withCheck(page(f), true), false); expect(on).toContain('answers what you ask'); expect(on).not.toMatch(/data-(check|answers)/); expect(off).not.toMatch(/answers what you ask|data-answers|two models/); expect(off).toContain('Speakeasy'); } });
  it('is not what we publish, and the lines are ready', () => {
    expect(EXAMINER_ANSWERS).toBe(process.env.EXAMINER_ANSWERS !== 'off');
    for (const id of ['gese-7', 'gese-5', 'ise-2', 'languagecert-b1']) { const e = JSON.parse(readFileSync(new URL(`../content/${id}.json`, import.meta.url), 'utf8')) as Exam; const lines = fillLines(e.fill); expect(lines.length, id).toBe(id === 'languagecert-b1' ? 5 : 7); const voice = JSON.parse(readFileSync(new URL(`../scripts/audio-${id}.json`, import.meta.url), 'utf8')).lines; for (const l of lines) { expect(voice[l.id], l.id).toBeTruthy(); expect(readFileSync(new URL(`../public/audio/${id}/${l.id}.mp3`, import.meta.url)).length).toBeGreaterThan(3000); } }
  });
  it('every line may be missing, and each needs a sound once it is there', () => {
    const real = JSON.parse(readFileSync(new URL('../content/gese-7.json', import.meta.url), 'utf8')) as Exam, line = (id: string) => ({ id, text: 'Shall we go on?' });
    for (const f of [{}, { sexual: line('a-1') }, { again: [{ in: ['interactive'], line: line('a-1') }] }, { goOn: [{ in: ['topic', 'conversation'], line: line('a-1') }] }]) expect(checkExam({ ...real, fill: f })).toEqual([]); expect(checkExam({ ...real, fill: { odd: 1 } }).length).toBeGreaterThan(0); for (const again of [[], [{ in: [], line: line('a-1') }], [{ in: ['roleplay'], line: line('a-1') }], [{ line: line('a-1') }]]) expect(checkExam({ ...real, fill: { again } }).length).toBeGreaterThan(0);
    expect(linesOf({ ...real, fill: { insult: line('a-1') } }).some(l => l.id === 'a-1')).toBe(true); expect(linesOf(real).some(l => l.id === 'a-1')).toBe(false);
  });
});
