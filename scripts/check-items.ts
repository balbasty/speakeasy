import { FORMS, formOf, placeOf, type Form } from '../src/app/items/forms.ts';
import { KINDS } from '../src/app/items/kinds.ts';
import { PLAYED, bareWord, isHeard, isMany, isPlayed, markOf, pairsOf, wordsOf, type Played } from '../src/app/items/mark.ts';
import { MOST } from '../src/app/items/run.ts';
import { SPOKEN, answersOf, hasSound, isSpoken, pointsOf, type Spoken } from '../src/app/items/say.ts';
import { answersTo, nounOf, questionIn, verdictOf, type Story } from '../src/app/items/story.ts';
import { WRITTEN, isWritten, sentencesIn, type Written } from '../src/app/items/text.ts';
import { KIND_IDS, SCENES, type Course, type Item, type Kind, type SectionId } from '../src/app/items/types.ts';
import { cutAt, inGaps } from '../src/app/lib/paper.ts';
import { figuresForm, fromFigures } from './check-charts.ts';
import { heardWords, saidIn } from './check-heard.ts';
import { isDoubtful, othersFor } from './spellings.ts';

/** Checks an exam of many short items. How many gaps and options an item has is our choice: Pearson does not say it. */
export const BANKED: readonly string[] = Object.keys(FORMS);
/** What differs from exam to exam. `levels`: those of its items. `words`: how long a recording is, by its kind. `models`: the same for a model. `minutes`: the official span of each section. `talks`: the level is A1, so two people talk before a question, and a picture needs only a few short sentences. */
interface Rules { talks?: true; fixed: { name: string; level: string; source: string }; levels: readonly string[]; words: Partial<Record<Kind, [number, number]>>; models: Partial<Record<Kind, [number, number]>>; minutes: Partial<Record<SectionId, [number, number]>> }
const RULES: Record<string, Rules> = {
  'pte-academic': {
    fixed: { name: 'PTE Academic UKVI', level: 'B2', source: 'https://www.pearsonpte.com/pte-academic-ukvi/' }, levels: ['B1', 'B2'],
    words: { repeat: [5, 20], retell: [160, 240], 'short-answer': [5, 25], discussion: [320, 420], situation: [35, 60] }, models: { figure: [60, 100], retell: [60, 100], discussion: [150, 230], situation: [50, 90] },
    minutes: { 'speaking-writing': [76, 84], reading: [23, 30], listening: [31, 39] },
  },
  'pte-home-a1': { // two people talk, and then there is one question. Its specification says 17 minutes and its page 22. With our times it is 16
    fixed: { name: 'PTE Home A1', level: 'A1', source: 'https://www.pearsonpte.com/pte-home/pte-home-a1/' }, levels: ['A1'], talks: true,
    words: { repeat: [3, 7], 'hear-answer': [18, 35] }, models: { picture: [15, 32] }, minutes: { 'speaking-listening': [16, 22] },
  },
  'pte-home-a2': { // as at B1. Its specification says 17 minutes and its page 22. With our times it is 16
    fixed: { name: 'PTE Home A2', level: 'A2', source: 'https://www.pearsonpte.com/pte-home/pte-home-a2/' }, levels: ['A2'],
    words: { repeat: [5, 10], retell: [45, 60] }, models: { picture: [35, 60], retell: [30, 45] }, minutes: { 'speaking-listening': [18, 25] },
  },
  'pte-home-b1': { // all lengths are our choice: Pearson does not say them
    fixed: { name: 'PTE Home B1', level: 'B1', source: 'https://www.pearsonpte.com/pte-home/pte-home-b1/' }, levels: ['B1'],
    words: { repeat: [6, 13], retell: [70, 100], 'hear-answer': [70, 100] }, models: { picture: [45, 80], retell: [40, 70] }, minutes: { 'speaking-listening': [22, 22] },
  },
};
/** The fields of the file that are always the same. */
const SAME = { greeting: [], closing: [], mock: { minutes: 0, start: [], end: [], parts: [] } };
/** From so many on, the whole bank is looked at too: whether the place, the length or the first word of an answer gives it away. */
const ENOUGH = 8, SHARE = 0.15;
/** Every kind that the app has: marked, written or spoken. */
type Checked = Played | Written | Spoken;
const ALL = [...PLAYED, ...WRITTEN, ...SPOKEN];
/** The fields of what is spoken, beside those of every item. */
const SAID: Record<Spoken['kind'], string[]> = { intro: ['prompt'], 'read-aloud': ['text'], repeat: ['recording'], figure: ['figure', 'points', 'model'], picture: ['scene', 'place', 'shows', 'points', 'model'], retell: ['recording', 'points', 'model'], 'hear-answer': ['recording', 'asks'], 'short-answer': ['recording', 'accept'], discussion: ['recording', 'points', 'model'], situation: ['text', 'recording', 'model'] };
type Obj = Record<string, unknown>;
type Bad = (what: string) => void;
const wordsIn = (s: string): number => s.replace(/\[\d+\]/g, 'x').split(/\s+/).filter(Boolean).length, isText = (x: unknown): x is string => typeof x === 'string';

/** Whether the item has the fields of its kind, each of the right type. Nothing else can be checked before that. */
function shaped(x: unknown, bad: Bad): x is Checked {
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
  if (!ALL.some(k => k === kind)) { no(`the kind “${String(kind)}” does not exist`); return false; }
  const o = obj(x, '', [...base, ...(SPOKEN.some(k => k === kind) ? SAID[kind as Spoken['kind']] : kind === 'order' ? ['parts', 'links', 'start'] : kind === 'gap-list' ? ['text', 'gaps'] : kind === 'gap-bank' ? ['text', 'gaps', 'spares'] : kind === 'hear-gaps' ? ['text', 'gaps', 'recording'] : kind === 'spot' ? ['text', 'wrong', 'recording'] : kind === 'dictation' ? ['text', 'recording'] : kind === 'hear-end' || kind === 'hear-summary' ? ['options', 'recording'] : kind === 'hear-all' || kind === 'hear-one' ? ['ask', 'options', 'recording'] : kind === 'sum-text' ? ['text', 'points', 'model'] : kind === 'sum-heard' ? ['points', 'model', 'recording'] : kind === 'essay' ? ['prompt', 'checklist', 'model'] : ['text', 'ask', 'options'])], typeof x === 'object' && x && 'recording' in x ? ['look', ...(kind === 'dictation' ? ['accept'] : [])] : []);
  const number = (n: unknown, at: string) => { if (!Number.isInteger(n) || (n as number) < 0) no(`${at} must be a whole number`); };
  text(o.id, 'id'); text(o.title, 'title'); for (const f of ['text', 'ask', 'prompt', 'model', 'scene', 'place', 'shows']) if (f in o) text(o[f], f); for (const f of ['points', 'checklist']) if (f in o) list(o[f], f, text);
  if (kind === 'short-answer') list(o.accept, 'accept', text);
  else if (kind === 'figure') { // by the same rules as the figures of LanguageCert Academic and IELTS Academic
    const wrong = (p: string, what: string) => { no(`${p} ${what}`); }, form = figuresForm({ bad: wrong, obj: (y, p, fields) => obj(y, `${p}: `, fields), text: (y, p) => { text(y, p); return isText(y) ? y : ''; }, list: (y, p, least, most, read) => { if (!Array.isArray(y)) { no(`${p} must be a list`); return []; } if (y.length < least || y.length > most) no(`${p}: ${y.length}, but it must be ${least} to ${most}`); return y.map((z, k) => read(z, `${p}[${k}]`)); } });
    form.figures([o.figure], 'figure');
  }
  else if (kind === 'order') { list(o.parts, 'parts', text); list(o.links, 'links', text); list(o.start, 'start', (n, at) => { if (!Number.isInteger(n)) no(`${at} must be a whole number`); }); }
  else if (kind === 'gap-list') list(o.gaps, 'gaps', (g, at) => { const y = obj(g, `${at}: `, ['options', 'answer', 'why', 'not']); list(y.options, `${at}.options`, text); text(y.answer, `${at}.answer`); text(y.why, `${at}.why`); for (const [k, v] of Object.entries(obj(y.not, `${at}.not: `, Array.isArray(y.options) ? y.options.filter(w => w !== y.answer).map(String) : []))) text(v, `${at}.not.${k}`); });
  else if (kind === 'gap-bank') { list(o.gaps, 'gaps', (g, at) => { const y = obj(g, `${at}: `, ['answer', 'why']); text(y.answer, `${at}.answer`); text(y.why, `${at}.why`); }); list(o.spares, 'spares', (g, at) => { const y = obj(g, `${at}: `, ['word', 'why']); text(y.word, `${at}.word`); text(y.why, `${at}.why`); }); }
  else if (kind === 'hear-gaps') list(o.gaps, 'gaps', (g, at) => { const y = obj(g, `${at}: `, ['answer'], ['accept']); text(y.answer, `${at}.answer`); if ('accept' in y) list(y.accept, `${at}.accept`, text); });
  else if (kind === 'spot') list(o.wrong, 'wrong', (g, at) => { const y = obj(g, `${at}: `, ['at', 'said']); number(y.at, `${at}.at`); text(y.said, `${at}.said`); });
  else if (kind === 'dictation') { if ('accept' in o) { const y = o.accept; if (typeof y !== 'object' || !y || Array.isArray(y)) no('accept must be an object'); else for (const [w, l] of Object.entries(y)) list(l, `accept.${w}`, text); } }
  else if ('options' in o) { list(o.options, 'options', (g, at) => { const y = obj(g, `${at}: `, ['text', 'why'], ['correct', 'proof']); text(y.text, `${at}.text`); text(y.why, `${at}.why`); if ('correct' in y && y.correct !== true) no(`${at}.correct can only be true. Leave it out for a wrong one`); if ('proof' in y) text(y.proof, `${at}.proof`); }); }
  const sound = (x: unknown, p = '') => {
    const r = obj(x, `${p}recording: `, ['id', 'speakers', 'turns']); text(r.id, `${p}recording.id`);
    list(r.speakers, `${p}speakers`, (g, at) => { const y = obj(g, `${at}: `, ['sex']); if (y.sex !== 'f' && y.sex !== 'm') no(`${at}.sex must be “f” or “m”`); });
    list(r.turns, `${p}turns`, (g, at) => { const y = obj(g, `${at}: `, ['by', 'text']); number(y.by, `${at}.by`); if (Array.isArray(r.speakers) && Number(y.by) >= r.speakers.length) no(`${at}.by is not one of the speakers`); text(y.text, `${at}.text`); });
  };
  if ('recording' in o) { sound(o.recording); if ('look' in o) number(o.look, 'look'); }
  if (kind === 'hear-answer') list(o.asks, 'asks', (q, at) => { const y = obj(q, `${at}: `, ['recording', 'accept'], ['not']); sound(y.recording, `${at}.`); list(y.accept, `${at}.accept`, text); if ('not' in y) list(y.not, `${at}.not`, text); });
  return ok;
}

/** One item, by the rules of its kind. */
function one(i: Checked, rules: Rules, bad: Bad): void {
  const within = (what: string, n: number, least: number, most: number) => { if (n < least || n > most) bad(`${what}: ${n}, but it must be ${least === most ? least : `${least} to ${most}`}`); };
  const why = (w: string, at: string) => within(`letters in ${at}`, w.length, 15, 160), different = (all: readonly string[], what: string) => { if (new Set(all.map(w => w.toLowerCase())).size < all.length) bad(`two ${what} are the same`); };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.id)) bad('the id needs lower-case letters, digits and single hyphens'); within('letters in the id', i.id.length, 2, 16); within('letters in the title', i.title.length, 2, 40); if (!rules.levels.includes(i.level)) bad(`the level must be ${rules.levels.join(' or ')}`);
  if (isWritten(i)) return written(i, bad, within, different);
  if (isSpoken(i)) return spoken(i, rules, bad, within, different);
  if (isHeard(i)) return heard(i, bad, within, why, different);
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

type Within = (what: string, n: number, least: number, most: number) => void;
/** What every recording needs. */
function recorded(i: Extract<Checked, { recording: unknown }>, bad: Bad, within: Within): void {
  const { recording: r } = i, said = saidIn(r);
  if (r.id !== i.id) bad('the recording must have the id of its item'); if (/\d|[[\]]/.test(said)) bad('the recording has figures or brackets, and nobody can say them'); if (i.look !== undefined) within('seconds to look', i.look, 3, 30);
  if (new Set(r.turns.map(t => t.by)).size < r.speakers.length) bad('one of the speakers says nothing'); if (r.turns.some((t, k) => k && t.by === r.turns[k - 1]!.by)) bad('two turns in a row have the same speaker'); if (i.kind === 'discussion') { if (r.speakers.length !== 3 || new Set(r.speakers.map(s => s.sex)).size < 2) bad('a discussion needs three people, and not all of them women or men'); }
  else if (r.speakers.length > 2 || (r.speakers.length === 2 && r.speakers[0]!.sex === r.speakers[1]!.sex)) bad('two people who talk must be a woman and a man, so that they can be told apart');
}
/** Something to say. Only a person can judge it, so the points and the model must be there, and right. Lengths: those of the test, or our choice where nobody gives them. */
function spoken(i: Spoken, { words, models, talks }: Rules, bad: Bad, within: Within, different: (all: readonly string[], what: string) => void): void {
  const points = pointsOf(i), said = hasSound(i) ? saidIn(i.recording) : ''; if (hasSound(i)) { recorded(i, bad, within); within('words in the recording', wordsIn(said), ...words[i.kind]!); if (!/[.?!]$/.test(said)) bad('the last sentence has no end'); }
  if ((i.kind === 'repeat' || i.kind === 'short-answer' || i.kind === 'retell' || i.kind === 'situation' || (i.kind === 'hear-answer' && !talks)) && i.recording.speakers.length !== 1) bad('one person speaks here');
  if (i.kind === 'hear-answer') asked(i, !!talks, bad, within, different);
  if ('points' in i) { within('main points', points.length, 3, 6); different(points, 'main points'); for (const p of points) if (!/^\p{Lu}.*\.$/u.test(p)) bad(`“${p}” needs a capital letter and a full stop`); }
  if ('model' in i) within('words in the model', wordsIn(i.model.replace(/\n\n/g, ' ')), ...models[i.kind]!);
  if (i.kind === 'read-aloud') within('words in the text', wordsIn(i.text), 35, 60); if (i.kind === 'intro') within('words in the question', wordsIn(i.prompt), 15, 70);
  if (i.kind === 'situation' && said !== i.text.replace(/\n\n/g, ' ')) bad('the text is not what is said');
  if (i.kind === 'figure') fromFigures('', { prompt: '', model: `${i.model} ${i.points.join(' ')}` }, [i.figure], (p, what) => { bad(`${p.trim()} ${what}`); });
  if (i.kind === 'picture') { // the page names the place before anybody has spoken, and nothing else
    if (!SCENES.some(s => s === i.scene)) bad(`there is no picture “${i.scene}”`); if (!/^(an?|the) \p{Ll}[\p{Ll} ]+$/u.test(i.place)) bad(`the place “${i.place}” must be like “a kitchen”`); within('words about what is in it', wordsIn(i.shows), 35, 100);
    if (talks) { if (!/\bThere (?:is|are)\b/.test(i.model)) bad('the model must have “There is” or “There are”'); const all = i.model.split(/(?<=\.) /); within('sentences in the model', all.length, 3, 4); for (const s of all) within('words in a sentence of the model', wordsIn(s), 3, 12); }
    else if (!/\bI can see\b/.test(i.model)) bad('the model must have “I can see”'); if (!talks && (i.model.match(/\b(?:is|are) (?:\p{Ll}+ )?\p{Ll}+ing\b/gu) ?? []).length < 2) bad('the model must say at least twice what somebody is doing'); if (!talks && !/\b(maybe|perhaps|probably|I think)\b/i.test(i.model)) bad('the model must have a guess, such as “maybe”');
  }
  if (i.kind === 'short-answer') {
    within('answers', i.accept.length, 1, 6); different(i.accept, 'answers'); const plain = (t: string) => ` ${t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
    for (const a of answersOf(i)) if (plain(i.title).includes(plain(a))) bad(`the title gives “${a}” away`); // a question may name it: “a library or a hospital?”
  }
}
/** The questions about a story. Nobody hears them twice, and what is typed is marked: so each has answers that the app knows as right, and that nothing else on the page or in the other questions gives away. */
function asked(i: Story, talks: boolean, bad: Bad, within: Within, different: (all: readonly string[], what: string) => void): void {
  const plain = (t: string) => ` ${t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `, said = plain(saidIn(i.recording)), teller = i.recording.speakers[0]!.sex; within('questions', i.asks.length, ...(talks ? [1, 1] : [3, 3]) as [number, number]);
  if (talks && i.recording.speakers.map(s => s.sex).sort().join('') !== 'fm') bad('a woman and a man talk here, so that everybody hears who says what');
  i.asks.forEach((q, k) => {
    const at = `question ${k + 1}`, r = q.recording, ask = saidIn(r), { best } = answersTo(q), key = plain(best).split(' ').filter(w => w.length > 2 && !['the', 'his', 'her', 'old', 'had', 'new', 'goes'].includes(w)), other = plain(`${i.title} ${i.asks.filter(x => x !== q).map(questionIn).join(' ')}`);
    if (r.id !== `${i.id}-${k + 1}`) bad(`${at}: the recording must be called ${i.id}-${k + 1}`); if (r.turns.length !== 1 || r.speakers.length !== 1) bad(`${at}: one person asks, in one turn`); if (!talks && r.speakers[0]?.sex === teller) bad(`${at}: whoever asks must sound different from whoever tells the story`);
    within(`words in ${at}`, wordsIn(ask), 4, 16); if (!/\?$/.test(ask)) bad(`${at} has no question mark`); if (/[\d[\]]/.test(ask)) bad(`${at} has figures or brackets, and nobody can say them`);
    within(`answers to ${at}`, q.accept.length, 1, 16); different(q.accept, `answers to ${at}`); for (const w of key) { if (!said.includes(` ${w} `)) bad(`${at}: “${w}” is not in the ${nounOf(i)}`); if (other.includes(` ${w} `)) bad(`${at}: the title or another question gives “${w}” away`); }
    for (const a of q.accept) if (verdictOf(q, a).is !== 'right') bad(`${at}: “${a}” would not be marked as right`);
    for (const w of q.not ?? []) { if (verdictOf(q, w).is !== 'wrong') bad(`${at}: “${w}” is in \`not\`, and would be right`); if (verdictOf({ ...q, not: [] }, w).is === 'wrong') bad(`${at}: “${w}” need not be in \`not\``); }
  });
}
/** Something to write. The model must do what the test asks for, and the learner sees how long the others are. */
function written(i: Written, bad: Bad, within: Within, different: (all: readonly string[], what: string) => void): void {
  const list = i.kind === 'essay' ? i.checklist : i.points, model = wordsIn(i.model.replace(/\n\n/g, ' ')); different(list, i.kind === 'essay' ? 'lines of the checklist' : 'main points'); within(i.kind === 'essay' ? 'lines of the checklist' : 'main points', list.length, ...(i.kind === 'essay' ? [5, 8] : [3, 6]) as [number, number]);
  for (const l of list) if (!/^\p{Lu}.*\.$/u.test(l)) bad(`“${l}” needs a capital letter and a full stop`);
  if (i.kind === 'sum-text') { const { count, closed } = sentencesIn(i.model); within('words in the text', wordsIn(i.text), 180, 300); within('words in the model', model, 25, 75); if (count !== 1 || !closed) bad('the model must be one sentence with a full stop'); }
  else if (i.kind === 'essay') { within('words in the question', wordsIn(i.prompt), 15, 70); within('words in the model', model, 200, 300); }
  else { recorded(i, bad, within); within('words in the recording', wordsIn(saidIn(i.recording)), 140, 260); within('words in the model', model, 50, 70); }
}

/** Something heard once. The page and the recording must agree word for word, but for what is meant to differ: nobody hears it twice. */
function heard(i: Extract<Played, { recording: unknown }>, bad: Bad, within: (what: string, n: number, least: number, most: number) => void, why: (w: string, at: string) => void, different: (all: readonly string[], what: string) => void): void {
  const { recording: r } = i, said = saidIn(r), all = wordsOf(said), low = (w: string) => bareWord(w).toLowerCase(), both = (words: readonly string[], w: string) => { for (const o of othersFor(low(w))) if (!words.includes(o)) bad(`“${low(w)}” is also spelled “${o}”. Put it in \`accept\``); }, hidden: string[] = [];
  recorded(i, bad, within);
  if (i.kind === 'dictation') {
    const words = wordsOf(i.text), keys = words.map(low); hidden.push(...keys); within('words', words.length, 7, 13); if (said !== i.text) bad('the text is not what is said'); if (!/^\p{Lu}.*[.?]$/u.test(i.text)) bad('the text needs a capital letter and a full stop');
    for (const w of keys) { if (!/^[a-z]+('[a-z]+)?$/.test(w)) bad(`“${w}” is not a plain word`); if (heardWords('2 3 4 5 6 7 8 9 10 11 12 20 30 40 50 100 1000').split(' ').includes(w) && w !== 'one' && w !== '') bad(`“${w}” is a number, which some people write in figures`); both(i.accept?.[w] ?? [], w); if (isDoubtful(w) && !i.accept?.[w]) bad(`is “${w}” spelled in two ways? Say so in scripts/spellings.ts`); }
    for (const [w, more] of Object.entries(i.accept ?? {})) { if (!keys.includes(w)) bad(`\`accept\` has “${w}”, which is not in the sentence`); if (!more.length || more.includes(w) || more.some(x => !/^[a-z]+$/.test(x))) bad(`\`accept\` for “${w}” needs other spellings in small letters`); }
  } else if (i.kind === 'spot') {
    const shown = wordsOf(i.text), places = i.wrong.map(w => w.at); within('words in the text', shown.length, 40, 110); within('wrong words', places.length, 4, 7); if (places.some((p, k) => k && p < places[k - 1]! + 2)) bad('the wrong words must be in their order, and never side by side');
    if (shown.map((w, k) => (w === all[k] ? -1 : k)).filter(k => k >= 0).join() !== places.join() || shown.length !== all.length) bad('the text and the recording differ in other places than `wrong` says');
    for (const { at, said: s } of i.wrong) { const w = shown[at]; if (!w) { bad(`there is no word ${at}`); continue; } if (low(w) === s.toLowerCase() || othersFor(low(w)).includes(s)) bad(`“${s}” is the same word as in the text`); if (w.replace(bareWord(w), s) !== all[at]) bad(`the recording has “${all[at]}” at ${at}, and not “${s}”`); hidden.push(low(w), s.toLowerCase()); }
  } else if (i.kind === 'hear-gaps') {
    const found = cutAt(i.text).filter(x => typeof x === 'number'); within('words in the recording', all.length, 70, 140); within('gaps', i.gaps.length, 4, 6); if (found.join() !== i.gaps.map((_, k) => k + 1).join()) return bad(`the text has the gaps ${found.join(', ') || 'none'}, but it must have 1 to ${i.gaps.length}, in this order`);
    if (inGaps(i.text, n => i.gaps[n - 1]!.answer) !== said) bad('the text with its answers is not what is said'); different(i.gaps.map(g => g.answer), 'answers');
    for (const g of i.gaps) { if (!/^[a-z]+$/.test(g.answer)) bad(`“${g.answer}” is not one plain word`); const n = all.filter(w => low(w) === g.answer).length; if (n !== 1) bad(`“${g.answer}” is said ${n} times, so the gap is not the only place for it`); both(g.accept ?? [], g.answer); hidden.push(g.answer); }
  } else {
    const right = i.options.filter(o => o.correct), many = isMany(i), [least, most, few, options] = ({ 'hear-end': [45, 165, 3, 5], 'hear-all': [140, 260, 5, 7], 'hear-one': [90, 180, 4, 4], 'hear-summary': [140, 260, 4, 4] } as const)[i.kind]; within('words in the recording', all.length, least, most); within('options', i.options.length, few, options); within('right options', right.length, ...(many ? [2, 3] : [1, 1]) as [number, number]); different(i.options.map(o => o.text), 'options');
    if (i.kind === 'hear-summary') i.options.forEach((o, k) => within(`words in option ${k + 1}`, wordsIn(o.text), 25, 60)); else if (i.kind !== 'hear-end') for (const o of i.options) if (/\b(all|none|both) of (the above|these|them)\b/i.test(o.text)) bad(`“${o.text}” is about the other options`);
    if (i.kind === 'hear-end') { hidden.push(...i.options.flatMap(o => wordsOf(o.text).map(low))); if (/[.!?]$/.test(said)) bad('the last sentence is whole, so nothing is missing'); } else if (!/[.!?]$/.test(said)) bad('the last sentence has no end');
    if (i.kind === 'hear-end') for (const o of right) if (said.toLowerCase().includes(o.text.toLowerCase())) bad(`“${o.text}” is said, and it must be left out`);
    i.options.forEach((o, k) => { why(o.why, `the reason of option ${k + 1}`); if (!!o.proof !== !!o.correct) bad(`option ${k + 1}: ${many ? 'each right one needs a proof, and only those' : 'the right one needs a proof, and only that one'}`); if (o.proof && !r.turns.some(t => t.text.includes(o.proof!))) bad(`the proof of option ${k + 1} is not in the recording, word for word`); });
  }
  for (const w of i.title.split(/\s+/).map(low)) if (w.length > 3 && hidden.includes(w)) bad(`the title gives “${w}” away`);
}
/** What a learner has to hear, and a speech model did not: see listen-exam.mjs. A model may write a word in its other spelling, or without its accent. Every word of a sentence, the changed words, the answers, and the proof. */
export function unheardIn(i: Item | undefined, by: string): string[] {
  if (i?.kind === 'hear-answer') { const all = ` ${heardWords(by)} `; return i.asks.map(q => answersTo(q).best).filter(a => !heardWords(a).split(' ').filter(w => w.length > 2).every(w => all.includes(` ${w} `))); }
  if (!i || !isPlayed(i) || !isHeard(i)) return []; /* a talk to sum up has no words that decide */ const plain = (s: string) => heardWords(s.normalize('NFD').replace(/\p{M}/gu, '')), all = plain(by), missing = (w: string) => ![w, ...othersFor(w)].some(x => all.includes(plain(x)));
  return [...new Set(i.kind === 'dictation' ? wordsOf(i.text).map(bareWord) : i.kind === 'spot' ? i.wrong.map(w => w.said) : i.kind === 'hear-gaps' ? i.gaps.map(g => g.answer) : i.options.flatMap(o => o.proof ?? []))].filter(missing);
}

/** What only the bank as a whole shows. */
function together(all: readonly (Checked)[], bad: Bad): void {
  const bank = all.filter(isPlayed);
  const places = (what: string, all: number[]) => { if (all.length >= ENOUGH) for (let k = 0; k < 4; k++) { const n = all.filter(x => x === k).length; if (n / all.length < SHARE) bad(`${what}: the answer stands in place ${k + 1} only ${n} times of ${all.length}, and it must be at least ${Math.ceil(all.length * SHARE)}`); } };
  places('gap-list', bank.flatMap(i => (i.kind === 'gap-list' ? i.gaps.map(g => g.options.indexOf(g.answer)) : []))); places('one-right', bank.flatMap(i => (i.kind === 'one-right' ? [i.options.findIndex(o => o.correct)] : []))); places('hear-one and hear-summary', bank.flatMap(i => (i.kind === 'hear-one' || i.kind === 'hear-summary' ? [i.options.findIndex(o => o.correct)] : [])));
  const orders = bank.filter(i => i.kind === 'order'), listed = orders.filter(i => i.parts.some(p => /^(first|second|third|finally)\b/i.test(p))).length; if (orders.length >= ENOUGH && listed > orders.length / 3) bad(`order: ${listed} of ${orders.length} texts have a part that begins with “First”, “Second” or “Finally”`);
  for (const kind of ['all-right', 'one-right'] as const) {
    const items = bank.flatMap(i => (i.kind === kind ? [i] : [])), mean = (right: boolean) => { const all = items.flatMap(i => i.options.filter(o => !!o.correct === right).map(o => o.text.length)); return all.reduce((n, l) => n + l, 0) / all.length; }, [a, b] = [mean(true), mean(false)];
    if (items.length >= ENOUGH && Math.abs(a - b) > b / 5) bad(`${kind}: the right options have ${Math.round(a)} letters on average and the wrong ones ${Math.round(b)}. More than a fifth apart gives the answer away`);
  }
  const ids = new Map<string, number>(), titles = new Map<string, string>(); for (const i of all) { if (ids.has(i.id)) bad(`the id “${i.id}” is used twice`); ids.set(i.id, 1); const t = `${i.kind} ${i.title.toLowerCase()}`; if (titles.has(t)) bad(`${titles.get(t)} and ${i.id} have the same title`); titles.set(t, i.id); }
  const scenes = all.flatMap(i => (i.kind === 'picture' ? [i.scene] : [])); if (new Set(scenes).size < scenes.length) bad('a picture is there twice');
  // The state takes a score of at most 200 for one practice.
  const most = bank.map(i => markOf(i, {}).of).sort((a, b) => b - a).slice(0, MOST).reduce((n, x) => n + x, 0); if (most > 200) bad(`a round could give ${most} points, which cannot be stored`);
}

/** The sections of the test: each kind in its section, once, in the order of the test, as often as the test has it, and with enough items. All minutes are inside the official span. */
function courseFits(x: unknown, form: Form, { minutes }: Rules, bank: readonly Item[], bad: Bad): void {
  const parts = (x as Course | undefined)?.sections, ids = form.sections; if (x === undefined) return;
  if (!Array.isArray(parts) || parts.map(s => s?.id).join() !== ids.join()) return bad(`“course” must have the sections ${ids.join(', ')}`);
  for (const s of parts) {
    const [least, most] = minutes[s.id]!, kinds = KIND_IDS.filter(k => form.kinds[k]?.section === s.id), shared = kinds.some(k => form.kinds[k]!.clock.is === 'shared'); if (!(s.minutes >= least && s.minutes <= most)) bad(`course ${s.id}: ${s.minutes} minutes are outside ${least} to ${most}`);
    if (shared ? !Number.isInteger(s.clock) || s.clock! < 1 || s.clock! > s.minutes : s.clock !== undefined) bad(`course ${s.id}: the clock must be ${shared ? 'whole minutes, and no more than the section' : 'left out'}`);
    if (!Array.isArray(s.blocks) || s.blocks.map(b => b?.kind).join() !== kinds.join()) { bad(`course ${s.id}: the kinds must be ${kinds.join(', ')}`); continue; }
    for (const { kind, count } of s.blocks) { const [a, b] = placeOf(form, kind).inTest, has = bank.filter(i => i.kind === kind).length; if (!Number.isInteger(count) || count < a || count > b) bad(`course ${kind}: ${count} is not ${a} to ${b}, as in the test`); if (has < count) bad(`course ${kind}: the bank has only ${has}`); }
  }
}
/** The problems of such an exam, or none. */
export function checkItems(data: unknown): string[] {
  const errors: string[] = [], e = (typeof data === 'object' && data ? data : {}) as Obj, bank = Array.isArray(e.bank) ? e.bank as unknown[] : null;
  const id = BANKED.find(x => x === e.id) ?? BANKED[0]!, rules = RULES[id]!, form = formOf({ id }), fixed = { id, ...rules.fixed, ...SAME };
  for (const [f, is] of Object.entries(fixed)) if (JSON.stringify(e[f]) !== JSON.stringify(is)) errors.push(`“${f}” must be ${JSON.stringify(is)}`);
  for (const f of Object.keys(e)) if (f !== 'bank' && f !== 'course' && !Object.hasOwn(fixed, f)) errors.push(`unknown field “${f}”`);
  if (!bank?.length) return [...errors, '“bank” must be a list of items'];
  const good = bank.filter((x, k): x is Checked => { const at = `${String((x as Obj | null)?.id ?? `bank[${k}]`)}: `, bad: Bad = what => { errors.push(at + what); }; if (!shaped(x, bad)) return false; if (!form.kinds[x.kind]) { bad(`this test has no “${x.kind}”`); return false; } one(x, rules, bad); return true; });
  together(good, what => { errors.push(what); }); courseFits(e.course, form, rules, good, what => { errors.push(what); });
  return errors;
}
/** What the bank holds, for the log of the build. */
export const holdsOf = (e: { id: string; bank?: readonly Item[] }): string => ALL.filter(k => formOf(e).kinds[k]).map(k => `${(e.bank ?? []).filter(i => i.kind === k).length} of “${KINDS[k].name}”`).join(', ');
