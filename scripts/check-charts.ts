import { numbersIn, numbersOf, type Figure } from '../src/app/lib/figures.ts';
import { wordCount } from '../src/app/lib/paper.ts';
import type { Exam } from '../src/app/lib/types.ts';
import type { Tools } from './check-heard.ts';

type Obj = Record<string, unknown>;
type Range = readonly [least: number, most: number];
/** How many labels, lines or parts one figure may have, and how long their names are. The drawings are made for these: src/app/ui/Figures.tsx. */
const DATA: Record<'line' | 'bar', { across: Range; label: number; series: Range }> = { line: { across: [4, 8], label: 8, series: [1, 4] }, bar: { across: [2, 6], label: 22, series: [1, 3] } };
const PARTS: Range = [3, 6], HEAD: Range = [2, 4], ROWS: Range = [3, 7], STEPS: Range = [5, 9], EVENTS: Range = [1, 4], EVENT = 70, NAME = 22, STEP = 24, SAYS = 90, TITLE = 80, UNIT = 30, MANY = 1000, TASKS = 6;
const WORDS: Range = [150, 210], PROMPT: Range = [10, 45], PARAGRAPHS: Range = [3, 5];
const SHORT = /\b\w+(?:n't|'ve|'ll|'re|'m|'d)\b/, OPINION = /\b(?:I|my|me|we|our)\b/, NOTES = /(?:^|\n)\s*(?:[-*•#]|\d+[.)])\s/, ODD = /[“”‘’]|  |https?:|www\.|@|<|>/;

/** Checks the form of figures, wherever an exam has them: in a report or in a talk. `figures`: one or two. `features`: what a good text says about them, each with words of the `model`. */
export function figuresForm({ bad, obj, text, list }: Pick<Tools, 'bad' | 'obj' | 'text' | 'list'>) {
  const label = (x: unknown, p: string, most: number) => { const t = text(x, p); if (t.length > most) bad(p, `has ${t.length} letters, but may have at most ${most}`); return t; };
  const once = (xs: readonly string[], p: string) => { if (new Set(xs.map(x => x.toLowerCase())).size !== xs.length) bad(p, 'has the same name twice'); };
  const value = (x: unknown, p: string) => { if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 9_999_999 || Math.abs(x * 10 - Math.round(x * 10)) > 1e-9) bad(p, 'must be a number from 0, with at most one decimal'); return typeof x === 'number' ? x : 0; };
  /** Labels that are times can have a forecast and events. */
  const course = ({ from, events }: Obj, p: string, line: boolean, n: number) => {
    const least = line ? 2 : 1, most = n - 2; // a line needs two points on each side, and the last one alone is no forecast
    if (from !== undefined && !(Number.isInteger(from) && Number(from) >= least && Number(from) <= most)) bad(`${p}.from`, most < least ? 'has too few labels for a forecast' : `must be a whole number from ${least} to ${most}, the index of the first label that is a forecast`);
    if (events === undefined) return; let before = -1;
    list(events, `${p}.events`, ...EVENTS, (y, q) => {
      const o = obj(y, q, ['at', 'text']), at = o.at; if (/[.;,]$/.test(label(o.text, `${q}.text`, EVENT))) bad(`${q}.text`, 'needs no full stop or comma at its end');
      if (typeof at !== 'number' || !Number.isInteger(at * 2) || at < 0 || at > n - 1) return bad(`${q}.at`, `must be the index of a label, from 0 to ${n - 1}, or the half between two`);
      if (before >= 0 && at < before + 1) bad(`${q}.at`, 'must be at least 1 after the event before it'); before = at;
    });
  };
  const figure = (x: unknown, p: string) => {
    const type = x && typeof x === 'object' ? (x as Obj).type : undefined, title = (o: Obj) => { if (/[.;,]$/.test(label(o.title, `${p}.title`, TITLE))) bad(`${p}.title`, 'needs no full stop'); };
    if (type === 'line' || type === 'bar') {
      const rule = DATA[type], o = obj(x, p, ['type', 'title', 'unit', 'across', 'series', ...['from', 'events'].filter(f => f in (x as Obj))]); title(o); label(o.unit, `${p}.unit`, UNIT); const across = list(o.across, `${p}.across`, ...rule.across, (y, q) => label(y, q, rule.label)); once(across, `${p}.across`); course(o, p, type === 'line', across.length);
      const all = list(o.series, `${p}.series`, ...rule.series, (y, q) => { const s = obj(y, q, ['name', 'values']); list(s.values, `${q}.values`, across.length, across.length, value); return label(s.name, `${q}.name`, NAME); }); once(all, `${p}.series`);
      if (o.unit === '%' && JSON.stringify(o.series).match(/\d+(?:\.\d+)?(?=[,\]])/g)?.some(n => Number(n) > 100)) bad(`${p}.series`, 'has more than 100%');
    } else if (type === 'pie') {
      const o = obj(x, p, ['type', 'title', 'unit', 'parts']); title(o); if (o.unit !== '%') bad(`${p}.unit`, 'must be “%”'); let sum = 0;
      once(list(o.parts, `${p}.parts`, ...PARTS, (y, q) => { const s = obj(y, q, ['name', 'value']), n = value(s.value, `${q}.value`); sum += n; if (!n) bad(`${q}.value`, 'must be more than 0'); return label(s.name, `${q}.name`, NAME); }), `${p}.parts`); if (Math.abs(sum - 100) > 1e-6) bad(`${p}.parts`, `make ${Number(sum.toFixed(1))} together, but must make 100`);
    } else if (type === 'table') {
      const o = obj(x, p, ['type', 'title', 'head', 'rows']); title(o); const head = list(o.head, `${p}.head`, ...HEAD, (y, q) => label(y, q, NAME)); once(head, `${p}.head`);
      once(list(o.rows, `${p}.rows`, ...ROWS, (y, q) => list(y, q, head.length, head.length, (z, r) => label(z, r, NAME))[0] ?? ''), `${p}.rows`);
    } else if (type === 'steps') {
      const o = obj(x, p, ['type', 'title', 'steps', ...('round' in (x as Obj) ? ['round'] : [])]); title(o); if (o.round !== undefined && o.round !== true) bad(`${p}.round`, 'must be true, or not be there');
      once(list(o.steps, `${p}.steps`, ...STEPS, (y, q) => { const s = obj(y, q, ['name', 'text']); if (!/\.$/.test(label(s.text, `${q}.text`, SAYS))) bad(`${q}.text`, 'must end with a full stop'); return label(s.name, `${q}.name`, STEP); }), `${p}.steps`);
    } else bad(`${p}.type`, 'must be “line”, “bar”, “pie”, “table” or “steps”');
  };
  return {
    figures: (x: unknown, p: string) => { list(x, p, 1, 2, figure); once((Array.isArray(x) ? x : []).map(f => String((f as Obj | null)?.title)), p); },
    features: (x: unknown, p: string, model: string) => once(list(x, p, 3, 5, (y, q) => { const o = obj(y, q, ['point', 'proof']), proof = text(o.proof, `${q}.proof`); if (/[.;,]$/.test(text(o.point, `${q}.point`))) bad(`${q}.point`, 'needs no full stop or comma at its end'); if (!model.includes(proof)) bad(`${q}.proof`, 'is not in the model answer'); return proof; }), p),
  };
}
/** Checks the form of the first writing task of IELTS Academic: docs/CONTENT.md. */
export function chartFormat(e: Obj, tools: Tools) {
  const { bad, obj, text, texts, list, exercise } = tools, { figures, features } = figuresForm(tools);
  list(obj(e.chart, 'chart', ['tasks']).tasks, 'chart.tasks', 1, MANY, (x, p) => {
    const k = obj(x, p, ['id', 'title', 'subject', 'genre', 'prompt', 'figures', 'features', 'words', 'checklist', 'model']); exercise(k.id, `${p}.id`); if (!/^chart-/.test(String(k.id))) bad(`${p}.id`, 'must begin with “chart-”'); for (const f of ['title', 'subject', 'prompt']) text(k[f], `${p}.${f}`);
    if (k.genre !== 'report') bad(`${p}.genre`, 'must be “report”'); if (JSON.stringify(k.words) !== '[150]') bad(`${p}.words`, 'must be [150]'); texts(k.checklist, `${p}.checklist`, 5, 8); const model = text(k.model, `${p}.model`); figures(k.figures, `${p}.figures`); features(k.features, `${p}.features`, model);
  });
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;
/** Numbers in some words that the figures do not have, and that are no sum or difference of two of their values. */
export function notShown(words: string, figures: readonly Figure[]): number[] {
  const all = figures.map(numbersOf), values = all.flatMap(f => f.values), others = all.flatMap(f => f.others);
  return numbersIn(words).filter(n => !others.some(x => same(x, n)) && !values.some((a, i) => same(a, n) || values.some((b, j) => j > i && (same(a + b, n) || same(Math.abs(a - b), n)))));
}
const runsOf = (t: string): string[] => { const w = t.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []; return w.slice(6).map((_, i) => w.slice(i, i + 7).join(' ')); };
/** What a text about figures may say: only their numbers, and no seven words in a row of the task or the figures. `prompt`: what the task or the examiner says. `given`: a short text beside the figures, whose numbers count too. */
export function fromFigures(id: string, { prompt, model, given }: { prompt: string; model: string; given?: { text: string } }, figures: readonly Figure[], bad: (p: string, what: string) => void) {
  const read = numbersIn(given?.text ?? ''), wrong = [...new Set(notShown(model, figures))].filter(n => !read.includes(n)); if (wrong.length) bad(`${id} model`, `has ${wrong.join(', ')}, which the figures do not show and which is no sum or difference of two of their numbers`);
  const asked = [...new Set(notShown(prompt, figures))]; if (asked.length) bad(`${id} prompt`, `has ${asked.join(', ')}, which the figures do not show`);
  const runs = new Set([...runsOf(prompt), ...figures.flatMap(f => [f.title, ...(f.type === 'steps' ? f.steps.map(s => s.text) : 'events' in f ? f.events!.map(e => e.text) : [])]).flatMap(runsOf)]), copied = runsOf(model).find(r => runs.has(r)); if (copied) bad(`${id} model`, `copies “${copied}” from the task`);
}
/** Lengths, numbers and variety, and the rules that only IELTS has: no opinion and no short forms. `few`: drafts, which need not be a whole set. */
export function checkCharts(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void, few = false) {
  const tasks = exam.chart?.tasks; if (!tasks) return;
  if (!few) { amount('chart.tasks', tasks.length, TASKS, 40); amount('chart.tasks, kinds of figures', new Set(tasks.flatMap(t => t.figures!.map(f => f.type))).size, 4, 5); }
  const subjects = new Map([...(exam.sources?.tasks ?? []), ...(exam.writing?.tasks ?? [])].map(t => [t.subject.toLowerCase(), t.id]));
  for (const t of tasks) {
    const key = t.subject.toLowerCase(), figures = t.figures!; if (subjects.has(key)) bad(t.id, `is about “${t.subject}”, like ${subjects.get(key)}`); subjects.set(key, t.id);
    for (const [name, text, least, most] of [['title', t.title, 1, 6], ['subject', t.subject, 1, 4], ['prompt', t.prompt, ...PROMPT], ['model', t.model, ...WORDS]] as const) amount(`${t.id} ${name}, in words`, wordCount(text), least, most); if (/[.,;]$/.test(t.title)) bad(`${t.id} title`, 'needs no full stop');
    if (t.prompt.includes('\n')) bad(`${t.id} prompt`, 'must be one paragraph'); if (/\d+ (?:to \d+ )?(?:words|minutes)/i.test(t.prompt)) bad(`${t.id} prompt`, 'says how many words to write, and the app does that');
    amount(`${t.id} model, in paragraphs`, t.model.split('\n\n').length, ...PARAGRAPHS); if (NOTES.test(t.model)) bad(`${t.id} model`, 'has notes, a list or a heading, and the exam wants whole sentences');
    for (const [what, wrong] of [['is a short form, and this text is formal', SHORT], ['sounds like an opinion, and this text has none', OPINION]] as const) { const x = wrong.exec(t.model); if (x) bad(`${t.id} model`, `“${x[0]}” ${what}`); }
    fromFigures(t.id, t, figures, bad);
    for (const c of t.checklist) amount(`${t.id} “${c}”, in words`, wordCount(c), 3, 16); for (const { point, proof } of t.features!) { amount(`${t.id} “${point}”, in words`, wordCount(point), 3, 14); amount(`${t.id} “${proof}”, in words`, wordCount(proof), 4, 40); }
    if (!/overview|whole picture|overall/i.test(t.features![0]!.point)) bad(`${t.id} features[0]`, 'must be the overview, and say so');
    const odd = ODD.exec(JSON.stringify([t.title, t.subject, t.prompt, t.checklist, t.model, t.features, figures])); if (odd) bad(t.id, `has “${odd[0]}”. Use straight marks, one space and no addresses`);
  }
}
