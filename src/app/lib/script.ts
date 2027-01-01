import { freshLine, leastUsed, shuffled, type Chance } from './talk.ts';
import type { DrawnId } from '../items/types.ts';
import type { Chat, Exam, Heard, Hearing, Line, Pair, Personal, Phase, Joint, Play, ReadOut, Recorded, Surprise, ToShow } from './types.ts';

/**
 * The parts whose course is known before they begin are a list of moves: what the examiner says, and what comes after it.
 * The mock exam (lib/mock.ts) plays them one after another. A new kind of part needs only its moves here, and what its screen shows.
 */
export interface Move {
  lines: Line[]; about?: string[];
  /** `answer`: the learner speaks. `wait`: silence for `secs`, to read or to write notes. `go`: the examiner goes on. `tap`: the learner shows something, and `answer` is its name. */
  then: 'answer' | 'wait' | 'go' | 'tap'; answer?: string; secs?: number;
  /** The most that the learner may speak in this turn, in seconds. The examiner then stops the talk. */
  most?: number;
  /** This many seconds must be left when the move begins. The part gets a little longer if they are not, so that nothing essential is dropped. */
  must?: number;
  /** So many of the lines only lead to the question. They are not said again with it. */
  lead?: number;
  /** Said once when a talk was shorter than `LEAST`, and in place of the first line of the next move when it was stopped. */
  longer?: Line; stop?: Line;
  /** The learner reads the text aloud. Nobody interrupts, so a pause between two sentences is no end. */
  reads?: true;
}
/** What the screen and the review need to know about a part besides its moves. `ids` go into the saved practice. */
export interface Script {
  phase: Phase; ids: string[]; moves: Move[];
  questions?: Personal[]; plays?: Play[]; plan?: Joint & { other: Line[]; agreed: Line; sooner: Line; goOn?: Line[] }; hearing?: Hearing; surprise?: Surprise; recording?: Heard;
  sets?: ToShow[]; scene?: DrawnId; title?: string; // what to tap things in. `scene`, `title`: the picture that the questions are about
  pair?: Pair; passage?: ReadOut; main?: Line; // `main`: the first question about the text
  chat?: Chat & { asks?: number; prompts?: Line[]; goOn?: Line[] }; // what the partner answers once all the moves are done. `asks`: how many questions the learner has to ask, if there is a number. `prompts`: what the examiner asks now and then. `goOn`: what the examiner says once everything else has been said
}
export const isScripted = (p: Phase): boolean => p === 'personal' || p === 'roleplay' || p === 'decide' || p === 'listening' || p === 'talk' || p === 'report' || p === 'ask' || p === 'recordings' || p === 'discuss' || p === 'aloud' || p === 'show' || p === 'look' || p === 'question';

/** Seconds, all from the official format. For the notes and the talk, the content of an exam may say another time. */
export const READ = 10, NOTES = 30, TALK = 90, REPORT = 60, LEAST = 60;
/** Reading a text aloud takes less than a minute. After this time the examiner goes on, for a learner who has forgotten to tap. */
export const ALOUD = 150;
const ANSWER = 20, PLAY = 45, REPLY = 15, TOGETHER = 120, QUESTIONS = 3, ASKING = 45;
type Uses = (id: string) => number;
/** How long a talk may be, in seconds. */
export const talkOf = (e: Exam): number => e.talk?.most ?? TALK;

/** What comes from the other parts, in a full exam. `after`: the text that was heard before the talk. `also`: the subject of the partner's talk, which both hear before they make notes. `theme`: what the recordings were about. `shared`: the partner answers half of the questions. `full`: it is the full exam. `one`: it is a full exam that is one conversation, and `seen` the picture that was already there. */
export interface Around { one?: boolean; seen?: DrawnId | undefined; after?: string | undefined; also?: Line | undefined; theme?: string | undefined; shared?: boolean; full?: boolean }
/** `pick`: the id of what the learner chose to practise. Without it, what was used least. */
export function scriptOf(exam: Exam, phase: Phase, uses: Uses, random: Chance = Math.random, pick?: string, { after, also, theme, shared, full, one: whole, seen }: Around = {}): Script | null {
  const one = <T extends { id: string }>(xs: readonly T[]): T => xs.find(x => x.id === pick) ?? leastUsed(xs, x => uses(x.id), 1, random)[0]!;
  const say = (...lines: Line[]): Move => ({ lines, then: 'answer' }), timed = (m: Move, secs?: number): Move => (secs ? { ...m, most: secs, must: secs } : m), helped = exam.partner?.goOn && { goOn: exam.partner.goOn };
  if (phase === 'personal' && exam.personal) {
    const { opening, openingSecs, areas, subjects, together, every } = exam.personal, area = areas.find(a => a.id === pick);
    if (together) { const chat = one(together); return { phase, ids: [chat.id], chat: { ...chat, ...helped }, moves: [...opening.map(l => ({ ...say(l), must: REPLY })), { ...say(chat.prompt), must: TOGETHER }] }; }
    const used = (a: (typeof areas)[number]) => a.questions.reduce((n, q) => n + uses(q.id), 0);
    if (every) { // all about one subject, then about the next. No two of them are about the same thing
      const chosen = area ? [area] : leastUsed(areas.filter(a => every.first.includes(a.id)), used, 1, random), { check, start, between = [], secs = [] } = every;
      while (!area && chosen.length < subjects) { const next = leastUsed(areas.filter(a => !every.first.includes(a.id) && !chosen.includes(a) && !exam.apart?.some(g => g.includes(a.id) && chosen.some(c => g.includes(c.id)))), used, 1, random)[0]; if (!next) break; chosen.push(next); }
      const lead = (i: number) => (i ? between.slice((i - 1) % (between.length || 1)).slice(0, 1) : [...(full && check ? [check] : []), ...(start ? [start] : [])]);
      const moves = chosen.flatMap((a, i) => a.questions.map((q, k): Move => { const way = k ? [] : [...lead(i), ...(a.intro ? [a.intro] : [])]; return timed({ ...say(...way, q.ask), ...(way.length && { lead: way.length }) }, secs[k]); }));
      return { phase, ids: chosen.flatMap(a => a.questions.map(q => q.id)), questions: chosen.flatMap(a => a.questions), moves: [...(area && openingSecs ? [] : opening.map(l => timed(say(l), openingSecs))), ...moves] }; // questions with a time of their own do not count, so whoever has chosen a subject begins with it
    }
    const questions = area ? shuffled(area.questions, random) : leastUsed(areas, used, subjects, random).map(a => leastUsed(a.questions, q => uses(q.id), 1, random)[0]!);
    return { phase, ids: questions.map(q => q.id), questions, moves: [...opening.map(l => say(l)), ...questions.map(q => say(q.ask))] };
  }
  if (phase === 'roleplay' && exam.roleplay) {
    const { plays, second, whole } = exam.roleplay, chosen = plays.find(p => p.id === pick), both = (['examiner', 'you'] as const).map(who => leastUsed(plays.filter(p => p.starts === who), p => uses(p.id), 1, random)[0]!), all = chosen ? [chosen] : both;
    return { phase, ids: all.map(p => p.id), plays: all, moves: all.flatMap((p, i) => [{ ...say(...(i ? [second] : []), p.scene), ...(i && { must: PLAY }) }, { ...say(p.reply), ...(whole && { must: REPLY }) }]) };
  }
  if (phase === 'decide' && exam.decide) {
    const { tasks, other, agreed, sooner } = exam.decide, task = one(theme ? tasks.filter(t => t.theme === theme) : tasks);
    return { phase, ids: [task.id], plan: { ...task, other, agreed, sooner, ...helped }, moves: [say(task.prompt)] };
  }
  if (phase === 'listening' && exam.listening) {
    const { texts, read, first, again, questions } = exam.listening, h = one(texts), [q, ...rest] = h.questions;
    return { phase, ids: [h.id], hearing: h, moves: [{ lines: [h.intro, read], then: 'wait', secs: READ }, { lines: [first, h.text], then: 'go' }, { lines: [again, h.text], then: 'go' }, { ...say(questions, q!.ask), must: ANSWER }, ...rest.map(x => ({ ...say(x.ask), must: ANSWER }))] };
  }
  if (phase === 'talk' && exam.talk) {
    const { topics, notes, begin, thanks, longer, stop, more = [] } = exam.talk, t = one(after ? topics.filter(x => x.after === after) : topics), twice = t.asks && !t.card && !t.figures ? [t.prompt] : [], [before, then] = exam.partner ? [[], twice] : [twice, []]; // the subject is said again: with a partner before the talk, otherwise before the time for notes. A card or a figure says it all the time
    return { phase, ids: [t.id], surprise: t, moves: [{ lines: [t.prompt, ...(also ? [also] : []), notes, ...before], then: 'wait', secs: exam.talk.prepare ?? NOTES }, { ...say(begin, ...then), most: talkOf(exam), ...(exam.computer && { must: talkOf(exam) }), ...(longer && { longer }), ...(stop && { stop }) }, ...(t.asks ?? []).map((l, i) => ({ ...say(...(i || !thanks ? [] : [thanks]), l), must: REPLY })), ...(t.followUp ? [say(...(thanks ? [thanks] : []), t.followUp)] : []), ...shuffled(more, random).map(l => say(l))] };
  }
  if (phase === 'aloud' && exam.aloud) {
    const { passages, look, begin, thanks, main, prepare } = exam.aloud, t = one(passages);
    return { phase, ids: [t.id], passage: t, main, moves: [{ lines: [look], then: 'wait', secs: prepare }, { ...say(begin), reads: true, most: ALOUD }, { ...say(thanks, main), must: ANSWER }, ...t.asks.map(q => ({ ...say(q.ask), must: ANSWER }))] };
  }
  if (phase === 'report' && exam.report) {
    const { first, ask, tell, recordings } = exam.report, r = one(recordings);
    return { phase, ids: [r.id], recording: r, moves: [{ lines: [first, r.text], then: 'go' }, say(ask), { lines: [r.again, r.text], then: 'go' }, { ...say(tell), most: REPORT, must: REPORT }] };
  }
  if (phase === 'ask' && exam.ask) {
    const { listen, thanks, talks, other } = exam.ask, t = one(talks);
    return { phase, ids: [t.id], chat: { ...t, other, asks: QUESTIONS }, moves: [{ lines: [t.prompt, listen, t.text], then: 'go' }, say(thanks)] };
  }
  if (phase === 'recordings' && exam.recordings) {
    const { first, second, secondPartner, again, forPartner, forYou, now, pairs } = exam.recordings, p = one(pairs), [a, b] = p.recordings as [Recorded, Recorded], texts = [a.text, b.text], asks = (r: Recorded) => r.questions.map(q => q.ask);
    const go = (...lines: Line[]): Move => ({ lines, then: 'go' }), must = (...lines: Line[]): Move => ({ ...say(...lines), must: ANSWER }), mine = (shared ? asks(b) : [...asks(a), ...asks(b)]);
    // In a full exam the learner answers about the first recording, and then about the details of the second. The partner does the rest.
    const [q, ...rest] = mine, theirs = [forPartner, ...a.questions.flatMap(x => [x.ask, ...(x.partner ? [x.partner] : [])])]; // in a move of its own, so that the learner's question is not lost or said again with them
    return { phase, ids: [p.id], pair: p, moves: [go(p.intro, ...texts), must(first), ...(shared && b.partner ? [go(secondPartner, b.partner)] : [must(second)]), go(again, ...(shared ? [forPartner, ...asks(a), forYou, ...asks(b)] : mine)), go(...texts), ...(shared ? [go(now, ...theirs), must(forYou, q!)] : [must(now, q!)]), ...rest.map(x => must(x))] };
  }
  if (phase === 'discuss' && exam.discuss) {
    const { talks, other } = exam.discuss, t = one(theme ? talks.filter(x => x.theme === theme) : talks);
    return { phase, ids: [t.id], chat: { ...t, other, ...helped }, moves: [say(t.prompt)] };
  }
  if (phase === 'show' && exam.show) {
    const { sets, picture, card, asks } = exam.show, draw = (scene: boolean) => leastUsed(sets.filter(s => !!s.scene === scene), s => uses(s.id), 1, random)[0]!;
    // In a full exam some requests about a picture, and then some about a card. Otherwise all those of one.
    const all = whole ? [draw(true), draw(false)].map((s, i) => ({ ...s, asks: shuffled(s.asks, random).slice(0, asks[i]) })) : [one(sets)].map(s => ({ ...s, asks: shuffled(s.asks, random) }));
    return { phase, ids: all.map(s => s.id), sets: all, moves: all.flatMap(s => s.asks.map((a, i): Move => ({ lines: [...(i ? [] : [s.scene ? picture : card]), a.ask], then: 'tap', answer: a.answer, ...(!i && { lead: 1 }) }))) };
  }
  if (phase === 'look' && exam.look) {
    const { first, asks, pictures } = exam.look, p = one(whole ? pictures.filter(x => x.scene !== seen) : pictures), some = new Set(shuffled(p.questions, random).slice(0, whole ? asks : undefined)), questions = p.questions.filter(q => some.has(q)); // always from easy to harder
    return { phase, ids: [p.id], scene: p.scene, title: p.title, questions, moves: questions.map((q, i) => (i ? say(q.ask) : { ...say(first, q.ask), lead: 1 })) };
  }
  if (phase === 'question' && exam.question) {
    const { asks, other, chats } = exam.question, c = one(chats);
    return { phase, ids: [c.id], chat: { ...c, other, asks: whole ? 1 : asks }, moves: [{ ...say(c.prompt), must: ASKING }] };
  }
  return null;
}
/** Every line that a script may need. */
export const linesInScript = (s: Script): Line[] => [...s.moves.flatMap(m => [...m.lines, ...(m.longer ? [m.longer] : []), ...(m.stop ? [m.stop] : [])]), ...(s.passage ? [s.passage.text] : []), ...(s.plan ? [...[...s.plan.options, ...(s.plan.points ?? [])].map(o => o.line), ...s.plan.other, s.plan.agreed, s.plan.sooner, ...(s.plan.goOn ?? [])] : []), ...(s.chat ? [...s.chat.replies.map(r => r.line), ...s.chat.other, ...(s.chat.prompts ?? []), ...(s.chat.goOn ?? [])] : [])];

/** The learner says that both have agreed. */
export const AGREED = 'agreed';
/**
 * What the examiner, or the partner, says while both decide. `about`: the option or the point that the learner talked about, or null for something else. `share`: how much of the time has gone.
 * An option talked about twice gets a general reply the second time.
 */
export function decideNext(plan: NonNullable<Script['plan']>, about: string | null, said: readonly string[], share: number, random: Chance = Math.random): Move {
  if (about === AGREED) return share < 0.5 && !said.includes(plan.sooner.id) ? { lines: [plan.sooner], then: 'answer' } : { lines: [plan.agreed], then: 'go' };
  const own = [...plan.options, ...(plan.points ?? [])].find(o => o.name === about);
  if (own && !said.includes(own.line.id)) return { lines: [own.line], about: [own.name], then: 'answer' };
  return { lines: [general([plan.other], plan.goOn, said, random)], then: 'answer', ...(own && { about: [own.name] }) };
}
/** A general reply: the partner and the examiner take turns, and nothing is said twice while there is something new. Then the examiner only asks them to go on. */
function general(kinds: readonly Line[][], goOn: readonly Line[] | undefined, said: readonly string[], random: Chance): Line {
  const fresh = kinds.map(ls => ls.filter(l => !said.includes(l.id))), given = kinds.map((ls, i) => ls.length - fresh[i]!.length), next = fresh.map((ls, i) => ({ ls, n: given[i]! })).filter(k => k.ls.length).toSorted((a, b) => a.n - b.n)[0];
  return freshLine(next?.ls ?? (goOn?.length ? goOn : kinds[0]!), said, random)!;
}
/** What the partner says to what the learner asked or said. The same thing twice gets a general reply the second time, from the partner or the examiner. After the last question that the learner has to ask, the part is over. */
export function chatNext({ replies, other, asks, prompts = [], goOn }: NonNullable<Script['chat']>, about: string | null, said: readonly string[], random: Chance = Math.random): Move {
  const own = replies.find(r => r.about === about && !said.includes(r.line.id)), had = said.filter(id => [...replies.map(r => r.line), ...other].some(l => l.id === id)).length;
  return { lines: [own?.line ?? general([other, prompts], goOn, said, random)], ...(own && { about: [own.about] }), then: asks && had + 1 >= asks ? 'go' : 'answer' };
}
/** What was reached of a script: only that is saved with the practice. */
export const reached = (s: Script, said: readonly string[]): string[] =>
  s.chat && !said.includes(s.chat.prompt.id) ? [] : s.sets ? s.sets.filter(x => x.asks.some(a => said.includes(a.ask.id))).map(x => x.id) : s.scene ? (s.questions?.some(q => said.includes(q.ask.id)) ? s.ids : []) : s.questions ? s.questions.filter(q => said.includes(q.ask.id)).map(q => q.id) : s.plays ? s.plays.filter(p => said.includes(p.scene.id)).map(p => p.id) : s.ids;
