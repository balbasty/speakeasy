// Checks the content before every build. Usage: node scripts/validate.ts
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { READS, SECTIONS, STUDIES, TIERS, isHeard, linesOf, listensOf, phasesOf, type Exam } from '../src/app/lib/types.ts';
import { beepClips, clashes, examClips, othersOf, otherUsual, outdated, ownFile, unready, type Manifest } from './audio-lines.ts';
import { clipsOf as clipsBy, current, enough, FOLDER, holds, oddPack, roles, soundsIn } from './people.ts';
import { spokenClips } from './general-clips.ts';
import { RULES, checkAudio, checkExam, checkSounds } from './check-exam.ts';
import { checkContent, wordList } from './check-content.ts';
import { BANKED, checkItems, holdsOf } from './check-items.ts';
import { clipsOf, type General } from '../src/app/general/types.ts';
import { checkGeneral, checkGeneralAudio } from './check-general.ts';
import { checkExamples } from './check-examples.ts';
import { COMING } from './skills.ts';

const EXAMS = Object.keys(RULES).filter(e => !COMING.includes(e) || existsSync(`content/${e}.json`)), GENERAL = 'content/general.json', GENERAL_AUDIO = 'public/audio/general', LIMIT = 20, MORE: Record<string, number> = { 'languagecert-general': 24, 'languagecert-academic': 21, 'pte-academic': 24 }; // MB of sound for one exam. LanguageCert General has four sets of listening, and PTE Academic a sound for most of its items
const fail = (errors: string[]): never => { console.error(errors.join('\n')); console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} in the content.`); process.exit(1); };
const read = (file: string): unknown => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return fail([`${file} cannot be read: ${(e as Error).message}`]); } };

const unknown = readdirSync('content').filter(f => f.endsWith('.json') && ![...EXAMS, ...BANKED, 'general'].map(e => `${e}.json`).includes(f));
if (unknown.length) fail(unknown.map(f => `content/${f} is not an exam this app knows`));
const exams = EXAMS.map(name => {
  const file = `content/${name}.json`, data = existsSync(file) ? read(file) : fail([`${file} is missing`]), errors = checkExam(data);
  if (errors.length) fail(errors.map(e => `${name} ${e}`));
  const exam = data as Exam, folder = `public/audio/${name}`, list = `scripts/words-${name}.txt`;
  if (exam.id !== name) fail([`${file} is ${exam.id}`]);
  const odd = checkContent(exam, existsSync(list) ? wordList(readFileSync(list, 'utf8')) : undefined);
  const examples = `content/understand/${name}.json`; // only for exams whose spoken examples are used to try speech recognition
  if (exam.interactive && (name === 'gese-7' || existsSync(examples))) odd.push(...checkExamples(read(examples), exam));
  if (odd.length) fail(odd);
  const files = new Map((existsSync(folder) ? readdirSync(folder) : []).map(f => [f, readFileSync(`${folder}/${f}`)])), missing = checkAudio(exam, files).map(e => `${name} ${e}`), size = [...files.values()].reduce((n, b) => n + b.length, 0) / 1e6;
  const limit = MORE[name] ?? LIMIT; if (size > limit) missing.push(`${name} audio is ${size.toFixed(1)} MB, and the limit is ${limit}`);
  const made = read(`scripts/audio-${name}.json`) as Manifest, not = unready(exam, made); if (not.length) fail(not.map(e => `${name} audio ${e}`));
  for (const [f, b] of files) if (b.length < (made.beeps?.[f.replace(/\.mp3$/, '')] ? 1000 : 5000)) missing.push(`${name} audio ${f} is too short`);
  for (const id of outdated([...examClips(exam, made), ...beepClips(made)], made)) missing.push(`${name} audio ${id}.mp3 was made from other words, or in another voice or speed. Make it again`);
  // Other people as the examiner: their sounds are in a release, or in a folder of whoever makes them. Nobody else may sound the same. What is missing or old is no error here, because the
  // new sounds are only made from what is on `main`: until then the usual voice says such a line. The workflow that makes the sounds is strict.
  const people = roles([name]).flatMap(r => {
    const who = `${name} audio of ${r.person.label}:`, folder = `${FOLDER}/${r.person.id}/${name}`, here = existsSync(folder), its = ownFile(name, r.person.id), pack = r.own?.pack;
    missing.push(...clashes(exam, made, r.person).map(e => `${who} ${e}`), ...(pack ? oddPack(pack) : []).map(e => `${who} ${e}`));
    if (here && !r.own) missing.push(`${its} is missing`);
    if (!here && !pack) return [];
    if (here) missing.push(...checkSounds(readdirSync(folder).map(f => f.replace(/\.mp3$/, '')), new Map(readdirSync(folder).map(f => [f, readFileSync(`${folder}/${f}`)]))).map(e => `${who} ${e}`));
    if (here && pack && !holds(folder, pack)) console.log(`${folder} has other sounds than ${its} says. If they are only old, delete the folder: npm run people gets the right ones.`);
    const now = current(r, (here ? soundsIn(folder) : null) ?? pack?.sounds ?? {}), all = clipsBy(r).length, left = all - Object.keys(now).length;
    if (left) console.log(`${who} ${left} of ${all} lines have no sound of today, and ${enough(r, now) ? 'keep the usual voice' : 'that is too many, so nobody is offered this voice'}. The workflow “Make voice files” makes them.`);
    return enough(r, now) ? [`${r.person.label} (${(Object.values(now).reduce((n, [size]) => n + size, 0) / 1e6).toFixed(1)} MB)`] : [];
  });
  missing.push(...otherUsual(name, made));
  if (missing.length) fail(missing);
  if (people.length) console.log(`${exam.name} can also be heard with ${people.join(', ')}.`);
  console.log(`${exam.name}: ${exam.interactive ? `${exam.interactive.tasks.length} interactive tasks, ` : ''}${exam.roleplay ? `${exam.roleplay.plays.length} role plays, ${exam.decide?.tasks.length ?? 0} decisions, ${exam.listening?.texts.length ?? 0} texts to hear, ${exam.talk?.topics.length ?? 0} talks, ` : ''}${exam.aloud ? `${exam.aloud.passages.length} texts to read aloud, ` : ''}${exam.heard ? `${exam.heard.sets.length} ${exam.heard.sets.length === 1 ? 'set' : 'sets'} of marked listening with ${listensOf(exam).length} recordings, ` : ''}${exam.words || exam.everyday || exam.several ? `${[...READS, ...SECTIONS, ...STUDIES, ...TIERS].reduce((n, p) => n + (exam[p]?.papers.length ?? 0), 0)} reading papers, ` : ''}${exam.paper?.each && exam.sources ? `${exam.sources.tasks.length + (exam.writing?.tasks.length ?? 0) + (exam.chart?.tasks.length ?? 0)} texts to write, ` : ''}${exam.talk?.topics.some(t => t.card) ? `${exam.talk.topics.length} ${exam.conversation ? 'cards with a talk and a discussion' : 'role cards with a talk'}, ` : ''}${exam.report ? `${exam.report.recordings.length} recordings to report on, ${(exam.reading?.papers.length ?? 0) + (exam.texts?.papers.length ?? 0)} papers to read, ${(exam.sources?.tasks.length ?? 0) + (exam.writing?.tasks.length ?? 0)} texts to write, ` : ''}${exam.partner ? `${exam.personal?.together?.length ?? 0} subjects for two, ${exam.talk?.topics.length ?? 0} talks, ${exam.ask?.talks.length ?? 0} talks by the partner, ${exam.recordings?.pairs.length ?? 0} pairs of recordings, ${exam.decide?.tasks.length ?? 0} plans, ${exam.discuss?.talks.length ?? 0} discussions, ` : ''}${[...(exam.conversation?.areas ?? []), ...(exam.personal?.areas ?? [])].reduce((n, a) => n + a.questions.length, 0)} questions, ${linesOf(exam).length} lines, all with sound (${size.toFixed(1)} MB).`);
  return exam;
});
// An exam of many short items has rules of its own.
const banks = BANKED.filter(e => !COMING.includes(e) || existsSync(`content/${e}.json`)).map(name => {
  const data = read(`content/${name}.json`), errors = checkItems(data); if (errors.length) fail(errors.map(e => `${name} ${e}`));
  const exam = data as Exam, folder = `public/audio/${name}`, list = `scripts/audio-${name}.json`, files = new Map((existsSync(folder) ? readdirSync(folder) : []).map(f => [f, readFileSync(`${folder}/${f}`)])), size = [...files.values()].reduce((n, b) => n + b.length, 0) / 1e6;
  if (linesOf(exam).length) {
    const made = read(list) as Manifest, not = [...unready(exam, made).map(e => `audio ${e}`), ...checkAudio(exam, files)]; if (not.length) fail(not.map(e => `${name} ${e}`));
    for (const [f, b] of files) if (b.length < 5000) not.push(`audio ${f} is too short`); if (size > (MORE[name] ?? LIMIT)) not.push(`audio is ${size.toFixed(1)} MB, and the limit is ${MORE[name] ?? LIMIT}`);
    not.push(...outdated(examClips(exam, made), made).map(id => `audio ${id}.mp3 was made from other words, or in another voice or speed. Make it again`)); if (not.length) fail(not.map(e => `${name} ${e}`));
  }
  console.log(`${exam.name}: ${holdsOf(exam)}${files.size ? `, with ${files.size} sounds of ${size.toFixed(1)} MB` : ''}.`); return exam;
});
// A folder that the build would leave aside, or the settings of sounds that nobody has.
const has = (exam: string, person: string) => EXAMS.includes(exam) && othersOf(exam).some(p => p.id === person), dirs = (at: string) => (existsSync(at) ? readdirSync(at) : []);
const strays = [...dirs(FOLDER).flatMap(p => dirs(`${FOLDER}/${p}`).filter(e => !has(e, p)).map(e => `${FOLDER}/${p}/${e}`)), ...dirs('scripts/people').filter(f => !EXAMS.some(e => othersOf(e).some(p => ownFile(e, p.id) === `scripts/people/${f}`))).map(f => `scripts/people/${f}`)];
if (strays.length) fail(strays.map(s => `${s} belongs to nobody in src/people.json who can be another examiner, or to no exam`));
// Progress is stored by these ids, so two exams must not share one.
const owners = new Map<string, string>(), shared: string[] = [];
for (const e of [...exams, ...banks]) for (const id of [...(e.bank ?? []).map(i => i.id), ...(e.interactive?.tasks ?? []).map(t => t.id), ...[...(e.conversation?.areas ?? []), ...(e.personal?.areas ?? [])].flatMap(a => [a.id, ...a.questions.map(q => q.id)]), ...[...(e.roleplay?.plays ?? []), ...(e.decide?.tasks ?? []), ...(e.listening?.texts ?? []), ...(e.talk?.topics ?? []), ...(e.aloud?.passages ?? []), ...(e.report?.recordings ?? []), ...(e.personal?.together ?? []), ...(e.ask?.talks ?? []), ...(e.recordings?.pairs ?? []), ...(e.discuss?.talks ?? []), ...(e.show?.sets ?? []), ...(e.look?.pictures ?? []).flatMap(p => [p, ...p.questions]), ...(e.question?.chats ?? []), ...listensOf(e), ...(e.words?.papers ?? []), ...(e.missing?.papers ?? []), ...(e.reading?.papers ?? []), ...(e.texts?.papers ?? []), ...[...SECTIONS, ...STUDIES, ...TIERS].flatMap(p => e[p]?.papers ?? []), ...(e.sources?.tasks ?? []), ...(e.writing?.tasks ?? []), ...(e.chart?.tasks ?? [])].map(x => x.id)]) { if (owners.has(id)) shared.push(`“${id}” is in ${owners.get(id)} and in ${e.id}`); owners.set(id, e.id); }
if (shared.length) fail(shared);

const more = read(GENERAL), wrong = checkGeneral(more);
if (wrong.length) fail(wrong);
const general = more as General, sounds = new Map((existsSync(GENERAL_AUDIO) ? readdirSync(GENERAL_AUDIO, { recursive: true, encoding: 'utf8' }) : []).filter(f => /\.\w+$/.test(f)).map(f => [f.replaceAll('\\', '/'), readFileSync(`${GENERAL_AUDIO}/${f}`)]));
const pages = new Set(['my-topic', 'practise/quiet', ...(['sounds', 'sentences', 'phrases'] as const).flatMap(k => general[k].map(t => `practise/${k}/${t.id}`))]);
const lost = exams.flatMap(e => e.mock.parts.flatMap(p => p.next).filter(n => !pages.has(n.go) && ![...RULES[e.id]!.phases, ...phasesOf(e).filter(isHeard)].some(p => n.go === `practise/${p}`)).map(n => `${e.id} mock: there is no page “${n.go}”`));
if (lost.length) fail(lost);
const made = read('scripts/audio-general.json') as Manifest, silent = [...checkGeneralAudio(general, sounds), ...outdated(spokenClips(general, made as never), made).map(id => `general audio ${id}.mp3 was made from something else. Make it again`)];
if (silent.length) fail(silent);
console.log(`General practice: ${general.sounds.flatMap(t => t.pairs).length} word pairs, ${Object.keys(general.words).length} words, ${general.sentences.flatMap(t => t.items).length} sentences, ${general.phrases.flatMap(t => t.items).length} cues, ${general.points.length} people to understand, ${general.gaps.length} sentences with gaps, ${general.texts.flatMap(t => t.items).length} to read, ${clipsOf(general).length} sounds of ${([...sounds.values()].reduce((n, b) => n + b.length, 0) / 1e6).toFixed(1)} MB.`);
