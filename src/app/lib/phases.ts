import type { Skill } from '../../config.ts';
import { NOTES, talkOf } from './script.ts';
import { asked, bySkill, isLed, asMinutes, hereFor, isSpoken, minutesOf, partsOf, pointsOf, sittingsOf, sparesOf, totalOf, type Exam, type Phase, type Sitting } from './types.ts';

/** The kinds of parts. What else there is to say comes from the content of each exam. */
export const PHASE: Record<Phase, { name: string }> = {
  topic: { name: 'Topic' },
  interactive: { name: 'Interactive' },
  conversation: { name: 'Conversation' },
  personal: { name: 'Questions about you' },
  roleplay: { name: 'Role plays' },
  decide: { name: 'Deciding together' },
  listening: { name: 'Listening' },
  talk: { name: 'Short talk' },
  report: { name: 'Listening report' },
  ask: { name: 'Listen to your partner and ask' }, recordings: { name: 'Two recordings' }, discuss: { name: 'Discuss together' },
  aloud: { name: 'Read aloud and answer' },
  show: { name: 'Show me' }, look: { name: 'Questions about a picture' }, question: { name: 'Ask the examiner a question' },
  finish: { name: 'Choose the next line' }, dialogues: { name: 'Conversations with questions' }, notes: { name: 'Complete the notes' }, debate: { name: 'Listen to a discussion' },
  enquiry: { name: 'Everyday conversation' }, briefing: { name: 'Everyday talk' }, tutorial: { name: 'Study discussion' }, lecture: { name: 'Lecture' },
  clips: { name: 'Ten short recordings' }, exchange: { name: 'A longer conversation' }, account: { name: 'A talk with gaps' },
  words: { name: 'Choose the word' }, missing: { name: 'Missing sentences' },
  reading: { name: 'Long reading' },
  texts: { name: 'Several texts' },
  everyday: { name: 'Everyday texts' }, workplace: { name: 'Texts about work' }, article: { name: 'One long text' },
  factual: { name: 'Academic text with facts' }, research: { name: 'Academic text about research' }, argued: { name: 'Academic text with an opinion' },
  several: { name: 'Five short texts' }, inform: { name: 'A text with information' }, extended: { name: 'A longer text' },
  sources: { name: 'Writing from texts' }, chart: { name: 'Describe a chart or a process' },
  writing: { name: 'Writing' },
};
/** What the exam itself calls the part, where its content says so. */
export const nameOf = (e: Exam | null, phase: Phase): string => (e && partsOf(e).find(p => p.phase === phase)?.name) || PHASE[phase].name;
/** A name with a comma or a colon after it. One that ends with a question mark needs neither. */
export const nameAnd = (e: Exam | null, phase: Phase, sign: string): string => { const name = nameOf(e, phase); return name.endsWith('?') ? name : name + sign; };
/** A few of the shorter things to hear, on a page of its own. */
export const MIX = { name: 'Listening mix', short: 'Four short conversations and a longer one, different each time.' };
const MOCK = 'Full mock exam';
/** What the mock exam with the examiner holds, where that is one skill of several: the listening with marked answers, the reading and the writing are sittings of their own, or the app does not have them. Otherwise nothing. */
export const hereOf = (e: Exam): string => (e.partly || bySkill(e) ? 'speaking' : '');
/** What the mock exam holds, such as “All of the speaking”. */
export const wholeOf = (e: Exam): string => (hereOf(e) ? `All of the ${hereOf(e)}` : e.paper ? 'All of the speaking and listening' : 'The whole exam');
/** An exam with reading and writing, or with marked listening, has more than one mock exam: they are sittings of their own in the real one too. */
export const mockName = (exam: Exam, paper: boolean | 'heard' | 'reading' | 'writing' = false) => (hereOf(exam) ? `Mock exam: ${paper === 'heard' ? 'listening' : typeof paper === 'string' ? paper : hereOf(exam)}` : exam.paper ? `${MOCK}: ${paper ? 'reading and writing' : 'speaking and listening'}` : MOCK);
/** The sittings without an examiner and without sound: what each is called, and where its mock exam lies. */
export const skillOf = ({ skill }: Sitting): string => (skill === 'both' ? 'reading and writing' : skill);
export const mockOf = (e: Exam, s: Sitting): { name: string; path: string } => (s.skill === 'both' ? { name: mockName(e, true), path: 'paper' } : { name: s.academic ? `Mock exam: Academic ${s.skill}` : mockName(e, s.skill), path: `paper/${s.skill}` });
/** What the learner does on paper, such as “reading and writing”. */
export const onPaperIn = (e: Exam, word: 'and' | 'or'): string => [...new Set(sittingsOf(e).flatMap(s => (s.skill === 'both' ? ['reading', 'writing'] : [s.skill])))].join(` ${word} `);
/** Whether there is something to write. */
export const writes = (e: Exam): boolean => sittingsOf(e).some(s => s.skill !== 'reading');
/** With an examiner the time is a limit. On paper it is only advice, because the learner shares out the time, and recordings take the time that they take. */
/** The same for a practice in this app. */
export const takesOf = (e: Exam, phase: Phase): string => (isSpoken(phase) ? timeOf(e, phase) : `about ${asMinutes(hereFor(e, phase))}`);
export const timeOf = (e: Exam, phase: Phase): string => `${isSpoken(phase) ? 'up to' : 'about'} ${asMinutes(minutesOf(e, phase))}`;
/** The same as a sentence. Nothing, where the exam is one conversation: an exercise from it has no clock. */
export const lasts = (e: Exam, phase: Phase): string => { const t = takesOf(e, phase); return e.mock.one ? '' : `${t[0]!.toUpperCase()}${t.slice(1)} minutes.`; };
/** How long an exam takes, in a sentence. */
export const lengthOf = (e: Exam): string => (hereOf(e) ? `The ${hereOf(e)} takes ${inList([`${e.mock.minutes} minutes`, ...(e.heard ? [`the listening about ${e.heard.minutes}`] : []), ...sittingsOf(e).map(s => `the ${skillOf(s)} ${s.minutes}`)]).replace(' and ', ', and ')}. The whole exam${e.partly ? `, with ${inList(e.partly.missing)},` : ''} takes ${e.partly?.minutes ?? totalOf(e)} minutes.` : e.paper ? `The speaking and listening takes ${e.mock.minutes} minutes, and the reading and writing ${e.paper.minutes % 60 ? `${e.paper.minutes} minutes` : `${inLetters(e.paper.minutes / 60)} hours`}.` : `It takes ${e.mock.minutes} minutes.`);
/** How long the mock exam takes. Where nothing that has begun is dropped, long answers make it a little longer. */
export const mockTime = (e: Exam): string => (hereOf(e) ? `${e.mock.minutes} to ${e.mock.minutes + 3}` : `about ${e.mock.minutes}`);
/** “a, b and c” */
export const inList = (xs: readonly string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs.join());
/** What a part is called by its number, which can stand for two parts of the real exam: “Parts 1 and 2”. */
export const partCalled = (number: string): string => `${number.includes(' ') ? 'Parts' : 'Part'} ${number}`;
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** A small number in words. */
export const inLetters = (n: number) => NUMBER[n] ?? String(n);
/** Seconds as “one and a half minutes”. */
export const inMinutes = (secs: number): string => (secs === 60 ? 'one minute' : `${inLetters(Math.floor(secs / 60))}${secs % 60 ? ' and a half' : ''} minutes`);
/** The same for a time that can be shorter: “30 seconds”. */
const inSecs = (secs: number): string => (secs < 60 ? `${secs} seconds` : inMinutes(secs));
/** How many people talk in the discussion. */
export const peopleIn = (e: Exam): number => e.debate?.items[0]?.recording.speakers.length ?? 2;
/** How many sentences there are for the gaps of a text, and how many of them are left over. */
export function lostIn(e: Exam): { of: number; over: number } {
  const q = e.missing?.papers[0]?.questions[0]; return q?.type === 'insert' ? { of: q.options.length, over: sparesOf(q).length } : { of: 0, over: 0 };
}
/** What the reading of Skills for English has, which is not the same at every level: how many short texts, how many questions each of them has, how many paragraphs of the longer text have letters, and whether words have to be typed. */
export function tiersIn(e: Exam): { texts: number; each: number; lettered: number; typed: boolean } {
  const short = e.several?.papers[0], first = short?.questions[0], letters = (e.extended?.papers ?? []).map(({ texts: [t] }) => (t?.lettered ? t.text!.split('\n\n').length : 0));
  return { texts: short?.texts.length ?? 0, each: first && 'items' in first ? first.items.length : 0, lettered: letters.every(n => n === letters[0]) ? letters[0] ?? 0 : 0, typed: !!e.inform?.papers.some(p => p.questions.some(q => q.type === 'gaps')) };
}
/** What happens in a part, in one or two sentences. */
export const shortOf = (e: Exam, phase: Phase): string => e.mock.parts.find(p => p.phase === phase)?.short ?? SHORT[phase]?.(e) ?? '';
/** The kinds that need a partner have their words in the content. */
const SHORT: Partial<Record<Phase, (e: Exam) => string>> = {
  topic: e => isLed(e) ? `The examiner asks about the ${inLetters(pointsOf(e))} points on your form. You ask a question too.` : 'You talk about a topic you prepared. The examiner asks questions.',
  interactive: () => 'The examiner describes a situation. You ask questions and comment.',
  conversation: ({ conversation: { subjects } = { subjects: 0 } }) => `You and the examiner talk about ${inLetters(subjects)} subject ${subjects === 1 ? 'area' : 'areas'}.`,
  personal: () => 'You say your name, spell your family name, and answer questions about your life.',
  roleplay: () => 'The examiner describes a situation, and you talk as if it were real. In one of them, you start.',
  decide: () => 'You look at six ideas with the examiner, and choose one together.',
  listening: () => 'You hear a text twice, then answer three questions aloud.',
  talk: e => e.talk?.topics.some(t => t.figures) ? `You see a figure, such as a chart or a table, and make notes for ${inSecs(e.talk.prepare ?? NOTES)}. Then you talk about it for up to ${inMinutes(talkOf(e))}, and answer questions.` : `You get a subject, make notes for 30 seconds, and talk for up to ${inMinutes(talkOf(e))}.`,
  aloud: ({ aloud }) => `You look at a short text and read it aloud. Then you say what it is about, and answer ${inLetters(aloud?.passages[0]?.asks.length ?? 0)} more questions.`,
  report: () => 'You hear a recording twice. First you say what it was about. The second time you make notes, and then you report what you heard.',
  show: () => 'The examiner asks for something in a picture or on a card, and you tap it.',
  look: () => 'You look at a picture and answer questions about it.',
  question: () => 'You ask the examiner a question, and the examiner answers.',
  finish: () => 'You hear short conversations without their end, and choose what comes next.',
  dialogues: () => 'You hear conversations between two people, and answer two questions about each.',
  notes: () => 'You hear one person talking, and complete seven notes with one to three words.',
  debate: e => `You hear ${inLetters(peopleIn(e))} people discussing something, and answer six questions.`,
  enquiry: () => 'A woman and a man talk about something practical, such as a booking.',
  briefing: () => 'One person talks to a group, for example about a place or an event.',
  tutorial: () => 'A woman and a man talk about their studies or their training.',
  lecture: () => 'One person explains a subject to people who do not study it.',
  clips: () => 'You hear ten short recordings, with one question about each.',
  exchange: e => (asked(e, 'exchange', 'gaps') ? 'You hear a conversation in two sections. You complete three sentences, and answer seven questions.' : 'You hear a conversation between two people, and answer ten questions.'),
  account: e => (asked(e, 'account', 'match') ? 'You hear one person talking, and complete ten sentences with words from two lists.' : 'You hear one person talking, and complete ten gaps in notes.'),
  words: () => 'You find another word for one in a sentence, six times. Then you choose words for the five gaps in a short text.',
  missing: e => `Six sentences are missing in a text. You choose from ${inLetters(lostIn(e).of)} where each one goes.`,
  reading: e => `You read one long text and answer ${e.paper?.each ? 'six' : 'fifteen'} questions about it.`,
  texts: e => `You read four short texts about the same subject and ${e.paper?.each ? 'say which one answers each of seven' : 'answer fifteen'} questions.`,
  everyday: () => 'You read two or three short texts, such as notices and advertisements, and answer fourteen questions.',
  workplace: () => 'You read two texts that people need at work, and answer thirteen questions.',
  article: () => 'You read one long text about something of general interest, and answer thirteen questions.',
  factual: () => 'You read one long text that describes something or tells how it works, and answer thirteen questions.',
  research: () => 'You read one long text about what several people have found, and answer thirteen questions.',
  argued: () => 'You read one long text in which the writer argues for an opinion, and answer fourteen questions.',
  several: e => { const { texts, each } = tiersIn(e); return `You read ${inLetters(texts)} short texts, such as ${each > 1 ? 'reviews and blog posts' : 'messages and notices'}, and answer ${each > 1 ? `${inLetters(each)} questions` : 'one question'} about each.`; },
  inform: () => 'You read a text that people need in daily life, such as a guide or a letter, and answer ten questions.',
  extended: e => { const n = tiersIn(e).lettered; return `You read an article or a story${n ? ` with ${inLetters(n)} paragraphs` : ''}, and answer ten questions.`; },
  sources: e => e.sources?.tasks[0]?.figures ? 'You look at a figure, such as a chart, and write a report about it for the reader that the task names, with the points that it asks for.' : e.paper?.each && !e.sources?.tasks[0]?.given ? `You read about a situation, and write ${e.sources?.tasks[0]?.genre === 'letter' ? 'a letter' : 'an email or a post'} about it, with three given points.` : e.paper?.each ? 'You read a short text, such as an advertisement or a notice. You write an email, a letter, a report or a review about it, with three given points.' : 'You write a text of your own with the ideas of the four short texts.',
  chart: () => 'You write a report about a graph, a table or a process.',
  writing: e => e.paper?.each && e.writing?.tasks[0]?.genre === 'essay' ? `You write an essay about ${e.writing.tasks[0].cover ? 'a statement, with three given points' : 'an opinion, an argument or a problem'}.` : e.paper?.each ? 'You write an email to somebody you know, a story, an article or a description.' : 'You write an essay, an article, an email, a letter, a review or a report about a subject that you know.',
};

/** The mock exam of all four skills: see lib/whole.ts. Its name and its skills are here, because the home page needs them. */
export const WHOLE = 'Mock exam: all four skills';
/** One skill of the exam. */
export interface Stop { skill: Skill; minutes: number; phases: Phase[]; sitting?: Sitting }
/** The skills in their order: an exam at a computer begins with the speaking. None unless the exam has all four, each with a mock exam of its own. */
export function legsOf(e: Exam): Stop[] {
  const own = sittingsOf(e), all = (['reading', 'writing'] as const).flatMap(skill => { const sitting = own.find(s => s.skill === skill); return sitting ? [{ skill, minutes: sitting.minutes, phases: sitting.parts.map(p => p.phase), sitting }] : []; });
  if (!e.heard || all.length < 2) return [];
  const listening: Stop = { skill: 'listening', minutes: e.heard.minutes, phases: e.heard.parts.map(p => p.phase) }, speaking: Stop = { skill: 'speaking', minutes: e.mock.minutes, phases: e.mock.parts.map(p => p.phase) };
  return e.computer ? [speaking, listening, ...all] : [listening, ...all, speaking];
}
