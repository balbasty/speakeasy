// Checks the content before every build. Usage: node scripts/validate.ts
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { PHASES, linesOf, type Exam } from '../src/app/lib/types.ts';
import { checkAudio, checkExam } from './check-exam.ts';
import { clipsOf, type General } from '../src/app/general/types.ts';
import { checkGeneral, checkGeneralAudio } from './check-general.ts';
import { checkExamples } from './check-examples.ts';

const CONTENT = 'content/gese-7.json', EXAMPLES = 'content/understand/gese-7.json', AUDIO = 'public/audio/gese-7', GENERAL = 'content/general.json', GENERAL_AUDIO = 'public/audio/general';
const fail = (errors: string[]): never => { console.error(errors.join('\n')); console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} in the content.`); process.exit(1); };

if (!existsSync(CONTENT)) fail([`${CONTENT} is missing`]);
const others = readdirSync('content').filter(f => f.endsWith('.json') && ![CONTENT, GENERAL].includes(`content/${f}`));
if (others.length) fail(others.map(f => `content/${f} is not an exam this app knows`));
let data: unknown;
try { data = JSON.parse(readFileSync(CONTENT, 'utf8')); } catch (e) { fail([`${CONTENT} cannot be read: ${(e as Error).message}`]); }
const errors = checkExam(data);
if (errors.length) fail(errors);
const exam = data as Exam, files = new Map((existsSync(AUDIO) ? readdirSync(AUDIO) : []).map(f => [f, readFileSync(`${AUDIO}/${f}`)]));
let examples: unknown;
try { examples = JSON.parse(readFileSync(EXAMPLES, 'utf8')); } catch (e) { fail([`${EXAMPLES} cannot be read: ${(e as Error).message}`]); }
const odd = checkExamples(examples, exam);
if (odd.length) fail(odd);
const missing = checkAudio(exam, files);
if (missing.length) fail(missing);
console.log(`${exam.name}: ${exam.interactive!.tasks.length} interactive tasks, ${exam.conversation.areas.flatMap(a => a.questions).length} questions, ${linesOf(exam).length} lines, all with sound.`);

let more: unknown;
try { more = JSON.parse(readFileSync(GENERAL, 'utf8')); } catch (e) { fail([`${GENERAL} cannot be read: ${(e as Error).message}`]); }
const wrong = checkGeneral(more);
if (wrong.length) fail(wrong);
const general = more as General, sounds = new Map((existsSync(GENERAL_AUDIO) ? readdirSync(GENERAL_AUDIO, { recursive: true, encoding: 'utf8' }) : []).filter(f => /\.\w+$/.test(f)).map(f => [f.replaceAll('\\', '/'), readFileSync(`${GENERAL_AUDIO}/${f}`)]));
const pages = new Set(['my-topic', 'practise/quiet', ...PHASES.map(p => `practise/${p}`), ...(['sounds', 'sentences', 'phrases'] as const).flatMap(k => general[k].map(t => `practise/${k}/${t.id}`))]);
const lost = exam.mock.parts.flatMap(p => p.next).filter(n => !pages.has(n.go));
if (lost.length) fail(lost.map(n => `mock: there is no page “${n.go}”`));
const silent = checkGeneralAudio(general, sounds);
if (silent.length) fail(silent);
console.log(`General practice: ${general.sounds.flatMap(t => t.pairs).length} word pairs, ${Object.keys(general.words).length} words, ${general.sentences.flatMap(t => t.items).length} sentences, ${general.phrases.flatMap(t => t.items).length} cues, ${general.points.length} people to understand, ${general.gaps.length} sentences with gaps, ${general.texts.flatMap(t => t.items).length} to read, ${clipsOf(general).length} sounds of ${([...sounds.values()].reduce((n, b) => n + b.length, 0) / 1e6).toFixed(1)} MB.`);
