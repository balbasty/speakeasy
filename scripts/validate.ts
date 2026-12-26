// Checks the content before every build. Usage: node scripts/validate.ts
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { linesOf, type AnyExam, type Area } from '../src/app/lib/types.ts';
import { RULES, checkAudio, checkExam } from './check-exam.ts';
import { checkContent, wordList } from './check-content.ts';
import { clipsOf, type General } from '../src/app/general/types.ts';
import { checkGeneral, checkGeneralAudio } from './check-general.ts';
import { checkExamples } from './check-examples.ts';

const EXAMS = ['gese-7', 'gese-5'], GENERAL = 'content/general.json', GENERAL_AUDIO = 'public/audio/general', LIMIT = 20; // MB of sound for one exam
const fail = (errors: string[]): never => { console.error(errors.join('\n')); console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} in the content.`); process.exit(1); };
const read = (file: string): unknown => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return fail([`${file} cannot be read: ${(e as Error).message}`]); } };

const others = readdirSync('content').filter(f => f.endsWith('.json') && ![...EXAMS.map(e => `${e}.json`), 'general.json'].includes(f));
if (others.length) fail(others.map(f => `content/${f} is not an exam this app knows`));
const exams = EXAMS.map(name => {
  const file = `content/${name}.json`, data = existsSync(file) ? read(file) : fail([`${file} is missing`]), errors = checkExam(data);
  if (errors.length) fail(errors.map(e => `${name} ${e}`));
  const exam = data as AnyExam, folder = `public/audio/${name}`, list = `scripts/words-${name}.txt`;
  if (exam.id !== name) fail([`${file} is ${exam.id}`]);
  const odd = checkContent(exam, existsSync(list) ? wordList(readFileSync(list, 'utf8')) : undefined);
  if ('interactive' in exam) odd.push(...checkExamples(read(`content/understand/${name}.json`), exam));
  if (odd.length) fail(odd);
  const files = new Map((existsSync(folder) ? readdirSync(folder) : []).map(f => [f, readFileSync(`${folder}/${f}`)])), missing = checkAudio(exam, files).map(e => `${name} ${e}`), size = [...files.values()].reduce((n, b) => n + b.length, 0) / 1e6;
  for (const [f, b] of files) if (b.length < 5000) missing.push(`${name} audio ${f} is too short to be a sentence`);
  if (size > LIMIT) missing.push(`${name} audio is ${size.toFixed(1)} MB, and the limit is ${LIMIT}`);
  if (missing.length) fail(missing);
  console.log(`${exam.name}: ${'interactive' in exam ? `${exam.interactive.tasks.length} interactive tasks, ` : ''}${exam.conversation.areas.reduce((n, a) => n + a.questions.length, 0)} questions, ${linesOf(exam).length} lines, all with sound (${size.toFixed(1)} MB).`);
  return exam;
});
// Progress is stored by these ids, so two exams must not share one.
const owners = new Map<string, string>(), shared: string[] = [];
for (const e of exams) for (const id of [...('interactive' in e ? e.interactive.tasks.map(t => t.id) : []), ...(e.conversation.areas as Area<string, string>[]).flatMap(a => [a.id, ...a.questions.map(q => q.id)])]) { if (owners.has(id)) shared.push(`“${id}” is in ${owners.get(id)} and in ${e.id}`); owners.set(id, e.id); }
if (shared.length) fail(shared);

const more = read(GENERAL), wrong = checkGeneral(more);
if (wrong.length) fail(wrong);
const general = more as General, sounds = new Map((existsSync(GENERAL_AUDIO) ? readdirSync(GENERAL_AUDIO, { recursive: true, encoding: 'utf8' }) : []).filter(f => /\.\w+$/.test(f)).map(f => [f.replaceAll('\\', '/'), readFileSync(`${GENERAL_AUDIO}/${f}`)]));
const pages = new Set(['my-topic', 'practise/quiet', ...(['sounds', 'sentences', 'phrases'] as const).flatMap(k => general[k].map(t => `practise/${k}/${t.id}`))]);
const lost = exams.flatMap(e => e.mock.parts.flatMap(p => p.next).filter(n => !pages.has(n.go) && !RULES[e.id].phases.some(p => n.go === `practise/${p}`)).map(n => `${e.id} mock: there is no page “${n.go}”`));
if (lost.length) fail(lost);
const silent = checkGeneralAudio(general, sounds);
if (silent.length) fail(silent);
console.log(`General practice: ${general.sounds.flatMap(t => t.pairs).length} word pairs, ${Object.keys(general.words).length} words, ${general.sentences.flatMap(t => t.items).length} sentences, ${general.phrases.flatMap(t => t.items).length} cues, ${general.points.length} people to understand, ${general.gaps.length} sentences with gaps, ${general.texts.flatMap(t => t.items).length} to read, ${clipsOf(general).length} sounds of ${([...sounds.values()].reduce((n, b) => n + b.length, 0) / 1e6).toFixed(1)} MB.`);
