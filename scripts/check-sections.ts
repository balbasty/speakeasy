import { around, cutAt, gapsOf, inGaps, lettersOf, piecesOf, wordCount } from '../src/app/lib/paper.ts';
import { SECTIONS, STUDIES, TIERS, type Choosing, type Exam, type Limit, type Questions, type Section } from '../src/app/lib/types.ts';
import { ABSOLUTE, content, holds, type Tools } from './check-heard.ts';
import { typedFormat } from './check-once.ts';
import { runs } from './check-reading.ts';

type Obj = Record<string, unknown>;
type Kind = 'agree' | 'match' | 'gaps' | 'choose';
type Range = readonly [least: number, most: number];
/** Each section: its first question and how many it has, its texts, the words of one and of all of them with their titles, and the kinds of questions that it always has. The words of any three together are 2,150 to 2,375. In Academic any three have 2,150 to 2,750. How the 40 questions are shared out is ours, because IELTS does not say it. `views`: one of its kinds asks for the writer's opinion.
 * The last three are those of Skills for English at B2, where each has questions 1 to 10, and at least three of each kind. `pairs`: how many questions with choices each text has. `choices`: how many there are, where they are not four. `blocks`: how many kinds of questions one can have, `few`: how many questions one kind has at least, and `lettered`: how many paragraphs with letters its text has. */
interface SectionRule { first: number; marks: number; texts: Range; each: Range; words: Range; needs: readonly Kind[]; views?: true; pairs?: number; choices?: 3; blocks?: Range; few?: number; lettered?: number; box?: Range }
export const SECTION: Record<Section, SectionRule> = {
  everyday: { first: 1, marks: 14, texts: [2, 3], each: [150, 420], words: [650, 725], needs: ['agree'] },
  workplace: { first: 15, marks: 13, texts: [2, 2], each: [300, 450], words: [700, 775], needs: ['gaps'] },
  article: { first: 28, marks: 13, texts: [1, 1], each: [800, 875], words: [800, 875], needs: ['match', 'choose'] },
  factual: { first: 1, marks: 13, texts: [1, 1], each: [720, 915], words: [720, 915], needs: ['agree', 'gaps'] },
  research: { first: 14, marks: 13, texts: [1, 1], each: [720, 915], words: [720, 915], needs: ['match'] },
  argued: { first: 27, marks: 14, texts: [1, 1], each: [720, 915], words: [720, 915], needs: ['agree', 'choose'], views: true },
  several: { first: 1, marks: 10, texts: [5, 5], each: [150, 250], words: [850, 1150], needs: ['choose'], pairs: 2, choices: 3, blocks: [5, 5] },
  inform: { first: 1, marks: 10, texts: [1, 1], each: [450, 600], words: [450, 600], needs: ['agree', 'gaps'], choices: 3, blocks: [2, 2], few: 3 },
  extended: { first: 1, marks: 10, texts: [1, 1], each: [600, 750], words: [600, 750], needs: ['match'], choices: 3, blocks: [2, 2], few: 3, lettered: 7 },
};
/** The same parts at B1: ten texts with one question each, and shorter ones after them. `box`: how many words there are to choose from, where a letter stands for a word of the text that completes a sentence. */
const LOWER: Partial<Record<Section, SectionRule>> = {
  several: { first: 1, marks: 10, texts: [10, 10], each: [40, 80], words: [450, 750], needs: ['choose'], pairs: 1, choices: 3, blocks: [10, 10] },
  inform: { first: 1, marks: 10, texts: [1, 1], each: [330, 370], words: [330, 370], needs: [], choices: 3, blocks: [2, 2], few: 3 },
  extended: { first: 1, marks: 10, texts: [1, 1], each: [600, 720], words: [600, 720], needs: [], choices: 3, blocks: [2, 2], few: 3, box: [10, 15] },
};
const ruleOf = (id: unknown, phase: Section): SectionRule => (id === 'skills-b1' && LOWER[phase]) || SECTION[phase];
/** The sections that make one reading. */
const GROUPS: readonly (readonly Section[])[] = [SECTIONS, STUDIES, TIERS];
const MANY = 1000, LINE = 60, CELL = 40, RUN = 5, FOUR = ['a', 'b', 'c', 'd'], ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
const AS = ['notes', 'table', 'summary', 'sentences', 'answers'], article = /^(?:an?|the) (?=\S)/i;
const row = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i), has = (x: unknown, name: string) => !!x && typeof x === 'object' && name in x;
/** How often some words stand in a text. */
const times = (text: string, words: string) => text.split(words).length - 1;

/** Checks the form of the reading of IELTS, General Training or Academic, or of Skills for English: docs/CONTENT.md. */
export function sectionFormat(e: Obj, { bad, obj, text, texts, list, exercise }: Tools, phases: readonly Section[] = SECTIONS) {
  for (const phase of phases) {
    const { first, marks, texts: count, pairs, choices = 4, blocks = [2, 4], few, box, lettered: lettersWanted } = ruleOf(e.id, phase), ALL = FOUR.slice(0, choices);
    list(obj(e[phase], phase, ['papers']).papers, `${phase}.papers`, 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'subject', 'texts', 'questions']), numbers: unknown[] = [], several = count[1] > 1; exercise(k.id, `${p}.id`); for (const f of ['title', 'subject']) if (/\.$/.test(text(k[f], `${p}.${f}`))) bad(`${p}.${f}`, 'must have no full stop');
      /** The paragraphs of each text, by its number, and those that have letters. */
      const pieces = new Map<string, string[]>(), lettered = new Set<string>();
      list(k.texts, `${p}.texts`, ...count, (y, q) => {
        const at = String(pieces.size + 1), o = obj(y, q, [...(several ? ['letter'] : []), ...['kind', 'lettered'].filter(f => has(y, f)), 'title', 'text']), words = text(o.text, `${q}.text`), all = piecesOf(words); text(o.title, `${q}.title`); if (o.kind !== undefined) text(o.kind, `${q}.kind`);
        if (several && o.letter !== at) bad(`${q}.letter`, `must be “${at}”: the texts have numbers`); if (/[[\]]/.test(words)) bad(`${q}.text`, 'must have no square brackets'); if (all.some(t => t.text.includes('#') || t.heading.includes('#'))) bad(`${q}.text`, 'has a “#” that does not begin a paragraph with a heading in a line of its own');
        if (o.lettered !== undefined) { if (o.lettered !== true) bad(`${q}.lettered`, 'must be true, or not be there'); if (all.length < 4 || all.length > 10) bad(`${q}.text`, `has ${all.length} paragraphs with letters, but needs 4 to 10`); lettered.add(at); } pieces.set(at, all.map(t => t.text)); if (lettersWanted && (!lettered.has(at) || all.length !== lettersWanted)) bad(`${q}.text`, `must have ${lettersWanted} paragraphs with letters`);
      });
      let block = 0, last = '';
      list(k.questions, `${p}.questions`, ...blocks, (y, q) => {
        const { type, from } = (y ?? {}) as Obj, bare = type === 'match' && Array.isArray((y as Obj).options) && ((y as Obj).options as unknown[]).every(o => !has(o, 'text')), all = bare && from === undefined && several, scope = from === undefined ? '1' : String(from), here = all ? [...pieces.keys()] : [scope], own = !several ? [] : all ? [] : ['from'], places: { q: string; at: number }[] = []; block++;
        if (several && !all) { if (!pieces.has(scope)) bad(`${q}.from`, `must be the number of a text`); if (Number(scope) < Number(last)) bad(`${q}.from`, 'comes after the questions about a later text'); last = scope; }
        /** Where a proof is: the letter of its paragraph, or the number of its text. */
        const proven = (z: unknown, r: string): { at: number; letter: string } => {
          const proof = text(z, r), found = [...pieces].flatMap(([t, ps]) => ps.flatMap((s, i) => row(0, times(s, proof)).map(() => ({ t, i, at: i * 10_000 + s.indexOf(proof) })))), it = found.find(f => here.includes(f.t)); if (!proof) return { at: -1, letter: '' };
          if (!it) bad(r, `is not in one paragraph of ${several ? all ? 'a text' : `text ${scope}` : 'the text'}, word for word`); else if (found.length > 1) bad(r, 'stands more than once in the texts, so the app cannot say where it is');
          return { at: it?.at ?? -1, letter: !it ? '' : lettered.has(it.t) && !all ? lettersOf(it.i + 1).at(-1)! : it.t };
        };
        const start = (z: unknown, r: string, fields: string[]) => { const o = obj(z, r, ['id', 'n', 'answer', 'why', 'proof', ...fields]); exercise(o.id, `${r}.id`); numbers.push(o.n); text(o.why, `${r}.why`); const found = proven(o.proof, `${r}.proof`); places.push({ q: `${r}.proof`, at: found.at }); return { o, letter: found.letter }; };
        const inOrder = (what = 'the questions') => { places.forEach((x, i) => { if (i && x.at >= 0 && x.at < places[i - 1]!.at) bad(x.q, `comes before that of the question above it: ${what} must be in the order of the text`); }); };
        if (type === 'agree') agree(); else if (type === 'match') match(); else if (type === 'gaps') gaps(); else if (type === 'choose') choose(); else bad(`${q}.type`, 'must be “agree”, “match”, “gaps” or “choose”');
        if (pairs && (type !== 'choose' || scope !== String(block))) bad(q, `must be “choose”, about text ${block}`); if (few && places.length < few) bad(`${q}.items`, `has ${places.length} questions, but needs at least ${few} of one kind`);

        function agree() {
          const o = obj(y, q, ['type', ...own, ...(has(y, 'views') ? ['views'] : []), 'items']), may = o.views ? ['yes', 'no', 'not given'] : ['true', 'false', 'not given']; if (o.views !== undefined && o.views !== true) bad(`${q}.views`, 'must be true, or not be there');
          list(o.items, `${q}.items`, few ?? 4, 8, (z, r) => { const { o: c } = start(z, r, ['text']); if (!/\.$/.test(text(c.text, `${r}.text`))) bad(`${r}.text`, 'must be a whole sentence with a full stop'); if (!may.includes(String(c.answer))) bad(`${r}.answer`, `must be “${may.join('”, “')}”`); }); inOrder();
        }
        function choose() {
          list(obj(y, q, ['type', ...own, 'items']).items, `${q}.items`, pairs ?? 3, pairs ?? 8, (z, r) => {
            const { o: c } = start(z, r, ['ask', 'options', 'not']); if (!/[?…]$/.test(text(c.ask, `${r}.ask`))) bad(`${r}.ask`, 'must end with a question mark, or with … where the choices go on'); texts(c.options, `${r}.options`, choices, choices); if (!ALL.includes(String(c.answer))) bad(`${r}.answer`, `must be ${ALL.slice(0, -1).join(', ')} or ${ALL.at(-1)}`);
            for (const [l, w] of Object.entries(obj(c.not, `${r}.not`, ALL.filter(l => l !== c.answer)))) text(w, `${r}.not.${l}`);
          }); inOrder();
        }
        function match() {
          const o = obj(y, q, ['type', ...own, 'ask', 'options', 'items', ...['once', 'unused'].filter(f => has(y, f))]); text(o.ask, `${q}.ask`); if (o.once !== undefined && o.once !== true) bad(`${q}.once`, 'must be true, or not be there');
          const boxed = !!box && !bare; if (boxed && o.once !== true) bad(q, 'must have “once”: each word completes one sentence at most'); const letters = list(o.options, `${q}.options`, ...(boxed ? box! : [3, 10] as const), (z, r) => { const c = obj(z, r, ['letter', ...(bare ? [] : ['text'])]); if (!bare) { const t = text(c.text, `${r}.text`); if (t.length > LINE) bad(`${r}.text`, `has ${t.length} letters, and ${LINE} is the most`); } return String(c.letter); }), titles = letters[0] === 'i';
          const wanted = bare ? lettered.has(scope) && !all ? lettersOf(pieces.get(scope)!.length) : [...pieces.keys()] : titles ? ROMAN.slice(0, letters.length) : lettersOf(letters.length); if (letters.join() !== wanted.join()) bad(`${q}.options`, `must have the letters ${wanted.join(', ')}`);
          const gapped = new Set<number>(), right = list(o.items, `${q}.items`, 3, 10, (z, r) => {
            const { o: c, letter } = start(z, r, ['text']), t = text(c.text, `${r}.text`), is = /^Paragraph ([A-J])$/.exec(t)?.[1]; gapped.add(t.split('___').length - 1); if (!letters.includes(String(c.answer))) bad(`${r}.answer`, 'is not one of the letters');
            if (titles && (!is || is !== letter || !lettered.has(scope))) bad(`${r}.text`, 'must be “Paragraph A” and so on, and its proof must be in that paragraph'); if (bare && letter && c.answer !== letter) bad(`${r}.proof`, `is in ${letter}, and the answer is ${String(c.answer)}`); return String(c.answer);
          }), left = letters.filter(l => !right.includes(l));
          if (gapped.size > 1 || [...gapped].some(n => n > 1)) bad(`${q}.items`, 'must all have one ___ for the letter, or none'); if (titles) inOrder('the paragraphs'); else if (gapped.has(1)) inOrder();
          if (titles && o.once !== true) bad(q, 'must have “once”, because no heading is right twice'); if (bare && o.once) bad(`${q}.once`, 'cannot be here: a paragraph or a text can be right more than once');
          if (o.once === true) { if (new Set(right).size < right.length) bad(`${q}.items`, 'has a letter twice, although each is used once'); if (!left.length) bad(`${q}.options`, 'needs at least one letter that is left over'); }
          if (o.once !== undefined || o.unused !== undefined) { const idle = list(o.unused, `${q}.unused`, 0, 10, (z, r) => { const c = obj(z, r, ['letter', 'why']); text(c.why, `${r}.why`); return String(c.letter); }); if (o.once === undefined) bad(`${q}.unused`, 'is only for letters that are used once'); else if (letters.filter(l => idle.includes(l)).join() !== left.join() || idle.length !== left.length) bad(`${q}.unused`, `must name ${left.join(', ') || 'no letter'}, and it names ${idle.join(', ') || 'none'}`); }
          if (right.length > 2 && right.every((l, i) => !i || letters.indexOf(l) >= letters.indexOf(right[i - 1]!))) bad(`${q}.items`, `the answers are in the order of the letters: ${right.join(', ')}`);
        }
        function gaps() {
          const o = obj(y, q, ['type', ...own, 'as', 'limit', 'groups']), l = obj(o.limit, `${q}.limit`, ['words', ...(has(o.limit, 'number') ? ['number'] : [])]), limit = l as unknown as Limit, as = String(o.as), alone = as === 'sentences' || as === 'answers';
          if (!AS.includes(as)) bad(`${q}.as`, `must be “${AS.join('”, “')}”`); if (![1, 2, 3].includes(Number(l.words))) bad(`${q}.limit.words`, 'must be 1, 2 or 3'); if (l.number !== undefined && l.number !== true) bad(`${q}.limit.number`, 'must be true, or not be there');
          list(o.groups, `${q}.groups`, 1, as === 'notes' ? 6 : 1, (z, g) => {
            const c = obj(z, g, [...(!alone && has(z, 'heading') ? ['heading'] : []), ...(alone ? [] : ['text']), 'items']), shown = alone ? '' : text(c.text, `${g}.text`), rows = shown.split('\n').map(s => s.split(' | ')), lines = as === 'table' ? rows.flat() : shown.split('\n'); if (c.heading !== undefined) text(c.heading, `${g}.heading`);
            if (as !== 'summary') for (const s of lines) { const most = as === 'table' ? CELL : LINE; if (s.length > most) bad(`${g}.text`, `“${s}” has ${s.length} letters, and ${most} is the most`); }
            if (as === 'table') { if (rows.length < 3 || rows[0]!.length < 2 || rows[0]!.length > 4 || rows.some(r => r.length !== rows[0]!.length)) bad(`${g}.text`, 'must have at least three rows with 2 to 4 cells each, as many in every row, with “ | ” between them'); if (rows[0]!.some(s => /\[\d/.test(s))) bad(`${g}.text`, 'has a gap in its first row, which is for the headings'); }
            if (/[[\]]/.test(inGaps(shown, () => ''))) bad(`${g}.text`, 'has a bracket that is not a gap');
            const items = list(c.items, `${g}.items`, 1, 10, (i, r) => {
              const { o: a } = start(i, r, ['sentence', 'accept']), sentence = text(a.sentence, `${r}.sentence`), n = Number(a.n), end = sentence.split('___')[1]; if (sentence.split('___').length !== 2) bad(`${r}.sentence`, 'must have one gap, written ___');
              else if (as === 'summary') { const whole = around(shown, n).join('___'); if (sentence !== whole) bad(`${r}.sentence`, `must be the sentence of the summary: “${whole}”`); } else if (as === 'answers') { if (!/\? ___$/.test(sentence)) bad(`${r}.sentence`, 'must be a question, and then ___'); } else if (!alone && !lines.some(s => s.split(`[${n}]`)[1] === end)) bad(`${r}.sentence`, `does not end like the ${as === 'table' ? 'cell' : 'line'} with [${n}]`);
              typedFormat({ answer: text(a.answer, `${r}.answer`), accept: texts(a.accept, `${r}.accept`, 1, 20), proof: String(a.proof), limit }, r, bad); return a.n;
            }), inText = cutAt(shown).filter(s => typeof s === 'number'); if (!alone && inText.join() !== items.join()) bad(`${g}.text`, `has the gaps ${inText.join(', ') || 'none'}, and the questions are ${items.join(', ')}`);
          }); inOrder();
        }
      });
      if (numbers.join() !== row(first, marks).join()) bad(`${p}.questions`, `must be numbered ${first} to ${first + marks - 1}, and they are ${numbers.join(', ')}`);
    });
  }
}

/* ---------- What the form alone does not show ---------- */
/** The words that stand on the page about some questions, without its gaps. */
const shown = (q: Questions): string[] => (q.type === 'gaps' ? q.groups.flatMap(g => [g.heading ?? '', ...(g.text ? inGaps(g.text, () => '|').split(/\n| \| /) : g.items.map(i => i.sentence))]) : q.type === 'choose' ? q.items.flatMap(i => [i.ask ?? '', ...i.options]) : q.type === 'match' ? [q.ask, ...q.options.map(o => o.text ?? ''), ...q.items.map(i => i.text)] : q.type === 'agree' ? q.items.map(i => i.text) : []);
/** Lengths, and what would let somebody answer without reading: see docs/CONTENT.md. A section that is not there is left out, so that one can be tried alone. */
export function checkSections(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  const subjects = new Map<string, string>(); for (const g of GROUPS) checkGroup(exam, g, subjects, bad, amount);
}
function checkGroup(exam: Exam, group: readonly Section[], subjects: Map<string, string>, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  const there = group.filter(p => exam[p]), papers = there.flatMap(phase => exam[phase]!.papers.map(p => ({ phase, p }))), letters: string[] = [], verdicts: string[] = [], absolute = { right: 0, wrong: 0 }, whole = there.length === group.length, paper = group === STUDIES ? 'paper.academic' : 'paper';
  if (whole) for (const s of there) amount(`${s}.papers`, exam[s]!.papers.length, exam[group[0]!]!.papers.length);
  /** The same answer again and again is a pattern that a learner can see. */
  const row3 = (p: string, all: readonly string[]) => { if (all.some((x, i) => i > 1 && x === all[i - 1] && x === all[i - 2])) bad(p, `the same answer is right three times in a row: ${all.join(', ')}`); };
  /** In how many questions the right place has the most words of the question. */
  const easy = (p: string, all: readonly { words: string; right: number }[], places: readonly string[]) => { const own = places.map(content), n = all.filter(({ words, right }) => { const shared = own.map(t => [...content(words)].filter(w => t.has(w)).length); return shared[right]! > 0 && shared.every((x, i) => i === right || x < shared[right]!); }).length; if (n * 2 > all.length) bad(p, `the right place shares the most words with ${n} of ${all.length} questions, and half is the most`); };
  for (const { phase, p } of papers) {
    const { each, words, needs, views, pairs, choices = 4, box } = ruleOf(exam.id, phase), ALL = FOUR.slice(0, choices), long = p.texts.map(t => wordCount(`${t.title} ${t.text}`)), kinds = p.questions.map(q => q.type), key = p.subject.toLowerCase(), many = p.texts.length > 1;
    amount(`${p.id}, in words`, long.reduce((a, b) => a + b, 0), ...words); if (many) long.forEach((n, i) => { amount(`${p.id} text ${i + 1}, in words`, n, ...each); }); if (subjects.has(key)) bad(p.id, `is about “${p.subject}”, like ${subjects.get(key)}, and one exam could have both`); subjects.set(key, p.id);
    if (!pairs && new Set(kinds).size < 2) bad(p.id, 'has only one kind of question, and needs two'); for (const n of needs) if (!kinds.includes(n)) bad(p.id, `has no “${n}”, which this section always has`); if (views && !p.questions.some(q => q.type === 'agree' && q.views)) bad(p.id, 'has no “agree” with “views”, which this section always has');
    for (const t of p.texts) if (!p.questions.some(q => !('from' in q) || q.from === t.letter)) bad(p.id, `has no question about text ${t.letter}`);
    for (const q of p.questions) {
      const name = `${p.id} ${q.type}`, from = 'from' in q ? q.from : undefined, about = p.texts.filter(t => !from || t.letter === from), whole = about.map(t => piecesOf(t.text!).map(x => x.text).join('\n\n')).join('\n\n'), page = p.questions.filter(x => ('from' in x ? x.from : undefined) === from).flatMap(shown), copied = new Set(runs(whole, RUN));
      const own = (id: string, said: string) => { const run = runs(said, RUN).find(r => copied.has(r)); if (run) bad(id, `has “${run}” from the text, so it can be found by its words alone`); }, proofs = q.type === 'gaps' ? gapsOf(q) : 'items' in q ? q.items : [];
      for (const i of proofs) amount(`${i.id} proof, in words`, wordCount(i.proof ?? ''), 3, 45);
      if (q.type === 'agree') {
        const right = q.items.map(i => i.answer); verdicts.push(...right.map(a => ({ yes: 'true', no: 'false' })[a as string] ?? a)); row3(name, right); for (const a of q.views ? ['yes', 'no', 'not given'] : ['true', 'false', 'not given']) amount(`${name}: times that “${a}” is right`, right.filter(x => x === a).length, 1, Math.ceil(right.length / 3) + 1);
        for (const i of q.items) { own(i.id, i.text); if (ABSOLUTE.test(i.text)) absolute[i.answer === 'true' || i.answer === 'yes' ? 'right' : 'wrong']++; }
      }
      if (q.type === 'gaps') for (const i of gapsOf(q)) { const core = i.answer.replace(article, ''); own(i.id, i.sentence.replace('___', ' ')); for (const y of page) if (holds(y, core)) bad(i.id, `“${core}” stands on the page: “${y}”`); for (const x of p.questions) if (x.type === 'gaps') for (const g of gapsOf(x)) if (g !== i && holds(g.answer, core)) bad(i.id, `is in another answer: “${g.answer}”`); }
      if (q.type === 'match') {
        const pieces = about.flatMap(t => piecesOf(t.text!).map(x => x.text)), right = q.items.map(i => i.answer); if (!q.once) row3(name, right); for (const i of q.items) own(i.id, i.text); for (const o of q.options) if (o.text) own(`${name} ${o.letter}`, o.text);
        if (box && q.options[0]!.text) { // words that complete sentences
          const words = q.options.map(o => o.text ?? ''); for (const w of words) if (!holds(whole, w)) bad(`${name} “${w}”`, 'is not a word of the text'); if (words.some((w, i) => i && w.toLowerCase() <= words[i - 1]!.toLowerCase())) bad(name, 'must have its words in the order of the alphabet, which gives nothing away'); if (q.items.some(i => !i.text.includes('___'))) bad(name, 'must have a gap in each sentence');
          for (const i of q.items) { const right = q.options.find(o => o.letter === i.answer)?.text ?? ''; if (!holds(i.proof ?? '', right)) bad(`${i.id} proof`, `does not have “${right}”`); if (words.some(w => holds(i.text, w))) bad(i.id, 'has a word that is among the words to choose from'); }
        }
        if (!q.options[0]!.text) easy(name, q.items.map(i => ({ words: i.text, right: q.options.findIndex(o => o.letter === i.answer) })), from || !many ? pieces : p.texts.map(t => t.text!)); // which paragraph, or which text
        if (q.options[0]!.letter === 'i') easy(name, q.items.map(i => ({ words: q.options.find(o => o.letter === i.answer)?.text ?? '', right: i.text.charCodeAt(10) - 65 })), pieces); // headings
      }
      if (q.type === 'choose') {
        const words = content(whole), right = q.items.map(i => i.answer); letters.push(...right); if (!pairs) spread(name, q.items);
        for (const i of q.items) {
          const n = i.options.map(wordCount), k = FOUR.indexOf(i.answer), shared = i.options.map(o => [...content(o)].filter(w => words.has(w)).length); own(`${i.id} ${i.answer}`, i.options[k]!); if (Math.max(...n) > Math.max(Math.min(...n) * 1.6, Math.min(...n) + 1)) bad(i.id, `one choice is much longer than another: ${n.join(', ')} words`);
          shared.forEach((s, j) => { if (j !== k && !s) bad(`${i.id} ${FOUR[j]}`, 'has no word of the text, so nobody who has read it would think of it'); }); if (shared.every((s, j) => j === k || s < shared[k]!)) bad(i.id, 'the right choice has more words of the text than any wrong one, so it can be picked by its words');
          i.options.forEach((o, j) => { if (ABSOLUTE.test(o)) absolute[j === k ? 'right' : 'wrong']++; });
        }
      }
    }
    if (pairs) spread(p.id, p.questions.flatMap(q => (q.type === 'choose' ? q.items : []))); // two questions alone say nothing
    /** What the right letters and the lengths of the choices could give away. */
    function spread(name: string, items: readonly Choosing[]) {
      const right = items.map(i => i.answer); row3(name, right); for (const l of ALL) amount(`${name}: times that “${l}” is right`, right.filter(x => x === l).length, 0, Math.ceil(right.length / 2));
      for (const [end, pick] of [['longest', Math.max], ['shortest', Math.min]] as const) { const n = items.filter(i => { const size = i.options.map(o => o.length), it = size[FOUR.indexOf(i.answer)]; return it === pick(...size) && size.filter(x => x === it).length === 1; }).length; if (n * 2 > items.length) bad(name, `the right choice is the ${end} in ${n} of ${items.length} questions, and half is the most`); }
    }
  }
  if (absolute.right + absolute.wrong >= 6 && (absolute.right * 4 < absolute.wrong || absolute.right > absolute.wrong)) bad(paper, `words such as “always” and “only” are in ${absolute.right} right and ${absolute.wrong} wrong statements and choices, so they give something away`);
  const three = group === TIERS; // choices, and not four
  if (whole && papers.length > group.length) for (const [all, names, least, most] of [[letters, three ? FOUR.slice(0, 3) : FOUR, three ? 24 : 12, three ? 43 : 38], [verdicts, ['true', 'false', 'not given'], 24, 43]] as const) for (const x of names) { const n = Math.round(100 * all.filter(y => y === x).length / all.length); if (n < least || n > most) bad(paper, `“${x}” is right in ${n}% of all such questions, and it must be ${least}% to ${most}%`); }
}
