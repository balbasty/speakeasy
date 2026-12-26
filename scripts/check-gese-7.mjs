// Checks content/gese-7.json and its audio. Run: node scripts/check-gese-7.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { linesOf } from './exam-lines.mjs';

const root = resolve(import.meta.dirname, '..');
const exam = JSON.parse(readFileSync(join(root, 'content/gese-7.json'), 'utf8'));
const errors = [];
const check = (ok, message) => ok || errors.push(message);

const FUNCTIONS = ['advice', 'suggest', 'past', 'possible', 'elicit', 'agree'];
const AREAS = ['education', 'customs', 'places', 'produce', 'memories', 'pollution'];
const words = (text) => text.trim().split(/\s+/).length;
const isText = (v) => typeof v === 'string' && v.trim() !== '' && v === v.trim() && !/[’“”]| {2}/.test(v);

function keys(value, names, where) {
  const found = value && typeof value === 'object' ? Object.keys(value).sort().join() : typeof value;
  check(found === [...names].sort().join(), `${where}: has ${found}`);
}
function list(value, min, max, where, each) {
  if (!Array.isArray(value)) return check(false, `${where}: not a list`);
  check(value.length >= min && value.length <= max, `${where}: ${value.length} items, expected ${min} to ${max}`);
  value.forEach((item, i) => each(item, `${where}[${i}]`));
}
const text = (v, where) => check(isText(v), `${where}: empty, badly spaced or curly quotes`);
const line = (v, where) => {
  keys(v, ['id', 'text'], where);
  check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.id), `${where}: bad id ${v.id}`);
  text(v.text, where);
};
const phrase = (v, where) => {
  keys(v, ['text', 'use'], where);
  text(v.text, where);
  text(v.use, where);
};
const functions = (v, where) =>
  list(v, 1, 6, where, (f) => check(FUNCTIONS.includes(f), `${where}: unknown function ${f}`));

keys(exam, ['id', 'name', 'level', 'source', 'greeting', 'closing', 'mock', 'topic', 'interactive', 'conversation'], 'exam');
check(exam.id === 'gese-7' && exam.level === 'B2', 'exam: wrong id or level');
list(exam.greeting, 1, 5, 'greeting', line);
list(exam.closing, 1, 6, 'closing', line);

const { topic, interactive, conversation } = exam;
keys(topic, ['ideas', 'interruptions', 'model', 'phrases', 'checklist'], 'topic');
list(topic.ideas, 12, 12, 'ideas', (idea, where) => {
  keys(idea, ['title', 'points'], where);
  text(idea.title, where);
  list(idea.points, 4, 5, where, text);
});
list(topic.interruptions, 14, 14, 'interruptions', line);
keys(topic.model, ['title', 'text', 'notes'], 'topic model');
text(topic.model.text, 'topic model');
list(topic.model.notes, 2, 8, 'topic notes', text);

keys(interactive, ['tasks', 'phrases', 'checklist'], 'interactive');
list(interactive.tasks, 10, 10, 'tasks', (task) => {
  const at = `task ${task.id}`;
  keys(task, ['id', 'title', 'functions', 'prompt', 'replies', 'other', 'questions', 'model'], at);
  text(task.title, at);
  functions(task.functions, at);
  line(task.prompt, at);
  check(!task.prompt.text.includes('?'), `${at}: the prompt asks a question`);
  list(task.replies, 5, 6, `${at} replies`, (reply, where) => {
    keys(reply, ['about', 'line'], where);
    text(reply.about, where);
    line(reply.line, where);
  });
  list(task.other, 2, 3, `${at} other`, line);
  list(task.questions, 6, 8, `${at} questions`, (q, where) => {
    text(q, where);
    check(q.endsWith('?'), `${where}: not a question`);
  });
  list(task.model, 8, 12, `${at} model`, (turn, where) => {
    keys(turn, ['who', 'text'], where);
    text(turn.text, where);
    check(turn.who === (where.match(/\[(\d+)\]$/)[1] % 2 ? 'you' : 'examiner'), `${where}: wrong speaker`);
  });
  // The model talk must agree with what the examiner says in practice.
  const spoken = new Set([task.prompt, ...task.replies.map((r) => r.line), ...task.other].map((l) => l.text));
  for (const turn of task.model)
    check(turn.who === 'you' || spoken.has(turn.text), `${at}: the examiner never says "${turn.text}"`);
});
for (const f of FUNCTIONS)
  check(interactive.tasks.some((t) => t.functions.includes(f)), `interactive: no task for ${f}`);

keys(conversation, ['areas', 'phrases', 'checklist'], 'conversation');
check(conversation.areas.map((a) => a.id).join() === AREAS.join(), 'conversation: wrong areas');
for (const area of conversation.areas) {
  keys(area, ['id', 'title', 'words', 'questions'], area.id);
  list(area.words, 10, 12, `${area.id} words`, (w, where) => {
    keys(w, ['word', 'meaning'], where);
    text(w.word, where);
    text(w.meaning, where);
  });
  list(area.questions, 6, 6, `${area.id} questions`, (q) => {
    keys(q, ['id', 'ask', 'followUps', 'back', 'functions', 'model'], q.id);
    line(q.ask, q.id);
    list(q.followUps, 1, 2, `${q.id} follow-ups`, line);
    line(q.back, q.id);
    functions(q.functions, q.id);
    keys(q.model, ['text', 'notes'], q.id);
    text(q.model.text, q.id);
    list(q.model.notes, 2, 4, `${q.id} notes`, text);
    const n = words(q.model.text);
    check(n >= 60 && n <= 110, `${q.id}: model answer of ${n} words`);
  });
}
for (const [name, part] of Object.entries({ topic, interactive, conversation })) {
  list(part.phrases, 12, 14, `${name} phrases`, phrase);
  list(part.checklist, 8, 8, `${name} checklist`, text);
}

const lines = linesOf(exam);
const ids = [
  ...lines.map((l) => l.id),
  ...interactive.tasks.map((t) => t.id),
  ...conversation.areas.flatMap((a) => [a.id, ...a.questions.map((q) => q.id)]),
];
check(new Set(ids).size === ids.length, `repeated ids: ${ids.filter((id, i) => ids.indexOf(id) !== i)}`);

const audio = join(root, 'public/audio/gese-7');
const files = existsSync(audio) ? readdirSync(audio) : [];
const expected = new Set(lines.map((l) => `${l.id}.mp3`));
for (const file of expected) check(files.includes(file), `no audio: ${file}`);
for (const file of files) check(expected.has(file), `leftover audio: ${file}`);
const sizes = files.map((file) => statSync(join(audio, file)).size);
files.forEach((file, i) => check(sizes[i] > 5000, `audio too short: ${file}`));
const total = sizes.reduce((a, b) => a + b, 0) / 1e6;
check(total < 20, `audio is ${total.toFixed(1)} MB, the limit is 20`);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Content is fine: ${lines.length} lines, ${files.length} audio files, ${total.toFixed(1)} MB.`);
