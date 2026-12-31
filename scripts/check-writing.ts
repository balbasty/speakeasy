import { wordCount } from '../src/app/lib/paper.ts';
import type { Exam, ExamId, WritingTask } from '../src/app/lib/types.ts';
import { figuresForm, fromFigures } from './check-charts.ts';
import type { Tools } from './check-heard.ts';

type Obj = Record<string, unknown>;
type Part = 'sources' | 'writing';
/** What one part of a writing is like. `styles`: a letter of which the learner has to find the style. `asked`: how long the task is. `checks`, `point`: how many words one of them has. `paragraphs`: of the model answer. `may`: fields that a task can have. `cover`: how many points there are to write about, where they are not three. `about`: the exam asks for about so many words. `tidy`: also the rules that LanguageCert General never had. `tasks`: how many there are at least, where that is not 8. */
interface Rule { words: [least: number, most?: number]; model: [least: number, most: number]; kinds: string[]; fields: string[]; asked: [number, number]; paragraphs: (t: WritingTask) => [number, number]; point: [number, number]; may?: string[]; cover?: [number, number]; about?: true; tidy?: true; tasks?: number; id?: RegExp; styles?: string[] }
const usual = (t: WritingTask): [number, number] => [2, LETTER.test(t.genre) ? 7 : 6];
/** Skills for English: a message and an essay, each with three points. `short`, `long`: how many words they have at this level. */
const stopped = (short: [number, number], long: [number, number]): Record<Part, Rule> => ({
  sources: { words: short, model: short, kinds: ['email', 'forum post', 'blog post'], fields: ['cover'], asked: [10, 60], paragraphs: () => [3, 6], point: [3, 14], tidy: true, tasks: 6, id: /^message-/ },
  writing: { words: long, model: long, kinds: ['essay'], fields: ['cover'], asked: [8, 60], paragraphs: () => [3, 5], point: [3, 14], tidy: true, tasks: 6, id: /^essay-/ },
});
const PART: Partial<Record<ExamId, Record<Part, Rule>>> = {
  /** As the handbook describes them. A review is not in the handbook, but in both practice tests of 2023. */
  'languagecert-general': {
    sources: { words: [100, 150], model: [100, 150], kinds: ['formal email', 'formal letter', 'report', 'review'], fields: ['given', 'cover'], asked: [8, 50], paragraphs: usual, point: [2, 12] },
    writing: { words: [150, 200], model: [150, 200], kinds: ['informal email', 'story', 'article', 'description'], fields: [], asked: [8, 50], paragraphs: usual, point: [2, 12] },
  },
  /** A report about a figure, with reasons or a view of the future where the task asks for them, and an essay of about 250 words. The handbook gives no minutes, so they are ours. */
  'languagecert-academic': {
    sources: { words: [150, 200], model: [150, 200], kinds: ['report'], fields: ['figures', 'features', 'cover'], may: ['given'], cover: [2, 3], asked: [15, 60], paragraphs: () => [3, 6], point: [3, 14], tidy: true },
    writing: { words: [250], about: true, model: [240, 280], kinds: ['essay'], fields: ['about'], asked: [15, 70], paragraphs: () => [4, 6], point: [3, 14], tidy: true },
  },
  /** IELTS asks for “at least” so many words. The most for a model answer is our own rule: a much longer one takes more than the time for it. */
  'ielts-ukvi': {
    sources: { words: [150], model: [150, 210], kinds: ['letter'], fields: ['cover', 'style'], asked: [15, 60], paragraphs: () => [3, 8], point: [3, 14], tidy: true, id: /^letter-/, styles: ['personal', 'semi-formal', 'formal'] },
    writing: { words: [250], model: [250, 330], kinds: ['essay'], fields: [], asked: [20, 70], paragraphs: () => [4, 6], point: [3, 14], tidy: true, id: /^essay-/ },
  },
  /** The test stops everybody at the most words, so a model answer has no more. */
  'skills-b2': stopped([100, 140], [150, 200]),
  'skills-b1': stopped([70, 100], [110, 130]),
};
const PARTS = ['sources', 'writing'] as const, MANY = 1000, TASKS = 8, SHORT = /\b\w+(?:n't|'ve|'ll|'re|'m|'d)\b/, HELLO = /^(?:Dear|Hi|Hello|Hey)\b/, LETTER = /email|letter/, FREE = ['review', 'email', 'forum post', 'blog post'], QUOTED = /"[^"]*"/, REAL = /https?:|www\.|@|\d{5,}|<|>/, CURLY = /[“”‘’]|  /, NOTES = /(?:^|\n)\s*(?:[-*•#]|\d+[.)])\s/;

/** Checks the form of a writing: its two parts, with a few points to write about in the first. */
export function writeFormat(e: Obj, tools: Tools) {
  const { bad, obj, text, texts, list, exercise } = tools, form = figuresForm(tools), has = (x: unknown, f: string) => !!x && typeof x === 'object' && f in x, rules = PART[e.id as ExamId]!;
  for (const name of PARTS) list(obj(e[name], name, ['tasks']).tasks, `${name}.tasks`, 1, MANY, (x, p) => {
    const { words, kinds, fields: must, may = [], cover = [3, 3], about, id, styles } = rules[name], fields = [...must, ...may.filter(f => has(x, f))], k = obj(x, p, ['id', 'title', 'subject', 'genre', 'prompt', 'words', 'checklist', 'model', ...fields]);
    exercise(k.id, `${p}.id`); if (id && !id.test(String(k.id))) bad(`${p}.id`, `must begin with “${id.source.slice(1)}”`); for (const f of ['title', 'subject', 'genre', 'prompt']) text(k[f], `${p}.${f}`); texts(k.checklist, `${p}.checklist`, 5, 8); const model = text(k.model, `${p}.model`);
    if (!kinds.includes(String(k.genre))) bad(`${p}.genre`, `must be ${kinds.map(g => `“${g}”`).join(' or ')}`); if (styles && !styles.includes(String(k.style))) bad(`${p}.style`, `must be ${styles.map(g => `“${g}”`).join(' or ')}`);
    if (JSON.stringify(k.words) !== JSON.stringify(words)) bad(`${p}.words`, `must be [${words.join(', ')}]`); if (about && k.about !== true) bad(`${p}.about`, 'must be true');
    if (fields.includes('given')) { const g = obj(k.given, `${p}.given`, ['title', 'text']); text(g.title, `${p}.given.title`); text(g.text, `${p}.given.text`); }
    if (fields.includes('figures')) { form.figures(k.figures, `${p}.figures`); form.features(k.features, `${p}.features`, model); }
    if (!fields.includes('cover')) return;
    const proofs = list(k.cover, `${p}.cover`, ...cover, (y, q) => { const o = obj(y, q, ['point', 'proof']), proof = text(o.proof, `${q}.proof`), point = text(o.point, `${q}.point`); if (/[.;,]$/.test(point)) bad(`${q}.point`, 'needs no full stop or comma at its end'); if (styles && !/^\p{Ll}/u.test(point)) bad(`${q}.point`, 'must begin with a small letter'); if (!model.includes(proof)) bad(`${q}.proof`, 'is not in the model answer'); return proof; });
    if (new Set(proofs).size !== proofs.length) bad(`${p}.cover`, 'has the same proof twice');
  });
}

const runsOf = (t: string): string[] => { const w = t.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []; return w.slice(6).map((_, i) => w.slice(i, i + 7).join(' ')); };
/** Lengths, tone and variety: see docs/CONTENT.md. `few`: drafts, which need not be a whole set. */
export function checkWriting(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void, few = false) {
  const rules = PART[exam.id]; if (!rules || (!few && (!exam.paper?.each || !exam.sources))) return;
  const subjects = new Map<string, string>();
  for (const name of PARTS) {
    const rule = rules[name], tasks: WritingTask[] = exam[name]?.tasks ?? []; if (!few) { amount(`${name}.tasks`, tasks.length, rule.tasks ?? TASKS, 40); if (rule.kinds.length > 1) amount(`${name}.tasks, kinds of text`, new Set(tasks.map(t => t.genre)).size, 3, 4); for (const style of rule.styles ?? []) amount(`${name}.tasks, ${style}`, tasks.filter(t => t.style === style).length, 2, 40); }
    for (const t of tasks) {
      const key = t.subject.toLowerCase(); if (subjects.has(key)) bad(t.id, `is about “${t.subject}”, like ${subjects.get(key)}, and one exam could have both`); subjects.set(key, t.id);
      amount(`${t.id} model, in words`, wordCount(t.model), ...rule.model); amount(`${t.id} model, in paragraphs`, t.model.split('\n\n').length, ...rule.paragraphs(t)); amount(`${t.id} prompt, in words`, wordCount(t.prompt), ...rule.asked);
      if (/\d+ (?:to \d+ )?(?:words|minutes)/i.test(t.prompt)) bad(`${t.id} prompt`, 'says how many words to write, and the app does that');
      if (rule.tidy) own(t); if (t.figures) { fromFigures(t.id, t, t.figures, bad); if (!/overview|whole picture|overall/i.test(t.features![0]!.point)) bad(`${t.id} features[0]`, 'must be the overview, and say so'); }
      for (const c of t.checklist) amount(`${t.id} “${c}”, in words`, wordCount(c), 3, 16);
      const short = SHORT.exec(t.model), formal = t.style ? t.style === 'formal' : t.genre === 'essay' || (name === 'sources' && !FREE.includes(t.genre));
      if (formal && short) bad(`${t.id} model`, `“${short[0]}” is a short form, and this text is formal`); if ((t.genre === 'informal email' || t.style === 'personal') && !short) bad(`${t.id} model`, 'has no short form such as “I\'ve”, and this text is informal');
      if (LETTER.test(t.genre) && !HELLO.test(t.model)) bad(`${t.id} model`, 'must begin by saying hello to the reader');
      for (const [what, words] of [['prompt', t.prompt], ['given', t.given?.text ?? ''], ['model', t.model]] as const) if (REAL.test(words)) bad(`${t.id} ${what}`, `has an address or a long number: “${REAL.exec(words)![0]}”`);
      const runs = new Set([...t.prompt.split(QUOTED).flatMap(runsOf), ...runsOf(t.given?.text ?? ''), ...(rule.tidy ? (t.cover ?? []).flatMap(c => runsOf(c.point)) : [])]), copied = runsOf(t.model).find(r => runs.has(r)); if (copied) bad(`${t.id} model`, `copies “${copied}” from the task`);
      if (t.given) amount(`${t.id} given, in words`, wordCount(`${t.given.title} ${t.given.text}`), 30, 90);
      for (const { point, proof } of t.cover ?? []) { amount(`${t.id} “${point}”, in words`, wordCount(point), ...rule.point); amount(`${t.id} “${proof}”, in words`, wordCount(proof), 4, 30); }
      for (const { point, proof } of t.features ?? []) { amount(`${t.id} “${point}”, in words`, wordCount(point), 3, 14); amount(`${t.id} “${proof}”, in words`, wordCount(proof), 4, 40); }
    }
  }
  if (!few && rules.writing.kinds.includes('informal email')) amount('writing.tasks, informal emails', exam.writing!.tasks.filter(t => t.genre === 'informal email').length, 2, 20);
  /** The rules that LanguageCert General never had. */
  function own(t: WritingTask) {
    amount(`${t.id} title, in words`, wordCount(t.title), 1, 6); if (/[.,;]$/.test(t.title)) bad(`${t.id} title`, 'needs no full stop'); amount(`${t.id} subject, in words`, wordCount(t.subject), 1, 4); if (t.prompt.includes('\n')) bad(`${t.id} prompt`, 'must be one paragraph');
    if (NOTES.test(t.model)) bad(`${t.id} model`, 'has notes, a list or a heading, and the exam wants whole sentences'); if (t.genre === 'letter' && t.style !== 'personal' && !/^Dear\b/.test(t.model)) bad(`${t.id} model`, 'must begin with “Dear”, because it is not to a friend'); if (t.style && new RegExp(`\\b(?:${t.style}|formal|informal)\\b`, 'i').test(t.prompt)) bad(`${t.id} prompt`, 'names the style, and the learner has to find it');
    for (const x of [t.title, t.subject, t.prompt, t.model, ...t.checklist, ...(t.cover ?? []).flatMap(c => [c.point, c.proof])]) { const odd = CURLY.exec(x); if (odd) bad(t.id, odd[0] === '  ' ? 'has two spaces in a row' : `has “${odd[0]}”. Use straight marks`); }
  }
}
