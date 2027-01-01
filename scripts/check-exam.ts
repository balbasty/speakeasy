import { ROOMS, SCENES } from '../src/app/items/types.ts';
import { PICTURES } from '../src/app/ui/pictures.ts';
import { cardsFormat, roleFormat, timesOf } from './check-cards.ts';
import { heardFormat } from './check-heard.ts';
import { onceFormat } from './check-once.ts';
import { twiceFormat } from './check-twice.ts';
import { planFormat, readFormat } from './check-reading.ts';
import { sectionFormat } from './check-sections.ts';
import { listed } from './skills.ts';
import { chartFormat, figuresForm } from './check-charts.ts';
import { writeFormat } from './check-writing.ts';
import { HEARD, ONCE, READS, SECTIONS, STUDIES, SYLLABUS, TIERS, TWICE, isPaper, linesOf, type Exam, type ExamId, type Phase } from '../src/app/lib/types.ts';

type Obj = Record<string, unknown>;
const ID = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/; // also a file name, so nothing that a path or an address could trip over
const MANY = 1000;
interface Rules { level: string; functions: readonly string[]; areas: readonly string[]; phases: readonly Phase[]; points: [number, number]; led: boolean; asked: boolean; partner?: true; one?: true; computer?: true; partly?: { minutes: readonly number[]; whole: number }; heard?: { minutes: readonly number[]; whole: number }; once?: { minutes: readonly number[]; whole: number }; twice?: { minutes: readonly number[]; whole: number }; read?: { minutes: readonly number[]; whole: number; sections?: true; tiers?: true }; write?: { minutes: readonly number[]; whole: number }; cards?: true; figures?: true; from: string }
/**
 * What differs between the exams: a new one needs its line here, and one in SYLLABUS. `points`: how many each idea for a topic has. `from`: where its guide is.
 * `led`: the examiner leads the topic and names the subjects, so there are lines for that. `asked`: the topic is a talk with the examiner, who answers questions too.
 * `partner`: the exam is for two, so the lines of the other candidate say whose they are, and what the two decide has points to plan.
 * `one`: it is one conversation, so the mock exam has one clock, and its parts are ours. See `one` in MockPlan.
 * `partly`: the app has only some skills of the exam, and the content says which. The talk then has a time of its own, and three questions about each subject. `minutes` of each part, and of the `whole` exam with the other skills.
 * `heard`: it may have a listening with marked answers. `minutes` of each part, and of the `whole` sitting with its beginning and its end.
 * `once`: the same, where everything is heard once. See check-once.ts.
 * `twice`: made of stretches too, but heard twice. See check-twice.ts.
 * `read`: it may have a reading, which is a sitting of its own. See check-reading.ts. `sections`: the three of IELTS, and `tiers`: the three parts of Skills for English. See check-sections.ts.
 * `cards`: the talk has a card, a discussion goes on from it, and each subject of the questions about the learner is asked to its end. See check-cards.ts.
 * `computer`: a computer asks, and nobody is there. It has a tone after each question, a time for each answer, and a role card for the talk. See check-cards.ts.
 * `figures`: the learner gets a minute for notes, and talks about a figure on the screen.
 * `write`: it may have a writing, a sitting of its own too. See check-writing.ts. These skills come in any order. With all four nothing is missing, and `partly` goes. If the minutes of all parts make another number than `whole`, the content has that in `whole`.
 */
export const RULES: Record<ExamId, Rules> = {
  'gese-7': { ...SYLLABUS['gese-7']!, phases: ['topic', 'interactive', 'conversation'], points: [4, 5], led: false, asked: false, from: 'www.trinitycollege.com' },
  'gese-2': { ...SYLLABUS['gese-2']!, phases: ['personal', 'show', 'look', 'question'], points: [0, 0], led: false, asked: false, one: true, from: 'www.trinitycollege.com' },
  'gese-3': { ...SYLLABUS['gese-3']!, phases: ['personal', 'show', 'look', 'question'], points: [0, 0], led: false, asked: false, one: true, from: 'www.trinitycollege.com' },
  'gese-5': { ...SYLLABUS['gese-5']!, phases: ['topic', 'conversation'], points: [5, 5], led: true, asked: false, from: 'www.trinitycollege.com' },
  'languagecert-b1': { ...SYLLABUS['languagecert-b1']!, phases: ['personal', 'roleplay', 'decide', 'listening', 'talk'], points: [0, 0], led: false, asked: false, from: 'selt.languagecert.org' },
  'ielts-life-b1': { ...SYLLABUS['ielts-life-b1']!, phases: ['personal', 'talk', 'ask', 'recordings', 'decide', 'discuss'], points: [0, 0], led: false, asked: false, partner: true, from: 'ielts.org' },
  'languagecert-general': { ...SYLLABUS['languagecert-general']!, phases: ['personal', 'roleplay', 'aloud', 'talk'], points: [0, 0], led: false, asked: false, partly: { minutes: [2.5, 2, 3.5, 4], whole: 142 }, heard: { minutes: [5, 12, 8, 9], whole: 35 }, read: { minutes: [10, 12, 12, 16], whole: 50 }, write: { minutes: [18, 27], whole: 45 }, from: 'selt.languagecert.org' },
  'languagecert-academic': { ...SYLLABUS['languagecert-academic']!, phases: ['personal', 'roleplay', 'aloud', 'talk'], points: [0, 0], led: false, asked: false, partly: { minutes: [3, 2, 4, 5], whole: 154 }, figures: true, heard: { minutes: [5, 14, 10, 11], whole: 40 }, read: { minutes: [10, 12, 12, 16], whole: 50 }, write: { minutes: [20, 30], whole: 50 }, from: 'selt.languagecert.org' },
  'ielts-ukvi': { ...SYLLABUS['ielts-ukvi']!, phases: ['personal', 'talk', 'conversation'], points: [0, 0], led: false, asked: false, partly: { minutes: [4.5, 4, 4.5], whole: 165 }, cards: true, once: { minutes: [6, 7, 7, 8], whole: 30 }, read: { minutes: [20, 20, 20], whole: 60, sections: true }, write: { minutes: [20, 40], whole: 60 }, from: 'ielts.org' },
  'skills-b2': { ...SYLLABUS['skills-b2']!, phases: ['personal', 'talk'], points: [0, 0], led: false, asked: false, partly: { minutes: [9, 6], whole: 190 }, computer: true, twice: { minutes: [15, 13, 10], whole: 40 }, read: { minutes: [25, 25, 25], whole: 75, tiers: true }, write: { minutes: [20, 40], whole: 60 }, from: 'skillsforenglish.com' },
  'skills-b1': { ...SYLLABUS['skills-b1']!, phases: ['personal', 'talk'], points: [0, 0], led: false, asked: false, partly: { minutes: [8, 6], whole: 174 }, computer: true, twice: { minutes: [15, 13, 10], whole: 40 }, read: { minutes: [20, 20, 20], whole: 60, tiers: true }, write: { minutes: [20, 40], whole: 60 }, from: 'skillsforenglish.com' },
  'ise-2': { ...SYLLABUS['ise-2']!, phases: ['topic', 'interactive', 'conversation', 'report', 'reading', 'texts', 'sources', 'writing'], points: [4, 4], led: false, asked: true, from: 'www.trinitycollege.com' },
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
  const paragraphs = /^(?:topic\.model\.text|(?:notes|enquiry|briefing|tutorial|lecture|account)\.items\[\d+\]\.questions(?:\[\d+\])?\.groups\[\d+\]\.text|report\.recordings\[\d+\]\.text\.text|(?:words|missing|reading|texts|everyday|workplace|article|factual|research|argued|several|inform|extended)\.papers\[\d+\]\.(?:texts\[\d+\]|questions\[\d+\]\.groups\[\d+\])\.text|(?:sources|writing|chart)\.tasks\[\d+\]\.(?:model|given\.text))$/; // the only long texts
  const text = (x: unknown, p: string): string => {
    if (typeof x !== 'string' || !x.trim()) { bad(p, 'must be text'); return ''; }
    const line = paragraphs.test(p) ? x.replace(/\n\n?(?=\S)/g, ' ') : x;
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
  /** `by`: who says it, where that is not the examiner. The content must say so, and only there. */
  const line = (x: unknown, p: string, by?: string) => { if (x === undefined) return ''; const o = obj(x, p, ['id', 'text', ...(by ? ['by'] : [])]); if (by && o.by !== by) bad(`${p}.by`, `must be “${by}”`); id(o.id, `${p}.id`, lines); return text(o.text, `${p}.text`); };
  const texts = (x: unknown, p: string, least: number, most = MANY) => { const xs = list(x, p, least, most, text); unique(xs, p); return xs; };
  const phrases = (x: unknown, p: string) => unique(list(x, p, 1, MANY, (y, q) => { const o = obj(y, q, ['text', 'use']); text(o.use, `${q}.use`); return text(o.text, `${q}.text`); }), p);
  const functions = (x: unknown, p: string) => unique(list(x, p, 1, rules.functions.length, (y, q) => { if (!rules.functions.includes(y as never)) bad(q, `unknown function “${String(y)}”`); return String(y); }), p);
  const model = (o: Obj, p: string) => { text(o.text, `${p}.text`); texts(o.notes, `${p}.notes`, 1); };

  const holds = (...fields: string[]) => !!data && typeof data === 'object' && fields.some(f => f in data), listens = !!(rules.heard ?? rules.once ?? rules.twice) && holds('heard'), READ = rules.read?.tiers ? TIERS : rules.read?.sections ? SECTIONS : READS, reads = !!rules.read && holds(...READ), studies = reads && !!rules.read?.sections && holds(...STUDIES), writes = !!rules.write && holds('sources', 'writing'), charts = writes && !!rules.read?.sections && holds('chart'); // each is optional, like `fill`, and in any order
  const here = ['speaking', ...(listens ? ['listening'] : []), ...(reads ? ['reading'] : []), ...(writes ? ['writing'] : [])], misses = !!rules.partly && here.length < 4, sum = [...(rules.partly?.minutes ?? []), ...[rules.heard, rules.once, rules.twice, rules.read, rules.write].map(r => r?.whole ?? 0)].reduce((a, b) => a + b, 0), odd = !!rules.partly && !misses && rules.partly.whole !== sum; // `odd`: the provider names another number of minutes than the parts make
 
  const e = obj(data, '', ['id', 'name', 'level', 'source', 'greeting', 'closing', 'mock', ...(rules.partner ? ['partner'] : []), ...(misses ? ['partly'] : []), ...(odd ? ['whole'] : []), ...(rules.partly ? ['apart'] : []), ...(rules.cards ? ['short'] : []), ...(rules.computer ? ['computer', 'beep'] : []), ...(rules.phases.some(isPaper) ? ['paper'] : []), ...(data && typeof data === 'object' && 'fill' in data ? ['fill'] : []), ...(listens ? ['heard', ...(rules.once ? ONCE : rules.twice ? TWICE : HEARD)] : []), ...(reads || writes ? ['paper'] : []), ...(reads ? READ : []), ...(studies ? STUDIES : []), ...(writes ? ['sources', 'writing'] : []), ...(charts ? ['chart'] : []), ...rules.phases]);
  if (e.fill !== undefined) { // every line of it is optional
    const has = (o: unknown, names: string[]) => names.filter(n => !!o && typeof o === 'object' && n in o), f = obj(e.fill, 'fill', has(e.fill, ['again', 'goOn', 'sexual', 'insult', 'repeat']));
    for (const k of ['again', 'goOn'] as const) if (f[k] !== undefined) list(f[k], `fill.${k}`, 1, 6, (x, p) => { const o = obj(x, p, ['in', 'line']); list(o.in, `${p}.in`, 1, rules.phases.length, (y, q) => { if (!rules.phases.includes(y as Phase) || isPaper(y as Phase)) bad(q, 'must be a spoken part of this exam'); }); line(o.line, `${p}.line`); });
    line(f.sexual, 'fill.sexual'); line(f.insult, 'fill.insult'); line(f.repeat, 'fill.repeat');
  }
  const seconds = (x: unknown, p: string, least: number, most: number) => { if (!(Number.isInteger(x) && (x as number) >= least && (x as number) <= most)) bad(p, 'must be seconds'); };
  if (misses) { const o = obj(e.partly, 'partly', ['here', 'missing', 'minutes']); if (o.here !== listed(here)) bad('partly.here', here.length > 1 ? `must be “${listed(here)}”` : 'must be “speaking”, because all the parts here are spoken'); texts(o.missing, 'partly.missing', 4 - here.length, 4 - here.length).forEach((x, i) => { if (!['listening', 'reading', 'writing'].includes(x) || here.includes(x)) bad(`partly.missing[${i}]`, 'must be a skill that is not here'); }); if (o.minutes !== rules.partly!.whole) bad('partly.minutes', `must be ${rules.partly!.whole}`); }
  if (odd && e.whole !== rules.partly!.whole) bad('whole', `must be ${rules.partly!.whole}`);
  if (e.id !== exam) bad('id', `must be one of ${Object.keys(RULES).map(x => `“${x}”`).join(', ')}`);
  if (rules.computer) { if (e.computer !== true) bad('computer', 'must be true'); line(e.beep, 'beep'); }
  if (e.level !== rules.level) bad('level', `must be “${rules.level}”`);
  text(e.name, 'name');
  if (typeof e.source !== 'string' || !e.source.startsWith(`https://${rules.from}/`) || /\s/.test(e.source)) bad('source', `must be an https address at ${rules.from}`);
  list(e.greeting, 'greeting', 1, MANY, line);
  list(e.closing, 'closing', 1, MANY, line);

  if (rules.phases.includes('topic')) {
    const t = obj(e.topic, 'topic', ['ideas', ...led('least', 'advice', 'openers'), 'interruptions', ...led('invite'), ...(rules.led || rules.asked ? ['answers'] : []), ...(rules.asked ? ['advice', 'steps', 'example', 'ask'] : []), 'model', 'phrases', 'checklist']);
    unique(list(t.ideas, 'topic.ideas', 1, MANY, (x, p) => { const o = obj(x, p, ['title', 'points']); texts(o.points, `${p}.points`, ...rules.points); return text(o.title, `${p}.title`); }), 'topic.ideas');
    const asked = list(t.interruptions, 'topic.interruptions', 2, MANY, (x, p) => { line(x, p); return (x as Obj | null)?.id; });
    if (rules.led) {
      if (!(Number.isInteger(t.least) && (t.least as number) > 0 && (t.least as number) <= rules.points[1])) bad('topic.least', 'must be a number of points');
      if (!asked.includes(t.invite)) bad('topic.invite', 'is not a line of topic.interruptions');
      list(t.openers, 'topic.openers', rules.points[1], rules.points[1], line);
    }
    if (rules.led || rules.asked) { texts(t.advice, 'topic.advice', 1, 10); list(t.answers, 'topic.answers', 2, MANY, (x, p) => { const o = obj(x, p, ['about', 'line']); line(o.line, `${p}.line`); return text(o.about, `${p}.about`); }); }
    if (rules.asked) {
      list(t.steps, 'topic.steps', 2, 10, (x, p) => { const o = obj(x, p, ['title', 'text']); if (text(o.title, `${p}.title`) && !/\.$/.test(o.title as string)) bad(`${p}.title`, 'needs a full stop, because the text follows on the same line'); text(o.text, `${p}.text`); });
      if (t.example !== undefined) { const o = obj(t.example, 'topic.example', ['title', 'good', 'bad', 'why']); for (const f of ['title', 'bad', 'why']) text(o[f], `topic.example.${f}`); texts(o.good, 'topic.example.good', 3, 8); }
      texts(t.ask, 'topic.ask', 3, 10);
    }
    if (t.model !== undefined) { const m = obj(t.model, 'topic.model', ['title', 'text', 'notes']); text(m.title, 'topic.model.title'); model(m, 'topic.model'); }
    phrases(t.phrases, 'topic.phrases');
    texts(t.checklist, 'topic.checklist', 1, 30);
  }

  if (rules.phases.includes('interactive')) {
    const i = obj(e.interactive, 'interactive', ['tasks', 'phrases', 'checklist']);
    list(i.tasks, 'interactive.tasks', 1, MANY, (x, p) => {
      const o = obj(x, p, ['id', 'title', 'functions', 'prompt', 'replies', 'other', 'questions', 'model']);
      id(o.id, `${p}.id`, exercises); text(o.title, `${p}.title`); functions(o.functions, `${p}.functions`);
      const prompt = line(o.prompt, `${p}.prompt`), sentences = prompt.split(/[.!?…]+["”’)]*(?:\s+|$)/).filter(Boolean).length;
      if (prompt && (sentences < 2 || sentences > 3)) bad(`${p}.prompt`, `has ${sentences} sentences, but needs 2 or 3`);
      if (prompt.includes('?')) bad(`${p}.prompt`, 'must describe a situation, not ask a question');
      unique(list(o.replies, `${p}.replies`, 5, rules.asked ? 8 : 6, (y, q) => { const r = obj(y, q, ['about', 'line']); line(r.line, `${q}.line`); return text(r.about, `${q}.about`); }), `${p}.replies`);
      list(o.other, `${p}.other`, 2, 3, line);
      texts(o.questions, `${p}.questions`, 6, 8);
      list(o.model, `${p}.model`, 8, 12, (y, q) => { const m = obj(y, q, ['who', 'text']); if (m.who !== 'you' && m.who !== 'examiner') bad(`${q}.who`, 'must be “you” or “examiner”'); text(m.text, `${q}.text`); });
    });
    phrases(i.phrases, 'interactive.phrases');
    texts(i.checklist, 'interactive.checklist', 1, 30);
  }

  if (rules.phases.includes('conversation') && !rules.cards) {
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
  }

  /** A part that follows a script (lib/script.ts): its own fields, then what every part has. */
  const part = (name: Phase, fields: string[], read: (o: Obj) => void) => {
    if (!rules.phases.includes(name)) return;
    const o = obj(e[name], name, [...fields, 'phrases', 'checklist']);
    read(o); phrases(o.phrases, `${name}.phrases`); texts(o.checklist, `${name}.checklist`, name === 'show' ? 0 : 1, name === 'show' ? 0 : 30); // what the app has marked needs no list
  };
  const tools = () => ({ bad, obj, text, line, texts, list, sound: (x: unknown, p: string) => id(x, p, lines), exercise: (x: unknown, p: string) => id(x, p, exercises) });
  const some = (o: Obj, p: string, fields: string[], by?: string) => { for (const f of fields) line(o[f], `${p}.${f}`, by); }, other = rules.partner && 'partner', heard = (x: unknown, p: string) => line(x, p, other);
  const WHO = ['you', other || 'examiner'], turns = (x: unknown, p: string) => { list(x, p, 4, 12, (y, q) => { const n = obj(y, q, ['who', 'text']); if (!WHO.includes(n.who as string)) bad(`${q}.who`, `must be “${WHO.join('” or “')}”`); text(n.text, `${q}.text`); }); };
  /** What the partner says to each thing, and what the two could say. */
  const replies = (o: Obj, p: string) => { unique(list(o.replies, `${p}.replies`, 4, 5, (y, q) => { const n = obj(y, q, ['about', 'line']); heard(n.line, `${q}.line`); return text(n.about, `${q}.about`); }), `${p}.replies`); turns(o.model, `${p}.model`); };
  const introduced = !!rules.cards || !!rules.computer; // each subject has a line that names it, and is asked to its end
  part('personal', [...(introduced ? ['every'] : []), 'opening', ...(rules.computer ? ['openingSecs'] : []), 'subjects', 'areas', ...(other ? ['together'] : [])], o => {
    list(o.opening, 'personal.opening', 1, rules.computer ? 5 : 4, line); if (rules.computer) seconds(o.openingSecs, 'personal.openingSecs', 10, 10);
    if (other) { list(o.together, 'personal.together', 1, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'prompt', 'replies', 'other', 'model']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); replies(k, p); list(k.other, `${p}.other`, 3, 3, heard); }); if (o.subjects !== 0 || !Array.isArray(o.areas) || o.areas.length) bad('personal.areas', 'must be empty: the two ask each other'); return; }
    const areas = list(o.areas, 'personal.areas', 1, MANY, (x, p) => {
      const a = obj(x, p, ['id', 'title', ...(introduced ? ['intro'] : []), 'questions']);
      id(a.id, `${p}.id`, exercises); text(a.title, `${p}.title`); if (introduced) line(a.intro, `${p}.intro`);
      list(a.questions, `${p}.questions`, 1, MANY, (y, q) => { const k = obj(y, q, ['id', 'ask', 'model']); id(k.id, `${q}.id`, exercises); line(k.ask, `${q}.ask`); text(k.model, `${q}.model`); });
      return a.id;
    });
    if (introduced) { const v = obj(o.every, 'personal.every', ['first', ...(rules.cards ? ['check', 'start', 'between'] : ['secs'])]); if (rules.cards) { for (const f of ['check', 'start']) line(v[f], `personal.every.${f}`); list(v.between, 'personal.every.between', Number(o.subjects) - 1, MANY, line); } else { const own = timesOf(exam).secs; if (JSON.stringify(v.secs) !== JSON.stringify(own)) bad('personal.every.secs', `must be ${JSON.stringify(own)}`); } for (const f of texts(v.first, 'personal.every.first', 1)) if (!areas.includes(f)) bad('personal.every.first', `there is no subject “${f}”`); }
    if (!(Number.isInteger(o.subjects) && (o.subjects as number) > 0 && (o.subjects as number) <= areas.length)) bad('personal.subjects', 'must be a number of areas');
  });
  part('roleplay', ['plays', 'second', ...(rules.partly ? ['whole'] : [])], o => {
    line(o.second, 'roleplay.second'); if (rules.partly && o.whole !== true) bad('roleplay.whole', 'must be true');
    const starts = list(o.plays, 'roleplay.plays', 2, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'with', 'starts', 'task', 'scene', 'reply', 'model']);
      id(k.id, `${p}.id`, exercises); for (const f of ['title', 'with', 'task']) text(k[f], `${p}.${f}`); some(k, p, ['scene', 'reply']); list(k.model, `${p}.model`, 2, 2, text);
      if (k.starts !== 'examiner' && k.starts !== 'you') bad(`${p}.starts`, 'must be “examiner” or “you”');
      return k.starts;
    });
    for (const who of ['examiner', 'you']) if (!starts.includes(who)) bad('roleplay.plays', `none is started by “${who}”`);
  });
  part('decide', ['tasks', 'other', 'agreed', 'sooner'], o => {
    some(o, 'decide', ['agreed', 'sooner'], other); list(o.other, 'decide.other', other ? 4 : 2, MANY, heard); const count = other ? 3 : 6;
    list(o.tasks, 'decide.tasks', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', ...(other ? ['theme', 'points'] : []), 'prompt', 'options', 'model']);
      id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`);
      if (other) { text(k.theme, `${p}.theme`); const named = (xs: unknown) => (Array.isArray(xs) ? xs.map(y => (y as Obj | null)?.name) : []); for (const n of named(k.points)) if (named(k.options).includes(n)) bad(`${p}.points`, `“${String(n)}” is the name of an idea too, so its line would never be heard`); unique(list(k.points, `${p}.points`, 3, 3, (y, q) => { const n = obj(y, q, ['name', 'line']); heard(n.line, `${q}.line`); return text(n.name, `${q}.name`); }), `${p}.points`); }
      const pictures: string[] = [];
      unique(list(k.options, `${p}.options`, count, count, (y, q) => { const n = obj(y, q, ['name', 'picture', 'line']); heard(n.line, `${q}.line`); if (typeof n.picture !== 'string' || !Object.hasOwn(PICTURES, n.picture)) bad(`${q}.picture`, `there is no picture “${String(n.picture)}”`); pictures.push(String(n.picture)); return text(n.name, `${q}.name`); }), `${p}.options`);
      unique(pictures, `${p}.options`);
      turns(k.model, `${p}.model`);
    });
  });
  const hearings = new Set<unknown>(), themes = new Set<string>();
  part('listening', ['read', 'first', 'again', 'questions', 'texts'], o => {
    some(o, 'listening', ['read', 'first', 'again', 'questions']);
    list(o.texts, 'listening.texts', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'intro', 'text', 'questions']);
      id(k.id, `${p}.id`, exercises); hearings.add(k.id); text(k.title, `${p}.title`); line(k.intro, `${p}.intro`); const whole = line(k.text, `${p}.text`);
      list(k.questions, `${p}.questions`, 3, 3, (y, q) => { const n = obj(y, q, ['ask', 'answer', 'quote']); line(n.ask, `${q}.ask`); text(n.answer, `${q}.answer`); if (!whole.includes(text(n.quote, `${q}.quote`))) bad(`${q}.quote`, 'is not in the text'); });
    });
  });
  if (other) part('talk', ['prepare', 'notes', 'begin', 'thanks', 'topics'], o => {
    some(o, 'talk', ['notes', 'begin', 'thanks']); seconds(o.prepare, 'talk.prepare', 10, 300);
    list(o.topics, 'talk.topics', 1, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'prompt', 'asks', 'model']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); list(k.asks, `${p}.asks`, 3, 3, heard); model(obj(k.model, `${p}.model`, ['text', 'notes']), `${p}.model`); });
  });
  else if (rules.cards) cardsFormat(e, tools(), part);
  else if (rules.computer) roleFormat(e, tools(), part);
  else if (rules.partly) part('talk', [...(rules.figures ? ['prepare'] : []), 'most', 'notes', 'begin', 'thanks', 'topics'], o => {
    some(o, 'talk', ['notes', 'begin', 'thanks']); seconds(o.most, 'talk.most', 60, 180); if (Number(o.most) % 30) bad('talk.most', 'must be whole or half minutes'); if (rules.figures && o.prepare !== 60) bad('talk.prepare', 'must be 60');
    list(o.topics, 'talk.topics', 1, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'prompt', ...(rules.figures ? ['figures'] : []), 'asks', 'model']); if (rules.figures) figuresForm(tools()).figures(k.figures, `${p}.figures`); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); list(k.asks, `${p}.asks`, 3, 3, line); model(obj(k.model, `${p}.model`, ['text', 'notes']), `${p}.model`); });
  });
  else part('talk', ['notes', 'begin', 'thanks', 'topics', 'more'], o => {
    some(o, 'talk', ['notes', 'begin', 'thanks']); list(o.more, 'talk.more', 1, MANY, line);
    const after = new Set(list(o.topics, 'talk.topics', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'after', 'prompt', 'followUp', 'model']);
      id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); some(k, p, ['prompt', 'followUp']); if (!hearings.has(k.after)) bad(`${p}.after`, `there is no text “${String(k.after)}”`);
      if (k.model !== undefined) model(obj(k.model, `${p}.model`, ['text', 'notes']), `${p}.model`);
      return k.after;
    }));
    for (const h of hearings) if (!after.has(h)) bad('talk.topics', `none comes after “${String(h)}”`); // the exam would have no subject for it
  });

  part('aloud', ['prepare', 'look', 'begin', 'thanks', 'main', 'passages'], o => {
    some(o, 'aloud', ['look', 'begin', 'thanks', 'main']); seconds(o.prepare, 'aloud.prepare', 10, 60);
    list(o.passages, 'aloud.passages', 1, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'text', 'main', 'asks']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.text, `${p}.text`); text(k.main, `${p}.main`); list(k.asks, `${p}.asks`, 3, 3, (y, q) => { const n = obj(y, q, ['ask', 'model']); line(n.ask, `${q}.ask`); text(n.model, `${q}.model`); }); });
  });
  part('ask', ['listen', 'thanks', 'talks', 'other'], o => {
    some(o, 'ask', ['listen', 'thanks']); list(o.other, 'ask.other', 2, MANY, heard);
    list(o.talks, 'ask.talks', 1, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'prompt', 'text', 'replies', 'model']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); heard(k.text, `${p}.text`); replies(k, p); });
  });
  part('recordings', ['first', 'second', 'secondPartner', 'again', 'forPartner', 'forYou', 'now', 'pairs'], o => {
    some(o, 'recordings', ['first', 'second', 'secondPartner', 'again', 'forPartner', 'forYou', 'now']);
    list(o.pairs, 'recordings.pairs', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'theme', 'intro', 'choices', 'recordings']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); themes.add(text(k.theme, `${p}.theme`)); const intro = line(k.intro, `${p}.intro`), choices = texts(k.choices, `${p}.choices`, 3, 3);
      for (const c of choices) if (!intro.includes(c)) bad(`${p}.intro`, `does not name “${c}”`);
      const right = list(k.recordings, `${p}.recordings`, 2, 2, (y, q) => { const n = q.endsWith('[1]');
        const r = obj(y, q, ['text', 'answer', 'questions', ...(n ? ['partner'] : [])]), whole = line(r.text, `${q}.text`, 'recording'); if (n) heard(r.partner, `${q}.partner`); if (!choices.includes(r.answer as string)) bad(`${q}.answer`, 'is not one of the choices');
        list(r.questions, `${q}.questions`, 2, 2, (z, s) => { const c = obj(z, s, ['ask', 'answer', 'quote', ...(n ? [] : ['partner'])]); line(c.ask, `${s}.ask`); text(c.answer, `${s}.answer`); if (!n) heard(c.partner, `${s}.partner`); if (!whole.includes(text(c.quote, `${s}.quote`))) bad(`${s}.quote`, 'is not in the text'); });
        return String(r.answer);
      });
      unique(right, `${p}.recordings`);
    });
  });
  part('discuss', ['other', 'talks'], o => {
    list(o.other, 'discuss.other', 4, MANY, heard);
    list(o.talks, 'discuss.talks', 1, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'theme', 'prompt', 'replies', 'prompts', 'model']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); list(k.prompts, `${p}.prompts`, 1, 3, line); replies(k, p); });
  });
  const drawn = (x: unknown, p: string) => { if (![...SCENES, ...ROOMS].includes(x as never)) bad(p, `there is no drawing “${String(x)}”`); }, whole = (x: unknown, p: string, most: number) => { if (!(Number.isInteger(x) && (x as number) > 0 && (x as number) <= most)) bad(p, 'must be a number of questions'); };
  part('show', ['picture', 'card', 'asks', 'sets'], o => {
    some(o, 'show', ['picture', 'card']); list(o.asks, 'show.asks', 2, 2, (x, p) => whole(x, p, 6));
    const kinds = list(o.sets, 'show.sets', 2, MANY, (x, p) => {
      const scene = !!x && typeof x === 'object' && 'scene' in x, k = obj(x, p, ['id', 'title', ...(scene ? ['scene'] : []), 'spots', 'asks']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); if (scene) drawn(k.scene, `${p}.scene`);
      const names = list(k.spots, `${p}.spots`, 4, 16, (y, q) => { const s = obj(y, q, ['name', ...(scene ? ['x', 'y', 'tell'] : [])]); if (scene) { for (const f of ['x', 'y']) if (!(typeof s[f] === 'number' && (s[f] as number) >= 0 && (s[f] as number) <= 100)) bad(`${q}.${f}`, 'must be from 0 to 100'); text(s.tell, `${q}.tell`); } return text(s.name, `${q}.name`); });
      unique(names, `${p}.spots`); if (scene && names.some((n, i) => n !== String.fromCharCode(65 + i))) bad(`${p}.spots`, 'must be called A, B, C and so on');
      unique(list(k.asks, `${p}.asks`, 2, MANY, (y, q) => { const a = obj(y, q, ['ask', 'answer']); line(a.ask, `${q}.ask`); if (!names.includes(a.answer as string)) bad(`${q}.answer`, 'is not among the things to tap'); return String(a.answer); }), `${p}.asks`);
      return scene;
    });
    if (!kinds.includes(true) || !kinds.includes(false)) bad('show.sets', 'needs a picture and a card: a full exam has one of each');
  });
  part('look', ['first', 'asks', 'pictures'], o => {
    line(o.first, 'look.first'); whole(o.asks, 'look.asks', 10);
    list(o.pictures, 'look.pictures', 2, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'scene', 'questions']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); drawn(k.scene, `${p}.scene`); list(k.questions, `${p}.questions`, 1, MANY, (y, q) => { const n = obj(y, q, ['id', 'ask', 'model']); id(n.id, `${q}.id`, exercises); line(n.ask, `${q}.ask`); text(n.model, `${q}.model`); }); });
  });
  part('question', ['asks', 'other', 'chats'], o => {
    whole(o.asks, 'question.asks', 5); list(o.other, 'question.other', 3, MANY, line);
    list(o.chats, 'question.chats', 1, MANY, (x, p) => { const k = obj(x, p, ['id', 'title', 'prompt', 'replies', 'model']); id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); line(k.prompt, `${p}.prompt`); replies(k, p); });
  });
  // In a full exam, the recordings, the plan and the discussion share a theme.
  if (rules.phases.includes('recordings')) for (const [name, all] of [['decide', (e.decide as Obj | undefined)?.tasks], ['discuss', (e.discuss as Obj | undefined)?.talks]] as const) for (const t of themes) if (!Array.isArray(all) || !all.some(x => (x as Obj)?.theme === t)) bad(name, `has nothing for the theme “${t}”`);
  if (rules.partner) { const o = obj(e.partner, 'partner', ['name', 'goOn']); text(o.name, 'partner.name'); list(o.goOn, 'partner.goOn', 2, 5, line); }

  part('report', ['first', 'ask', 'tell', 'recordings'], o => {
    some(o, 'report', ['first', 'ask', 'tell']);
    list(o.recordings, 'report.recordings', 1, MANY, (x, p) => {
      const k = obj(x, p, ['id', 'title', 'subject', 'speaker', 'text', 'gist', 'again', 'points', 'model']);
      id(k.id, `${p}.id`, exercises); for (const f of ['title', 'subject', 'speaker', 'gist', 'model']) text(k[f], `${p}.${f}`); line(k.again, `${p}.again`); const whole = line(k.text, `${p}.text`);
      list(k.points, `${p}.points`, 1, 5, (y, q) => { const g = obj(y, q, ['heading', 'items']); text(g.heading, `${q}.heading`); list(g.items, `${q}.items`, 1, 10, (z, r) => { const n = obj(z, r, ['point', 'proof']); text(n.point, `${r}.point`); if (!whole.includes(text(n.proof, `${r}.proof`))) bad(`${r}.proof`, 'is not in the text'); }); });
    });
  });

  if (listens) { if (rules.once) onceFormat(e, tools(), rules.once); else if (rules.twice) twiceFormat(e, tools(), rules.twice); else heardFormat(e, tools(), rules.heard!); }
  if (reads) { if (rules.read!.tiers) sectionFormat(e, tools(), TIERS); else (rules.read!.sections ? sectionFormat : readFormat)(e, tools()); } if (writes) writeFormat(e, tools()); if (reads || writes) planFormat(e, tools(), reads ? rules.read : undefined, writes ? rules.write : undefined, READ === READS ? undefined : READ, studies, charts); if (studies) sectionFormat(e, tools(), STUDIES); if (charts) chartFormat(e, tools());

  // Reading: each question has only one right answer, and the words of the text that show it.
  const several = new Map<unknown, Map<string, string>>(); // the texts of each paper with several, by letter
  for (const [name, count, first] of [['reading', 1, 1], ['texts', 4, 16]] as const) if (rules.phases.includes(name)) list(obj(e[name], name, ['papers']).papers, `${name}.papers`, 1, MANY, (x, p) => {
    const k = obj(x, p, ['id', 'title', 'subject', 'texts', 'questions']), many = count > 1, whole = new Map<string, string>(), numbers: unknown[] = [];
    id(k.id, `${p}.id`, exercises); text(k.title, `${p}.title`); text(k.subject, `${p}.subject`);
    list(k.texts, `${p}.texts`, count, count, (y, q) => {
      const facts = typeof y === 'object' && y !== null && 'facts' in y, t = obj(y, q, [...(many ? ['letter'] : []), 'kind', 'title', facts ? 'facts' : 'text']), said = [text(t.kind, `${q}.kind`), text(t.title, `${q}.title`)];
      if (!facts) said.push(text(t.text, `${q}.text`)); else { const f = obj(t.facts, `${q}.facts`, ['source', 'sections']); said.push(text(f.source, `${q}.facts.source`)); list(f.sections, `${q}.facts.sections`, 1, 6, (z, r) => { const c = obj(z, r, ['heading', 'rows']); said.push(text(c.heading, `${r}.heading`)); list(c.rows, `${r}.rows`, 1, 10, (w, v) => { const o = obj(w, v, ['label', 'value']); said.push(`${text(o.label, `${v}.label`)}: ${text(o.value, `${v}.value`)}`); }); }); }
      whole.set(many ? String(t.letter) : '', said.join('\n'));
    });
    if (many) { several.set(k.id, whole); if ([...whole.keys()].join('') !== 'ABCD') bad(`${p}.texts`, 'must be A, B, C and D'); }
    const because = (o: Obj, q: string, from = o.from) => { text(o.why, `${q}.why`); if (!(whole.get(many ? String(from) : '') ?? '').includes(text(o.proof, `${q}.proof`))) bad(`${q}.proof`, 'is not in its text'); };
    const from = many ? ['from'] : [];
    const kinds = list(k.questions, `${p}.questions`, 3, 3, (y, q) => {
      const type = (y as Obj | null)?.type;
      if (type === 'titles') {
        const o = obj(y, q, ['type', 'options', 'items', 'unused']), letters = list(o.options, `${q}.options`, 6, 6, (z, r) => { const c = obj(z, r, ['letter', 'text']); text(c.text, `${r}.text`); return String(c.letter); }), parts = [...whole.values()].join('').split('\n').slice(2).join('\n').split('\n\n');
        const right = list(o.items, `${q}.items`, 5, 5, (z, r) => { const c = obj(z, r, ['id', 'n', 'paragraph', 'answer', 'why', 'proof']); id(c.id, `${r}.id`, exercises); numbers.push(c.n); because(c, r); if (!parts[Number(c.paragraph) - 1]?.includes(String(c.proof))) bad(`${r}.proof`, 'is not in its paragraph'); return String(c.answer); });
        if (parts.length !== 5) bad(`${p}.texts`, 'must have five paragraphs');
        const rest = obj(o.unused, `${q}.unused`, ['letter', 'why']); text(rest.why, `${q}.unused.why`);
        if ([...right, String(rest.letter)].sort().join('') !== 'ABCDEF' || letters.join('') !== 'ABCDEF') bad(q, 'must use five of the titles A to F once, and leave one');
      } else if (type === 'which') list(obj(y, q, ['type', 'items']).items, `${q}.items`, 5, 5, (z, r) => { const c = obj(z, r, ['id', 'n', 'text', 'answer', 'why', 'proof']); id(c.id, `${r}.id`, exercises); numbers.push(c.n); text(c.text, `${r}.text`); because(c, r, c.answer); });
      else if (type === 'truths') {
        const o = obj(y, q, ['type', 'id', 'numbers', 'options']); id(o.id, `${q}.id`, exercises); numbers.push(...list(o.numbers, `${q}.numbers`, 5, 5, z => z));
        const all = list(o.options, `${q}.options`, 8, 8, (z, r) => { const c = obj(z, r, ['letter', 'text', 'correct', 'why', 'proof', ...from]); text(c.text, `${r}.text`); because(c, r); if (typeof c.correct !== 'boolean') bad(`${r}.correct`, 'must be true or false'); return c; });
        if (all.map(c => c.letter).join('') !== 'ABCDEFGH' || all.filter(c => c.correct).length !== 5) bad(q, 'must have eight statements, A to H, and five true ones');
      } else if (type === 'gaps') {
        const all = list(obj(y, q, ['type', 'groups']).groups, `${q}.groups`, 1, 5, (z, r) => { const g = obj({ heading: undefined, ...(z as Obj) }, r, ['heading', 'items']); if (g.heading !== undefined) text(g.heading, `${r}.heading`); return list(g.items, `${r}.items`, 1, 5, (w, v) => {
          const c = obj(w, v, ['id', 'n', 'sentence', 'answer', 'accept', 'why', 'proof', ...from]); id(c.id, `${v}.id`, exercises); numbers.push(c.n); because(c, v);
          const said = text(c.sentence, `${v}.sentence`).toLowerCase(), answer = text(c.answer, `${v}.answer`), accept = texts(c.accept, `${v}.accept`, 1, 20);
          if (said.split('___').length !== 2) bad(`${v}.sentence`, 'must have one gap, written ___');
          if (!accept.includes(answer)) bad(`${v}.accept`, 'does not hold the answer');
          if (accept.some(a => a.split(' ').length > 3)) bad(`${v}.accept`, 'has more than three words');
          if (!String(c.proof).toLowerCase().includes(answer.toLowerCase())) bad(`${v}.proof`, 'does not hold the answer');
          if (` ${said.replace(/[^\p{L}\p{N}_]+/gu, ' ')} `.includes(` ${answer.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `)) bad(`${v}.sentence`, 'gives the answer');
        }); });
        if (all.flat().length !== 5) bad(q, 'must have five gaps');
      } else bad(`${q}.type`, `unknown kind “${String(type)}”`);
      return type;
    });
    if (kinds.join() !== (many ? 'which' : 'titles') + ',truths,gaps') bad(`${p}.questions`, 'are not in the order of the exam');
    if (numbers.join() !== Array.from({ length: 15 }, (_, i) => first + i).join()) bad(`${p}.questions`, `must be numbered ${first} to ${first + 14}`);
  });
  for (const name of ['sources', 'writing'] as const) if (rules.phases.includes(name)) list(obj(e[name], name, ['tasks']).tasks, `${name}.tasks`, 1, MANY, (x, p) => {
    const k = obj(x, p, ['id', 'title', 'subject', 'genre', 'prompt', 'words', 'checklist', 'model', ...(name === 'sources' ? ['set', 'points'] : [])]);
    id(k.id, `${p}.id`, exercises); for (const f of ['title', 'subject', 'genre', 'prompt', 'model']) text(k[f], `${p}.${f}`); texts(k.checklist, `${p}.checklist`, 5, 12);
    const [least, most] = list(k.words, `${p}.words`, 2, 2, Number); if (!(least! > 0 && most! > least!)) bad(`${p}.words`, 'must be the least and the most');
    if (name !== 'sources') return;
    const from = several.get(k.set); if (!from) bad(`${p}.set`, `there is no paper “${String(k.set)}”`);
    list(k.points, `${p}.points`, 4, 12, (y, q) => { const o = obj(y, q, ['point', 'proof', 'from']); text(o.point, `${q}.point`); if (from && !(from.get(String(o.from)) ?? '').includes(text(o.proof, `${q}.proof`))) bad(`${q}.proof`, 'is not in its text'); });
  });

  const spoken: readonly Phase[] = rules.phases.filter(x => !isPaper(x)), written = rules.phases.filter(isPaper);
  const m = obj(e.mock, 'mock', ['minutes', 'start', ...(rules.one ? ['one'] : []), 'parts', 'end']), leads = new Set([e.greeting, e.closing].flatMap(x => (Array.isArray(x) ? x.map(l => (l as Obj | null)?.id) : [])));
  const known = (x: unknown, p: string) => { if (!leads.has(x)) bad(p, `“${String(x)}” is not a line of the greeting or the closing`); return String(x); };
  const long = (x: unknown, p: string) => (typeof x === 'number' && Number.isInteger(x * 2) && x > 0 && x <= 60 ? x : (bad(p, 'must be whole or half minutes'), 0));
  if (rules.one && m.one !== true) bad('mock.one', 'must be true');
  list(m.start, 'mock.start', 0, 5, known); // without any, the first part begins at once
   list(m.end, 'mock.end', 1, 5, known);
  const parts = list(m.parts, 'mock.parts', spoken.length, spoken.length, (x, p) => {
    const o = obj({ between: undefined, number: undefined, name: undefined, short: undefined, ...(x as Obj) }, p, ['phase', 'minutes', 'opening', 'between', 'number', 'name', 'short', 'next']), phase = o.phase as Phase;
    if (!spoken.includes(phase)) bad(`${p}.phase`, `unknown part “${String(phase)}”`);
    list(o.opening, `${p}.opening`, 1, 5, known);
    if (o.between !== undefined) known(o.between, `${p}.between`);
    if (o.number !== undefined && !/^\d{1,2}(?:[A-Z]| and \d{1,2})?$/.test(String(o.number))) bad(`${p}.number`, 'must be like “4”, “4A” or “1 and 2”');
    if (o.name !== undefined) text(o.name, `${p}.name`); if (o.short !== undefined) text(o.short, `${p}.short`);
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
  if (rules.partner || rules.partly) { if (parts.reduce((t, x) => t + x.minutes, 0) !== m.minutes) bad('mock.minutes', 'must be the parts together'); if (parts.map(x => x.phase).join() !== rules.phases.join()) bad('mock.parts', `must be in this order: ${rules.phases.join(', ')}`); }
  rules.partly?.minutes.forEach((n, i) => { if (parts[i]?.minutes !== n) bad(`mock.parts[${i}].minutes`, `must be ${n}`); });
  if (rules.partly) list(e.apart, 'apart', 1, MANY, (x, p) => { const ids = texts(x, p, 2); for (const y of ids) if (!exercises.has(y)) bad(p, `there is no “${y}”`); if (new Set(ids.map(y => (introduced && exercises.get(y)?.startsWith('personal.areas') ? y : (exercises.get(y) ?? y).split('.')[0]))).size !== ids.length) bad(p, 'has two of the same part, which are never drawn one after the other'); });
  if (written.length) {
    const w = obj(e.paper, 'paper', ['minutes', 'parts']), all = list(w.parts, 'paper.parts', written.length, written.length, (x, p) => {
      const o = obj({ name: undefined, ...(x as Obj) }, p, ['phase', 'minutes', 'name']); if (!written.includes(o.phase as never)) bad(`${p}.phase`, `unknown part “${String(o.phase)}”`); if (o.name !== undefined) text(o.name, `${p}.name`);
      return { phase: String(o.phase), minutes: long(o.minutes, `${p}.minutes`) };
    });
    unique(all.map(x => x.phase), 'paper.parts');
    if (all.reduce((t, x) => t + x.minutes, 0) !== (typeof w.minutes === 'number' && w.minutes <= 180 ? w.minutes : 0)) bad('paper.minutes', 'must be the parts together');
  }
  return errors;
}

/** Every line needs its own MP3, and every MP3 its line. `files` maps file names to what is in them. */
export const checkAudio = (exam: Exam, files: ReadonlyMap<string, Uint8Array>): string[] => checkSounds(linesOf(exam).map(l => l.id), files);
export function checkSounds(ids: readonly string[], files: ReadonlyMap<string, Uint8Array>): string[] {
  const errors: string[] = [], wanted = new Set(ids.map(id => `${id}.mp3`));
  for (const f of wanted) {
    const b = files.get(f);
    if (!b) errors.push(`audio ${f} is missing`);
    else if (b.length < 500 || !((b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) || (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33))) errors.push(`audio ${f} is not an MP3 file`);
  }
  for (const f of files.keys()) if (f.endsWith('.mp3') && !wanted.has(f)) errors.push(`audio ${f} belongs to no line`);
  return errors;
}
