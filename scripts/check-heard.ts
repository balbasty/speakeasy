import { cutAt, heardItems, proofsOf, typedAs, wordCount } from '../src/app/lib/paper.ts';
import { HEARD, inStretches, listensOf, type Choosing, type Exam, type Listen, type Recording, type Speaker, type TwicePhase as HeardPhase } from '../src/app/lib/types.ts';

type Obj = Record<string, unknown>;
/** What check-exam.ts lends: each reads one thing and notes what is wrong with it. */
export interface Tools {
  bad: (p: string, what: string) => void; obj: (x: unknown, p: string, fields: string[]) => Obj; text: (x: unknown, p: string) => string; line: (x: unknown, p: string) => string; texts: (x: unknown, p: string, least: number, most?: number) => string[];
  list: <T>(x: unknown, p: string, least: number, most: number, read: (y: unknown, p: string) => T) => T[]; sound: (x: unknown, p: string) => void; exercise: (x: unknown, p: string) => void;
}
type Range = readonly [least: number, most: number];
/** One set, as the handbook describes it: how many things to hear, the questions of each, and the lengths, which are in words. The first number of each part follows from this. */
interface One { items: number; asks: number; speakers: number; turns: Range; words: Range; first: number; given?: true }
const GENERAL: Record<HeardPhase, One> = {
  finish: { items: 7, asks: 1, speakers: 2, turns: [3, 3], words: [18, 32], first: 1 }, dialogues: { items: 5, asks: 2, speakers: 2, turns: [5, 9], words: [120, 175], first: 8 },
  notes: { items: 1, asks: 7, speakers: 1, turns: [1, 12], words: [470, 510], first: 18 }, debate: { items: 1, asks: 6, speakers: 2, turns: [20, 30], words: [550, 620], first: 25 },
};
/** The same for LanguageCert Academic: longer, three people in the discussion, and notes in whole sentences, some of them without a gap (`given`). */
const ACADEMIC: Record<HeardPhase, One> = {
  finish: { ...GENERAL.finish, words: [28, 38] }, dialogues: { ...GENERAL.dialogues, turns: [5, 11], words: [150, 215] },
  notes: { ...GENERAL.notes, words: [590, 640], given: true }, debate: { ...GENERAL.debate, speakers: 3, turns: [17, 24], words: [640, 750] },
};
const setFor = (id: unknown) => (id === 'languagecert-academic' ? ACADEMIC : GENERAL);
export const LETTERS = ['a', 'b', 'c'];
const many = 1000, article = /^(?:an?|the) (?=\S)/i;
/** Only words and figures, in small letters, with a space at each end: so that a whole word is found, and no part of one. */
const plain = (x: string) => ` ${x.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
export const holds = (text: string, words: string) => plain(text).includes(plain(words));
export const saidIn = (r: Pick<Recording, 'turns'>): string => r.turns.map(t => t.text).join(' ');

/* ---------- Numbers. A learner may type figures or words, so both must count. ---------- */
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** A number as people say it: 1250 is “one thousand two hundred and fifty”. */
export function numberInWords(n: number): string {
  if (n < 20) return ONES[n]!;
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`;
  const [size, name] = n < 1000 ? [100, 'hundred'] as const : [1000, 'thousand'] as const, rest = n % size;
  return `${numberInWords(Math.floor(n / size))} ${name}${rest ? `${rest < 100 ? ' and' : ''} ${numberInWords(rest)}` : ''}`;
}
const NUMBER = new Set([...ONES.slice(2), ...TENS.slice(2), 'hundred', 'thousand', 'million', 'half', 'quarter']); // “one” is more often no number
const tokens = (x: string) => plain(x).trim().split(' '), isNumber = (x: string) => tokens(x).some(w => NUMBER.has(w));
/** Words in an answer. A number in words is one of them, however long it is. */
export const answerLength = (x: string) => { let n = 0, was = false; const ws = tokens(x.replace(article, '')); ws.forEach((w, i) => { const is = NUMBER.has(w) || (was && w === 'and' && NUMBER.has(ws[i + 1] ?? '')) || (['one', 'a'].includes(w) && ['hundred', 'thousand'].includes(ws[i + 1] ?? '')); if (!is || !was) n++; was = is; }); return n; };

/** Checks the form of the listening with marked answers. `rule`: the minutes of the parts, and of all of it. */
export function heardFormat(e: Obj, { bad, obj, text, line, texts, list, sound, exercise }: Tools, rule: { minutes: readonly number[]; whole: number }) {
  const SET = setFor(e.id), has = (x: unknown, name: string) => !!x && typeof x === 'object' && name in x, known = new Map<string, Set<string>>();
  for (const phase of HEARD) {
    const { asks, speakers, turns, given } = SET[phase], ids = new Set<string>(); known.set(phase, ids);
    list(obj(e[phase], phase, ['items']).items, `${phase}.items`, 1, many, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'subject', 'level', ...(phase === 'dialogues' ? ['context'] : []), 'recording', 'questions']);
      exercise(k.id, `${p}.id`); ids.add(String(k.id)); text(k.title, `${p}.title`); text(k.subject, `${p}.subject`); if (!['B1', 'B2', 'C1'].includes(String(k.level))) bad(`${p}.level`, 'must be B1, B2 or C1');
      if (phase === 'dialogues') { const c = line(k.context, `${p}.context`); if (!c.startsWith('You hear ')) bad(`${p}.context`, 'must begin with “You hear”'); }
      const r = obj(k.recording, `${p}.recording`, ['id', 'speakers', 'turns']); sound(r.id, `${p}.recording.id`);
      const people = list(r.speakers, `${p}.recording.speakers`, speakers, speakers, (y, q) => { const s = obj(y, q, ['sex', ...(has(y, 'as') ? ['as'] : [])]); if (s.sex !== 'f' && s.sex !== 'm') bad(`${q}.sex`, 'must be “f” or “m”'); if (s.as !== undefined) text(s.as, `${q}.as`); return s as unknown as Speaker; });
      if (speakers === 2 && people[0]?.sex === people[1]?.sex) bad(`${p}.recording.speakers`, 'must be a woman and a man: two voices of the same kind are too hard to tell apart');
      if (speakers === 3) { const guests = people.filter(s => s.as === undefined); if (guests.length !== 2 || guests[0]!.sex === guests[1]!.sex) bad(`${p}.recording.speakers`, 'must be somebody with “as”, such as a presenter or a tutor, and a woman and a man without it: the page names them so'); }
      let was = -1; const said = list(r.turns, `${p}.recording.turns`, ...turns, (y, q) => {
        const t = obj(y, q, ['by', 'text']), words = text(t.text, `${q}.text`); if (!(Number.isInteger(t.by) && (t.by as number) >= 0 && (t.by as number) < speakers)) bad(`${q}.by`, 'is not one of the speakers'); else if (speakers > 1 && t.by === was) bad(`${q}.by`, 'has the same speaker as the turn before'); was = Number(t.by);
        if (words && !/[.!?…–—-]$/.test(words)) bad(`${q}.text`, 'has no full stop, question mark or dash at the end'); return words;
      }), whole = said.join(' '), silent = speakers === 3 && Array.isArray(r.turns) ? people.filter((_, i) => !(r.turns as Obj[]).some(t => t?.by === i)).length : 0, proven = (y: unknown, q: string) => { const proof = text(y, q); if (proof && !said.some(t => t.includes(proof))) bad(q, 'is not in one turn of the recording, word for word'); return proof; };
      if (silent) bad(`${p}.recording.turns`, 'has a speaker who says nothing');
      if (phase !== 'notes') { list(obj(k.questions, `${p}.questions`, ['type', 'items']).items, `${p}.questions.items`, asks, asks, (y, q) => {
        if ((k.questions as Obj).type !== 'choose') bad(`${p}.questions.type`, 'must be “choose”');
        const next = phase === 'finish', o = obj(y, q, ['id', 'n', ...(next ? [] : ['ask']), 'options', 'answer', 'why', 'not', ...(next && !has(y, 'proof') ? [] : ['proof']), 'focus']); exercise(o.id, `${q}.id`); number(o.n, `${q}.n`); text(o.why, `${q}.why`); text(o.focus, `${q}.focus`); if (!next) { const ask = text(o.ask, `${q}.ask`); if (ask && !/[?…]$/.test(ask)) bad(`${q}.ask`, 'must end with a question mark, or with … where the choices go on'); }
        texts(o.options, `${q}.options`, 3, 3); if (!LETTERS.includes(String(o.answer))) bad(`${q}.answer`, 'must be a, b or c'); if (o.proof !== undefined) proven(o.proof, `${q}.proof`);
        const not = obj(o.not, `${q}.not`, LETTERS.filter(l => l !== o.answer)); for (const [l, w] of Object.entries(not)) text(w, `${q}.not.${l}`);
      }); return; }
      const q = `${p}.questions`; if ((k.questions as Obj | undefined)?.type !== 'gaps') bad(`${q}.type`, 'must be “gaps”');
      list(obj(k.questions, q, ['type', 'groups']).groups, `${q}.groups`, 1, 1, (y, g) => {
        const o = obj(y, g, ['heading', ...(given ? ['text'] : []), 'items']), heading = text(o.heading, `${g}.heading`), all = list(o.items, `${g}.items`, asks, asks, (z, r) => {
          const c = obj(z, r, ['id', 'n', 'sentence', 'answer', 'accept', 'decoys', 'why', 'proof']); exercise(c.id, `${r}.id`); number(c.n, `${r}.n`); text(c.why, `${r}.why`);
          const label = text(c.sentence, `${r}.sentence`), answer = text(c.answer, `${r}.answer`), accept = texts(c.accept, `${r}.accept`, 1, 20), proof = proven(c.proof, `${r}.proof`);
          if (label.split('___').length !== 2) bad(`${r}.sentence`, 'must have one gap, written ___');
          if (accept[0] !== answer) bad(`${r}.accept`, 'must begin with the answer'); if (answer && !holds(proof, answer)) bad(`${r}.proof`, 'does not hold the answer, word for word');
          for (const a of accept) if (answerLength(a) > 3) bad(`${r}.accept`, `“${a}” has more than three words`);
          accept.forEach((a, i) => { if (accept.some((b, j) => j < i && typedAs(a, [b]) === 'right')) bad(`${r}.accept`, `“${a}” counts already, because capitals and a first article never matter`); });
          for (const a of accept) for (const n of a.replace(/(?<=\d),(?=\d{3}\b)/g, '').match(/(?<![\d.:])\d{1,6}(?![\d.:]|\p{L})/gu) ?? []) if (!accept.some(b => holds(b.replace(/-/g, ' '), numberInWords(Number(n)).replace(/-/g, ' ')))) bad(`${r}.accept`, `“${a}” has a number, so it needs the words too: “${numberInWords(Number(n))}”`);
          if (accept.some(a => /\d/.test(a)) && accept.every(a => /\d/.test(a))) bad(`${r}.accept`, 'has a number in figures, but never in words'); if (accept.some(isNumber) && !accept.some(a => /\d/.test(a))) bad(`${r}.accept`, 'has a number in words, but never in figures');
          for (const d of texts(c.decoys, `${r}.decoys`, 1, 6)) { if (!holds(whole, d)) bad(`${r}.decoys`, `“${d}” is not in the recording`); if (['right', 'almost'].includes(typedAs(d, accept))) bad(`${r}.decoys`, `“${d}” is right, or almost`); }
          return { r, label, answer, at: whole.indexOf(proof) };
        });
        const lines = given ? text(o.text, `${g}.text`).split('\n') : [], free = lines.filter(s => !cutAt(s).some(c => typeof c === 'number'));
        if (given) sheet(lines, free, all.map(a => a.label), Array.isArray(o.items) ? (o.items as Obj[]).map(i => i?.n) : [], `${g}.text`);
        const title = [heading, String(k.title), ...free].join(' | '); // no gap can be filled from what stands on the page
        all.forEach((a, i) => { if (!a.answer) return; const core = a.answer.replace(article, ''); if (holds(title, core)) bad(`${a.r}.answer`, given ? 'is in the title, or in a line without a gap' : 'is in the title'); for (const b of all) { if (holds(b.label, core)) bad(`${a.r}.answer`, a === b ? 'is in its own label' : `is in the label “${b.label}”`); if (a !== b && holds(b.answer, core)) bad(`${a.r}.answer`, `is in another answer: “${b.answer}”`); } if (i && a.at <= all[i - 1]!.at) bad(`${a.r}.proof`, 'comes before that of the label above it: the labels must be in the order of the talk'); });
      });
    });
  }
  /** The page of the notes: each line a sentence, and those with a gap the same as the questions. */
  function sheet(lines: string[], free: string[], labels: string[], numbers: unknown[], p: string) {
    if (!free.length) bad(p, 'needs at least one line without a gap'); for (const s of lines) if (!/[.!?]$/.test(s)) bad(p, `“${s}” is not a whole sentence`);
    const gaps = lines.filter(s => !free.includes(s)), wanted = labels.map((l, i) => l.replace('___', `[${String(numbers[i])}]`)); if (gaps.join('\n') !== wanted.join('\n')) bad(p, `must have the sentences of the questions, in their order, with the number in place of the gap: “${wanted.find((w, i) => w !== gaps[i]) ?? gaps[wanted.length]}”`);
  }
  function number(x: unknown, p: string) { if (!Number.isInteger(x)) bad(p, 'must be a number'); }

  const h = obj(e.heard, 'heard', ['minutes', 'parts', 'sets', 'lines']); if (h.minutes !== rule.whole) bad('heard.minutes', `must be ${rule.whole}`);
  list(h.parts, 'heard.parts', HEARD.length, HEARD.length, (x, p) => { const i = Number(/\d+/.exec(p)), o = obj(x, p, ['phase', 'minutes', ...(has(x, 'here') ? ['here'] : []), ...(has(x, 'name') ? ['name'] : [])]); if (o.here !== undefined && !(Number.isInteger(o.here) && Number(o.here) > 0 && Math.abs(Number(o.here) - Number(o.minutes)) <= 3)) bad(`${p}.here`, 'must be whole minutes, near those of the exam'); if (o.phase !== HEARD[i]) bad(`${p}.phase`, `must be “${HEARD[i]}”`); if (o.minutes !== rule.minutes[i]) bad(`${p}.minutes`, `must be ${rule.minutes[i]}`); if (o.name !== undefined) text(o.name, `${p}.name`); });
  const l = obj(h.lines, 'heard.lines', ['titles', 'rules', 'numbers', 'ends', 'beep']);
  for (const [name, n] of [['titles', 4], ['numbers', 7], ['ends', 4]] as const) list(l[name], `heard.lines.${name}`, n, n, line);
  list(l.rules, 'heard.lines.rules', 4, 4, (x, p) => list(x, p, 1, 3, line)); line(l.beep, 'heard.lines.beep');
  const used = new Map<string, string>();
  list(h.sets, 'heard.sets', 1, many, (x, p) => {
    const o = obj(x, p, ['id', ...HEARD]); exercise(o.id, `${p}.id`);
    for (const phase of HEARD) for (const y of SET[phase].items > 1 ? texts(o[phase], `${p}.${phase}`, SET[phase].items, SET[phase].items) : [text(o[phase], `${p}.${phase}`)]) { if (!known.get(phase)!.has(y)) bad(`${p}.${phase}`, `there is no “${y}”`); if (used.has(y)) bad(`${p}.${phase}`, `“${y}” is already in ${used.get(y)}`); used.set(y, String(o.id)); }
  });
  for (const [phase, ids] of known) for (const y of ids) if (!used.has(y)) bad(`${phase}.items`, `“${y}” is in no set`);
}

/* ---------- What a speech model has heard ---------- */
/** Figures and words count as the same. */
export const heardWords = (x: string) => plain(x.replace(/(?<=\d),(?=\d{3}\b)/g, '').replace(/\b\d{1,6}\b/g, n => numberInWords(Number(n))).replace(/-/g, ' '));
/** What a learner needs from a recording and the model did not hear: the words of an answer, in one of its forms, and the words that prove one. */
export function unheard(exam: Exam, recording: string, heard: string): string[] {
  const x = listensOf(exam).find(y => y.recording.id === recording), all = heardWords(heard), said = (w: string) => all.includes(heardWords(w.replace(article, ''))); if (!x) return [];
  return [...new Set([...heardItems(x).flatMap(i => ('accept' in i && !i.accept.some(said) ? [i.answer] : [])), ...proofsOf(x).flatMap(i => (said(i.proof) ? [] : [i.proof]))])];
}

/* ---------- What the form alone does not show ---------- */
const LITTLE = new Set('about after again also another because been before being could does doing dont each else every from have having here hers into isnt itself just like many more most much must only other over really same should some something still such than that thats their them then there these they theyre thing things this those through very want wants were what when where which while will with wont would your youre'.split(' '));
/** The words that carry the meaning, by their beginning: “booked” and “booking” are the same here. */
export const content = (x: string) => new Set(tokens(x).filter(w => w.length > 3 && !LITTLE.has(w)).map(w => w.slice(0, 5)));
export const ABSOLUTE = /\b(?:always|never|all|only|every|none|nobody|everybody|everyone|completely)\b/i, SPREAD = 0.4;
const share = (n: number, of: number) => `${n} of ${of}`;
/** Lengths, and what would let somebody answer without listening: see docs/CONTENT.md. `few`: a draft that has only some of the parts, and no sets yet. */
export function checkHeard(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void, few = false) {
  const { heard } = exam; if (!heard && !few || heard && inStretches(heard)) return;
  const SET = setFor(exam.id);
  const find = (id: string) => listensOf(exam, HEARD).find(x => x.id === id)!, letters: string[] = [], absolute = { right: 0, wrong: 0 }, narrator = heard ? [...heard.lines.titles, ...heard.lines.rules.flat(), ...heard.lines.numbers, ...heard.lines.ends] : [];
  for (const l of narrator) if (!/[.!?]$/.test(l.text)) bad(l.id, 'has no full stop at the end');
  if (heard) for (const [i, time] of [[2, 'thirty seconds'], [3, 'one minute']] as const) if (!heard.lines.rules[i]!.some(l => l.text.includes(time))) bad(`heard.lines.rules[${i}]`, `does not say how long there is to read: ${time}`);
  const texts = new Map<string, string>(); for (const l of [...narrator, ...listensOf(exam).flatMap(x => [...(x.context ? [x.context] : []), { id: x.recording.id, text: saidIn(x.recording) }])]) { const same = texts.get(l.text.toLowerCase()); if (same) bad(l.id, `says the same as ${same}`); texts.set(l.text.toLowerCase(), l.id); }

  for (const phase of HEARD) for (const x of exam[phase]?.items ?? []) {
    const said = saidIn(x.recording), there = content(said); amount(`${x.id}, in words`, wordCount(said), ...SET[phase].words);
    if (x.questions.type === 'gaps') { for (const i of x.questions.groups.flatMap(g => g.items)) amount(`${i.id}: times that “${i.answer}” is heard`, plain(said).split(plain(i.answer.replace(article, '')).trimStart()).length - 1, 1, 2); continue; }
    for (const i of x.questions.items) {
      const words = i.options.map(wordCount), right = LETTERS.indexOf(i.answer), shared = i.options.map(o => [...content(o)].filter(w => there.has(w)).length);
      if (phase === 'finish') i.options.forEach((o, k) => amount(`${i.id} ${LETTERS[k]}, in words`, wordCount(o), 4, 10));
      if (Math.max(...words) > Math.max(Math.min(...words) * 1.6, Math.min(...words) + 1)) bad(i.id, `one choice is much longer than another: ${words.join(', ')} words`);
      shared.forEach((n, k) => { if (k !== right && !n) bad(`${i.id} ${LETTERS[k]}`, 'has no word that is heard, so nobody who listened would think of it'); });
      if (!shared.some((n, k) => k !== right && n > shared[right]!)) bad(i.id, 'the right choice has as many heard words as any wrong one, so it can be picked by its words');
      i.options.forEach((o, k) => { if (ABSOLUTE.test(o)) absolute[k === right ? 'right' : 'wrong']++; });
    }
  }
  if (absolute.right + absolute.wrong >= 6 && (absolute.right * 4 < absolute.wrong || absolute.right > absolute.wrong)) bad('heard', `words such as “always” and “only” are in ${absolute.right} right and ${absolute.wrong} wrong choices, so they give something away`);

  if (!heard) return;
  for (const s of heard.sets) {
    const of: Record<HeardPhase, Listen[]> = { finish: s.finish.map(find), dialogues: s.dialogues.map(find), notes: [find(s.notes)], debate: [find(s.debate)] }, chosen = (p: HeardPhase): Choosing[] => of[p].flatMap(x => (x.questions.type === 'choose' ? x.questions.items : []));
    for (const p of HEARD) { const n = of[p].flatMap(x => heardItems(x).map(i => i.n)), first = SET[p].first; if (n.some((x, i) => x !== first + i)) bad(`${s.id} ${p}`, `must be numbered ${first} to ${first + n.length - 1}`); }
    const subjects = new Map<string, string>(); for (const x of HEARD.flatMap(p => of[p])) { const k = x.subject.toLowerCase(); if (subjects.has(k)) bad(s.id, `${subjects.get(k)} and ${x.id} are both about “${x.subject}”`); subjects.set(k, x.id); }
    const focus = (p: HeardPhase, most: number) => { const n = new Map<string, number>(); for (const i of chosen(p)) n.set(i.focus!, (n.get(i.focus!) ?? 0) + 1); for (const [k, v] of n) if (v > most) bad(`${s.id} ${p}`, `${v} questions ask for “${k}”, and ${most} is the most`); }; focus('finish', 1); focus('dialogues', 3);
    const all = HEARD.flatMap(chosen), row = all.map(i => i.answer).join(''); letters.push(...row);
    for (const l of LETTERS) { amount(`${s.id}: times that “${l}” is right`, all.filter(i => i.answer === l).length, 6, 9); for (const p of HEARD) { const own = chosen(p), n = own.filter(i => i.answer === l).length; if (n * 2 > own.length) bad(`${s.id} ${p}`, `“${l}” is right ${share(n, own.length)} times, more than half`); } }
    if (/(.)\1{3}/.test(row)) bad(s.id, `the same letter is right four times in a row: ${row}`);
    for (const [end, pick] of [['longest', (n: number[]) => Math.max(...n)], ['shortest', (n: number[]) => Math.min(...n)]] as const) { const n = all.filter(i => { const long = i.options.map(o => o.length), k = LETTERS.indexOf(i.answer); return long[k] === pick(long) && long.filter(x => x === long[k]).length === 1; }).length; if (n > all.length * SPREAD) bad(s.id, `the right choice is the ${end} in ${share(n, all.length)} questions, and ${Math.floor(all.length * SPREAD)} is the most`); }
  }
  if (heard.sets.length > 1) for (const l of LETTERS) { const n = letters.filter(x => x === l).length / letters.length; if (n < 0.3 || n > 0.37) bad('heard.sets', `“${l}” is right in ${Math.round(n * 100)}% of all questions, and it must be 30% to 37%`); }
}
