import type { Exam } from '../src/app/lib/types.ts';

/** Checks the example questions in content/understand/<exam>.json against the exam they belong to. Returns every problem found, or none. */
export function checkExamples(data: unknown, exam: Exam): string[] {
  const errors: string[] = [], bad = (p: string, what: string) => { errors.push(`understand ${p}: ${what}`); };
  const fields = (x: unknown, p: string, names: string[]): Record<string, unknown> => {
    if (typeof x !== 'object' || x === null || Array.isArray(x)) { bad(p, 'must be an object'); return {}; }
    for (const n of names) if (!Object.hasOwn(x, n)) bad(p, `“${n}” is missing`);
    for (const n of Object.keys(x)) if (!names.includes(n)) bad(p, `unknown field “${n}”`);
    return x as Record<string, unknown>;
  };
  const file = fields(data, 'file', ['exam', 'tasks']);
  if (file.exam !== exam.id) bad('exam', `must be “${exam.id}”`);
  const tasks = fields(file.tasks, 'tasks', exam.interactive!.tasks.map(t => t.id));
  for (const t of exam.interactive!.tasks) {
    if (!Object.hasOwn(tasks, t.id)) continue;
    const seen = new Set<string>(), task = fields(tasks[t.id], t.id, ['replies', 'question', 'comment']), replies = fields(task.replies, `${t.id}.replies`, t.replies.map(r => r.line.id));
    const list = (x: unknown, p: string) => {
      if (!Array.isArray(x)) return bad(p, 'must be a list');
      if (x.length < 5 || x.length > 12) bad(p, `has ${x.length}, but needs 5 to 12`);
      for (const s of x) {
        if (typeof s !== 'string' || !/^[^\s<>][^\n<>]*[.?!]$/.test(s)) { bad(p, `“${String(s)}” must be a sentence`); continue; }
        if (seen.has(s.toLowerCase())) bad(p, `“${s}” appears twice in this task`); // one of the two would teach the wrong thing
        seen.add(s.toLowerCase());
      }
    };
    for (const [k, x] of Object.entries(replies)) list(x, `${t.id}.${k}`);
    list(task.question, `${t.id}.question`); list(task.comment, `${t.id}.comment`);
  }
  return errors;
}
