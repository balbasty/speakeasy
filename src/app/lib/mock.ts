import type { Turn } from '../screens/Talk.tsx';
import { GRACE, elapsed, newClock, pause, run, type Clock } from './clock.ts';
import type { Kind } from './ends.ts';
import { YOURS, answerTo, invites, newLead, nextLead, type Lead } from './lead.ts';
import { PHASE } from './phases.ts';
import { LEAST, chatNext, decideNext, isScripted, linesInScript, scriptOf, type Around, type Move, type Script } from './script.ts';
import { SHORT_MOST, answerSecs, askBack, freshLine, isShort, leastUsed, newCourse, nextAsk, reply, spokeSecs, subjectOf, themesOf, type Chance, type Course } from './talk.ts';
import { inOrder } from '../examiner/decide.ts';
import { EXAMINER_ANSWERS } from '../../config.ts';
import { fillLines, lastAsked } from './fill.ts';
import { minutesOf, numberOf, type Area, type Exam, type Fill, type Line, type MockPlan, type Phase, type Task } from './types.ts';

/**
 * The course of a full mock exam. Everything here is plain logic, with the time and the chance passed in, so that it can be
 * tested. Which parts there are, in what order, for how long and with which linking words comes from `mock` in the content.
 */
export interface Part { phase: Phase; limit: number; opening: Line[]; between: Line | null; number: string; script: Script | null }
export interface Plan { start: Line[]; parts: Part[]; end: Line[]; topic: Exam['topic'] | null; lead: Lead | null; task: Task | null; areas: Area[]; clarify: Line[]; fill?: Fill; short?: Line[]; neutral?: Line; beep?: Line; one?: true } // `one`: see MockPlan. `lead`: only where the examiner leads the topic. `beep`: heard after the examiner's words, each time before the learner speaks
/** What the examiner says in one go. The first `opening` lines lead to a new part, and its clock starts after them. */
export interface Speech { lines: Line[]; opening: number; about?: (string | undefined)[]; move?: Move } // `about`: what each of them is about. `move`: in a part that follows a script
export type Step = 'examiner' | 'ready' | 'opening' | 'speaking' | 'choose' | 'tap' | 'wait' | 'stopped' | 'over';
/** `help`: something that was said sounded serious, and help was shown. The review says only that the exam was paused. */
export type Why = 'hidden' | 'mic' | 'sound' | 'gap' | 'help';
/** One part, or the greeting. `used` is set when it ends. `lost`: a sound was missing, so the words were shown. */
export interface Run { turns: Turn[]; used: number; finished: boolean; again: number; lost: boolean }
export interface Mock {
  plan: Plan;
  at: number; // 0 is the greeting, then the parts from 1, then the goodbye
  runs: Run[]; // by `at`, without the goodbye
  step: Step;
  clock: Clock;
  from: Clock; // the clock when the current turn began, so that it can begin again
  says: Speech; since: number; blocked: boolean; // `since`: when the examiner began
  words: boolean; // the sound of what the examiner says now is missing
  course: Course; lead: Lead | null; asking: boolean; // `asking`: the learner says that the turn had a question for the examiner
  seen: number; // the last time that the page was known to be awake
  before: Step; held: Turn | null; stops: { at: number; why: Why }[]; // about interruptions
  early: boolean;
  moves: readonly Move[]; extra: number; // in a part that follows a script: what is still to come, and the time that was added so that all of it fits
}

/** The learner's answer to the greeting has a limit too, but it is not shown. */
export const GREETING = 60_000;
/** With less than this left after an answer, the examiner asks nothing new. */
export const LAST = 10_000;
/** A page that has been still for this long was asleep: a closed laptop does not always say so. */
export const GAP = 10_000;
/** Longer than any line takes to load and play. After that, it is the learner's turn, whatever became of the sound. */
export const LINE_MOST = 25_000;
/** The same for a long text: far more than its words need. */
/** Seconds to read lines that could not be heard: about as long as hearing them. */
const toRead = (lines: readonly Line[]) => Math.ceil(lines.reduce((n, l) => n + l.text.split(' ').length, 0) * .4) + 2;
const lineMost = (l: Line) => Math.max(LINE_MOST, l.text.length * 150);

/** Where the exam is one conversation, a part has no time of its own, so an exercise has no clock that anybody sees. This only ends one that was forgotten. */
const FREE = 30;
/** One part on its own, for an exercise: no greeting, no way in and no goodbye. */
export const planOne = (exam: Exam, script: Script): Plan => ({ start: [], end: [], topic: null, lead: null, task: null, areas: [], clarify: [], ...(exam.short && { short: exam.short }), ...(exam.beep && { beep: exam.beep }), parts: [{ phase: script.phase, limit: (exam.mock.one ? FREE : minutesOf(exam, script.phase)) * 60_000, opening: [], between: null, number: '', script }] });
/** `points`: those of the learner's topic. */
export const NEVER = 1e6; // more often than anything can have been practised
/** The area of a question about the learner. */
export const areaOf = (exam: Exam, question: string): string | undefined => exam.personal?.areas.find(a => a.questions.some(q => q.id === question))?.id;
export function planOf(exam: Exam, uses: (id: string) => number, random: Chance = Math.random, points: readonly string[] = []): Plan {
  const all = new Map([...exam.greeting, ...exam.closing].map(l => [l.id, l])), line = (id: string) => all.get(id)!, { mock } = exam;
  // The subject of a talk belongs to the text that is heard before it.
  const heard = scriptOf(exam, 'listening', uses, random), told = scriptOf(exam, 'ask', uses, random), pair = scriptOf(exam, 'recordings', uses, random, undefined, { shared: true }), around: Around = { after: heard?.ids[0], also: told?.chat?.prompt, theme: pair?.pair?.theme, ...(mock.one && { one: true }) };
  let seen: Around['seen']; // two pictures of one conversation are not the same
  const fresh = (p: Phase) => { const s = scriptOf(exam, p, uses, random, undefined, { ...around, seen }); seen = s?.sets?.find(x => x.scene)?.scene ?? seen; return s; };
  const script = (p: Phase) => (p === 'listening' ? heard : p === 'ask' ? told : p === 'recordings' ? pair : isScripted(p) ? fresh(p) : null);
  // Two parts of one exam are not about the same thing, where the content says which go together badly. Each part is drawn after the ones before it.
  const taken = new Set<string>(), area = (id: string) => areaOf(exam, id), clashes = (id: string) => exam.apart!.some(g => (g.includes(id) || g.includes(area(id) ?? '')) && g.some(x => taken.has(x)));
  const kept = (p: Phase) => { const s = isScripted(p) ? scriptOf(exam, p, id => uses(id) + (clashes(id) ? NEVER : 0), random, undefined, { full: true }) : null; for (const id of s?.ids ?? []) { taken.add(id); taken.add(area(id) ?? id); } return s; };
  const lead = exam.topic ? newLead(exam.topic, points, random) : null, parts: Part[] = mock.parts.map((p, i) => ({ phase: p.phase, limit: p.minutes * 60_000, opening: p.opening.map(line), between: p.between ? line(p.between) : null, number: numberOf(exam, i), script: exam.apart ? kept(p.phase) : script(p.phase) }));
  // A discussion goes on from the card of the talk.
  const card = parts.find(p => p.phase === 'talk')?.script?.ids[0], subjects = exam.conversation?.areas ?? [], from = subjects.filter(a => a.after && a.after === card);
  return {
    start: mock.start.map(line), end: mock.end.map(line), topic: exam.topic ?? null, lead, parts, ...(mock.one && { one: true as const }), ...(exam.short && { short: exam.short }), ...(exam.conversation?.neutral && { neutral: exam.conversation.neutral }), ...(exam.beep && { beep: exam.beep }),
    task: leastUsed(exam.interactive?.tasks ?? [], t => uses(t.id), 1, random)[0] ?? null, areas: themesOf(leastUsed(from.length ? from : subjects, a => uses(a.id), exam.conversation?.subjects ?? 0, random)), clarify: exam.conversation?.clarify ?? [], ...(EXAMINER_ANSWERS && exam.fill && { fill: exam.fill }),
  };
}
/** Every line that this exam may need, so that all of it can be got ready before the start. */
export const linesIn = (p: Plan): string[] => [
  ...p.start, ...p.parts.flatMap(x => [...x.opening, ...(x.between ? [x.between] : []), ...(x.script ? linesInScript(x.script) : x.phase === 'topic' ? [...(p.lead ? p.topic?.openers ?? [] : []), ...(p.topic?.interruptions ?? []), ...(p.topic?.answers ?? []).map(a => a.line)] : x.phase === 'interactive' ? (p.task ? [p.task.prompt, ...p.task.replies.map(r => r.line), ...p.task.other] : []) : [...p.clarify, ...p.areas.flatMap(a => [...(a.intro ? [a.intro] : []), ...a.questions.flatMap(q => [q.ask, ...q.followUps, ...(q.back ? [q.back] : [])])])])]), ...p.end, ...fillLines(p.fill), ...(p.short ?? []), ...(p.neutral ? [p.neutral] : []), ...(p.beep ? [p.beep] : []),
].map(l => l.id);

/** What is to be heard now. The tone is no line: nobody has said it, so it is not in the review. */
export const toHear = (m: Mock): string[] => [...m.says.lines, ...(m.plan.beep && m.says.move?.then === 'answer' ? [m.plan.beep] : [])].map(l => l.id);

export const partOf = (m: Mock): Part | null => m.plan.parts[m.at - 1] ?? null;
const limitOf = (m: Mock) => (partOf(m)?.limit ?? GREETING) + m.extra;
export const left = (m: Mock, now: number) => limitOf(m) - elapsed(m.clock, now);
/** What is left of a conversation in one piece: of this part, and of those that come. */
export const leftOfAll = (m: Mock, now: number): number => Math.max(0, left(m, now)) + m.plan.parts.slice(m.at).reduce((n, p) => n + p.limit, 0);
/** Time since the learner's turn, or the silence, began. */
const inTurn = (m: Mock, now: number) => elapsed(m.clock, now) - elapsed(m.from, now);
/** What is left of a silence, or of a turn with a limit of its own. Null when there is none now. */
export function turnLeft(m: Mock, now: number): number | null {
  const { move } = m.says, secs = m.step === 'wait' ? move?.secs : m.step === 'speaking' ? move?.most : undefined;
  return secs === undefined ? null : secs * 1000 - inTurn(m, now);
}
const isLast = (m: Mock) => m.at > m.plan.parts.length;
const change = (m: Mock, f: (r: Run) => Run): Run[] => m.runs.map((r, i) => (i === m.at ? f(r) : r));
const newRun = (): Run => ({ turns: [], used: 0, finished: false, again: 0, lost: false });

function say(m: Mock, says: Speech, now: number): Mock {
  const turns = says.lines.map((line, i): Turn => ({ who: 'examiner', line, ...(says.about?.[i] && { about: says.about[i] }) }));
  return { ...m, step: 'examiner', says, since: now, blocked: false, words: false, asking: false, from: pause(m.clock, now), runs: change(m, r => ({ ...r, turns: [...r.turns, ...turns] })) };
}
/** From a tap, so that the browser lets the examiner speak. */
export function begin(plan: Plan, now: number, random: Chance = Math.random): Mock {
  const m: Mock = { plan, at: 0, runs: [newRun(), ...plan.parts.map(newRun)], step: 'examiner', clock: newClock(), from: newClock(), says: { lines: [], opening: 0 }, since: now, blocked: false, words: false, course: newCourse(plan.areas, plan.clarify, random, plan), lead: plan.lead, asking: false, seen: now, before: 'ready', held: null, stops: [], early: false, moves: [], extra: 0 };
  if (!plan.start.length) return next(m, now, random); // no greeting of its own: the first part begins at once
  return say(m, { lines: plan.start, opening: plan.start.length }, now);
}
/** The next part begins by itself, with the examiner's words. After the last one come the goodbyes. */
function next(m: Mock, now: number, random: Chance): Mock {
  const at = m.at + 1, runs = change(m, r => ({ ...r, used: elapsed(m.clock, now), finished: true })), p = m.plan.parts[at - 1], to: Mock = { ...m, at, runs, clock: newClock(), moves: [], extra: m.plan.one && m.at ? left(m, now) : 0 }; // with one clock for everything, the next part has what this one left, or less if it took too long
  if (!p) return !m.plan.end.length ? { ...to, step: 'over' } : say(to, { lines: m.plan.end, opening: m.plan.end.length }, now);
  if (p.script) return follow({ ...to, moves: p.script.moves }, now, random, p.opening);
  const ask = p.phase === 'conversation' ? nextAsk(m.course, 0, random) : null, first = p.phase === 'interactive' ? (m.plan.task ? [m.plan.task.prompt] : []) : ask?.lines ?? [];
  return say({ ...to, course: ask?.course ?? m.course }, { lines: [...p.opening, ...first], opening: p.opening.length }, now);
}

/** The next move of a script, or the next part when there is none, or no time for it. */
function follow(m: Mock, now: number, random: Chance, way: Line[] = []): Mock {
  const [move, ...moves] = m.moves;
  if (!move || (!way.length && !move.must && (move.then === 'answer' || move.then === 'tap') && left(m, now) < LAST)) return next(m, now, random);
  const extra = m.extra + Math.max(0, (move.must ?? 0) * 1000 - left(m, now));
  return say({ ...m, moves, extra }, { lines: [...way, ...move.lines], opening: way.length, about: [...way.map(() => undefined), ...(move.about ?? [])], move }, now);
}
/** One line has begun to sound. */
export const sounds = (m: Mock, line: number, now: number): Mock => (m.step !== 'examiner' ? m : { ...m, blocked: false, clock: line >= m.says.opening ? run(m.clock, now) : m.clock });
/** The browser wants a tap before it plays. The examiner waits. */
export const blocked = (m: Mock): Mock => (m.step === 'examiner' ? { ...m, blocked: true } : m);
/** The examiner has finished. If the sound was missing, the words stay to be read. */
export function heard(m: Mock, now: number, random: Chance, missing = false): Mock {
  if (m.step !== 'examiner') return m;
  if (isLast(m)) return { ...m, step: 'over', words: missing };
  const then = m.says.move?.then;
  const ready: Mock = { ...m, step: 'ready', blocked: false, words: missing, clock: run(m.clock, now), runs: missing ? change(m, r => ({ ...r, lost: true })) : m.runs };
  if (then === 'go' && missing && m.says.lines.some(l => l.by)) return { ...ready, step: 'wait', from: pause(ready.clock, now), says: { ...m.says, move: { ...m.says.move!, secs: toRead(m.says.lines) } } }; // what a partner or a recording said is needed later, so there is time to read it
  if (then === 'go') return follow(ready, now, random);
  if (then === 'wait') return { ...ready, step: 'wait', from: pause(ready.clock, now) };
  return left(ready, now) <= 0 ? next(ready, now, random) : then === 'tap' ? { ...ready, step: 'tap' } : ready;
}
/** The learner has tapped something, in place of an answer. Only the first tap counts. */
export const tapped = (m: Mock, name: string, now: number, random: Chance): Mock => (m.step !== 'tap' ? m : follow({ ...m, runs: change(m, r => ({ ...r, turns: [...r.turns, { who: 'you', secs: 0, take: null, tapped: { name, right: name === m.says.move?.answer } }] })) }, now, random));
/** The learner needs no more time to read or to write notes. Only in an exercise: in the exam the time is fixed. */
export const enough = (m: Mock, now: number, random: Chance): Mock => (m.step === 'wait' ? follow(m, now, random) : m);
/** A question that is asked once more, after the words for that, where the exam has some. */
const once = (m: Mock, lines: readonly Line[]): Line[] => { const first = m.plan.fill?.repeat; return [...(first ? [first] : []), ...lines.filter(l => l.id !== first?.id)]; };
/** “Could you repeat that?” The way into a part is not said again, only what was asked. */
export function again(m: Mock, now: number): Mock {
  if (m.step !== 'ready' && m.step !== 'tap') return m;
  const lines = m.says.lines.slice(m.says.opening + (m.says.move?.lead ?? 0)), says: Speech = { ...m.says, lines: once(m, lines.length ? lines : m.says.lines), opening: 0 };
  return { ...m, step: 'examiner', says, since: now, blocked: false, words: false, from: pause(m.clock, now), runs: change(m, r => ({ ...r, again: r.again + 1 })) };
}

/** The learner wants to speak. The clock stands still, because the browser may be asking for permission. */
export const opening = (m: Mock, now: number): Mock => { const c = pause(m.clock, now); return m.step === 'ready' ? { ...m, step: 'opening', clock: c, from: c } : m; };
export const speaking = (m: Mock, now: number): Mock => (m.step === 'opening' ? { ...m, step: 'speaking', clock: run(m.clock, now), seen: now } : m);
/** The microphone did not start. */
export const noMic = (m: Mock, now: number): Mock => (m.step === 'opening' ? { ...m, step: 'ready', clock: run(m.clock, now), seen: now } : m);
/** The microphone was on, but nobody spoke, or the learner wants to hear the examiner again first. Nothing of the turn is kept. */
export const unsaid = (m: Mock, now: number): Mock => (m.step === 'speaking' ? { ...m, step: 'ready', seen: now } : m);
/** What to listen for, where the app finds the end of a turn. */
export const kindOf = (m: Mock): Kind => (m.says.move?.most ? 'talk' : partOf(m)?.phase === 'topic' && !isLeading(m) ? 'topic' : 'answer');
/**
 * “I had not finished”: the app thought that a turn was over, and it was not. `was` is the exam while the learner spoke, `at` when that ended, and `turn` what
 * was said until then, which is kept. The learner goes on in the same turn, as if the examiner had said nothing meanwhile. The microphone has to open again.
 */
export function takeBack(was: Mock, turn: Turn | null, at: number, now: number): Mock {
  const clock = pause(was.clock, at), { move } = was.says, most = move?.most && Math.max(1, move.most - inTurn(was, at) / 1000);
  return { ...was, step: 'opening', says: most ? { ...was.says, move: { ...move!, most } } : was.says, clock, from: clock, seen: now, asking: false, runs: change(was, r => (turn ? { ...r, turns: [...r.turns, turn] } : r)) };
}
/** The learner says that the turn that is ending had a question for the examiner. Only in the topic, and only where the exam has answers for that: elsewhere the app asks after each turn. */
export const asking = (m: Mock): Mock => (m.step === 'speaking' && mayAsk(m) ? { ...m, asking: true } : m);
export const isLeading = (m: Mock): boolean => !!m.lead && partOf(m)?.phase === 'topic';
export const mayAsk = (m: Mock): boolean => partOf(m)?.phase === 'topic' && !!m.plan.topic?.answers?.length;
/** A turn is over, whoever ended it. If the exam has stopped meanwhile, the turn is set aside: it is said again, or kept if the exam ends here. */
export function spoken(m: Mock, turn: Turn | null, now: number, random: Chance): Mock {
  if (m.step === 'stopped') return { ...m, held: turn };
  if (m.step !== 'speaking') return m;
  const said: Mock = turn ? { ...m, runs: change(m, r => ({ ...r, turns: [...r.turns, turn] })) } : m;
  const question = mayAsk(m) && (m.asking || (isLeading(m) && invites(m.plan.topic!, m.says.lines.at(-1))));
  const { script } = partOf(m) ?? {};
  const { move } = m.says, talked = turn && move?.most ? spokeSecs(said.runs[m.at]!.turns) : 0;
  if (move?.longer && talked > 0 && talked < LEAST) return follow({ ...said, moves: [{ lines: [move.longer], then: 'answer', most: Math.round(move.most! - talked), ...(move.stop && { stop: move.stop }) }, ...said.moves] }, now, random);
  if (move?.stop && turn && turn.who === 'you' && turn.secs >= move.most! - .5 && said.moves.length) { const [to, ...rest] = said.moves; return follow({ ...said, moves: [{ ...to!, lines: [move.stop, ...to!.lines.slice(1)] }, ...rest] }, now, random); }
  const more = moreAfter(said, random); if (more) return follow({ ...said, moves: [{ lines: [more], then: 'answer' }, ...said.moves] }, now, random);
  if (script && !script.plan && (!script.chat || m.moves.length)) return follow(said, now, random); // with a plan, or with a partner once the moves are done, the learner says what the turn was about
  if (!partOf(m) || left(said, now) < LAST) return next(question && m.lead ? { ...said, lead: { ...m.lead, unsure: true } } : said, now, random);
  // Where the app listens to the words, the page works out the cue in the step “choose”, in place of the learner's tap: see MockTalk.tsx.
  return partOf(m)!.phase === 'topic' && !question ? answer({ ...said, step: 'choose' }, 'next', now, random) : { ...said, step: 'choose' };
}

/** After a very short answer to a question about the learner, the examiner first asks for a little more, where the exam has lines for that. Never after the name, nor twice in a row. */
function moreAfter(m: Mock, random: Chance): Line | null {
  const lines = m.plan.short, { turns } = m.runs[m.at]!, asked = m.says.lines.at(-1);
  if (!lines || partOf(m)?.phase !== 'personal' || !partOf(m)!.script?.questions?.some(q => q.ask.id === asked?.id) || !isShort(spokeSecs(turns))) return null;
  const had = turns.flatMap(t => (t.who === 'examiner' && lines.some(l => l.id === t.line.id) ? [t.line.id] : []));
  return new Set(had).size < SHORT_MOST ? freshLine(lines, had, random) : null;
}

/** What the examiner needs to know about a turn: what it, or the question in it, was about (null for something else), that a question came back, or neither. Where the app listens to the words, also: one of our lines that was chosen, the last words again, or how a conversation goes on. */
export type Cue = 'next' | 'back' | { about: string | null } | { line: Line; about?: string } | 'repeat' | { order: readonly string[]; back: boolean; first?: Line };
const aboutIn = (cue: Cue): string | null => (typeof cue === 'object' && 'about' in cue ? cue.about ?? null : null);
const said = (m: Mock) => m.runs.flatMap(r => r.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])));
export function answer(m: Mock, cue: Cue, now: number, random: Chance): Mock {
  const p = partOf(m);
  if (m.step !== 'choose' || !p) return m;
  if (p.script?.plan) return follow({ ...m, moves: [decideNext(p.script.plan, aboutIn(cue), said(m), 1 - left(m, now) / limitOf(m), random)] }, now, random);
  if (p.script?.chat) return follow({ ...m, moves: [chatNext(p.script.chat, aboutIn(cue), said(m), random)] }, now, random);
  if (cue === 'repeat') { const lines = m.says.lines.slice(m.says.opening), last = lastAsked(m.runs[m.at]!.turns, m.plan.fill); return say({ ...m, runs: change(m, r => ({ ...r, again: r.again + 1 })) }, { lines: once(m, last && !m.says.lines.includes(last) ? [last] : lines.length ? lines : m.says.lines), opening: 0 }, now); }
  const one = (l: Line | null, about?: string | null) => (l ? say(m, { lines: [l], opening: 0, ...(about && { about: [about] }) }, now) : next(m, now, random));
  if (typeof cue === 'object' && 'line' in cue) return one(cue.line, cue.about);
  if (isLeading(m)) { // the examiner answers, and goes on in the same breath
    const own = typeof cue === 'object' ? answerTo(m.plan.topic!, aboutIn(cue), said(m), random) : null, n = nextLead(m.plan.topic!, { ...m.lead!, asked: m.lead!.asked || !!own }, 1 - left(m, now) / p.limit, said(m), random);
    return say({ ...m, lead: n.lead }, { lines: [...(own ? [own] : []), n.line], opening: 0, about: [...(own ? [YOURS] : []), n.about] }, now);
  }
  if (p.phase === 'topic' && typeof cue === 'object') return one(answerTo(m.plan.topic!, aboutIn(cue), said(m), random), YOURS); // then the learner goes on
  if (p.phase === 'topic') return one(freshLine(m.plan.topic!.interruptions, said(m), random));
  if (p.phase === 'interactive') { const about = aboutIn(cue); return one(m.plan.task && reply(m.plan.task, about, said(m), random), about); }
  const { order = [], back: asked = cue === 'back', first = null } = typeof cue === 'object' && 'order' in cue ? cue : {};
  if (order.length) m = { ...m, course: { ...m.course, left: inOrder(m.course.left, order) } };
  const back = asked && askBack(m.course);
  if (back) return say({ ...m, course: back.course }, { lines: [back.line], opening: 0, about: [YOURS] }, now);
  // Every subject gets its share of the time, so the rest of a question is dropped when the next subject is due.
  const { areas } = m.course, share = 1 - left(m, now) / p.limit, where = (c: Course) => areas.indexOf(subjectOf(areas, c.now)!);
  const due = Math.min(areas.length - 1, Math.floor(share * areas.length)), n = due > where(m.course) ? nextAsk({ ...m.course, left: [] }, share, random) : nextAsk(m.course, share, random, answerSecs(m.runs[m.at]!.turns), spokeSecs(m.runs[m.at]!.turns));
  if (!n) return next(m, now, random);
  const lines = p.between && where(n.course) !== where(m.course) ? [p.between, ...n.lines] : n.lines;
  return say({ ...m, course: n.course }, { lines: first ? [first, ...lines] : lines, opening: 0 }, now);
}

/** Time passes. */
export function tick(m: Mock, now: number, random: Chance): Mock {
  if (m.step === 'stopped' || m.step === 'over' || m.step === 'opening') return m;
  if (now - m.seen > GAP) return stop(m, 'gap', m.seen);
  const t = { ...m, seen: now };
  if (m.step === 'examiner') return !m.blocked && now - m.since > m.says.lines.reduce((n, l) => n + lineMost(l), 0) ? heard(t, now, random) : t;
  if (m.step === 'wait') return turnLeft(m, now)! <= 0 ? follow(t, now, random) : t;
  return m.step !== 'speaking' && left(m, now) <= 0 ? next(t, now, random) : t; // whoever is speaking may finish the sentence
}
/** Whether somebody who speaks without a recording has used up the time to finish. A recording ends by itself. */
export const tooLate = (m: Mock, now: number) => m.step === 'speaking' && (left(m, now) < -GRACE * 1000 || (turnLeft(m, now) ?? 1) <= 0);
/** How long the recording of this turn may be, in seconds: a talk is stopped, and anything else may be finished. */
export const mostSecs = (m: Mock, now: number) => Math.min(Math.max(1, left(m, now) / 1000) + GRACE, m.says.move?.most ?? Infinity);

/** The page is hidden, or the sound or the microphone was taken away. The clock stands still until `goOn`. */
export function stop(m: Mock, why: Why, now: number): Mock {
  if (m.step === 'stopped' || m.step === 'over') return m;
  if (isLast(m)) return { ...m, step: 'over' }; // only the goodbye was missed
  return { ...m, step: 'stopped', before: m.step, clock: pause(m.clock, now), blocked: false, stops: [...m.stops, { at: m.at, why }] };
}
/** From the start of the turn that was interrupted. What was said of it goes, and so does the time it took. */
export function goOn(m: Mock, now: number): Mock {
  if (m.step !== 'stopped') return m;
  const back: Mock = { ...m, held: null, seen: now };
  if (m.before === 'examiner') return { ...back, step: 'examiner', says: { ...m.says }, since: now, clock: m.says.opening ? m.from : run(m.from, now) };
  const redo = m.before === 'speaking' || m.before === 'opening';
  return { ...back, step: redo ? 'ready' : m.before, clock: run(redo ? m.from : m.clock, now) };
}
/** The learner ends it. The part that was going on is not finished, but what was said can be heard. */
export function end(m: Mock, now: number, turn: Turn | null = m.held): Mock {
  if (m.step === 'over') return m;
  if (isLast(m)) return { ...m, step: 'over' };
  return { ...m, step: 'over', early: true, held: null, runs: change(m, r => ({ ...r, used: elapsed(m.clock, now), turns: turn ? [...r.turns, turn] : r.turns })) };
}
/** What was said without a recording has taken all the time since the turn began. */
export const aloud = (m: Mock, now: number): Turn => ({ who: 'you', secs: inTurn(m, now) / 1000, take: null });
/** One or two exercises for what was not ticked. Without one that fits, the part itself. */
export function nextFor(part: MockPlan['parts'][number], list: readonly string[], ticks: readonly string[]): { go: string; name: string }[] {
  const not = list.filter(x => !ticks.includes(x)), fit = new Map(not.flatMap(x => part.next.filter(n => n.item === x)).map(({ go, name }) => [name, { go, name }]));
  return fit.size ? [...fit.values()].slice(0, 2) : not.length ? [{ go: `practise/${part.phase}`, name: `${part.name ?? PHASE[part.phase].name}, on its own` }] : [];
}
/** What was tapped, in order, and whether it was right. */
export const tappedIn = (r: Run): { name: string; right: boolean }[] => r.turns.flatMap(t => (t.who === 'you' && t.tapped ? [t.tapped] : []));
/** Whether the learner did anything in it. */
export const didIn = (r: Run): boolean => spokenIn(r) > 0 || tappedIn(r).length > 0;
export const spokenIn = (r: Run) => r.turns.reduce((n, t) => n + (t.who === 'you' ? t.secs : 0), 0);
