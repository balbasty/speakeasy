import { cutAt, inGaps, wordCount } from '../src/app/lib/paper.ts';
import { READS, SECTIONS, STUDIES, TIERS, sparesOf, type Choosing, type Exam, type PaperPhase, type Questions, type ReadingPaper } from '../src/app/lib/types.ts';
import { ABSOLUTE, LETTERS, content, holds, type Tools } from './check-heard.ts';

type Obj = Record<string, unknown>;
type ReadPhase = (typeof READS)[number];
type Of<T extends Questions['type']> = Extract<Questions, { type: T }>;
const FOUR = ['a', 'b', 'c', 'd'], TEXTS = ['A', 'B', 'C', 'D'], many = 1000;
/** One paper of each part, as the handbook describes it: its texts, its kinds of questions with how many there are, and the first number. */
const PAPER: Record<ReadPhase, { texts: number; kinds: [Questions['type'], number][]; first: number; gaps?: [first: number, last: number] }> = {
  words: { texts: 1, kinds: [['swap', 6], ['fill', 5]], first: 1, gaps: [7, 11] }, missing: { texts: 1, kinds: [['insert', 6]], first: 12, gaps: [12, 17] },
  texts: { texts: 4, kinds: [['which', 7]], first: 18 }, reading: { texts: 1, kinds: [['choose', 6]], first: 25 },
};
/** What differs between the exams. `lost`: the letters of the sentences, of which six are right. `choose`: the letters of the choices about the long text. `total`: the words of each part, and `each`: of one of the four texts. `titled`: where the title counts too, as in the handbook. */
interface Kind { lost: string[]; choose: string[]; total: Record<ReadPhase, [least: number, most: number]>; each: [least: number, most: number]; titled: readonly ReadPhase[] }
const KIND: Record<string, Kind> = {
  'languagecert-general': { lost: [...'ABCDEFG'], choose: LETTERS, total: { words: [140, 160], missing: [350, 450], texts: [450, 500], reading: [450, 550] }, each: [100, 140], titled: ['words', 'reading'] },
  'languagecert-academic': { lost: [...'ABCDEFGH'], choose: FOUR, total: { words: [150, 180], missing: [440, 510], texts: [600, 650], reading: [650, 750] }, each: [140, 170], titled: ['words', 'missing', 'reading'] },
};
const kindFor = (id: unknown): Kind => KIND[String(id)] ?? KIND['languagecert-general']!;
/** The order of the exam, which is not that of READS. */
const ORDER: readonly ReadPhase[] = ['words', 'missing', 'texts', 'reading'];
const row = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const paragraphs = (text: string) => text.split('\n\n');

const has = (x: unknown, name: string) => !!x && typeof x === 'object' && name in x;
/** The minutes of the parts of a sitting, and of all of it. */
interface Rule { minutes: readonly number[]; whole: number }
/** Checks the plan of the reading and of the writing, or of the one that is there. `reading`: the parts of the reading, in the order of the exam. */
export function planFormat(e: Obj, { bad, obj, text, list }: Tools, read?: Rule, write?: Rule, reading: readonly PaperPhase[] = ORDER, studies = false, charts = false) {
  const academic: PaperPhase[] = [...(studies ? STUDIES : []), ...(charts ? ['chart', 'writing'] as const : [])], unnamed: readonly PaperPhase[] = ['words', 'missing', ...SECTIONS, ...STUDIES, ...TIERS, 'chart'];
  const order: PaperPhase[] = [...(read ? reading : []), ...(write ? ['sources', 'writing'] as const : [])], minutes = [...(read?.minutes ?? []), ...(write?.minutes ?? [])], whole = (read?.whole ?? 0) + (write?.whole ?? 0);
  const plan = obj(e.paper, 'paper', ['minutes', 'each', 'parts', ...(academic.length ? ['academic'] : [])]); if (plan.minutes !== whole) bad('paper.minutes', `must be ${whole}`); if (plan.each !== true) bad('paper.each', 'must be true');
  const same = (x: unknown, where: string, phases: readonly PaperPhase[], times: readonly number[]) => list(x, where, phases.length, phases.length, (y, p) => { const i = Number(/\d+/.exec(p)), named = !unnamed.includes(phases[i]!) || has(y, 'name'), o = obj(y, p, ['phase', 'minutes', ...(named ? ['name'] : [])]); if (o.phase !== phases[i]) bad(`${p}.phase`, `must be “${phases[i]}”`); if (o.minutes !== times[i]) bad(`${p}.minutes`, `must be ${times[i]}`); if (named) text(o.name, `${p}.name`); });
  same(plan.parts, 'paper.parts', order, minutes); if (academic.length) same(plan.academic, 'paper.academic', academic, [...(studies ? read?.minutes ?? [] : []), ...(charts ? write?.minutes ?? [] : [])]);
}
/** Checks the form of the reading of LanguageCert General and Academic. */
export function readFormat(e: Obj, { bad, obj, text, texts, list, exercise }: Tools) {
  const { lost, choose } = kindFor(e.id), over = lost.length - 6;
  /** Reasons against other answers: against all of them, or, with `some`, against at least one. */
  const not = (x: unknown, p: string, letters: readonly string[], answer: unknown, some = false) => {
    const others = letters.filter(l => l !== answer), o = obj(x, p, some ? others.filter(l => has(x, l)) : others);
    if (some && !Object.keys(o).length) bad(p, 'needs at least one other answer that somebody could choose, and why it is wrong'); for (const [l, w] of Object.entries(o)) text(w, `${p}.${l}`);
  };
  for (const phase of READS) {
    const { texts: count, kinds, first, gaps } = PAPER[phase];
    list(obj(e[phase], phase, ['papers']).papers, `${phase}.papers`, 1, many, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'subject', 'texts', 'questions']), whole = new Map<string, string>(), numbers: unknown[] = [];
      exercise(k.id, `${p}.id`); text(k.title, `${p}.title`); text(k.subject, `${p}.subject`);
      list(k.texts, `${p}.texts`, count, count, (y, q) => { const t = obj(y, q, [count > 1 ? 'letter' : 'title', 'text']); if (count === 1) text(t.title, `${q}.title`); whole.set(count > 1 ? String(t.letter) : '', text(t.text, `${q}.text`)); });
      if (count > 1 && [...whole.keys()].join('') !== TEXTS.join('')) bad(`${p}.texts`, 'must be A, B, C and D');
      const own = whole.get('') ?? '', marks = [...whole.values()].flatMap(cutAt).filter(y => typeof y === 'number'), wanted = gaps ? row(...gaps) : [];
      if (marks.join() !== wanted.join()) bad(`${p}.texts`, wanted.length ? `must have the gaps [${wanted[0]}] to [${wanted.at(-1)}], once each and in this order` : 'must have no gaps');
      if ([...whole.values()].some(t => /[[\]]/.test(inGaps(t, () => '')))) bad(`${p}.texts`, 'has a bracket that is not a gap');
      /** Words of one paragraph. */
      const proven = (y: unknown, q: string, t = own) => { const proof = text(y, q); if (proof && !paragraphs(t).some(z => z.includes(proof))) bad(q, 'is not in one paragraph of its text, word for word'); return proof; };
      const start = (y: unknown, q: string, fields: string[]) => { const o = obj(y, q, ['id', 'n', 'answer', 'why', 'not', ...fields]); exercise(o.id, `${q}.id`); numbers.push(o.n); text(o.why, `${q}.why`); return o; };
      const choice = (o: Obj, q: string, letters: readonly string[]) => { const all = texts(o.options, `${q}.options`, letters.length, letters.length); if (!letters.includes(String(o.answer))) bad(`${q}.answer`, `must be one of ${letters.join(', ')}`); not(o.not, `${q}.not`, letters, o.answer); return all; };
      list(k.questions, `${p}.questions`, kinds.length, kinds.length, (y, q) => {
        const [type, n] = kinds[Number(/(\d+)\]$/.exec(q)![1])] ?? kinds[0]!, o = obj(y, q, ['type', 'items', ...(type === 'insert' ? ['options', 'unused'] : [])]); if (o.type !== type) { bad(`${q}.type`, `must be “${type}”`); return; }
        if (type === 'insert') return insert(o, q);
        list(o.items, `${q}.items`, n, n, (z, r) => {
          if (type === 'which') {
            const c = start(z, r, ['text', 'proof']), ask = text(c.text, `${r}.text`); if (ask && !/^Which text .*\?$/.test(ask)) bad(`${r}.text`, 'must begin with “Which text” and end with a question mark');
            if (!TEXTS.includes(String(c.answer))) bad(`${r}.answer`, 'must be A, B, C or D'); else proven(c.proof, `${r}.proof`, whole.get(String(c.answer)) ?? ''); not(c.not, `${r}.not`, TEXTS, c.answer, true);
          } else if (type === 'swap') {
            const c = start(z, r, ['ask', 'mark', 'options']), ask = text(c.ask, `${r}.ask`), mark = text(c.mark, `${r}.mark`), all = choice(c, r, FOUR); if (ask && !/[.!?]$/.test(ask)) bad(`${r}.ask`, 'must be a whole sentence');
            if (mark && (ask.split(mark).length !== 2 || !holds(ask, mark))) bad(`${r}.mark`, 'must be in the sentence once'); if (all.some(a => a.toLowerCase() === mark.toLowerCase())) bad(`${r}.options`, 'has the marked word itself'); article(ask.split(mark)[0] ?? '', [mark, ...all], r);
          } else if (type === 'fill') {
            const c = start(z, r, ['options', 'proof']), all = choice(c, r, LETTERS), mark = `[${String(c.n)}]`; if (!proven(c.proof, `${r}.proof`).includes(mark)) bad(`${r}.proof`, `must have the gap in it, ${mark}`); article(own.split(mark)[0] ?? '', all, r);
          } else {
            const c = start(z, r, ['ask', 'options', 'proof', 'focus']), ask = text(c.ask, `${r}.ask`); if (ask && !/[?…]$/.test(ask)) bad(`${r}.ask`, 'must end with a question mark, or with … where the choices go on'); choice(c, r, choose); proven(c.proof, `${r}.proof`); text(c.focus, `${r}.focus`);
          }
        });
      });
      const last = first + kinds.reduce((n, [, m]) => n + m, 0) - 1; if (numbers.join() !== row(first, last).join()) bad(`${p}.questions`, `must be numbered ${first} to ${last}`);

      function insert(o: Obj, q: string) {
        const letters = list(o.options, `${q}.options`, lost.length, lost.length, (z, r) => { const c = obj(z, r, ['letter', 'text']), said = text(c.text, `${r}.text`); if (said && !/[.!?]$/.test(said)) bad(`${r}.text`, 'must be a whole sentence'); return String(c.letter); });
        const near: string[] = [], right = list(o.items, `${q}.items`, 6, 6, (z, r) => {
          const c = start(z, r, ['proof']), proof = proven(c.proof, `${r}.proof`), all = paragraphs(own), at = all.findIndex(t => t.includes(`[${String(c.n)}]`)); not(c.not, `${r}.not`, lost, c.answer, true); if (c.not && typeof c.not === 'object') near.push(...Object.keys(c.not));
          if (/[[\]]/.test(proof)) bad(`${r}.proof`, 'must be words of the text beside the gap, without the gap'); else if (proof && !all.slice(Math.max(0, at - 1), at + 2).some(t => t.includes(proof))) bad(`${r}.proof`, 'is too far from its gap: it must be in the same paragraph, or in the one before or after'); return String(c.answer);
        }), spare = (y: unknown, r: string) => { const c = obj(y, r, ['letter', 'why']), l = String(c.letter); text(c.why, `${r}.why`); if (!near.includes(l)) bad(r, 'is in no “not”: somebody must be able to think that it fits'); return l; }, rest = over > 1 ? list(o.unused, `${q}.unused`, over, over, spare) : [spare(o.unused, `${q}.unused`)];
        if (letters.join('') !== lost.join('') || [...right, ...rest].sort().join('') !== lost.join('')) bad(q, `must use six of the sentences A to ${lost.at(-1)} once, and leave ${over > 1 ? 'two' : 'one'}`);
        const cut = cutAt(own); cut.forEach((t, i) => { if (typeof t !== 'number') return; const before = String(cut[i - 1]), after = String(cut[i + 1]); if (!/(?:^|[.!?]["')]? |\n\n)$/.test(before) || !/^(?:$|\n\n| ["'(]?[\p{Lu}\p{N}])/u.test(after)) bad(`${p}.texts`, `gap [${t}] must stand between whole sentences, with a space on each side`); if (i > 1 && !before.trim()) bad(`${p}.texts`, `gap [${t}] comes right after another gap`); });
      }
      /** After “a” or “an” every choice must fit by its sound, or the article gives the answer away. */
      function article(before: string, all: string[], r: string) { const a = /\b(an?) $/i.exec(before)?.[1]?.toLowerCase(); if (a) for (const w of all) if (/^(?:[aeio]|u(?!s|ni|ti)|hour|honest)/i.test(w) !== (a === 'an')) bad(`${r}.options`, `“${w}” does not fit after “${a}”`); }
    });
  }
}

/* ---------- What the form alone does not show ---------- */
const kindOf = <T extends Questions['type']>(p: ReadingPaper, type: T) => p.questions.find(q => q.type === type) as Of<T>;
/** The text as it is with every gap filled rightly. */
export function wholeText(p: ReadingPaper, text = p.texts[0]!.text!): string {
  const said = new Map<number, string>();
  for (const q of p.questions) { if (q.type === 'fill') for (const i of q.items) said.set(i.n, i.options[LETTERS.indexOf(i.answer)] ?? ''); if (q.type === 'insert') for (const i of q.items) said.set(i.n, q.options.find(o => o.letter === i.answer)?.text ?? ''); }
  return inGaps(text, n => said.get(n) ?? '');
}
export const runs = (text: string, n: number) => { const w = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []; return w.slice(n - 1).map((_, i) => w.slice(i, i + n).join(' ')); };
/** Lengths, and what would let somebody answer without reading: see docs/CONTENT.md. `few`: drafts, which need not have all four parts. */
export function checkReading(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void, few = false) {
  if (!exam.words && !few) return;
  const { lost, choose, total, each, titled } = kindFor(exam.id), of = (p: ReadPhase) => exam[p]?.papers ?? [], subjects = new Map<string, string>(), three: string[] = [], four: string[] = [], marks = new Map<string, string>(), absolute = { right: 0, wrong: 0 };
  /** How often each letter is right in one paper, and how often in a row. */
  const letters = (p: string, all: readonly { answer: string }[], of: readonly string[], least: number, most: number) => { const right = all.map(i => i.answer); for (const l of of) amount(`${p}: times that “${l}” is right`, right.filter(x => x === l).length, least, most); if (right.some((x, i) => i > 1 && x === right[i - 1] && x === right[i - 2])) bad(p, `the same letter is right three times in a row: ${right.join('')}`); return right; };
  const choices = (p: string, items: readonly Choosing[], words: [number, number]) => {
    for (const i of items) { const n = i.options.map(wordCount); n.forEach((x, k) => { amount(`${i.id} ${FOUR[k]}, in words`, x, ...words); }); if (Math.max(...n) > Math.max(Math.min(...n) * 1.6, Math.min(...n) + 1)) bad(i.id, `one choice is much longer than another: ${n.join(', ')} words`); }
    for (const [end, pick] of [['longest', Math.max], ['shortest', Math.min]] as const) { const n = items.filter(i => { const long = i.options.map(o => o.length), it = long[FOUR.indexOf(i.answer)]; return it === pick(...long) && long.filter(x => x === it).length === 1; }).length; if (n > 2) bad(p, `the right choice is the ${end} in ${n} of ${items.length} questions, and 2 is the most`); }
  };
  for (const phase of READS) {
    if (!few) amount(`${phase}.papers`, of(phase).length, of('words').length);
    for (const p of of(phase)) {
      const key = p.subject.toLowerCase(); if (subjects.has(key)) bad(p.id, `is about “${p.subject}”, like ${subjects.get(key)}, and one exam could have both`); subjects.set(key, p.id);
      const long = p.texts.map(t => wordCount(wholeText(p, t.text))), title = titled.includes(phase) ? wordCount(p.texts[0]!.title!) : 0;
      amount(`${p.id}, in words`, long.reduce((a, b) => a + b, title), ...total[phase]); if (phase === 'texts') long.forEach((n, i) => { amount(`${p.id} ${TEXTS[i]}, in words`, n, ...each); });
    }
  }
  for (const p of of('words')) {
    const { items: swap } = kindOf(p, 'swap'), { items: fill } = kindOf(p, 'fill');
    for (const i of swap) { amount(`${i.id}, in words`, wordCount(i.ask), 8, 35); amount(`${i.id} mark, in words`, wordCount(i.mark), 1, 3); const k = i.mark.toLowerCase(); if (marks.has(k)) bad(i.id, `“${i.mark}” is already the marked word of ${marks.get(k)}`); marks.set(k, i.id); }
    choices(`${p.id} swap`, swap, [1, 3]); choices(`${p.id} fill`, fill, [1, 3]); four.push(...letters(`${p.id} swap`, swap, FOUR, 0, 2)); three.push(...letters(`${p.id} fill`, fill, LETTERS, 1, 2));
  }
  const idle = new Map<string, string>();
  for (const p of of('missing')) {
    const q = kindOf(p, 'insert'), right = q.items.map(i => i.answer).join(''), here = new Set(runs(p.texts[0]!.text!, 4)), long = q.options.map(o => o.text.length), rest = sparesOf(q).map(u => u.letter);
    for (const o of q.options) { amount(`${p.id} ${o.letter}, in words`, wordCount(o.text), 5, 25); for (const r of runs(o.text, 4)) if (here.has(r)) bad(`${p.id} ${o.letter}`, `has “${r}”, which is in the text too, so it can be placed by its words`); }
    if (rest.some(l => { const left = long[lost.indexOf(l)]; return [Math.max(...long), Math.min(...long)].some(x => x === left && long.filter(y => y === x).length === 1); })) bad(p.id, `${rest.length > 1 ? 'a sentence' : 'the sentence'} that is left over is the longest or the shortest`);
    if ([...right].filter((l, i) => i && l.charCodeAt(0) === right.charCodeAt(i - 1) + 1).length > 1) bad(p.id, `the sentences are nearly in the order of the gaps: ${right}`);
    for (const l of rest) { if (idle.has(l) && of('missing').length * rest.length <= lost.length) bad(p.id, `leaves over ${l}, like ${idle.get(l)}`); idle.set(l, p.id); }
  }
  for (const p of of('texts')) {
    const { items } = kindOf(p, 'which'), there = p.texts.map(t => content(t.text!)); four.push(...letters(p.id, items, TEXTS, 1, 3).map(l => l.toLowerCase()));
    const easy = items.filter(i => { const n = there.map(t => [...content(i.text)].filter(w => t.has(w)).length), right = n[TEXTS.indexOf(i.answer)]!; return n.filter(x => x >= right).length === 1; }).length; if (easy > 3) bad(p.id, `the right text has more words of the question than any other in ${easy} of ${items.length} questions, and 3 is the most`);
    for (const i of items) amount(`${i.id} proof, in words`, wordCount(i.proof), 3, 40);
  }
  for (const p of of('reading')) {
    const { items } = kindOf(p, 'choose'), whole = p.texts[0]!.text!, there = content(whole), focus = items.map(i => i.focus!); choices(p.id, items, [1, 16]); const more = choose.length > 3; (more ? four : three).push(...letters(p.id, items, choose, more ? 0 : 1, more ? 2 : 3));
    amount(`${p.id}: questions with the focus “inferred”`, focus.filter(f => f === 'inferred').length, 1); for (const f of new Set(focus)) amount(`${p.id}: questions with the focus “${f}”`, focus.filter(x => x === f).length, 1, 3);
    const at = items.filter(i => i.focus !== 'inferred').map(i => whole.indexOf(i.proof!)); if (at.some((x, i) => i && x < at[i - 1]!)) bad(p.id, 'the questions are not in the order of the text');
    for (const i of items) {
      amount(`${i.id} proof, in words`, wordCount(i.proof!), 3, 40); const k = FOUR.indexOf(i.answer), shared = i.options.map(o => [...content(o)].filter(w => there.has(w)).length);
      shared.forEach((n, j) => { if (j !== k && !n) bad(`${i.id} ${FOUR[j]}`, 'has no word of the text, so nobody who has read it would think of it'); }); if (shared.every((n, j) => j === k || n < shared[k]!)) bad(i.id, 'the right choice has more words of the text than any wrong one, so it can be picked by its words');
      i.options.forEach((o, j) => { if (ABSOLUTE.test(o)) absolute[j === k ? 'right' : 'wrong']++; });
    }
  }
  if (absolute.right + absolute.wrong >= 6 && (absolute.right * 4 < absolute.wrong || absolute.right > absolute.wrong)) bad('reading', `words such as “always” and “only” are in ${absolute.right} right and ${absolute.wrong} wrong choices, so they give something away`);
  if (READS.every(p => of(p).length > 1)) for (const [all, of, least, most] of [[three, LETTERS, 30, 37], [four, FOUR, 20, 30]] as const) for (const l of of) { const times = all.filter(x => x === l).length, n = Math.round(100 * times / all.length), even = all.length / of.length; if ((n < least || n > most) && (times < Math.floor(even) || times > Math.ceil(even))) bad('paper', `“${l}” is right in ${n}% of the questions with ${of.length === 3 ? 'three' : 'four'} choices, and it must be ${least}% to ${most}%`); }
}
