import { inMinutes } from '../src/app/lib/phases.ts';
import { linesOf, type Exam, type Line, type Phase } from '../src/app/lib/types.ts';
import type { Tools } from './check-heard.ts';

type Obj = Record<string, unknown>;
type Range = readonly [least: number, most: number];
const MANY = 1000;
/** Lengths in words. The amounts are in PLANS, except those of a discussion. */
const POINT: Range = [2, 12], EXPLAIN: Range = [4, 16], MODEL: Range = [60, 110], THEMES = 2, FOLLOW = 2;

/** The form of a talk with a card, and of the discussion that goes on from it. */
export function cardsFormat(e: Obj, { bad, obj, text, line, texts, list, exercise }: Tools, part: (name: Phase, fields: string[], read: (o: Obj) => void) => void) {
  const cards = new Set<unknown>(), model = (x: unknown, p: string) => { const m = obj(x, p, ['text', 'notes']); text(m.text, `${p}.text`); texts(m.notes, `${p}.notes`, 1); };
  part('talk', ['prepare', 'most', 'notes', 'begin', 'longer', 'stop', 'thanks', 'topics'], o => {
    for (const f of ['notes', 'begin', 'longer', 'stop', 'thanks']) line(o[f], `talk.${f}`); if (o.prepare !== 60) bad('talk.prepare', 'must be 60'); if (o.most !== 120) bad('talk.most', 'must be 120');
    list(o.topics, 'talk.topics', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'prompt', 'card', 'asks', 'model']), c = obj(k.card, `${p}.card`, ['describe', 'points', 'explain']);
      exercise(k.id, `${p}.id`); cards.add(k.id); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); text(c.describe, `${p}.card.describe`); texts(c.points, `${p}.card.points`, 3, 3); text(c.explain, `${p}.card.explain`); list(k.asks, `${p}.asks`, 2, 2, line); model(k.model, `${p}.model`);
    });
  });
  part('conversation', ['subjects', 'neutral', 'areas'], o => {
    if (o.subjects !== 1) bad('conversation.subjects', 'must be 1'); line(o.neutral, 'conversation.neutral');
    const after = list(o.areas, 'conversation.areas', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'after', 'questions']); exercise(k.id, `${p}.id`); text(k.title, `${p}.title`); if (!cards.has(k.after)) bad(`${p}.after`, `there is no card “${String(k.after)}”`);
      list(k.questions, `${p}.questions`, THEMES, THEMES, (y, q) => { const n = obj(y, q, ['id', 'title', 'intro', 'ask', 'followUps', 'model']); exercise(n.id, `${q}.id`); text(n.title, `${q}.title`); line(n.intro, `${q}.intro`); line(n.ask, `${q}.ask`); list(n.followUps, `${q}.followUps`, FOLLOW, FOLLOW, line); const m = obj(n.model, `${q}.model`, ['text', 'notes']); text(m.text, `${q}.model.text`); texts(m.notes, `${q}.model.notes`, 0, 4); });
      return k.after;
    });
    for (const c of cards) { const n = after.filter(a => a === c).length; if (n !== 1) bad('conversation.areas', `${n} go on from the card “${String(c)}”, but it needs 1`); }
  });
  list(e.short, 'short', 2, 4, line);
}

/** The seconds for each of the five answers about a subject and for the talk, and how many words fit into one of those answers at the speed of somebody at this level. */
const TIMES: Record<string, { secs: readonly number[]; most: number; fits: Record<number, Range> }> = {
  'skills-b2': { secs: [30, 30, 30, 30, 40], most: 300, fits: { 30: [50, 74], 40: [70, 94] } },
  'skills-b1': { secs: [20, 20, 20, 20, 20], most: 240, fits: { 20: [34, 50] } },
};
export const timesOf = (id: unknown) => TIMES[String(id)] ?? TIMES['skills-b2']!;
/** The form of a talk from a role card: a title and five points, no questions after it, and nobody who thanks. */
export function roleFormat(e: Obj, { bad, obj, text, line, texts, list, exercise }: Tools, part: (name: Phase, fields: string[], read: (o: Obj) => void) => void) {
  part('talk', ['prepare', 'most', 'notes', 'begin', 'topics'], o => {
    for (const f of ['notes', 'begin']) line(o[f], `talk.${f}`); if (o.prepare !== 60) bad('talk.prepare', 'must be 60'); const { most } = timesOf(e.id); if (o.most !== most) bad('talk.most', `must be ${most}`);
    list(o.topics, 'talk.topics', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'prompt', 'card', 'model']), c = obj(k.card, `${p}.card`, ['describe', 'points']), m = obj(k.model, `${p}.model`, ['text', 'notes']);
      exercise(k.id, `${p}.id`); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); text(c.describe, `${p}.card.describe`); texts(c.points, `${p}.card.points`, 5, 5); text(m.text, `${p}.model.text`); texts(m.notes, `${p}.model.notes`, 1);
    });
  });
}

/** Each point of a role card begins with what to do. */
const DO = /^(?:Describe|Discuss|Explain|Give|Say|Suggest|Talk about|Tell) [^.?!]+\.$/, NOBODY = /\b(?:examiner|teacher will|interviewer)\b/i;
function checkRoles(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  const { personal, talk } = exam, { secs, fits } = timesOf(exam.id), own = (id: string, of: string) => { if (!id.startsWith(`${of}-`)) bad(id, `belongs to ${of}, but its id does not say so`); };
  for (const a of personal!.areas) { if (!a.intro!.text.endsWith('.')) bad(a.intro!.id, 'must name the subject, not ask about it'); a.questions.forEach((q, i) => { own(q.id, a.id); amount(`${q.id} model, in words`, count(q.model), ...fits[secs[i]!]!); }); }
  amount('subjects about the learner', personal!.every!.first.length, personal!.areas.length / 2);
  if (!talk!.notes.text.includes(inMinutes(talk!.prepare!))) bad(talk!.notes.id, `does not say how long the learner can prepare: ${inMinutes(talk!.prepare!)}`);
  for (const t of talk!.topics) {
    const { describe, points } = t.card!; if (describe !== `${t.title}.`) bad(`${t.id} card “${describe}”`, 'must be the title with a full stop'); if (!/^role card|\brole card\b/i.test(t.prompt.text) || !/\bfriend\b/.test(t.prompt.text)) bad(t.prompt.id, 'must name the role card and the friend');
    for (const x of points) { amount(`${t.id} card “${x}”, in words`, count(x), 5, 16); if (!DO.test(x)) bad(`${t.id} card “${x}”`, 'must be one sentence that begins with what to do, such as “Explain”'); }
  }
  for (const l of [...linesOf(exam).map(l => l.text), ...exam.mock.parts.map(p => p.short ?? '')]) if (NOBODY.test(l)) bad(`“${l}”`, 'speaks of an examiner, but a computer asks');
  for (const p of exam.mock.parts) if (!p.short) bad(`mock ${p.phase}`, 'needs “short”: the usual words do not fit this exam');
}

/** An examiner who cannot understand an answer must not judge it, or repeat it. */
const JUDGES = /^(?:great|good|excellent|interesting|lovely|nice|wonderful|perfect|really|exactly|i agree|i see your|that's|that is|that sounds|how (?:nice|lovely|interesting))\b/i, HEARD = /\byou(?:'ve| have)? (?:just |also )?(?:said|mentioned|told me|described)\b|\byou were (?:saying|telling)\b|\byour (?:answer|talk|story)\b/i;
const count = (t: string) => t.split(/\s+/).length;
/** What the form alone does not show. */
export function checkCards(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void, short: (p: string, text: string, most: number) => void, longest: number) {
  if (exam.computer) return checkRoles(exam, bad, amount);
  if (!exam.talk?.topics.some(t => t.card)) return;
  const { personal, talk, conversation } = exam, asks = (l: Line) => { if (!l.text.endsWith('?')) bad(l.id, 'does not end with its question'); }, blind = (l: Line) => { if (JUDGES.test(l.text)) bad(l.id, 'judges the last answer'); if (HEARD.test(l.text)) bad(l.id, 'says that the examiner has understood the last answer'); };
  const own = (id: string, of: string) => { if (!id.startsWith(`${of}-`)) bad(id, `belongs to ${of}, but its id does not say so`); };
  const names = (l: Line) => { if (!l.text.endsWith('.')) bad(l.id, 'must name the subject, not ask about it'); };
  for (const a of personal?.areas ?? []) { names(a.intro!); for (const q of a.questions) { own(q.id, a.id); asks(q.ask); blind(q.ask); } }
  if (!talk.notes.text.includes(inMinutes(talk.prepare!))) bad(talk.notes.id, `does not say how long the learner can prepare: ${inMinutes(talk.prepare!)}`);
  for (const t of talk.topics) {
    const { describe, points, explain = '' } = t.card!, said = describe.slice(1, -1), whole = t.prompt.text.replaceAll("you've", 'you have').replaceAll("you'd", 'you would');
    if (!/^Describe [^.?!]+\.$/.test(describe)) bad(`${t.id} card “${describe}”`, 'must be one sentence that begins with “Describe”'); if (!whole.includes(said)) bad(t.prompt.id, 'does not say what the card says');
    for (const x of points) { amount(`${t.id} card “${x}”, in words`, count(x), ...POINT); if (/[.?!]$/.test(x) || /^(?!I\b)\p{Lu}/u.test(x)) bad(`${t.id} card “${x}”`, 'must begin with a small letter and have no full stop'); }
    amount(`${t.id} card “${explain}”, in words`, count(explain), ...EXPLAIN); if (!/^and explain [^.?!]+\.$/.test(explain)) bad(`${t.id} card “${explain}”`, 'must begin with “and explain” and end with a full stop');
    for (const l of t.asks ?? []) { own(l.id, t.id); asks(l); blind(l); }
  }
  for (const a of conversation?.areas ?? []) for (const q of a.questions) {
    own(q.id, a.id); names(q.intro!); for (const l of [q.ask, ...q.followUps]) { asks(l); blind(l); }
    amount(`${q.id} model, in words`, count(q.model.text), ...MODEL); short(`${q.id} model`, q.model.text, longest);
  }
  for (const l of [...(exam.short ?? []), ...(conversation?.neutral ? [conversation.neutral] : [])]) blind(l);
  for (const p of exam.mock.parts) if (!p.short) bad(`mock ${p.phase}`, 'needs “short”: the usual words do not fit this exam');
}
