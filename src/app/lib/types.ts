/** The content format, as agreed in docs/PLAN.md. */
import { fillLines } from './fill.ts';
/** An exam's id, such as “gese-7”. The exams that the app offers are listed in exams.ts, and nowhere else. */
export type ExamId = string;
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];
/** The kinds of parts that are done with a pen in the real exam: reading and writing. They have their own screens (screens/Paper.tsx), and no examiner. */
export const PAPERS = ['reading', 'texts', 'sources', 'writing'] as const;
export type PaperPhase = (typeof PAPERS)[number];
/** The kinds of parts that the app can play. Which of them an exam has, and in what order, comes from `mock.parts` and `paper.parts` in its content: see `partsOf`. */
export const PHASES = ['topic', 'interactive', 'conversation', 'personal', 'roleplay', 'decide', 'listening', 'talk', 'report', 'ask', 'recordings', 'discuss', 'aloud', ...PAPERS] as const;
export type Phase = (typeof PHASES)[number];
export const isPaper = (p: Phase): p is PaperPhase => (PAPERS as readonly string[]).includes(p);
/** What the official guide of each exam lists. The content is checked against it: its areas, and the functions of its tasks and questions. */
export const SYLLABUS: Partial<Record<ExamId, { level: Level; areas: readonly string[]; functions: readonly string[] }>> = {
  'gese-7': { level: 'B2', areas: ['education', 'customs', 'places', 'produce', 'memories', 'pollution'], functions: ['advice', 'suggest', 'past', 'possible', 'elicit', 'agree'] },
  'languagecert-b1': { level: 'B1', areas: [], functions: [] }, // its guide lists topics for all levels together, and no areas to choose from
  'ise-2': { level: 'B2', areas: ['society', 'values', 'work', 'environment', 'public-figures'], functions: ['keep', 'expand', 'pros', 'speculate', 'advice', 'agree', 'elicit', 'common'] },
  'ielts-life-b1': { level: 'B1', areas: [], functions: [] }, // the pages about its format name no areas to choose from
  'languagecert-general': { level: 'B2', areas: [], functions: [] }, // one test for A2 to C1. Its handbook lists topics for each level, and no areas to choose from
  'gese-5': { level: 'B1', areas: ['festivals', 'transport', 'occasions', 'entertainment', 'songs', 'experiences'], functions: ['future', 'prefer', 'recent', 'reason', 'duration', 'quantity'] },
};

/** `by`: whose voice it is, where that is not the examiner: the other candidate, in an exam for two, or somebody in a recording. */
export interface Line { id: string; text: string; by?: 'partner' | 'recording' }
/** Who a turn belongs to. `partner`: the other candidate. */
export type Who = 'you' | 'examiner' | 'partner';
export const WHO: Record<Who | 'recording', string> = { you: 'You', examiner: 'Examiner', partner: 'Partner', recording: 'Recording' };
export interface Phrase { text: string; use: string }
export interface Model { text: string; notes: string[] }
export interface Task {
  id: string; title: string; functions: string[]; prompt: Line; replies: { about: string; line: Line }[]; other: Line[]; questions: string[];
  model: { who: 'you' | 'examiner'; text: string }[];
}
export interface Question { id: string; ask: Line; followUps: Line[]; back: Line; functions: string[]; model: Model }
/** `intro` names the subject. Only in an exam where the examiner does that. */
export interface Area { id: string; title: string; intro?: Line; words: { word: string; meaning: string }[]; questions: Question[] }
/** A question about the learner, with one good answer. */
export interface Personal { id: string; ask: Line; model: string }
/** A situation. The learner is always themselves. `starts`: who speaks first. `scene` describes it and, where the examiner starts, ends with the first words. `reply` fits whatever the learner has said. `model`: what a learner could say, one text for each turn. */
export interface Play { id: string; title: string; with: string; starts: 'examiner' | 'you'; task: string; scene: Line; reply: Line; model: string[] }
/** Something to decide with the examiner, or with a partner, from a few ideas. `line` is what the other one thinks of each: an opinion and a question. `points`: what there is to plan after the choice. `theme`: see Pair. */
export interface Joint { id: string; title: string; theme?: string; prompt: Line; options: { name: string; picture: string; line: Line }[]; points?: { name: string; line: Line }[]; model: { who: Who; text: string }[] }
/** A text to hear, and questions about it. `quote` is where the text gives the answer, word for word. */
export interface Hearing { id: string; title: string; intro: Line; text: Line; questions: { ask: Line; answer: string; quote: string }[] }
/** Something that the learner and the partner find out from each other. `replies`: what the partner says about each thing that the learner asked or said, with a question back where that fits. `other`: what fits anything else. */
export interface Chat { id: string; title: string; prompt: Line; replies: { about: string; line: Line }[]; other: Line[]; model: { who: Who; text: string }[] }
/** A talk that the partner gives, and the answers to what the learner may ask about it. */
export interface Told extends Omit<Chat, 'other'> { text: Line }
/** Two short recordings of the same kind, and what each may be about: `answer` is one of the three `choices`. `partner`: what the partner answers, where a question is not for the learner. */
export interface Recorded { text: Line; answer: string; partner?: Line; questions: { ask: Line; answer: string; quote: string; partner?: Line }[] }
/** `theme`: in a full exam, what is planned and discussed afterwards has the same one. */
export interface Pair { id: string; title: string; theme: string; intro: Line; choices: string[]; recordings: Recorded[] }
/** Something to talk about with the partner, from one instruction. `prompts`: what the examiner asks both, now and then. */
export interface Discussion extends Omit<Chat, 'other'> { theme: string; prompts: Line[] }
/** A subject for a short talk that the learner does not know before. `after`: the text that comes before it in the exam. `asks`: what the partner asks, where that is done by the partner. */
export interface Surprise { id: string; title: string; after?: string; prompt: Line; followUp?: Line; asks?: Line[]; model: { text: string; notes: string[] } }
/** A short text to read aloud, and questions about its subject, each with one good answer. `main`: a good answer to what the text is about, which is always asked first. `text`: what the learner reads. In the examiner's voice it is the example, which is heard only afterwards. */
export interface ReadOut { id: string; title: string; text: Line; main: string; asks: { ask: Line; model: string }[] }
/** A recording to report on. `again`: what the examiner asks for before the second time. `points`: what a good report has most of, each with the words of the text that say it. */
export interface Heard { id: string; title: string; subject: string; speaker: string; text: Line; gist: string; again: Line; points: { heading: string; items: { point: string; proof: string }[] }[]; model: string }
/** A text to read. Its paragraphs are split by an empty line. `letter`: where there are several. `facts` in place of `text`: an infographic, as tables. */
export interface Passage { letter?: string; kind: string; title: string; text?: string; facts?: { source: string; sections: { heading: string; rows: { label: string; value: string }[] }[] } }
/** Why an answer is right: a reason, and the sentence of the text that shows it. `from`: the letter of that text. */
interface Because { why: string; proof: string; from?: string }
/** The kinds of questions, each with only one right answer. `n` is the number on the paper. */
export type Questions =
  | { type: 'titles'; options: { letter: string; text: string }[]; items: ({ id: string; n: number; paragraph: number; answer: string } & Because)[]; unused: { letter: string; why: string } } // a title for each paragraph, and one too many
  | { type: 'which'; items: ({ id: string; n: number; text: string; answer: string } & Because)[] } // which of the texts
  | { type: 'truths'; id: string; numbers: number[]; options: ({ letter: string; text: string; correct: boolean } & Because)[] } // as many true ones as there are numbers, in any order
  | { type: 'gaps'; groups: { heading?: string; items: ({ id: string; n: number; sentence: string; answer: string; accept: string[] } & Because)[] }[] }; // `___` is the gap: up to three words of the text
export interface ReadingPaper { id: string; title: string; subject: string; texts: Passage[]; questions: Questions[] }
/** Something to write. `set`: the reading paper whose texts it uses, and `points`: the ideas in them. The app counts the words and does not mark them. */
export interface WritingTask { id: string; title: string; subject: string; genre: string; prompt: string; words: [least: number, most: number]; checklist: string[]; model: string; set?: string; points?: { point: string; proof: string; from: string }[] }

interface Help { phrases: Phrase[]; checklist: string[] }
/** The full mock exam: its parts in the official order, with their minutes and the ids of the lines that lead from one to the next. */
export interface MockPlan {
  minutes: number; start: string[]; end: string[]; // minutes: all of it, with the greeting and the goodbye
  parts: { phase: Phase; minutes: number; opening: string[]; between?: string; number?: string; name?: string; next: Next[]; short?: string }[]; // short: what happens in the part, where the usual words do not fit. between: said when the subject changes. number, name: what the exam calls the part, where that is not its place in the list, or the name of its kind
}
/** The reading and writing of an exam: one sitting without an examiner, apart from the spoken one. Minutes: all of it, and the advice for each part. */
export interface PaperPlan { minutes: number; parts: { phase: PaperPhase; minutes: number; name?: string }[] }
/** An exercise for whoever did not tick `item`. `go` is its address in the app, and `name` how it is called. */
export interface Next { item: string; go: string; name: string }
/** A line for the parts that are named. Lines for the same part are said in their order. */
export interface Said { in: Phase[]; line: Line }
/** What the examiner says when the app listens to the words. `again`: they were not understood. `goOn`: the learner stopped in the middle of a sentence. `sexual`, `insult`: one calm sentence after such words. Every one is optional: without it, or without its sound, the part goes on as if nobody had listened. */
export interface Fill { again?: Said[]; goOn?: Said[]; sexual?: Line; insult?: Line }
/** Every part is optional: an exam has those that `mock.parts` and `paper.parts` name, and no others. */
/** An exam of which the app has only some skills. `here`: what `mock` holds. `missing`: the rest. `minutes`: all of the real exam. */
export interface Partly { here: string; missing: string[]; minutes: number }
export interface Exam {
  id: ExamId; name: string; level: Level; source: string; partly?: Partly; apart?: string[][]; greeting: Line[]; closing: Line[]; mock: MockPlan; paper?: PaperPlan; fill?: Fill; partner?: { name: string; goOn?: Line[] }; // `apart`: ids of which only one of each group comes in a mock exam, because they are about the same thing. An area stands for its questions. `partner`: the exam is taken by two, and the app plays the other. `goOn`: what the examiner says when the partner has said everything once one
  topic?: {
    ideas: { title: string; points: string[] }[]; interruptions: Line[]; model: Model & { title: string }; phrases: Phrase[]; checklist: string[];
    /** Only where the examiner leads the topic. The learner prepares as many points as there are `openers`: each of them picks one, and the examiner covers at least `least`. */
    openers?: Line[]; least?: number; advice?: string[]; // `advice` is read before the topic
    answers?: { about: string; line: Line }[]; invite?: string; // the replies to a question that the learner asks, and the interruption that asks for one
    steps?: { title: string; text: string }[]; example?: { title: string; good: string[]; bad: string; why: string }; ask?: string[]; // how to prepare, notes that work and notes that do not, and questions for the examiner
  };
  interactive?: { tasks: Task[]; phrases: Phrase[]; checklist: string[] }; // only in an exam with this part
  conversation?: { areas: Area[]; subjects: number; clarify?: Line[]; phrases: Phrase[]; checklist: string[] }; // `subjects`: how many of the areas one exam is about. `clarify`: the examiner asks what an answer meant
  /** `opening`: asked first, always. Then one question from each of `subjects` areas, or, with a partner, one of `together`. */
  personal?: Help & { opening: Line[]; subjects: number; areas: { id: string; title: string; questions: Personal[] }[]; together?: Chat[] };
  /** One where the examiner starts, `second`, and one where the learner starts. `whole`: the last words of each are never left out, also when the time is short. */
  roleplay?: Help & { plays: Play[]; second: Line; whole?: boolean };
  /** `other`: what fits anything. `agreed`: the last words. `sooner`: said in place of them when there is still a lot of time. */
  decide?: Help & { tasks: Joint[]; other: Line[]; agreed: Line; sooner: Line };
  /** The learner reads the questions, hears the text twice and answers aloud. */
  listening?: Help & { read: Line; first: Line; again: Line; questions: Line; texts: Hearing[] };
  /** A moment for notes, then a talk without help, then questions: the one of the subject, and some of `more`. `prepare`: the seconds for notes, where they are not 30. `most`: those for the talk, where they are not 90. */
  talk?: Help & { prepare?: number; most?: number; notes: Line; begin: Line; thanks: Line; topics: Surprise[]; more?: Line[] };
  /** `prepare`: the seconds to look at the text before reading it aloud. */
  aloud?: Help & { prepare: number; look: Line; begin: Line; thanks: Line; main: Line; passages: ReadOut[] };
  /** The partner gives a talk, and the learner asks about it. `other`: what the partner says to any other question. */
  ask?: Help & { listen: Line; thanks: Line; talks: Told[]; other: Line[] };
  /** Heard twice, with questions about the details before the second time. In a full exam the partner answers half: `secondPartner`, `forPartner` and `forYou` say whose turn it is. */
  recordings?: Help & { first: Line; second: Line; secondPartner: Line; again: Line; forPartner: Line; forYou: Line; now: Line; pairs: Pair[] };
  /** The two talk to each other. `other`: what the partner says to anything else. */
  discuss?: Help & { other: Line[]; talks: Discussion[] };
  /** The learner hears a recording twice. `first`: before the first time. `ask`: after it, for a sentence or two on what it was about. `tell`: after the second time, for up to a minute, from notes. */
  report?: Help & { first: Line; ask: Line; tell: Line; recordings: Heard[] };
  reading?: { papers: ReadingPaper[] }; texts?: { papers: ReadingPaper[] }; // one long text; several short ones
  sources?: { tasks: WritingTask[] }; writing?: { tasks: WritingTask[] }; // writing from the texts of a paper; writing without texts
}
/** Whether the examiner leads the topic and names the subjects, and the learner must ask a question in each part. */
export const isLed = (e: Exam): boolean => !!e.topic?.openers;
/** How many points a topic must have for this exam. 0: as many as the learner likes. */
export const pointsOf = (e: Exam | null): number => e?.topic?.openers?.length ?? 0;
/** The parts of an exam, in its own order: those with the examiner, then those on paper. */
export const partsOf = (e: Exam): { phase: Phase; minutes: number; name?: string }[] => [...e.mock.parts, ...(e.paper?.parts ?? [])];
export const phasesOf = (e: Exam): Phase[] => partsOf(e).map(p => p.phase);
export const minutesOf = (e: Exam, phase: Phase): number => partsOf(e).find(p => p.phase === phase)?.minutes ?? 0;
/** All of it together. */
export const totalOf = (e: Exam): number => e.mock.minutes + (e.paper?.minutes ?? 0);
/** What the exam calls a part: its place in the list, unless the content says otherwise. */
export const numberOf = (e: Exam, at: number): string => e.mock.parts[at]?.number ?? String(at + 1);
/** Minutes as people write them, such as “2½”. */
export const asMinutes = (n: number): string => `${Math.floor(n) || ''}${n % 1 ? '½' : ''}` || '0';
/** The checklist and the phrases of a part. */
export function helpOf(e: Exam, phase: Phase): { checklist: string[]; phrases: Phrase[] } {
  if (phase === 'sources' || phase === 'writing') return { checklist: [...new Set((e[phase]?.tasks ?? []).flatMap(t => t.checklist))], phrases: [] }; // each task has its own list
  return phase === 'reading' || phase === 'texts' ? { checklist: [], phrases: [] } : e[phase] ?? { checklist: [], phrases: [] };
}
const linesOfRecorded = (r: Recorded): Line[] => [r.text, ...(r.partner ? [r.partner] : []), ...r.questions.flatMap(q => [q.ask, ...(q.partner ? [q.partner] : [])])];
const linesOfChat = (c: Chat): Line[] => [c.prompt, ...c.replies.map(r => r.line), ...c.other];
/** Everything the examiner can say, and the partner, in the order it appears. Each has its own sound file. */
export const linesOf = (e: Exam): Line[] => [
  ...e.greeting, ...e.closing, ...(e.partner?.goOn ?? []), ...(e.topic?.openers ?? []), ...(e.topic?.interruptions ?? []), ...(e.topic?.answers ?? []).map(a => a.line),
  ...(e.interactive?.tasks ?? []).flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.other]),
  ...(e.conversation?.areas ?? []).flatMap(a => [...(a.intro ? [a.intro] : []), ...a.questions.flatMap(q => [q.ask, ...q.followUps, q.back])]), ...(e.conversation?.clarify ?? []),
  ...fillLines(e.fill), ...(e.personal ? [...e.personal.opening, ...e.personal.areas.flatMap(a => a.questions.map(q => q.ask)), ...(e.personal.together ?? []).flatMap(linesOfChat)] : []),
  ...(e.roleplay ? [e.roleplay.second, ...e.roleplay.plays.flatMap(p => [p.scene, p.reply])] : []),
  ...(e.decide ? [...e.decide.tasks.flatMap(t => [t.prompt, ...[...t.options, ...(t.points ?? [])].map(o => o.line)]), ...e.decide.other, e.decide.agreed, e.decide.sooner] : []),
  ...(e.listening ? [e.listening.read, e.listening.first, e.listening.again, e.listening.questions, ...e.listening.texts.flatMap(t => [t.intro, t.text, ...t.questions.map(q => q.ask)])] : []),
  ...(e.talk ? [e.talk.notes, e.talk.begin, e.talk.thanks, ...e.talk.topics.flatMap(t => [t.prompt, ...(t.followUp ? [t.followUp] : []), ...(t.asks ?? [])]), ...(e.talk.more ?? [])] : []),
  ...(e.aloud ? [e.aloud.look, e.aloud.begin, e.aloud.thanks, e.aloud.main, ...e.aloud.passages.flatMap(t => [t.text, ...t.asks.map(q => q.ask)])] : []),
  ...(e.report ? [e.report.first, e.report.ask, e.report.tell, ...e.report.recordings.flatMap(r => [r.again, r.text])] : []),
  ...(e.ask ? [e.ask.listen, e.ask.thanks, ...e.ask.talks.flatMap(t => [t.prompt, t.text, ...t.replies.map(r => r.line)]), ...e.ask.other] : []),
  ...(e.recordings ? [e.recordings.first, e.recordings.second, e.recordings.secondPartner, e.recordings.again, e.recordings.forPartner, e.recordings.forYou, e.recordings.now, ...e.recordings.pairs.flatMap(p => [p.intro, ...p.recordings.flatMap(linesOfRecorded)])] : []),
  ...(e.discuss ? [...e.discuss.other, ...e.discuss.talks.flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.prompts])] : []),
];
