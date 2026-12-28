import { wordCount } from '../src/app/lib/paper.ts';
import type { Exam, WritingTask } from '../src/app/lib/types.ts';
import type { Tools } from './check-heard.ts';

type Obj = Record<string, unknown>;
type Part = 'sources' | 'writing';
/** The two parts, as the handbook describes them: how many words, and what kinds of text. A review is not in the handbook, but in both practice tests of 2023. */
const PART: Record<Part, { words: [least: number, most: number]; kinds: string[] }> = {
  sources: { words: [100, 150], kinds: ['formal email', 'formal letter', 'report', 'review'] },
  writing: { words: [150, 200], kinds: ['informal email', 'story', 'article', 'description'] },
};
const PARTS = ['sources', 'writing'] as const, MANY = 1000, TASKS = 8, SHORT = /\b\w+(?:n't|'ve|'ll|'re|'m|'d)\b/, HELLO = /^(?:Dear|Hi|Hello|Hey)\b/, LETTER = /email|letter/, QUOTED = /"[^"]*"/, REAL = /https?:|www\.|@|\d{5,}|<|>/;

/** Checks the form of the writing of LanguageCert General: part 1 goes with a short text and has three points to write about, and part 2 is informal. */
export function writeFormat(e: Obj, { bad, obj, text, texts, list, exercise }: Tools) {
  for (const name of PARTS) list(obj(e[name], name, ['tasks']).tasks, `${name}.tasks`, 1, MANY, (x, p) => {
    const { words, kinds } = PART[name], k = obj(x, p, ['id', 'title', 'subject', 'genre', 'prompt', 'words', 'checklist', 'model', ...(name === 'sources' ? ['given', 'cover'] : [])]);
    exercise(k.id, `${p}.id`); for (const f of ['title', 'subject', 'genre', 'prompt']) text(k[f], `${p}.${f}`); texts(k.checklist, `${p}.checklist`, 5, 8); const model = text(k.model, `${p}.model`);
    if (!kinds.includes(String(k.genre))) bad(`${p}.genre`, `must be ${kinds.map(g => `“${g}”`).join(' or ')}`);
    if (JSON.stringify(k.words) !== JSON.stringify(words)) bad(`${p}.words`, `must be [${words.join(', ')}]`);
    if (name === 'writing') return;
    const g = obj(k.given, `${p}.given`, ['title', 'text']); text(g.title, `${p}.given.title`); text(g.text, `${p}.given.text`);
    const proofs = list(k.cover, `${p}.cover`, 3, 3, (y, q) => { const o = obj(y, q, ['point', 'proof']), proof = text(o.proof, `${q}.proof`); if (/[.;,]$/.test(text(o.point, `${q}.point`))) bad(`${q}.point`, 'needs no full stop or comma at its end'); if (!model.includes(proof)) bad(`${q}.proof`, 'is not in the model answer'); return proof; });
    if (new Set(proofs).size !== proofs.length) bad(`${p}.cover`, 'has the same proof twice');
  });
}

const runsOf = (t: string): string[] => { const w = t.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []; return w.slice(6).map((_, i) => w.slice(i, i + 7).join(' ')); };
/** Lengths, tone and variety: see docs/CONTENT.md. */
export function checkWriting(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  if (!exam.words || !exam.sources) return;
  const subjects = new Map<string, string>();
  for (const name of PARTS) {
    const tasks: WritingTask[] = exam[name]?.tasks ?? []; amount(`${name}.tasks`, tasks.length, TASKS, 40); amount(`${name}.tasks, kinds of text`, new Set(tasks.map(t => t.genre)).size, 3, 4);
    for (const t of tasks) {
      const key = t.subject.toLowerCase(); if (subjects.has(key)) bad(t.id, `is about “${t.subject}”, like ${subjects.get(key)}, and one exam could have both`); subjects.set(key, t.id);
      amount(`${t.id} model, in words`, wordCount(t.model), ...t.words); amount(`${t.id} model, in paragraphs`, t.model.split('\n\n').length, 2, LETTER.test(t.genre) ? 7 : 6); amount(`${t.id} prompt, in words`, wordCount(t.prompt), 8, 50);
      if (/\d+ (?:to \d+ )?words/i.test(t.prompt)) bad(`${t.id} prompt`, 'says how many words to write, and the app does that');
      for (const c of t.checklist) amount(`${t.id} “${c}”, in words`, wordCount(c), 3, 16);
      const short = SHORT.exec(t.model), formal = name === 'sources' && t.genre !== 'review';
      if (formal && short) bad(`${t.id} model`, `“${short[0]}” is a short form, and this text is formal`); if (t.genre === 'informal email' && !short) bad(`${t.id} model`, 'has no short form such as “I\'ve”, and this text is informal');
      if (LETTER.test(t.genre) && !HELLO.test(t.model)) bad(`${t.id} model`, 'must begin by saying hello to the reader');
      for (const [what, words] of [['prompt', t.prompt], ['given', t.given?.text ?? ''], ['model', t.model]] as const) if (REAL.test(words)) bad(`${t.id} ${what}`, `has an address or a long number: “${REAL.exec(words)![0]}”`);
      const runs = new Set([...t.prompt.split(QUOTED).flatMap(runsOf), ...runsOf(t.given?.text ?? '')]), copied = runsOf(t.model).find(r => runs.has(r)); if (copied) bad(`${t.id} model`, `copies “${copied}” from the task`);
      if (t.given) amount(`${t.id} given, in words`, wordCount(`${t.given.title} ${t.given.text}`), 30, 90);
      for (const { point, proof } of t.cover ?? []) { amount(`${t.id} “${point}”, in words`, wordCount(point), 2, 12); amount(`${t.id} “${proof}”, in words`, wordCount(proof), 4, 30); }
    }
  }
  amount('writing.tasks, informal emails', exam.writing!.tasks.filter(t => t.genre === 'informal email').length, 2, 20);
}
