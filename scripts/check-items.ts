import { KINDS } from '../src/app/items/kinds.ts';
import { PLAYED, isPlayed, markOf, pairsOf, type Played } from '../src/app/items/mark.ts';
import { MOST } from '../src/app/items/run.ts';
import type { Item } from '../src/app/items/types.ts';
import { cutAt } from '../src/app/lib/paper.ts';

/** Checks an exam of many short items. How many gaps and options an item has is our choice: Pearson does not say it. */
export const BANKED: readonly string[] = ['pte-academic'];
/** The fields of the file that are always the same. */
const FIXED = { id: 'pte-academic', name: 'PTE Academic UKVI', level: 'B2', source: 'https://www.pearsonpte.com/pte-academic-ukvi/', greeting: [], closing: [], mock: { minutes: 0, start: [], end: [], parts: [] } };
/** From so many on, the whole bank is looked at too: whether the place, the length or the first word of an answer gives it away. */
const ENOUGH = 8, SHARE = 0.15;
type Obj = Record<string, unknown>;
type Bad = (what: string) => void;
const wordsIn = (s: string): number => s.replace(/\[\d+\]/g, 'x').split(/\s+/).filter(Boolean).length, isText = (x: unknown): x is string => typeof x === 'string';

/** Whether the item has the fields of its kind, each of the right type. Nothing else can be checked before that. */
function shaped(x: unknown, bad: Bad): x is Played {
  let ok = true; const no = (what: string) => { ok = false; bad(what); };
  const obj = (o: unknown, at: string, must: string[], may: string[] = []): Obj => {
    if (typeof o !== 'object' || !o || Array.isArray(o)) { no(`${at}must be an object`); return {}; }
    for (const f of must) if (!Object.hasOwn(o, f)) no(`${at}“${f}” is missing`);
    for (const f of Object.keys(o)) if (!must.includes(f) && !may.includes(f)) no(`${at}unknown field “${f}”`);
    return o as Obj;
  };
  const text = (s: unknown, at: string) => { if (!isText(s) || !s.trim()) return no(`${at} must be text`); for (const l of s.split('\n\n')) if (l !== l.trim() || /[\u0000-\u001f\u007f<>"]| {2}/.test(l)) no(`${at} has stray spaces, line breaks or symbols`); };
  const list = (l: unknown, at: string, each: (y: unknown, at: string) => void) => { if (!Array.isArray(l)) return no(`${at} must be a list`); l.forEach((y, i) => each(y, `${at}[${i}]`)); };
  const kind = (x as Obj | null)?.kind, base = ['kind', 'id', 'title', 'level'];
  if (!(PLAYED as readonly unknown[]).includes(kind)) { no(`the kind “${String(kind)}” cannot be used yet`); return false; }
  const o = obj(x, '', [...base, ...(kind === 'order' ? ['parts', 'links', 'start'] : kind === 'gap-list' ? ['text', 'gaps'] : kind === 'gap-bank' ? ['text', 'gaps', 'spares'] : ['text', 'ask', 'options'])]);
  text(o.id, 'id'); text(o.title, 'title'); if (kind !== 'order') text(o.text, 'text');
  if (kind === 'order') { list(o.parts, 'parts', text); list(o.links, 'links', text); list(o.start, 'start', (n, at) => { if (!Number.isInteger(n)) no(`${at} must be a whole number`); }); }
  else if (kind === 'gap-list') list(o.gaps, 'gaps', (g, at) => { const y = obj(g, `${at}: `, ['options', 'answer', 'why', 'not']); list(y.options, `${at}.options`, text); text(y.answer, `${at}.answer`); text(y.why, `${at}.why`); for (const [k, v] of Object.entries(obj(y.not, `${at}.not: `, Array.isArray(y.options) ? y.options.filter(w => w !== y.answer).map(String) : []))) text(v, `${at}.not.${k}`); });
  else if (kind === 'gap-bank') { list(o.gaps, 'gaps', (g, at) => { const y = obj(g, `${at}: `, ['answer', 'why']); text(y.answer, `${at}.answer`); text(y.why, `${at}.why`); }); list(o.spares, 'spares', (g, at) => { const y = obj(g, `${at}: `, ['word', 'why']); text(y.word, `${at}.word`); text(y.why, `${at}.why`); }); }
  else { text(o.ask, 'ask'); list(o.options, 'options', (g, at) => { const y = obj(g, `${at}: `, ['text', 'why'], ['correct', 'proof']); text(y.text, `${at}.text`); text(y.why, `${at}.why`); if ('correct' in y && y.correct !== true) no(`${at}.correct can only be true. Leave it out for a wrong one`); if ('proof' in y) text(y.proof, `${at}.proof`); }); }
  return ok;
}

/** One item, by the rules of its kind. */
function one(i: Played, bad: Bad): void {
  const within = (what: string, n: number, least: number, most: number) => { if (n < least || n > most) bad(`${what}: ${n}, but it must be ${least === most ? least : `${least} to ${most}`}`); };
  const why = (w: string, at: string) => within(`letters in ${at}`, w.length, 15, 160), different = (all: readonly string[], what: string) => { if (new Set(all.map(w => w.toLowerCase())).size < all.length) bad(`two ${what} are the same`); };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.id)) bad('the id needs lower-case letters, digits and single hyphens'); within('letters in the id', i.id.length, 2, 16); within('letters in the title', i.title.length, 2, 40); if (!['B1', 'B2'].includes(i.level)) bad('the level must be B1 or B2');
  if (i.kind === 'gap-list' || i.kind === 'gap-bank') {
    const answers = i.gaps.map(g => g.answer), found = cutAt(i.text).filter(x => typeof x === 'number'), title = i.title.toLowerCase().split(/[^\p{L}']+/u);
    within('words in the text', wordsIn(i.text), ...(i.kind === 'gap-list' ? [50, 200] : [40, 80]) as [number, number]); within('gaps', i.gaps.length, 3, i.kind === 'gap-list' ? 6 : 5);
    if (found.join() !== i.gaps.map((_, k) => k + 1).join()) bad(`the text has the gaps ${found.join(', ') || 'none'}, but it must have 1 to ${i.gaps.length}, in this order`); different(answers, 'answers');
    for (const a of answers) if (a.length > 3 && title.includes(a.toLowerCase())) /* “on” or “for” in a title gives nothing away */ bad(`the title gives “${a}” away`);
    i.gaps.forEach((g, k) => why(g.why, `the reason for gap ${k + 1}`));
    if (i.kind === 'gap-list') i.gaps.forEach((g, k) => { within(`options for gap ${k + 1}`, g.options.length, 4, 4); different(g.options, `options for gap ${k + 1}`); if (!g.options.includes(g.answer)) bad(`“${g.answer}” is no option of gap ${k + 1}`); for (const [w, r] of Object.entries(g.not)) why(r, `the reason against “${w}”`); });
    else { const all = [...answers, ...i.spares.map(s => s.word)]; within('spare words', i.spares.length, 2, 3); different(all, 'words'); for (const w of all) if (/\s/.test(w)) bad(`“${w}” is more than one word`); for (const s of i.spares) why(s.why, `the reason against “${s.word}”`); }
  } else if (i.kind === 'order') {
    const { parts, links, start } = i; within('words in all parts', wordsIn(parts.join(' ')), 50, 110); within('parts', parts.length, 4, 5); within('links', links.length, parts.length - 1, parts.length - 1); different(parts, 'parts');
    parts.forEach((p, k) => within(`sentences in part ${k + 1}`, p.split(/(?<=[.!?]['’”)]?)\s+(?=['‘“(]?\p{Lu})/u).length, 1, 2)); links.forEach((l, k) => why(l, `link ${k + 1}`));
    if ([...start].sort((a, b) => a - b).join() !== parts.map((_, k) => k).join()) bad(`“start” must have each place from 0 to ${parts.length - 1} once`); else if (pairsOf(start).right) bad('“start” has two parts together that belong together');
  } else {
    const many = i.kind === 'all-right', right = i.options.filter(o => o.correct); within('words in the text', wordsIn(i.text), ...(many ? [70, 300] : [40, 110]) as [number, number]); within('options', i.options.length, ...(many ? [5, 7] : [4, 4]) as [number, number]); within('right options', right.length, ...(many ? [2, 3] : [1, 1]) as [number, number]); different(i.options.map(o => o.text), 'options');
    i.options.forEach((o, k) => { why(o.why, `the reason of option ${k + 1}`); if (/\b(all|none|both) of (the above|these|them)\b/i.test(o.text)) bad(`option ${k + 1} is about the other options`); if (o.correct && !o.proof) bad(`option ${k + 1} is right, so it needs its proof`); if (o.proof && !i.text.includes(o.proof)) bad(`the proof of option ${k + 1} is not in the text, word for word`); });
  }
}

/** What only the bank as a whole shows. */
function together(bank: readonly Played[], bad: Bad): void {
  const places = (what: string, all: number[]) => { if (all.length >= ENOUGH) for (let k = 0; k < 4; k++) { const n = all.filter(x => x === k).length; if (n / all.length < SHARE) bad(`${what}: the answer stands in place ${k + 1} only ${n} times of ${all.length}, and it must be at least ${Math.ceil(all.length * SHARE)}`); } };
  places('gap-list', bank.flatMap(i => (i.kind === 'gap-list' ? i.gaps.map(g => g.options.indexOf(g.answer)) : []))); places('one-right', bank.flatMap(i => (i.kind === 'one-right' ? [i.options.findIndex(o => o.correct)] : [])));
  const orders = bank.filter(i => i.kind === 'order'), listed = orders.filter(i => i.parts.some(p => /^(first|second|third|finally)\b/i.test(p))).length; if (orders.length >= ENOUGH && listed > orders.length / 3) bad(`order: ${listed} of ${orders.length} texts have a part that begins with “First”, “Second” or “Finally”`);
  for (const kind of ['all-right', 'one-right'] as const) {
    const items = bank.flatMap(i => (i.kind === kind ? [i] : [])), mean = (right: boolean) => { const all = items.flatMap(i => i.options.filter(o => !!o.correct === right).map(o => o.text.length)); return all.reduce((n, l) => n + l, 0) / all.length; }, [a, b] = [mean(true), mean(false)];
    if (items.length >= ENOUGH && Math.abs(a - b) > b / 5) bad(`${kind}: the right options have ${Math.round(a)} letters on average and the wrong ones ${Math.round(b)}. More than a fifth apart gives the answer away`);
  }
  const ids = new Map<string, number>(), titles = new Map<string, string>(); for (const i of bank) { if (ids.has(i.id)) bad(`the id “${i.id}” is used twice`); ids.set(i.id, 1); const t = `${i.kind} ${i.title.toLowerCase()}`; if (titles.has(t)) bad(`${titles.get(t)} and ${i.id} have the same title`); titles.set(t, i.id); }
  // The state takes a score of at most 200 for one practice.
  const most = bank.map(i => markOf(i, {}).of).sort((a, b) => b - a).slice(0, MOST).reduce((n, x) => n + x, 0); if (most > 200) bad(`a round could give ${most} points, which cannot be stored`);
}

/** The problems of such an exam, or none. */
export function checkItems(data: unknown): string[] {
  const errors: string[] = [], e = (typeof data === 'object' && data ? data : {}) as Obj, bank = Array.isArray(e.bank) ? e.bank as unknown[] : null;
  for (const [f, is] of Object.entries(FIXED)) if (JSON.stringify(e[f]) !== JSON.stringify(is)) errors.push(`“${f}” must be ${JSON.stringify(is)}`);
  for (const f of Object.keys(e)) if (f !== 'bank' && !Object.hasOwn(FIXED, f)) errors.push(`unknown field “${f}”`);
  if (!bank?.length) return [...errors, '“bank” must be a list of items'];
  const good = bank.filter((x, k): x is Played => { const at = `${String((x as Obj | null)?.id ?? `bank[${k}]`)}: `, bad: Bad = what => { errors.push(at + what); }; if (!shaped(x, bad)) return false; one(x, bad); return true; });
  together(good, what => { errors.push(what); });
  return errors;
}
/** What the bank holds, for the log of the build. */
export const holdsOf = (bank: readonly Item[]): string => PLAYED.map(k => `${bank.filter(i => i.kind === k && isPlayed(i)).length} of “${KINDS[k].name}”`).join(', ');
