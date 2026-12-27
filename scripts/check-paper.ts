import type { Exam, Passage, WritingTask } from '../src/app/lib/types.ts';
import { wordCount } from '../src/app/lib/paper.ts';

/**
 * The amounts and the balance of an exam with reading and writing, as its guide describes them (docs/ISE-2.md). What each question needs is in check-exam.ts.
 * The balance matters: an answer must not be easy to guess from its letter.
 */
export function checkPaper(exam: Exam, bad: (p: string, what: string) => void, amount: (p: string, n: number, least: number, most?: number) => void) {
  // Listening: about 2:30 to 2:45, heard twice
  const recordings = exam.report?.recordings ?? [];
  amount('report.recordings', recordings.length, 8);
  for (const r of recordings) { amount(`${r.id}, in words`, wordCount(r.text.text), 400, 440); amount(`${r.id} model, in words`, wordCount(r.model), 110, 150); amount(`${r.id} points`, r.points.flatMap(g => g.items).length, 6, 10); }
  for (const t of exam.interactive?.tasks ?? []) { amount(`${t.id} replies`, t.replies.length, 8); amount(`${t.id} other`, t.other.length, 3); amount(`${t.id} prompt, in words`, wordCount(t.prompt.text), 10, 45); for (const r of t.replies) amount(`${r.line.id}, in words`, wordCount(r.line.text), 5, 40); }

  // Reading
  const titles = tally('ABCDEF'), rest = tally('ABCDEF'), false_ = tally('ABCDEFGH'), which = tally('ABCD');
  for (const name of ['reading', 'texts'] as const) {
    const papers = exam[name]?.papers ?? [];
    amount(`${name}.papers`, papers.length, 6);
    for (const p of papers) {
      amount(`${p.id}, in words`, p.texts.reduce((n, t) => n + wordCount(bodyOf(t)), 0), 470, 530);
      if (name === 'texts') amount(`${p.id} infographics`, p.texts.filter(t => t.facts).length, 1);
      for (const s of p.texts.flatMap(t => t.facts?.sections ?? [])) if (s.rows.every(r => /^\d+%$/.test(r.value))) amount(`${p.id} “${s.heading}”, in per cent`, s.rows.reduce((n, r) => n + parseInt(r.value, 10), 0), 100);
      for (const q of p.questions) {
        if (q.type === 'titles') { for (const i of q.items) titles[i.answer]!++; rest[q.unused.letter]!++; }
        else if (q.type === 'which') for (const i of q.items) which[i.answer]!++;
        else if (q.type === 'truths') for (const o of q.options) if (!o.correct) false_[o.letter]!++;
      }
    }
  }
  const spread = (what: string, t: Record<string, number>, most: number) => { const n = Object.values(t); if (Math.max(...n) - Math.min(...n) > most) bad(what, `are not spread evenly over the letters: ${JSON.stringify(t)}`); };
  spread('the titles', titles, 2); spread('the unused titles', rest, 0); spread('the false statements', false_, 1); spread('the answers to “which text”', which, 5);

  // Writing
  amount('sources.tasks', exam.sources?.tasks.length ?? 0, 6); amount('writing.tasks', exam.writing?.tasks.length ?? 0, 12);
  const formal = (t: WritingTask) => /essay|^formal|^report$/i.test(t.genre);
  for (const t of [...(exam.sources?.tasks ?? []), ...(exam.writing?.tasks ?? [])]) {
    amount(`${t.id} model, in words`, wordCount(t.model), ...t.words);
    const short = formal(t) ? t.model.match(/\b\w+(?:n't|'ve|'ll|'re|'m|'d)\b/) : null;
    if (short) bad(`${t.id} model`, `“${short[0]}” is a short form, and this text is formal`);
  }
  for (const t of exam.sources?.tasks ?? []) {
    const texts = exam.texts?.papers.find(p => p.id === t.set)?.texts ?? [], runs = new Set(texts.flatMap(x => runsOf(bodyOf(x))));
    amount(`${t.id} texts used`, new Set(t.points?.map(p => p.from)).size, 3, 4);
    for (const run of runsOf(t.model)) if (runs.has(run)) bad(`${t.id} model`, `copies “${run}” from the texts`);
  }
}

/** What there is to read under the title. */
const bodyOf = (t: Passage): string => t.text ?? [t.facts?.source ?? '', ...(t.facts?.sections ?? []).flatMap(s => [s.heading, ...s.rows.map(r => `${r.label}: ${r.value}`)])].join('\n');
const tally = (letters: string): Record<string, number> => Object.fromEntries([...letters].map(l => [l, 0]));
/** Every seven words in a row. */
const runsOf = (text: string): string[] => { const w = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []; return w.slice(6).map((_, i) => w.slice(i, i + 7).join(' ')); };
