import { along } from '../src/app/lib/along.ts';
import { cutAt, gapsOf, heardScore, limitIn, proofsOf, typedAs, wordCount } from '../src/app/lib/paper.ts';
import { ONCE, blocksOf, isOnce, type Block, type Exam, type Limit, type OncePhase, type Speaker, type Stretch } from '../src/app/lib/types.ts';
import { LETTERS, content, holds, numberInWords, saidIn, type Tools } from './check-heard.ts';

type Obj = Record<string, unknown>;
/** Each part: who speaks, and the words of its talk. Every part has ten marks. */
const PART: Record<OncePhase, { speakers: 1 | 2; words: [least: number, most: number] }> = {
  enquiry: { speakers: 2, words: [420, 500] }, briefing: { speakers: 1, words: [650, 760] }, tutorial: { speakers: 2, words: [720, 840] }, lecture: { speakers: 1, words: [660, 780] },
};
const TEN = 10, MANY = 1000, WIDEST = 34, LINE = 60, MONTH = /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
export const article = /^(?:an?|the) (?=\S)/i, plain = (x: string) => ` ${x.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const row = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i), lettersOf = (n: number) => row(65, n).map(x => String.fromCharCode(x));
export const has = (x: unknown, name: string) => !!x && typeof x === 'object' && name in x;
/** “one minute”, “45 seconds”: how the narrator names a time. */
const inTime = (secs: number) => (secs % 60 ? [`${secs} seconds`, `${numberInWords(secs)} seconds`] : [`${numberInWords(secs / 60)} minute${secs > 60 ? 's' : ''}`]);

/** The words that are numbers, also with a hyphen, as in “twenty-five”. */
const NUMBER = new Set([...row(2, 18), ...row(2, 8).map(n => n * 10), 100, 1000].map(n => numberInWords(n).replace(/^one /, ''))), isNumber = (w: string) => /\d/.test(w) || w.toLowerCase().split('-').every(x => NUMBER.has(x) || x === 'one' && w.includes('-'));
/** Whether an answer is longer than its limit. Words with a hyphen are one word, and a number is one number, however long it is. Where no number is asked for, one in words is a word like the others. */
export function isOver(answer: string, { words, number }: Limit): boolean {
  let plainWords = 0, numbers = 0, was = false;
  const all = answer.replace(article, '').split(/\s+/); if (!number) return all.some(w => /\d/.test(w)) || all.length > words;
  all.forEach((w, i) => { const is = isNumber(w) || (was && w === 'and' && isNumber(all[i + 1] ?? '')) || (['one', 'a'].includes(w.toLowerCase()) && /^(?:hundred|thousand)$/i.test(all[i + 1] ?? '')); if (!is) plainWords++; else if (!was || /\d/.test(w)) numbers++; was = is; });
  return plainWords > words || numbers > 1;
}

/** Checks what counts as right for a gap: the answer from the text, and other ways to write it. `r`: where the gap is. */
export function typedFormat({ answer, accept, proof, limit }: { answer: string; accept: readonly string[]; proof: string; limit: Limit }, r: string, bad: Tools['bad']) {
  if (accept[0] !== answer) bad(`${r}.accept`, 'must begin with the answer'); if (answer && !holds(proof, answer)) bad(`${r}.proof`, 'does not hold the answer, word for word');
  for (const w of accept) if (isOver(w, limit)) bad(`${r}.accept`, `“${w}” is over the limit: ${limitIn(limit)}`);
  accept.forEach((w, j) => { if (accept.some((b, m) => m < j && typedAs(w, [b]) === 'right')) bad(`${r}.accept`, `“${w}” counts already, because capitals and a first article never matter`); });
  const figures = (w: string) => w.replace(/(?<=\d),(?=\d{3}\b)/g, '').match(/(?<![\d.:])\d{1,6}(?![\d.:]|\p{L})/gu) ?? [];
  if (!accept.some(w => MONTH.test(w))) { for (const w of accept) for (const n of figures(w)) if (!accept.some(b => holds(b.replace(/-/g, ' '), numberInWords(Number(n)).replace(/-/g, ' ')))) bad(`${r}.accept`, `“${w}” has a number, so it needs the words too: “${numberInWords(Number(n))}”`); }
  if (accept.some(w => w.split(/\s+/).some(v => !/\d/.test(v) && isNumber(v))) && !accept.some(w => /\d/.test(w))) bad(`${r}.accept`, 'has a number in words, but never in figures');
}

/** Sentences with gaps, as the page shows them: a line for each, with the number in its gap. */
const sentencesOf = (items: unknown): string => (Array.isArray(items) ? items : []).map((i: Obj | null) => String(i?.sentence).replace('___', `[${String(i?.n)}]`)).join('\n');
/** Checks who speaks in a recording, and what. Gives the turns, and the speakers as they stand there. */
export function recordingFormat(x: unknown, p: string, speakers: readonly [least: number, most: number], { bad, obj, text, list, sound }: Tools): { said: string[]; people: Speaker[] } {
  const r = obj(x, p, ['id', 'speakers', 'turns']); sound(r.id, `${p}.id`);
  const people = list(r.speakers, `${p}.speakers`, ...speakers, (y, q) => { const s = obj(y, q, ['sex', 'as']); if (s.sex !== 'f' && s.sex !== 'm') bad(`${q}.sex`, 'must be “f” or “m”'); text(s.as, `${q}.as`); return s as unknown as Speaker; });
  if (people.length > 1 && new Set(people.map(s => s.sex)).size < 2) bad(`${p}.speakers`, 'must be a woman and a man: two voices of the same kind are too hard to tell apart');
  let was = -1; const said = list(r.turns, `${p}.turns`, 1, 100, (y, q) => {
    const t = obj(y, q, ['by', 'text']), words = text(t.text, `${q}.text`); if (!(Number.isInteger(t.by) && Number(t.by) >= 0 && Number(t.by) < people.length)) bad(`${q}.by`, 'is not one of the speakers'); else if (people.length > 1 && t.by === was) bad(`${q}.by`, 'has the same speaker as the turn before'); was = Number(t.by);
    if (words && !/[.!?…–—-]$/.test(words)) bad(`${q}.text`, 'has no full stop, question mark or dash at the end'); if (/\d{5}|www\.|@|\.com\b/i.test(words)) bad(`${q}.text`, 'has a long number or an address, which a computer voice reads badly'); return words;
  });
  return { said, people };
}
/** A list of words to complete sentences with: how many there are, how many are used, and how many of the others must be heard at least. */
export interface WordBox { words: number; used: number; heard: number }
/** Whether a word is heard, also in another form: “bells” where somebody says “bell”. */
export const heardAs = (said: string, word: string): boolean => { const stem = (w: string) => w.replace(/(?:ies|y)$/, 'i').replace(/(?:es|e|(?<!s)s)$/, ''); return plain(said).trim().split(' ').some(w => stem(w) === stem(word.toLowerCase())); };
/** Checks the questions about a recording. `said`: its turns. `kinds`: which kinds there may be. `sentences`: the gaps may stand in whole sentences, and then there is no `text`. `box`: a `match` is a list of words for the gaps in sentences. Gives their numbers, and the kinds that there are. */
export function blocksFormat(x: unknown, p: string, said: readonly string[], kinds: readonly Block['type'][], { bad, obj, text, texts, list, exercise }: Tools, sentences = false, box?: WordBox): { numbers: unknown[]; kinds: string[] } {
  const whole = said.join(' ');
  const proven = (y: unknown, q: string) => { const proof = text(y, q); if (proof && !said.some(t => t.includes(proof))) bad(q, 'is not in one turn of the recording, word for word'); return whole.indexOf(proof); };
  const numbers: unknown[] = [], places: { q: string; at: number }[] = [];
  const start = (y: unknown, q: string, fields: string[]) => { const o = obj(y, q, ['id', 'n', 'why', 'proof', ...fields]); exercise(o.id, `${q}.id`); numbers.push(o.n); text(o.why, `${q}.why`); places.push({ q: `${q}.proof`, at: proven(o.proof, `${q}.proof`) }); return o; };
  const lettered = (y: unknown, q: string, least: number, most: number, fields: string[], more: (o: Obj, r: string) => void) => { const all = list(y, q, least, most, (z, r) => { const o = obj(z, r, ['letter', 'text', ...fields]); text(o.text, `${r}.text`); more(o, r); return o; }), names = all.map(o => o.letter); if (names.join('') !== lettersOf(names.length).join('')) bad(q, 'must have the letters from A on, in their order'); return all; };
  const mine = list(x, p, 1, 3, (y, q) => {
    const { type } = (y ?? {}) as Obj; if (!kinds.includes(type as Block['type'])) bad(`${q}.type`, `must be ${kinds.map(t => `“${t}”`).join(', ').replace(/, (?=[^,]+$)/, ' or ')}`); else ({ gaps, choose, truths, match })[type as Block['type']](y, q); return String(type);
  });
  const first = Number(numbers[0]); if (numbers.join() !== row(first, numbers.length).join()) bad(p, `must be numbered in one row, and they are ${numbers.join(', ')}`);
  places.forEach((x, i) => { if (i && x.at >= 0 && x.at <= places[i - 1]!.at) bad(x.q, 'comes before that of the question above it: the questions must be in the order of the recording'); });
  return { numbers, kinds: mine };

  function gaps(y: unknown, q: string) {
    const o = obj(y, q, ['type', 'limit', 'groups']), l = obj(o.limit, `${q}.limit`, ['words', ...(has(o.limit, 'number') ? ['number'] : [])]), limit = l as unknown as Limit; if (![1, 2, 3].includes(Number(l.words))) bad(`${q}.limit.words`, 'must be 1, 2 or 3'); if (l.number !== undefined && typeof l.number !== 'boolean') bad(`${q}.limit.number`, 'must be true or false');
    list(o.groups, `${q}.groups`, 1, 10, (z, g) => {
      const free = sentences && !has(z, 'text'), c = obj(z, g, [...(has(z, 'heading') ? ['heading'] : []), ...(free ? [] : ['text']), 'items']), shown = free ? sentencesOf(c.items) : text(c.text, `${g}.text`); if (c.heading !== undefined) text(c.heading, `${g}.heading`);
      if (!free) for (const s of shown.split('\n')) if (s.length > LINE) bad(`${g}.text`, `“${s}” has ${s.length} letters, and ${LINE} is the most`);
      const inLine = cutAt(shown).filter(s => typeof s === 'number'), items = list(c.items, `${g}.items`, 1, TEN, (i, r) => {
        const a = start(i, r, ['sentence', 'answer', 'accept', 'decoys']), sentence = text(a.sentence, `${r}.sentence`), answer = text(a.answer, `${r}.answer`), accept = texts(a.accept, `${r}.accept`, 1, 20);
        if (sentence.split('___').length !== 2) bad(`${r}.sentence`, 'must have one gap, written ___'); else if (!shown.split('\n').some(s => s.split(`[${String(a.n)}]`)[1] === sentence.split('___')[1])) bad(`${r}.sentence`, `does not end like the line of the text with [${String(a.n)}]`); // it may begin with more, where the line alone does not say enough
        typedFormat({ answer, accept, proof: String(a.proof), limit }, r, bad);
        for (const d of texts(a.decoys, `${r}.decoys`, 1, 6)) { if (!holds(whole, d)) bad(`${r}.decoys`, `“${d}” is not in the recording`); if (['right', 'almost'].includes(typedAs(d, accept))) bad(`${r}.decoys`, `“${d}” is right, or almost`); }
        return a.n;
      }); if (inLine.join() !== items.join()) bad(`${g}.text`, `has the gaps ${inLine.join(', ') || 'none'}, and the questions are ${items.join(', ')}`);
    });
  }
  function choose(y: unknown, q: string) {
    list(obj(y, q, ['type', 'items']).items, `${q}.items`, 1, TEN, (z, r) => {
      const o = start(z, r, ['ask', 'options', 'answer', 'not', 'focus']), ask = text(o.ask, `${r}.ask`); if (ask && !/[?…]$/.test(ask)) bad(`${r}.ask`, 'must end with a question mark, or with … where the choices go on');
      texts(o.options, `${r}.options`, 3, 3); text(o.focus, `${r}.focus`); if (!LETTERS.includes(String(o.answer))) bad(`${r}.answer`, 'must be a, b or c'); for (const [l, w] of Object.entries(obj(o.not, `${r}.not`, LETTERS.filter(l => l !== o.answer)))) text(w, `${r}.not.${l}`);
    });
  }
  function truths(y: unknown, q: string) {
    const o = obj(y, q, ['type', 'id', 'ask', 'numbers', 'options']); exercise(o.id, `${q}.id`); text(o.ask, `${q}.ask`); const wanted = list(o.numbers, `${q}.numbers`, 2, 3, n => n), right: number[] = []; numbers.push(...wanted);
    const all = lettered(o.options, `${q}.options`, wanted.length === 2 ? 5 : 6, wanted.length === 2 ? 5 : 8, ['correct', 'why', 'proof'], (c, r) => { text(c.why, `${r}.why`); const at = proven(c.proof, `${r}.proof`); if (typeof c.correct !== 'boolean') bad(`${r}.correct`, 'must be true or false'); if (c.correct === true) right.push(at); });
    if (all.length && right.length !== wanted.length) bad(`${q}.options`, `has ${right.length} right, and ${wanted.length} numbers`); if (right.length) places.push({ q: `${q}.options`, at: Math.min(...right) });
  }
  function boxed(y: unknown, q: string, { words, used, heard }: WordBox) {
    const o = obj(y, q, ['type', 'ask', 'options', 'items', 'once', 'unused']); text(o.ask, `${q}.ask`); if (o.once !== true) bad(`${q}.once`, 'must be true: each word completes one sentence at most');
    const all = lettered(o.options, `${q}.options`, words, words, [], (c, r) => { const t = String(c.text); if (/\s/.test(t)) bad(`${r}.text`, `“${t}” is more than one word`); }).map(c => ({ letter: String(c.letter), text: String(c.text) }));
    if (all.some((c, i) => i && c.text.toLowerCase() <= all[i - 1]!.text.toLowerCase())) bad(`${q}.options`, 'must have its words in the order of the alphabet, which gives nothing away');
    const right = list(o.items, `${q}.items`, used, used, (z, r) => {
      const c = start(z, r, ['text', 'answer']), t = text(c.text, `${r}.text`), mine = all.find(l => l.letter === c.answer); if (t.split('___').length !== 2) bad(`${r}.text`, 'must have one gap, written ___'); for (const l of all) if (heardAs(t, l.text)) bad(`${r}.text`, `has “${l.text}”, which is among the words to choose from`);
      if (!mine) bad(`${r}.answer`, 'is not one of the letters'); else if (!heardAs(whole, mine.text)) bad(`${r}.answer`, `“${mine.text}” is not heard`); return String(c.answer);
    }), left = all.filter(l => !right.includes(l.letter)), named = left.filter(l => heardAs(whole, l.text));
    if (new Set(right).size < right.length) bad(`${q}.items`, 'has a letter twice, although each is used once'); if (named.length < heard) bad(`${q}.options`, `has ${named.length} wrong words that are heard, and needs at least ${heard}`);
    const idle = list(o.unused, `${q}.unused`, words - used, words - used, (z, r) => { const c = obj(z, r, ['letter', 'why']); text(c.why, `${r}.why`); return String(c.letter); }); if (idle.sort().join('') !== left.map(l => l.letter).join('')) bad(`${q}.unused`, `must name ${left.map(l => l.letter).join(', ')}, and it names ${idle.join(', ') || 'none'}`);
    if (right.join('') === [...right].sort().join('')) bad(`${q}.items`, `the answers are in the order of the letters: ${right.join('')}`);
  }
  function match(y: unknown, q: string) {
    if (box) return boxed(y, q, box);
    const o = obj(y, q, ['type', 'ask', 'options', 'items', ...['once', 'unused', 'flow', 'plan'].filter(f => has(y, f))]), drawn = o.plan !== undefined, most = drawn ? LINE : WIDEST; text(o.ask, `${q}.ask`); for (const f of ['once', 'flow']) if (o[f] !== undefined && o[f] !== true) bad(`${q}.${f}`, 'must be true, or not be there');
    const all = lettered(o.options, `${q}.options`, 4, 8, [], (c, r) => { const t = String(c.text); if (t.length > most) bad(`${r}.text`, `has ${t.length} letters, and ${most} is the most`); if (typeof c.text === 'string' && holds(whole, t)) bad(`${r}.text`, `“${t}” is said word for word, so it can be picked without understanding`); }).map(c => String(c.letter));
    const right = list(o.items, `${q}.items`, 2, TEN, (z, r) => {
      const c = start(z, r, ['text', 'answer']), t = text(c.text, `${r}.text`), gapsIn = t.split('___').length - 1; if (gapsIn !== (o.flow ? 1 : 0)) bad(`${r}.text`, o.flow ? 'must have one ___ for the letter' : 'must have no gap, because it is no step of a flow chart');
      if (t && !o.flow && !holds(whole, t.replace(article, ''))) bad(`${r}.text`, `“${t}” is not said in the recording`); if (!all.includes(String(c.answer))) bad(`${r}.answer`, 'is not one of the letters'); return String(c.answer);
    }), left = all.filter(l => !right.includes(l));
    if (drawn) { if (o.flow) bad(`${q}.plan`, 'cannot be with “flow”'); plan(o.plan, `${q}.plan`, all, (o.items as Obj[] ?? []).map(i => String(i?.text))); }
    if (o.once === true) { if (new Set(right).size < right.length) bad(`${q}.items`, 'has a letter twice, although each is used once'); if (!left.length) bad(`${q}.options`, 'needs at least one letter that is left over'); }
    if (o.once === true || o.unused !== undefined) { const idle = list(o.unused, `${q}.unused`, 0, 8, (z, r) => { const c = obj(z, r, ['letter', 'why']); text(c.why, `${r}.why`); return String(c.letter); }); if (o.unused === undefined) bad(q, '“unused” is missing'); else if (idle.sort().join('') !== left.join('')) bad(`${q}.unused`, `must name ${left.join(', ') || 'no letter'}, and it names ${idle.join(', ') || 'none'}`); }
    if (right.length > 2 && right.join('') === [...right].sort().join('')) bad(`${q}.items`, `the answers are in the order of the letters: ${right.join('')}`);
  }

  /** A map: everything lies inside it, each letter has a place that a finger can tell from the next one, and it names no place that is asked for. */
  function plan(y: unknown, q: string, letters: string[], asked: string[]) {
    const o = obj(y, q, ['title', 'h', 'areas', 'ways', 'spots', ...['north', 'start'].filter(f => has(y, f))]), h = Number(o.h), names: { name: string; p: string; from: readonly [number, number]; to: readonly [number, number] }[] = []; text(o.title, `${q}.title`); if (!(typeof o.h === 'number' && h >= 40 && h <= 80)) bad(`${q}.h`, 'must be 40 to 80'); if (o.north !== undefined && o.north !== true) bad(`${q}.north`, 'must be true, or not be there');
    const inside = (x: unknown, z: unknown, p: string, edge = 0) => { if (![x, z].every(n => typeof n === 'number' && Number.isFinite(n)) || Number(x) < edge || Number(x) > 100 - edge || Number(z) < edge || Number(z) > h - edge) bad(p, 'is not inside the map'); };
    /** `room`: how wide the name may be. A letter is about 2.3 wide. `x`, `z`: its middle, and `turn`: how it is turned. */
    const name = (said: unknown, p: string, room: number, x: number, z: number, turn = 0) => { if (said === undefined) return; const t = text(said, p), half = t.length * 1.15, a = turn * Math.PI / 180, dx = half * Math.cos(a), dz = half * Math.sin(a); names.push({ name: t, p, from: [x - dx, z - dz], to: [x + dx, z + dz] }); if (t.length * 2.3 > room) bad(p, `“${t}” is too long for its place`); };
    list(o.areas, `${q}.areas`, 0, 20, (z, p) => { const a = obj(z, p, ['kind', 'at', ...(has(z, 'name') ? ['name'] : [])]), [x = NaN, t = NaN, w = NaN, d = NaN, ...more] = Array.isArray(a.at) ? a.at as number[] : []; if (!['building', 'green', 'water'].includes(String(a.kind))) bad(`${p}.kind`, 'must be “building”, “green” or “water”'); inside(x, t, `${p}.at`); inside(x + w, t + d, `${p}.at`); if (more.length || !(w > 0 && d > 0)) bad(`${p}.at`, 'must be x, y, width and height'); name(a.name, `${p}.name`, w, x + w / 2, t + d / 2); });
    list(o.ways, `${q}.ways`, 1, 20, (z, p) => { const a = obj(z, p, ['kind', 'points', ...(has(z, 'name') ? ['name'] : [])]); if (!['road', 'path'].includes(String(a.kind))) bad(`${p}.kind`, 'must be “road” or “path”'); const at = list(a.points, `${p}.points`, 2, 12, (b, r) => { const [x, t] = Array.isArray(b) && b.length === 2 ? b as number[] : []; inside(x, t, r); return [Number(x), Number(t)] as [number, number]; }); name(a.name, `${p}.name`, Math.max(0, ...at.slice(1).map(([x, t], i) => Math.hypot(x - at[i]![0], t - at[i]![1]))), ...(m => [m.x, m.y, m.turn] as const)(along(at))); });
    const spots = list(o.spots, `${q}.spots`, 1, 8, (z, p) => { const a = obj(z, p, ['letter', 'x', 'y']); inside(a.x, a.y, p, 4.5); return { letter: String(a.letter), x: Number(a.x), y: Number(a.y), p }; });
    if (spots.map(s => s.letter).sort().join('') !== letters.join('')) bad(`${q}.spots`, `must have the letters ${letters.join(', ')}, each once`); spots.forEach((s, i) => { const near = spots.slice(0, i).find(b => Math.hypot(b.x - s.x, b.y - s.y) < 9); if (near) bad(s.p, `is too near ${near.letter}`); });
    if (o.start !== undefined) { const a = obj(o.start, `${q}.start`, ['x', 'y', 'name']); inside(a.x, a.y, `${q}.start`, 2); name(a.name, `${q}.start.name`, Math.abs(Number(a.x) - (Number(a.x) > 60 ? 0 : 100)) - 3, Number(a.x) + (Number(a.x) > 60 ? -1 : 1) * (3 + String(a.name).length * 1.15), Number(a.y)); }
    /** How far a letter is from the line that a name stands on. */
    const away = (s: { x: number; y: number }, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]) => { const k = Math.min(1, Math.max(0, ((s.x - ax) * (bx - ax) + (s.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))); return Math.hypot(s.x - ax - k * (bx - ax), s.y - ay - k * (by - ay)); };
    for (const n of names) for (const s of spots) if (away(s, n.from, n.to) < 5.5) bad(n.p, `“${n.name}” is behind the letter ${s.letter}`);
    for (const n of names) if (asked.some(a => holds(n.name, a.replace(article, '')))) bad(n.p, `“${n.name}” is a place that is asked for, so the map gives the answer away`);
  }
}

/** Checks the form of a listening where everything is heard once: docs/CONTENT.md. `rule`: the minutes of the parts, and of all of it. */
export function onceFormat(e: Obj, tools: Tools, rule: { minutes: readonly number[]; whole: number }) {
  const { bad, obj, text, line, texts, list, exercise } = tools, known = new Map<OncePhase, Map<string, { first: number; marks: number; led: boolean; who: string; subject: string }>>(), kinds = new Map<string, Set<string>>(), subjects = new Map<string, string>(), mapped = new Set<string>();
  for (const phase of ONCE) {
    const { speakers } = PART[phase], own = new Map(); known.set(phase, own);
    list(obj(e[phase], phase, ['items']).items, `${phase}.items`, 1, MANY, (x, p) => {
      const led = has(x, 'context') || has(x, 'go') || phase !== 'lecture', k = obj(x, p, ['id', 'title', 'subject', ...(led ? ['context', 'go'] : []), ...(has(x, 'look') ? ['look'] : []), 'recording', 'questions']);
      exercise(k.id, `${p}.id`); const title = text(k.title, `${p}.title`), subject = text(k.subject, `${p}.subject`); line(k.context, `${p}.context`); line(k.go, `${p}.go`);
      if (/[.]$/.test(title)) bad(`${p}.title`, 'must have no full stop'); if (k.look !== undefined && !(Number.isInteger(k.look) && Number(k.look) > 0)) bad(`${p}.look`, 'must be seconds');
      const { said, people } = recordingFormat(k.recording, `${p}.recording`, [speakers, speakers], tools), { numbers, kinds: mine } = blocksFormat(k.questions, `${p}.questions`, said, ['gaps', 'choose', 'truths', 'match'], tools), first = Number(numbers[0]);
      own.set(String(k.id), { first, marks: numbers.length, led, who: JSON.stringify(people), subject }); kinds.set(String(k.id), new Set(mine)); if (Array.isArray(k.questions) && k.questions.some(y => has(y, 'plan'))) mapped.add(String(k.id));
    });
  }

  const h = obj(e.heard, 'heard', ['plays', 'minutes', 'parts', 'sets', 'pauses', 'lines']); if (h.plays !== 1) bad('heard.plays', 'must be 1'); if (h.minutes !== rule.whole) bad('heard.minutes', `must be ${rule.whole}`);
  list(h.parts, 'heard.parts', ONCE.length, ONCE.length, (x, p) => { const i = Number(/\d+/.exec(p)), o = obj(x, p, ['phase', 'minutes', ...['here', 'name'].filter(f => has(x, f))]); if (o.phase !== ONCE[i]) bad(`${p}.phase`, `must be “${ONCE[i]}”`); if (o.minutes !== rule.minutes[i]) bad(`${p}.minutes`, `must be ${rule.minutes[i]}`); if (o.here !== undefined && !(Number.isInteger(o.here) && Number(o.here) > 0 && Math.abs(Number(o.here) - Number(o.minutes)) <= 3)) bad(`${p}.here`, 'must be whole minutes, near those of the exam'); if (o.name !== undefined) text(o.name, `${p}.name`); });
  const secs = (x: unknown, p: string) => { if (!(Number.isInteger(x) && Number(x) > 0 && Number(x) <= 120)) bad(p, 'must be seconds, 120 at most'); return Number(x); };
  const pauses = obj(h.pauses, 'heard.pauses', ['start', 'each', 'least', 'whole', 'gap', 'rest', 'check', 'final']); for (const f of ['start', 'each', 'least', 'whole', 'gap', 'rest']) if (has(pauses, f)) secs(pauses[f], `heard.pauses.${f}`);
  const checks = list(pauses.check, 'heard.pauses.check', 4, 4, secs), final = list(pauses.final, 'heard.pauses.final', 2, 2, secs), says = (said: string, time: number, p: string) => { if (said && time > 0 && !inTime(time).some(t => said.includes(t))) bad(p, `does not say the time: ${inTime(time)[0]}`); };
  const l = obj(h.lines, 'heard.lines', ['opening', 'ends', 'final', 'minute', 'over']); list(l.opening, 'heard.lines.opening', 1, 3, line);
  list(l.ends, 'heard.lines.ends', 4, 4, line).forEach((said, i) => { says(said, checks[i] ?? 0, `heard.lines.ends[${i}]`); }); says(line(l.final, 'heard.lines.final'), final.reduce((a, b) => a + b, 0), 'heard.lines.final'); says(line(l.minute, 'heard.lines.minute'), final[1] ?? 0, 'heard.lines.minute'); line(l.over, 'heard.lines.over');
  const used = new Map<string, string>();
  list(h.sets, 'heard.sets', 1, MANY, (x, p) => {
    const o = obj(x, p, ['id', ...ONCE]), here = new Set<string>(); exercise(o.id, `${p}.id`);
    ONCE.forEach((phase, k) => {
      const all = texts(o[phase], `${p}.${phase}`, phase === 'lecture' ? 2 : 1, 2), own = all.flatMap(y => { const it = known.get(phase)!.get(y); if (!it) bad(`${p}.${phase}`, `there is no “${y}”`); if (used.has(y)) bad(`${p}.${phase}`, `“${y}” is already in ${used.get(y)}`); used.set(y, String(o.id)); for (const t of kinds.get(y) ?? []) here.add(t); return it ? [{ ...it, id: y }] : []; });
      let next = TEN * k + 1; for (const y of own) { if (y.first !== next) bad(y.id, `must begin with question ${next}`); next += y.marks; } if (own.length && next !== TEN * (k + 1) + 1) bad(`${p}.${phase}`, `must be numbered ${TEN * k + 1} to ${TEN * (k + 1)}`);
      own.forEach((y, i) => { if (phase === 'lecture' && y.led !== !i) bad(y.id, i ? 'must have no “context” and no “go”: it follows without the narrator' : 'must have a “context” and a “go”'); if (i && y.who !== own[0]!.who) bad(y.id, `must have the same speakers as ${own[0]!.id}`); if (i && y.subject !== own[0]!.subject) bad(y.id, `must have the subject of ${own[0]!.id}`); });
      const about = own[0]?.subject.toLowerCase(); if (about) { if (subjects.has(about)) bad(own[0]!.id, `is about “${about}”, like ${subjects.get(about)}`); subjects.set(about, own[0]!.id); }
    });
    const maps = ONCE.flatMap(phase => (Array.isArray(o[phase]) ? o[phase] as unknown[] : []).filter(y => mapped.has(String(y)))); if (maps.length > 1) bad(p, `has ${maps.length} maps, and one is the most`);
    if (here.size < 3) bad(p, `has ${here.size} kinds of questions, but needs at least 3`); if (!here.has('match')) bad(p, 'has no “match”');
  });
  for (const [phase, all] of known) for (const y of all.keys()) if (!used.has(y)) bad(`${phase}.items`, `“${y}” is in no set`);
}

/* ---------- What the form alone does not show ---------- */
/** All that stands on the page about some questions. A gap is left out. */
export const shownIn = (q: Block): string[] => (q.type === 'gaps' ? q.groups.flatMap(g => [g.heading ?? '', ...(g.text ?? sentencesOf(g.items)).replace(/\[\d+\]/g, '|').split('\n')]) : q.type === 'choose' ? q.items.flatMap(i => [i.ask ?? '', ...i.options]) : [q.ask ?? '', ...q.options.map(o => o.text ?? ''), ...(q.type === 'match' ? q.items.map(i => i.text) : [])]);
/** What would let somebody answer the questions of a recording without listening. `page`: all that stands on the page of its part, and `answers`: all that is typed there. */
export function openly(x: Stretch, page: readonly string[], answers: ReturnType<typeof gapsOf>, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  const said = saidIn(x.recording), there = content(said);
  for (const q of blocksOf(x)) {
    if (q.type === 'gaps') for (const g of gapsOf(q)) {
      const core = g.answer.replace(article, ''); amount(`${g.id}: times that “${g.answer}” is heard`, plain(said).split(plain(core).trimStart()).length - 1, 1, 2);
      for (const y of [x.title, ...page]) if (holds(y, core)) bad(g.id, `“${core}” stands on the page: “${y}”`); for (const y of answers) if (y !== g && holds(y.answer, core)) bad(g.id, `is in another answer: “${y.answer}”`);
    }
    if (q.type === 'choose') for (const c of q.items) {
      const words = c.options.map(wordCount), right = LETTERS.indexOf(c.answer), shared = c.options.map(o => [...content(o)].filter(w => there.has(w)).length);
      if (Math.max(...words) > Math.max(Math.min(...words) * 1.6, Math.min(...words) + 1)) bad(c.id, `one choice is much longer than another: ${words.join(', ')} words`);
      shared.forEach((n, j) => { if (j !== right && !n) bad(`${c.id} ${LETTERS[j]}`, 'has no word that is heard, so nobody who listened would think of it'); });
      if (!shared.some((n, j) => j !== right && n > shared[right]!)) bad(c.id, 'the right choice has as many heard words as any wrong one, so it can be picked by its words');
    }
  }
}
/** Lengths, and what would let somebody answer without listening: see docs/CONTENT.md. */
export function checkOnce(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  const { heard } = exam; if (!heard || !isOnce(heard)) return;
  const { lines: l } = heard, stretches = ONCE.flatMap(p => exam[p]!.items), narrator = [...l.opening, ...l.ends, l.final, l.minute, l.over, ...stretches.flatMap(x => (x.context ? [x.context] : []))], texts = new Map<string, string>();
  for (const x of [...narrator, ...stretches.flatMap(y => (y.go ? [y.go] : []))]) if (!/[.!?]$/.test(x.text)) bad(x.id, 'has no full stop at the end');
  for (const x of [...narrator, ...stretches.map(y => ({ id: y.recording.id, text: saidIn(y.recording) }))]) { const same = texts.get(x.text.toLowerCase()); if (same) bad(x.id, `says the same as ${same}`); texts.set(x.text.toLowerCase(), x.id); }
  for (const s of heard.sets) {
    ONCE.forEach((phase, k) => {
      const own = s[phase].map(id => exam[phase]!.items.find(x => x.id === id)!), page = own.flatMap(x => blocksOf(x).flatMap(shownIn)), answers = own.flatMap(x => blocksOf(x).flatMap(q => (q.type === 'gaps' ? gapsOf(q) : [])));
      amount(`${s.id} ${phase}, in words`, own.reduce((n, x) => n + wordCount(saidIn(x.recording)), 0), ...PART[phase].words);
      let next = TEN * k + 1;
      own.forEach((x, i) => {
        const marks = heardScore(x, {})[1], first = next, last = own[i + 1] && !own[i + 1]!.context ? TEN * (k + 1) : next + marks - 1; next += marks;
        if (x.context) { for (const y of [x.context, x.go!]) if (!y.text.includes(first === last ? `question ${first}` : `questions ${first} to ${last}`)) bad(y.id, `must name questions ${first} to ${last}`); if (!i && !x.context.text.startsWith(`Part ${k + 1}. `)) bad(x.context.id, `must begin with “Part ${k + 1}.”`); if (/\b(?:seconds?|minutes?)\b/i.test(x.context.text)) bad(x.context.id, 'must not say how long the time to look is'); }
        openly(x, page, answers, bad, amount);
        if (!proofsOf(x).length) bad(x.id, 'has no question');
      });
    });
    const right = ONCE.flatMap(p => s[p].flatMap(id => blocksOf(exam[p]!.items.find(x => x.id === id)!).flatMap(q => (q.type === 'choose' ? q.items.map(i => i.answer) : [])))); if (right.length > 3) for (const y of LETTERS) if (right.filter(x => x === y).length * 2 > right.length) bad(s.id, `“${y}” is right in more than half of the questions with three choices: ${right.join('')}`);
  }
}
