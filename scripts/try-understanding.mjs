// Measures how well the app understands the test turns in test/understand. Needs the sentence model on disk:
//   node scripts/try-understanding.mjs --models <folder with Xenova/e5-small-v2> [--set held-out|held-out-2] [--heard <file>] [--list]
// --heard gives what a speech model wrote for each turn: { "turns-12": "...", "answers-3": "..." }, counted from 0.
// Choose settings with the development turns only. The held-out ones are for the final numbers.
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { env, pipeline } from '@huggingface/transformers';
import { followUpOrder } from '../src/understand/answer.ts';
import { Chooser, parts, SURE, SURE_GENERAL, textsOf } from '../src/understand/choose.ts';
import { asksAgain, asksBack, sentences } from '../src/understand/text.ts';

const { values: args } = parseArgs({ options: { models: { type: 'string' }, set: { type: 'string', default: 'dev' }, heard: { type: 'string' }, list: { type: 'boolean' } } });
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), { set } = args;
const exam = JSON.parse(read('content/gese-7.json')), examples = JSON.parse(read('content/understand/gese-7.json')).tasks;
const heard = args.heard && existsSync(args.heard) ? JSON.parse(readFileSync(args.heard, 'utf8')) : null;

env.localModelPath = args.models.replace(/\/?$/, '/'); env.allowRemoteModels = false;
const model = await pipeline('feature-extraction', 'Xenova/e5-small-v2', { dtype: 'q8', session_options: { intraOpNumThreads: 1 } });
const known = new Map(), vectors = t => known.get(t);
const learn = async texts => { for (const t of texts) if (!known.has(t)) known.set(t, (await model(`query: ${t}`, { pooling: 'mean', normalize: true })).data); };

let task;
const turns = read(`test/understand/turns-${set}.txt`).trim().split('\n').flatMap(l => {
  if (l.startsWith('#')) { task = exam.interactive.tasks.find(t => t.id === l.slice(2)); return []; }
  const at = l.indexOf(' | ');
  return [{ task, right: l.slice(0, at).split(','), text: l.slice(at + 3) }];
}).map((t, i) => ({ ...t, said: heard ? heard[`turns-${i}`] : t.text })).filter(t => t.said !== undefined);
const choosers = new Map(), results = [];
for (const t of turns) {
  if (!choosers.has(t.task.id)) { await learn(textsOf(examples[t.task.id])); choosers.set(t.task.id, new Chooser(t.task, examples[t.task.id], vectors)); }
  await learn(parts(t.said).map(p => p.text));
  const about = t.right.filter(r => /\d/.test(r)).map(r => t.task.replies[+r].about), general = t.right.includes('q') || t.right.includes('c'), again = t.right.includes('r');
  const u = asksAgain(t.said) ? { kind: 'again' } : choosers.get(t.task.id).understand(t.said, vectors);
  const shares = sentences(t.said).length ? choosers.get(t.task.id).shares(t.said, vectors) : [{ about: null, share: 0 }];
  const ok = u.kind === 'again' ? again : u.kind === 'reply' ? about.includes(u.about) : u.kind === 'general' && general;
  const what = u.kind === 'unsure' || u.kind === 'nothing' ? (u.guesses?.some(g => about.includes(g)) ? 'guesses include it' : general ? 'guesses, needs “something else”' : 'guesses without it') : ok ? 'answers, right' : u.kind === 'general' ? 'answers, wrong: a general reply' : 'answers, wrong: another reply';
  results.push({ t, u, what, share: shares[0].share, general: shares[0].about === null, top: again ? u.kind === 'again' : shares[0].about === null ? general : about.includes(shares[0].about) });
}
const count = {}, n = results.length, percent = x => `${(100 * x / n).toFixed(1)}%`;
for (const r of results) count[r.what] = (count[r.what] ?? 0) + 1;
console.log(`${set}, ${heard ? args.heard : 'typed'}: ${n} turns. First guess right: ${percent(results.filter(r => r.top).length)}`);
for (const [k, c] of Object.entries(count).sort()) console.log(`  ${k}: ${c} (${percent(c)})`);
for (const more of [-0.1, -0.05, 0, 0.05, 0.1, 0.2]) { const sure = results.filter(r => r.share >= more + (r.general ? SURE_GENERAL : SURE)); console.log(`  if sure at ${(SURE + more).toFixed(2)}${more ? ' ' : '*'}: right ${percent(sure.filter(r => r.top).length)}, wrong ${percent(sure.filter(r => !r.top).length)}`); }
if (args.list) for (const r of results) if (/wrong|without/.test(r.what)) console.log(`  - [${r.t.task.id}] ${r.t.said}${heard ? ` (said: ${r.t.text})` : ''}\n      ${r.what} ${r.share.toFixed(2)}: ${r.u.about ?? r.u.guesses?.join(' / ') ?? r.u.to}; right: ${r.t.right.map(x => r.t.task.replies[x]?.about ?? x).join(' / ')}`);

const questions = new Map(exam.conversation.areas.flatMap(a => a.questions).map(q => [q.id, q])), score = { 'asked back': [0, 0], 'follow-up': [0, 0], 'always the first follow-up': [0, 0] };
for (const [i, l] of read(`test/understand/answers-${set}.txt`).trim().split('\n').entries()) {
  const [id, back, follow, ...rest] = l.split(' | '), said = heard ? heard[`answers-${i}`] : rest.join(' | '), q = questions.get(id);
  if (said === undefined) continue;
  const add = (k, ok) => { score[k][0] += +ok; score[k][1]++; if (!ok && args.list && !k.startsWith('always')) console.log(`  - ${k}: ${said}`); };
  add('asked back', (asksAgain(said) ? 'r' : asksBack(said) ? 'y' : 'n') === back);
  if (follow === '-' || back === 'r' || !sentences(said).length) continue;
  await learn([...sentences(said), ...q.followUps.map(f => f.text)]);
  add('follow-up', followUpOrder(sentences(said), q.followUps, vectors)[0] === q.followUps[follow - 1]);
  add('always the first follow-up', follow === '1');
}
console.log(Object.entries(score).map(([k, [a, b]]) => `  ${k}: ${a} of ${b}`).join('\n'));
