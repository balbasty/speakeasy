import { PHASES, SYLLABUS, linesOf, type Exam, type ExamId, type Phase } from '../src/app/lib/types.ts';

type Obj = Record<string, unknown>;
const ID = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/; // also a file name, so nothing that a path or an address could trip over
const MANY = 1000;
interface Rules { level: string; functions: readonly string[]; areas: readonly string[]; phases: readonly Phase[]; points: [number, number]; led: boolean; from: string }
/**
 * What differs between the exams: a new one needs its line here, and one in SYLLABUS. `points`: how many each idea for a topic has. `from`: where its guide is.
 * `led`: the examiner leads the topic and names the subjects, so there are lines for that.
 */
export const RULES: Record<ExamId, Rules> = {
  'gese-7': { ...SYLLABUS['gese-7']!, phases: PHASES, points: [4, 5], led: false, from: 'www.trinitycollege.com' },
  'gese-5': { ...SYLLABUS['gese-5']!, phases: ['topic', 'conversation'], points: [5, 5], led: true, from: 'www.trinitycollege.com' },
};

/** Checks the content of one exam against the format in docs/PLAN.md. Returns every problem found, or none. */
export function checkExam(data: unknown): string[] {
  const errors: string[] = [], lines = new Map<string, string>(), exercises = new Map<string, string>();
  const named = (data as Obj | null)?.id, exam = typeof named === 'string' && Object.hasOwn(RULES, named) ? named : Object.keys(RULES)[0]!, rules = RULES[exam]!, led = (...fields: string[]) => (rules.led ? fields : []);
  const bad = (p: string, what: string) => { errors.push(`${p || 'file'}: ${what}`); };
  /** Exactly these fields: none missing, none unknown. */
  const obj = (x: unknown, p: string, fields: string[]): Obj => {
    if (typeof x !== 'object' || x === null || Array.isArray(x)) { bad(p, 'must be an object'); return {}; }
    for (const f of fields) if (!Object.hasOwn(x, f)) bad(p, `“${f}” is missing`);
    for (const f of Object.keys(x)) if (!fields.includes(f)) bad(p, `unknown field “${f}”`);
    return x as Obj;
  };
  const text = (x: unknown, p: string): string => {
    if (typeof x !== 'string' || !x.trim()) { bad(p, 'must be text'); return ''; }
    const line = p === 'topic.model.text' ? x.replace(/\n\n(?=\S)/g, ' ') : x; // only the long example has paragraphs
    if (line !== line.trim() || /[\u0000-\u001f\u007f<>]| {2}/.test(line)) bad(p, 'has stray spaces, line breaks or symbols');
    return x;
  };
  const list = <T>(x: unknown, p: string, least: number, most: number, read: (y: unknown, p: string) => T): T[] => {
    if (x === undefined) return []; // already reported as missing
    if (!Array.isArray(x)) { bad(p, 'must be a list'); return []; }
    if (x.length < least || x.length > most) bad(p, `has ${x.length}, but needs ${most === MANY ? `at least ${least}` : least === most ? least : `${least} to ${most}`}`);
    return x.map((y, i) => read(y, `${p}[${i}]`));
  };
  const unique = (xs: string[], p: string) => { const seen = new Set<string>(); for (const x of xs) { const k = x.toLowerCase(); if (seen.has(k)) bad(p, `“${x}” appears twice`); seen.add(k); } };
  const id = (x: unknown, p: string, all: Map<string, string>) => {
    if (typeof x !== 'string' || !ID.test(x) || x.length > 80) return bad(p, 'needs an id of lower-case letters, digits and single hyphens');
    if (all.has(x)) bad(p, `id “${x}” is already used at ${all.get(x)}`); else all.set(x, p);
  };
  const line = (x: unknown, p: string) => { if (x === undefined) return ''; const o = obj(x, p, ['id', 'text']); id(o.id, `${p}.id`, lines); return text(o.text, `${p}.text`); };
  const texts = (x: unknown, p: string, least: number, most = MANY) => { const xs = list(x, p, least, most, text); unique(xs, p); return xs; };
  const phrases = (x: unknown, p: string) => unique(list(x, p, 1, MANY, (y, q) => { const o = obj(y, q, ['text', 'use']); text(o.use, `${q}.use`); return text(o.text, `${q}.text`); }), p);
  const functions = (x: unknown, p: string) => unique(list(x, p, 1, rules.functions.length, (y, q) => { if (!rules.functions.includes(y as never)) bad(q, `unknown function “${String(y)}”`); return String(y); }), p);
  const model = (o: Obj, p: string) => { text(o.text, `${p}.text`); texts(o.notes, `${p}.notes`, 1); };

  const e = obj(data, '', ['id', 'name', 'level', 'source', 'greeting', 'closing', 'mock', ...rules.phases]);
  if (e.id !== exam) bad('id', `must be one of ${Object.keys(RULES).map(x => `“${x}”`).join(', ')}`);
  if (e.level !== rules.level) bad('level', `must be “${rules.level}”`);
  text(e.name, 'name');
  if (typeof e.source !== 'string' || !e.source.startsWith(`https://${rules.from}/`) || /\s/.test(e.source)) bad('source', `must be an https address at ${rules.from}`);
  list(e.greeting, 'greeting', 1, MANY, line);
  list(e.closing, 'closing', 1, MANY, line);

  const t = obj(e.topic, 'topic', ['ideas', ...led('least', 'advice', 'openers'), 'interruptions', ...led('invite', 'answers'), 'model', 'phrases', 'checklist']);
  unique(list(t.ideas, 'topic.ideas', 1, MANY, (x, p) => { const o = obj(x, p, ['title', 'points']); texts(o.points, `${p}.points`, ...rules.points); return text(o.title, `${p}.title`); }), 'topic.ideas');
  const asked = list(t.interruptions, 'topic.interruptions', 2, MANY, (x, p) => { line(x, p); return (x as Obj | null)?.id; });
  if (rules.led) {
    if (!(Number.isInteger(t.least) && (t.least as number) > 0 && (t.least as number) <= rules.points[1])) bad('topic.least', 'must be a number of points');
    if (!asked.includes(t.invite)) bad('topic.invite', 'is not a line of topic.interruptions');
    texts(t.advice, 'topic.advice', 1, 10);
    list(t.openers, 'topic.openers', rules.points[1], rules.points[1], line);
    unique(list(t.answers, 'topic.answers', 2, MANY, (x, p) => { const o = obj(x, p, ['about', 'line']); line(o.line, `${p}.line`); return text(o.about, `${p}.about`); }), 'topic.answers');
  }
  if (t.model !== undefined) { const m = obj(t.model, 'topic.model', ['title', 'text', 'notes']); text(m.title, 'topic.model.title'); model(m, 'topic.model'); }
  phrases(t.phrases, 'topic.phrases');
  texts(t.checklist, 'topic.checklist', 1, 30);

  if (rules.phases.includes('interactive')) {
    const i = obj(e.interactive, 'interactive', ['tasks', 'phrases', 'checklist']);
    list(i.tasks, 'interactive.tasks', 1, MANY, (x, p) => {
      const o = obj(x, p, ['id', 'title', 'functions', 'prompt', 'replies', 'other', 'questions', 'model']);
      id(o.id, `${p}.id`, exercises); text(o.title, `${p}.title`); functions(o.functions, `${p}.functions`);
      const prompt = line(o.prompt, `${p}.prompt`), sentences = prompt.split(/[.!?…]+["”’)]*(?:\s+|$)/).filter(Boolean).length;
      if (prompt && (sentences < 2 || sentences > 3)) bad(`${p}.prompt`, `has ${sentences} sentences, but needs 2 or 3`);
      if (prompt.includes('?')) bad(`${p}.prompt`, 'must describe a situation, not ask a question');
      unique(list(o.replies, `${p}.replies`, 5, 6, (y, q) => { const r = obj(y, q, ['about', 'line']); line(r.line, `${q}.line`); return text(r.about, `${q}.about`); }), `${p}.replies`);
      list(o.other, `${p}.other`, 2, 3, line);
      texts(o.questions, `${p}.questions`, 6, 8);
      list(o.model, `${p}.model`, 8, 12, (y, q) => { const m = obj(y, q, ['who', 'text']); if (m.who !== 'you' && m.who !== 'examiner') bad(`${q}.who`, 'must be “you” or “examiner”'); text(m.text, `${q}.text`); });
    });
    phrases(i.phrases, 'interactive.phrases');
    texts(i.checklist, 'interactive.checklist', 1, 30);
  }

  const c = obj(e.conversation, 'conversation', ['subjects', 'areas', ...led('clarify'), 'phrases', 'checklist']);
  if (!(Number.isInteger(c.subjects) && (c.subjects as number) > 0 && (c.subjects as number) <= rules.areas.length)) bad('conversation.subjects', 'must be a number of subject areas');
  const areas = list(c.areas, 'conversation.areas', rules.areas.length, rules.areas.length, (x, p) => {
    const o = obj(x, p, ['id', 'title', ...led('intro'), 'words', 'questions']);
    if (!rules.areas.includes(o.id as never)) bad(`${p}.id`, `unknown subject area “${String(o.id)}”`);
    text(o.title, `${p}.title`); if (rules.led) line(o.intro, `${p}.intro`);
    unique(list(o.words, `${p}.words`, 10, 12, (y, q) => { const w = obj(y, q, ['word', 'meaning']); text(w.meaning, `${q}.meaning`); return text(w.word, `${q}.word`); }), `${p}.words`);
    list(o.questions, `${p}.questions`, 1, MANY, (y, q) => {
      const k = obj(y, q, ['id', 'ask', 'followUps', 'back', 'functions', 'model']);
      id(k.id, `${q}.id`, exercises); line(k.ask, `${q}.ask`); list(k.followUps, `${q}.followUps`, 1, MANY, line); line(k.back, `${q}.back`); functions(k.functions, `${q}.functions`);
      if (k.model !== undefined) model(obj(k.model, `${q}.model`, ['text', 'notes']), `${q}.model`);
    });
    return String(o.id);
  });
  unique(areas, 'conversation.areas');
  for (const a of areas) if (exercises.has(a)) bad('conversation.areas', `“${a}” is also the id of an exercise`);
  if (rules.led) list(c.clarify, 'conversation.clarify', 2, MANY, line);
  phrases(c.phrases, 'conversation.phrases');
  texts(c.checklist, 'conversation.checklist', 1, 30);

  const m = obj(e.mock, 'mock', ['minutes', 'start', 'parts', 'end']), leads = new Set([e.greeting, e.closing].flatMap(x => (Array.isArray(x) ? x.map(l => (l as Obj | null)?.id) : [])));
  const known = (x: unknown, p: string) => { if (!leads.has(x)) bad(p, `“${String(x)}” is not a line of the greeting or the closing`); return String(x); };
  const long = (x: unknown, p: string) => (Number.isInteger(x) && (x as number) > 0 && (x as number) <= 60 ? x as number : (bad(p, 'must be whole minutes'), 0));
  list(m.start, 'mock.start', 1, 5, known); list(m.end, 'mock.end', 1, 5, known);
  const parts = list(m.parts, 'mock.parts', rules.phases.length, rules.phases.length, (x, p) => {
    const o = obj({ between: undefined, ...(x as Obj) }, p, ['phase', 'minutes', 'opening', 'between', 'next']), phase = o.phase as Phase;
    if (!rules.phases.includes(phase)) bad(`${p}.phase`, `unknown part “${String(phase)}”`);
    list(o.opening, `${p}.opening`, 1, 5, known);
    if (o.between !== undefined) known(o.between, `${p}.between`);
    const items = ((e[phase] as Obj | undefined)?.checklist ?? []) as unknown[];
    unique(list(o.next, `${p}.next`, 0, 30, (y, q) => {
      const n = obj(y, q, ['item', 'go', 'name']);
      if (!Array.isArray(items) || !items.includes(n.item)) bad(`${q}.item`, 'is not in the checklist of this part');
      if (typeof n.go !== 'string' || !/^(?:my-topic|practise(?:\/[a-z-]+){1,2})$/.test(n.go)) bad(`${q}.go`, 'must be a page of the app');
      text(n.name, `${q}.name`);
      return String(n.item);
    }), `${p}.next`);
    return { phase, minutes: long(o.minutes, `${p}.minutes`) };
  });
  unique(parts.map(x => String(x.phase)), 'mock.parts');
  if (parts.reduce((t, x) => t + x.minutes, 0) > long(m.minutes, 'mock.minutes')) bad('mock.minutes', 'is less than the parts together');
  return errors;
}

/** Every line needs its own MP3, and every MP3 its line. `files` maps file names to what is in them. */
export function checkAudio(exam: Exam, files: ReadonlyMap<string, Uint8Array>): string[] {
  const errors: string[] = [], wanted = new Set(linesOf(exam).map(l => `${l.id}.mp3`));
  for (const f of wanted) {
    const b = files.get(f);
    if (!b) errors.push(`audio ${f} is missing`);
    else if (b.length < 500 || !((b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) || (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33))) errors.push(`audio ${f} is not an MP3 file`);
  }
  for (const f of files.keys()) if (f.endsWith('.mp3') && !wanted.has(f)) errors.push(`audio ${f} belongs to no line`);
  return errors;
}
