import { heardLinesOf, helpOf, linesOf, type Exam, type ExamId, type Line } from '../src/app/lib/types.ts';
import { hereOf, inMinutes } from '../src/app/lib/phases.ts';
import { NOTES, talkOf } from '../src/app/lib/script.ts';
import { RULES } from './check-exam.ts';
import { checkCards } from './check-cards.ts';
import { checkHeard } from './check-heard.ts';
import { checkOnce } from './check-once.ts';
import { checkTwice } from './check-twice.ts';
import { checkReading } from './check-reading.ts';
import { checkSections } from './check-sections.ts';
import { checkCharts, fromFigures } from './check-charts.ts';
import { checkWriting } from './check-writing.ts';
import { checkPaper } from './check-paper.ts';
import { checkShow } from './check-show.ts';

/** How much material each exam has, and how hard its English may be. Lengths are in words. */
interface Plan { ideas: number; interruptions: number; tasks: number; questions: number; say: number; answer: number; model: [number, number]; followUps?: number; paper?: true; scripted?: Scripted }
/** For the parts that follow a script. `subjects` and `questions` of the personal part; `plays` of each kind. Lengths of the longer texts are in words. */
interface Scripted { subjects: number; questions: number; plays: number; tasks: number; texts: number; topics: number; heard: [number, number]; reply: [number, number]; talk: [number, number]; lines: number; discussions?: number; duo?: { together: number; talks: number; pairs: number; discussions: number; recording: [number, number] }; aloud?: { passages: number; text: [number, number]; answer: [number, number] }; show?: { pictures: number; cards: number; asks: [picture: number, card: number]; look: number; questions: number; chats: number } } // `show`: how many pictures and cards there are to tap on, and requests about each. `look`: pictures with questions, and `questions` about each. `duo`: with a partner. `heard` is then the partner's talk
export const PLANS: Record<ExamId, Plan> = {
  //                                                                            longest sentence: examiner, model answer
  'gese-7': { ideas: 12, interruptions: 14, tasks: 10, questions: 6, say: 22, answer: 27, model: [60, 110] },
  'gese-2': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 12, answer: 12, model: [1, 14], scripted: { subjects: 9, questions: 5, plays: 0, tasks: 0, texts: 0, topics: 0, heard: [0, 0], reply: [0, 0], talk: [0, 0], lines: 200, show: { pictures: 7, cards: 4, asks: [6, 5], look: 8, questions: 5, chats: 5 } } },
  'gese-3': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 14, answer: 14, model: [2, 24], scripted: { subjects: 9, questions: 5, plays: 0, tasks: 0, texts: 0, topics: 0, heard: [0, 0], reply: [0, 0], talk: [0, 0], lines: 200, show: { pictures: 7, cards: 4, asks: [6, 5], look: 8, questions: 5, chats: 5 } } },
  'gese-5': { ideas: 12, interruptions: 16, tasks: 0, questions: 8, say: 17, answer: 24, model: [45, 85] },
  'languagecert-b1': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 24, answer: 26, model: [25, 50], scripted: { subjects: 10, questions: 4, plays: 12, tasks: 12, texts: 12, topics: 20, heard: [140, 165], reply: [15, 45], talk: [120, 150], lines: 310 } },
  'ielts-life-b1': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 24, answer: 26, model: [25, 50], scripted: { subjects: 0, questions: 0, plays: 0, tasks: 8, texts: 0, topics: 12, heard: [175, 205], reply: [15, 45], talk: [130, 155], lines: 420, duo: { together: 8, talks: 8, pairs: 8, discussions: 8, recording: [60, 80] } } },
  'languagecert-general': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 28, answer: 30, model: [35, 65], scripted: { subjects: 10, questions: 4, plays: 12, tasks: 0, texts: 0, topics: 16, heard: [0, 0], reply: [20, 50], talk: [190, 245], lines: 300, aloud: { passages: 12, text: [90, 110], answer: [30, 60] } } },
  'languagecert-academic': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 28, answer: 30, model: [35, 65], scripted: { subjects: 10, questions: 4, plays: 12, tasks: 0, texts: 0, topics: 12, heard: [0, 0], reply: [20, 50], talk: [200, 250], lines: 300, aloud: { passages: 12, text: [95, 110], answer: [30, 60] } } },
  'ielts-ukvi': { ideas: 0, interruptions: 0, tasks: 0, questions: 2, say: 28, answer: 30, model: [25, 55], scripted: { subjects: 12, questions: 4, plays: 0, tasks: 0, texts: 0, topics: 14, heard: [0, 0], reply: [0, 0], talk: [190, 250], lines: 250, discussions: 14 } },
  'skills-b2': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 28, answer: 30, model: [50, 94], scripted: { subjects: 12, questions: 5, plays: 0, tasks: 0, texts: 0, topics: 8, heard: [0, 0], reply: [0, 0], talk: [500, 600], lines: 110 } },
  'skills-b1': { ideas: 0, interruptions: 0, tasks: 0, questions: 0, say: 24, answer: 26, model: [34, 50], scripted: { subjects: 12, questions: 5, plays: 0, tasks: 0, texts: 0, topics: 8, heard: [0, 0], reply: [0, 0], talk: [350, 395], lines: 110 } },
  'ise-2': { ideas: 8, interruptions: 20, tasks: 16, questions: 10, say: 34, answer: 34, model: [60, 110], followUps: 1, paper: true },
};
/** Too personal for an exam at this level: health, money, papers, beliefs and politics. */
const PRIVATE = /\b(visas?|passports?|immigra\w*|citizen\w*|refugees?|salar\w*|wages?|rent|debts?|afford|ill|illness\w*|disease\w*|doctors?|hospitals?|medicines?|pregnan\w*|divorce\w*|died|death|god|church\w*|mosques?|temples?|religio\w*|pray\w*|politic\w*|elections?|votes?|voted|voting|government\w*|police|wars?|earn\w*)\b/i;

/** A discussion about society may name these, and so may the questions after a talk about figures or a text about a subject of study. They are still not about the learner's own life. */
const PUBLIC = /\b(governments?|salar\w*|wages?|rent|afford|earn\w*|hospitals?|doctors?|police)\b/gi;

/** What the examiner says, and the partner. A recording with marked answers has rules of its own: see check-heard.ts. */
const spokenLines = (exam: Exam): Line[] => { const own = new Set(heardLinesOf(exam).map(l => l.id)); return linesOf(exam).filter(l => !own.has(l.id)); };
const sentences = (text: string) => text.split(/(?<=[.!?])["”]?\s+/), count = (text: string) => text.split(/\s+/).length;
/** Its words in small letters. “I've” stays one word, and so does “neighbour's”. */
export const wordsOf = (text: string): string[] => text.toLowerCase().match(/\p{L}+(?:'\p{L}+)*/gu) ?? [];
/** The words of scripts/words-<exam>.txt. Lines with # are notes. */
export const wordList = (file: string): Set<string> => new Set(file.split('\n').filter(l => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean));

/**
 * Checks what the format alone does not show: amounts, length of sentences, questions that do not ask, functions that a subject never needs.
 * `known`: the words that this level may use. Checked only when given. Returns every problem found, or none.
 */
export function checkContent(exam: Exam, known?: ReadonlySet<string>): string[] {
  const errors: string[] = [], plan = PLANS[exam.id]!, bad = (p: string, what: string) => { errors.push(`${exam.id} ${p}: ${what}`); };
  const amount = (p: string, n: number, least: number, most = least) => { if (n < least || n > most) bad(p, `has ${n}, but needs ${least === most ? least : `${least} to ${most}`}`); };
  const short = (p: string, text: string, most: number) => { for (const s of sentences(text)) if (count(s) > most) bad(p, `a sentence of ${count(s)} words, but ${most} is the most: “${s}”`); };
  const asks = (p: string, text: string) => { if (!text.endsWith('?')) bad(p, 'is not a question'); };
  const { topic, conversation } = exam, functions = RULES[exam.id]!.functions, tasks = exam.interactive?.tasks ?? [], lines = spokenLines(exam);

  const most = (id: string) => (exam.aloud?.passages.some(t => t.text.id === id) ? 10 : exam.listening?.texts.some(t => t.text.id === id) || exam.ask?.talks.some(t => t.text.id === id) || exam.recordings?.pairs.some(p => p.recordings.some(r => r.text.id === id)) ? 25 : exam.report?.recordings.some(r => r.text.id === id) ? 45 : exam.roleplay?.plays.some(p => p.scene.id === id) ? 7 : plan.scripted ? 5 : 4); // sentences

  // The examiner
  const said = new Map<string, string>();
  for (const l of lines) {
    const same = said.get(l.text.toLowerCase());
    if (same) bad(l.id, `says the same as ${same}`);
    said.set(l.text.toLowerCase(), l.id);
    short(l.id, l.text, plan.say);
    if (sentences(l.text).length > most(l.id)) bad(l.id, 'has too many sentences');
    if (!/[.!?…]$/.test(l.text)) bad(l.id, 'has no full stop or question mark at the end');
  }

  // Amounts
  if (topic) { amount('topic.ideas', topic.ideas.length, plan.ideas); amount('topic.interruptions', topic.interruptions.length, plan.interruptions); amount('topic.model.notes', topic.model.notes.length, 2, 8); }
  amount('interactive.tasks', tasks.length, plan.tasks);
  for (const [name, part] of Object.entries({ topic, ...(!plan.scripted && { conversation }), interactive: exam.interactive, ...(plan.paper ? { report: exam.report } : {}) })) if (part) { amount(`${name}.phrases`, part.phrases.length, name === 'report' ? 5 : 12, 14); amount(`${name}.checklist`, part.checklist.length, name === 'report' ? 5 : 8, 8); }

  // The parts
  if (topic) short('topic.model', topic.model.text.replaceAll('\n\n', ' '), plan.answer);
  for (const t of tasks) {
    for (const q of t.questions) asks(`${t.id} “${q}”`, q);
    // The model talk must agree with what the examiner says in practice.
    const spoken = new Set([t.prompt, ...t.replies.map(r => r.line), ...t.other].map(l => l.text));
    t.model.forEach((turn, i) => {
      if (turn.who !== (i % 2 ? 'you' : 'examiner')) bad(`${t.id} turn ${i + 1}`, 'is the wrong speaker’s');
      if (turn.who === 'examiner' && !spoken.has(turn.text)) bad(t.id, `the examiner never says “${turn.text}”`);
    });
  }
  const used = new Set(tasks.flatMap(t => t.functions));
  for (const a of plan.scripted ? [] : conversation?.areas ?? []) {
    amount(a.id, a.questions.length, plan.questions);
    const here = new Set(a.questions.flatMap(q => q.functions ?? []));
    for (const f of here) used.add(f);
    // Without an interactive part, the two subjects of the conversation must need all of the grade.
    if (!tasks.length) for (const f of functions) if (!here.has(f)) bad(a.id, `no question needs the function “${f}”`);
    for (const q of a.questions) {
      if (!q.id.startsWith(`${a.id}-`)) bad(q.id, `belongs to ${a.id}, but its id does not say so`);
      if (!/^(?:Tell|Describe)\b|\?$/.test(q.ask.text)) bad(q.ask.id, 'is not a question');
      amount(`${q.id} follow-ups`, q.followUps.length, plan.followUps ?? 2); for (const f of q.followUps) asks(f.id, f.text);
      if (q.back && /\?$/.test(q.back.text) && exam.id === 'gese-5') bad(q.back.id, 'answers with a question');
      amount(`${q.id} model, in words`, count(q.model.text), ...plan.model); amount(`${q.id} notes`, q.model.notes.length, 2, 4); short(`${q.id} model`, q.model.text, plan.answer);
    }
  }
  checkHeard(exam, bad, amount); checkOnce(exam, bad, amount); checkTwice(exam, bad, amount); checkReading(exam, bad, amount); checkSections(exam, bad, amount); checkWriting(exam, bad, amount); checkCharts(exam, bad, amount);
  if (plan.paper) checkPaper(exam, bad, amount);
  if (plan.scripted) checkScripted(exam, plan, plan.scripted, bad, amount, short);
  for (const f of functions) if (!used.has(f)) bad('functions', `nothing practises “${f}”`);

  // Straight quotes and apostrophes
  const walk = (x: unknown, p: string) => { if (typeof x === 'string') { if (/[’‘“”]/.test(x)) bad(p, 'has curly quotes'); } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, p ? `${p}.${k}` : k); };
  walk({ ...exam, mock: null }, ''); // the names in the mock exam are the app's own

  const topics = exam.talk?.topics ?? [], society = new Set([...(topics.some(t => t.card) ? conversation?.areas.flatMap(a => a.questions.flatMap(q => [q.ask, ...q.followUps])) ?? [] : []), ...(topics.some(t => t.figures) ? [...topics.flatMap(t => t.asks ?? []), ...(exam.aloud?.passages.flatMap(t => t.asks.map(q => q.ask)) ?? [])] : [])].map(l => l.id));
  if (known || hereOf(exam)) for (const l of lines) { const found = PRIVATE.exec(society.has(l.id) ? l.text.replace(PUBLIC, '') : l.text); if (found) bad(l.id, `is too personal: “${found[0]}”`); }
  if (known) {
    const texts: [string, string, ReadonlySet<string>][] = [...lines.map(l => [l.id, l.text, new Set<string>()] as [string, string, ReadonlySet<string>]), ...(topic ? [['topic.model', topic.model.text, new Set<string>()] as [string, string, ReadonlySet<string>]] : [])];
    // A subject explains some harder words itself. Its own answers may use them.
    for (const a of conversation?.areas ?? []) { const taught = new Set((a.words ?? []).flatMap(w => wordsOf(w.word))); for (const q of a.questions) texts.push([`${q.id} model`, q.model.text, taught]); }
    for (const [p, text, taught] of texts) for (const w of new Set(wordsOf(text))) if (!known.has(w) && !taught.has(w)) bad(p, `“${w}” is not in the list of words for this level`);
  }
  return errors;
}

/** The parts that follow a script. */
function checkScripted(exam: Exam, plan: Plan, s: Scripted, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void, short: (p: string, text: string, most: number) => void) {
  const words = (p: string, text: string, [least, most]: [number, number]) => { amount(`${p}, in words`, count(text), least, most); short(p, text, plan.answer); };
  amount('lines', spokenLines(exam).length, 1, s.lines);
  for (const { phase: p } of exam.mock.parts) { const { phrases, checklist } = helpOf(exam, p); amount(`${p}.phrases`, phrases.length, 5, 14); if (p !== 'show') amount(`${p}.checklist`, checklist.length, 5, 8); }
  amount('personal.areas', exam.personal?.areas.length ?? 0, s.subjects);
  for (const a of exam.personal?.areas ?? []) { amount(a.id, a.questions.length, s.questions); for (const q of a.questions) { if (!q.ask.text.includes('?') && !(exam.computer && /^(?:Describe|Tell me) /.test(q.ask.text))) bad(q.ask.id, 'is not a question'); words(`${q.id} model`, q.model, plan.model); } }
  const plays = exam.roleplay?.plays ?? [];
  for (const who of ['examiner', 'you'] as const) amount(`plays that ${who} starts`, plays.filter(p => p.starts === who).length, s.plays);
  for (const p of plays) {
    if (/You start\.$/.test(p.scene.text) !== (p.starts === 'you')) bad(p.scene.id, 'must end with “You start.” exactly when the learner starts');
    if (p.starts === 'examiner' && !p.scene.text.includes("I'll speak first.")) bad(p.scene.id, 'does not say who speaks first');
    if (!p.reply.text.endsWith('?')) bad(p.reply.id, 'does not ask anything, so there is nothing to answer');
    p.model.forEach((m, i) => words(`${p.id} model ${i + 1}`, m, s.reply));
  }
  amount('decide.tasks', exam.decide?.tasks.length ?? 0, s.tasks);
  for (const t of exam.decide?.tasks ?? []) {
    const { other, agreed, sooner } = exam.decide!, own = [...t.options, ...(t.points ?? [])].map(o => o.line), who = exam.partner ? 'partner' : 'examiner', spoken = new Set([...own, ...other, agreed, sooner].map(l => l.text));
    for (const l of [t.prompt, ...own]) if (!l.text.endsWith('?')) bad(l.id, 'must end with a question');
    t.model.forEach((turn, i) => { if (turn.who !== (i % 2 ? who : 'you')) bad(`${t.id} turn ${i + 1}`, 'is the wrong speaker’s'); if (turn.who === who && !spoken.has(turn.text)) bad(t.id, `the ${who} never says “${turn.text}”`); if (turn.who === 'you') short(`${t.id} turn ${i + 1}`, turn.text, plan.answer); });
  }
  amount('listening.texts', exam.listening?.texts.length ?? 0, s.texts);
  for (const t of exam.listening?.texts ?? []) {
    words(t.id, t.text.text, s.heard);
    const at = t.questions.map(q => t.text.text.indexOf(q.quote));
    if (at.some((x, i) => i && x <= at[i - 1]!)) bad(t.id, 'the questions are not in the order of the text');
    for (const q of t.questions) { if (!q.ask.text.endsWith('?')) bad(q.ask.id, 'is not a question'); if (count(q.answer) > 14) bad(q.ask.id, 'needs more than a few words'); }
  }
  amount('talk.topics', exam.talk?.topics.length ?? 0, s.topics);
  for (const t of exam.talk?.topics ?? []) { words(`${t.id} model`, t.model.text, s.talk); amount(`${t.id} notes`, t.model.notes.length, 3, 5); for (const q of [t.followUp ?? [], t.asks ?? []].flat()) if (!q.text.includes('?')) bad(q.id, 'is not a question'); if (t.figures) fromFigures(t.id, { prompt: [t.prompt, ...(t.asks ?? [])].map(l => l.text).join(' '), model: t.model.text }, t.figures, bad); }
  if (exam.talk?.topics.some(t => t.figures) && !saysTime(exam.talk.notes.text, exam.talk.prepare ?? NOTES)) bad(exam.talk.notes.id, `does not say how long the learner can prepare: ${exam.talk.prepare} seconds`);
  amount('aloud.passages', exam.aloud?.passages.length ?? 0, s.aloud?.passages ?? 0);
  for (const t of exam.aloud?.passages ?? []) {
    amount(`${t.id}, in words`, count(t.text.text), ...s.aloud!.text); if (/\d{1,3}(?!\d)/.test(t.text.text.replace(/\b(?:19|20)\d\d\b/g, ''))) bad(t.id, 'has a number in figures, other than a year');
    words(`${t.id} main`, t.main, s.aloud!.answer);
    for (const q of t.asks) { if (!q.ask.text.endsWith('?')) bad(q.ask.id, 'is not a question'); words(`${q.ask.id} model`, q.model, s.aloud!.answer); }
  }
  if (exam.aloud && !saysTime(exam.aloud.look.text, exam.aloud.prepare)) bad(exam.aloud.look.id, `does not say how long the learner can look: ${exam.aloud.prepare} seconds`);
  if (hereOf(exam)) for (const [i, p] of exam.mock.parts.entries()) { // the line that leads into a part has its name, so no other part can be announced
    const opening = i ? `to-${p.phase}` : 'hello', said = exam.closing.find(l => l.id === opening)?.text ?? ''; if (p.opening.join() !== opening) bad(`mock.parts[${i}].opening`, `must be “${opening}”`);
    if (p.phase === 'talk' && !said.includes(inMinutes(talkOf(exam)))) bad(opening, `does not say how long the talk is: ${inMinutes(talkOf(exam))}`);
  }
  if (hereOf(exam)) for (const t of exam.talk?.topics ?? []) for (const q of t.asks ?? []) if (!q.text.endsWith('?')) bad(q.id, 'does not end with its question');
  amount('discussions', s.discussions === undefined ? 0 : exam.conversation?.areas.length ?? 0, s.discussions ?? 0); checkCards(exam, bad, amount, short, plan.answer);
  checkShow(exam, s.show, bad, amount, words, plan.model);
  if (s.duo) checkDuo(exam, plan, s.duo, bad, amount, short, words, s.heard);
}

/** Seconds as the examiner says them. */
const SPOKEN: Record<number, string> = { 10: 'ten', 15: 'fifteen', 20: 'twenty', 30: 'thirty', 40: 'forty', 60: 'sixty' };
/** A minute can be “one minute” too. */
const saysTime = (text: string, secs: number) => text.includes(`${SPOKEN[secs]} seconds`) || (secs === 60 && /\b(?:one|a) minute\b/i.test(text));
const NUMBERS = new Set('two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty seventy eighty ninety hundred half quarter first second third monday tuesday wednesday thursday friday saturday sunday'.split(' '));
/** What the learner does with a partner. */
function checkDuo(exam: Exam, plan: Plan, duo: NonNullable<Scripted['duo']>, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void, short: (p: string, text: string, most: number) => void, words: (p: string, text: string, range: [number, number]) => void, heard: [number, number]) {
  /** The two take turns, the learner first, and the partner says only what the app can play. */
  const turns = (id: string, model: { who: string; text: string }[], lines: Line[]) => { const spoken = new Set(lines.map(l => l.text)); model.forEach((t, i) => { if (t.who !== (i % 2 ? 'partner' : 'you')) bad(`${id} turn ${i + 1}`, 'is the wrong speaker’s'); if (t.who === 'partner' && !spoken.has(t.text)) bad(id, `the partner never says “${t.text}”`); if (t.who === 'you') short(`${id} turn ${i + 1}`, t.text, plan.answer); }); };
  /** The partner's answer has something of the right one, and no number that nobody said. */
  const right = (l: Line, answer: string, heard: string) => { const said = wordsOf(l.text.replaceAll("'s", '')), ws = wordsOf(answer.replaceAll("'s", '')), text = wordsOf(heard); if (!ws.some(w => (w.length > 3 || NUMBERS.has(w)) && said.includes(w))) bad(l.id, `has nothing of the answer “${answer}”`); for (const w of said) if (NUMBERS.has(w) && !text.includes(w)) bad(l.id, `says “${w}”, which is not in the recording`); };
  const together = exam.personal?.together ?? [], talks = exam.ask?.talks ?? [];
  amount('personal.together', together.length, duo.together); amount('ask.talks', talks.length, duo.talks);
  for (const c of together) { const lines = [...c.replies.map(r => r.line), ...c.other]; turns(c.id, c.model, lines); for (const l of lines) if (!l.text.endsWith('?')) bad(l.id, 'asks nothing back'); }
  for (const t of exam.discuss?.talks ?? []) { turns(t.id, t.model, [...t.replies.map(r => r.line), ...exam.discuss!.other]); for (const l of [...t.replies.map(r => r.line), ...t.prompts]) if (!l.text.endsWith('?')) bad(l.id, 'asks nothing'); }
  amount('recordings.pairs', exam.recordings?.pairs.length ?? 0, duo.pairs); amount('discuss.talks', exam.discuss?.talks.length ?? 0, duo.discussions);
  for (const p of exam.recordings?.pairs ?? []) for (const r of p.recordings) {
    words(r.text.id, r.text.text, duo.recording); const at = r.questions.map(q => r.text.text.indexOf(q.quote)); if (at[1]! <= at[0]!) bad(r.text.id, 'the questions are not in the order of the text');
    for (const q of r.questions) { if (!q.ask.text.endsWith('?')) bad(q.ask.id, 'is not a question'); if (count(q.answer) > 14) bad(q.ask.id, 'needs more than a few words'); if (count(q.quote) < 3) bad(q.ask.id, `“${q.quote}” is too short to prove anything`); if (q.partner) right(q.partner, q.answer, r.text.text); }
    if (r.partner && !r.partner.text.toLowerCase().includes(r.answer.toLowerCase())) bad(r.partner.id, `does not say “${r.answer}”`);
  }
  for (const t of talks) { words(t.id, t.text.text, heard); turns(t.id, t.model, [...t.replies.map(r => r.line), ...exam.ask!.other]); if (t.model.filter(m => m.who === 'you').length !== 3) bad(t.id, 'must show three questions'); for (const m of t.model) if (m.who === 'you' && !m.text.endsWith('?')) bad(t.id, `“${m.text}” is not a question`); }
}
