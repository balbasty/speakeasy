// Checks the content before every build. Usage: node scripts/validate.ts
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { linesOf, type Exam } from '../src/app/lib/types.ts';
import { checkAudio, checkExam } from './check-exam.ts';
import { checkExamples } from './check-examples.ts';

const CONTENT = 'content/gese-7.json', EXAMPLES = 'content/understand/gese-7.json', AUDIO = 'public/audio/gese-7';
const fail = (errors: string[]): never => { console.error(errors.join('\n')); console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} in the content.`); process.exit(1); };

if (!existsSync(CONTENT)) fail([`${CONTENT} is missing`]);
const others = readdirSync('content').filter(f => f.endsWith('.json') && `content/${f}` !== CONTENT);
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
console.log(`${exam.name}: ${exam.interactive.tasks.length} interactive tasks, ${exam.conversation.areas.flatMap(a => a.questions).length} questions, ${linesOf(exam).length} lines, all with sound.`);
