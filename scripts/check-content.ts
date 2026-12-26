import { linesOf, type AnyExam } from '../src/app/lib/types.ts';
import { RULES } from './check-exam.ts';

/** How much material each exam has, and how hard its English may be. Lengths are in words. */
interface Plan { ideas: number; interruptions: number; tasks: number; questions: number; say: number; answer: number; model: [number, number] }
export const PLANS: Record<AnyExam['id'], Plan> = {
  //                                                                            longest sentence: examiner, model answer
  'gese-7': { ideas: 12, interruptions: 14, tasks: 10, questions: 6, say: 22, answer: 27, model: [60, 110] },
  'gese-5': { ideas: 12, interruptions: 16, tasks: 0, questions: 8, say: 17, answer: 24, model: [45, 85] },
};
/** Too personal for an exam at this level: health, money, papers, beliefs and politics. */
const PRIVATE = /\b(visas?|passports?|immigra\w*|citizen\w*|refugees?|salar\w*|wages?|rent|debts?|afford|ill|illness\w*|disease\w*|doctors?|hospitals?|medicines?|pregnan\w*|divorce\w*|died|death|god|church\w*|mosques?|temples?|religio\w*|pray\w*|politic\w*|elections?|votes?|voted|voting|government\w*|police|wars?)\b/i;

const sentences = (text: string) => text.split(/(?<=[.!?])["”]?\s+/), count = (text: string) => text.split(/\s+/).length;
/** Its words in small letters. “I've” stays one word, and so does “neighbour's”. */
export const wordsOf = (text: string): string[] => text.toLowerCase().match(/\p{L}+(?:'\p{L}+)*/gu) ?? [];
/** The words of scripts/words-<exam>.txt. Lines with # are notes. */
export const wordList = (file: string): Set<string> => new Set(file.split('\n').filter(l => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean));

/**
 * Checks what the format alone does not show: amounts, length of sentences, questions that do not ask, functions that a subject never needs.
 * `known`: the words that this level may use. Checked only when given. Returns every problem found, or none.
 */
export function checkContent(exam: AnyExam, known?: ReadonlySet<string>): string[] {
  const errors: string[] = [], plan = PLANS[exam.id], bad = (p: string, what: string) => { errors.push(`${exam.id} ${p}: ${what}`); };
  const amount = (p: string, n: number, least: number, most = least) => { if (n < least || n > most) bad(p, `has ${n}, but needs ${least === most ? least : `${least} to ${most}`}`); };
  const short = (p: string, text: string, most: number) => { for (const s of sentences(text)) if (count(s) > most) bad(p, `a sentence of ${count(s)} words, but ${most} is the most: “${s}”`); };
  const asks = (p: string, text: string) => { if (!text.endsWith('?')) bad(p, 'is not a question'); };
  const { topic, conversation } = exam, functions = RULES[exam.id].functions, tasks = 'interactive' in exam ? exam.interactive.tasks : [], lines = linesOf(exam);

  // The examiner
  const said = new Map<string, string>();
  for (const l of lines) {
    const same = said.get(l.text.toLowerCase());
    if (same) bad(l.id, `says the same as ${same}`);
    said.set(l.text.toLowerCase(), l.id);
    short(l.id, l.text, plan.say);
    if (sentences(l.text).length > 4) bad(l.id, 'has more than four sentences');
    if (!/[.!?]$/.test(l.text)) bad(l.id, 'has no full stop or question mark at the end');
  }

  // Amounts
  amount('topic.ideas', topic.ideas.length, plan.ideas); amount('topic.interruptions', topic.interruptions.length, plan.interruptions); amount('topic.model.notes', topic.model.notes.length, 2, 8);
  amount('interactive.tasks', tasks.length, plan.tasks);
  for (const [name, part] of Object.entries({ topic, conversation, ...('interactive' in exam ? { interactive: exam.interactive } : {}) })) { amount(`${name}.phrases`, part.phrases.length, 12, 14); amount(`${name}.checklist`, part.checklist.length, 8); }

  // The parts
  short('topic.model', topic.model.text.replaceAll('\n\n', ' '), plan.answer);
  for (const t of tasks) {
    for (const q of t.questions) asks(`${t.id} “${q}”`, q);
    // The model talk must agree with what the examiner says in practice.
    const spoken = new Set([t.prompt, ...t.replies.map(r => r.line), ...t.other].map(l => l.text));
    t.model.forEach((turn, i) => {
      if (turn.who !== (i % 2 ? 'you' : 'examiner')) bad(`${t.id} turn ${i + 1}`, 'is the wrong speaker’s');
      if (turn.who === 'examiner' && !spoken.has(turn.text)) bad(t.id, `the examiner never says “${turn.text}”`);
    });
  }
  const used = new Set(tasks.flatMap(t => t.functions as string[]));
  for (const a of conversation.areas) {
    amount(a.id, a.questions.length, plan.questions);
    const here = new Set(a.questions.flatMap(q => q.functions as string[]));
    for (const f of here) used.add(f);
    // Without an interactive part, the two subjects of the conversation must need all of the grade.
    if (!tasks.length) for (const f of functions) if (!here.has(f)) bad(a.id, `no question needs the function “${f}”`);
    for (const q of a.questions) {
      if (!q.id.startsWith(`${a.id}-`)) bad(q.id, `belongs to ${a.id}, but its id does not say so`);
      if (!/^(?:Tell|Describe)\b|\?$/.test(q.ask.text)) bad(q.ask.id, 'is not a question');
      amount(`${q.id} follow-ups`, q.followUps.length, 2); for (const f of q.followUps) asks(f.id, f.text);
      if (/\?$/.test(q.back.text) && exam.id === 'gese-5') bad(q.back.id, 'answers with a question');
      amount(`${q.id} model, in words`, count(q.model.text), ...plan.model); amount(`${q.id} notes`, q.model.notes.length, 2, 4); short(`${q.id} model`, q.model.text, plan.answer);
    }
  }
  for (const f of functions) if (!used.has(f)) bad('functions', `nothing practises “${f}”`);

  // Straight quotes and apostrophes
  const walk = (x: unknown, p: string) => { if (typeof x === 'string') { if (/[’‘“”]/.test(x)) bad(p, 'has curly quotes'); } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, p ? `${p}.${k}` : k); };
  walk({ ...exam, mock: null }, ''); // the names in the mock exam are the app's own

  if (known) {
    for (const l of lines) if (PRIVATE.test(l.text)) bad(l.id, `is too personal: “${PRIVATE.exec(l.text)![0]}”`);
    const texts: [string, string, ReadonlySet<string>][] = [...lines.map(l => [l.id, l.text, new Set<string>()] as [string, string, ReadonlySet<string>]), ['topic.model', topic.model.text, new Set()]];
    // A subject explains some harder words itself. Its own answers may use them.
    for (const a of conversation.areas) { const taught = new Set(a.words.flatMap(w => wordsOf(w.word))); for (const q of a.questions) texts.push([`${q.id} model`, q.model.text, taught]); }
    for (const [p, text, taught] of texts) for (const w of new Set(wordsOf(text))) if (!known.has(w) && !taught.has(w)) bad(p, `“${w}” is not in the list of words for this level`);
  }
  return errors;
}
