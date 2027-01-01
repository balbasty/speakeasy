/** The content format, as agreed in docs/PLAN.md. */
import type { Skill } from '../../config.ts';
import type { Figure } from './figures.ts';
import { fillLines } from './fill.ts';
import type { Course, DrawnId, Item } from '../items/types.ts';
/** An exam's id, such as “gese-7”. The exams that the app offers are listed in exams.ts, and nowhere else. */
export type ExamId = string;
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];
/** The kinds of parts that are done with a pen in the real exam: reading and writing. They have their own screens (screens/Paper.tsx), and no examiner. */
export const READS = ['words', 'missing', 'reading', 'texts'] as const, /** The three sections of the reading of IELTS General Training. */ SECTIONS = ['everyday', 'workplace', 'article'] as const, /** Those of IELTS Academic, each with one long text: it describes, it tells what others found, or it argues. */ STUDIES = ['factual', 'research', 'argued'] as const, /** The three parts of the reading of Skills for English at B2: five short texts with two questions each, one with information, and one longer text. */ TIERS = ['several', 'inform', 'extended'] as const, PAPERS = [...READS, ...SECTIONS, ...STUDIES, ...TIERS, 'sources', 'chart', 'writing'] as const;
export type Section = (typeof SECTIONS)[number] | (typeof STUDIES)[number] | (typeof TIERS)[number];
export type ReadPhase = (typeof READS)[number] | Section;
export type PaperPhase = (typeof PAPERS)[number];
/** The parts of a listening with marked answers, which goes by the recording's own clock. They have their own screen (screens/Listen.tsx), no examiner and no microphone. In `HEARD` everything is heard twice, and in `ONCE` once. In `TWICE`, the parts of Skills for English, everything is heard twice too, but they are made of stretches like those in `ONCE`: ten short recordings, a conversation in two sections, and a talk. */
export const HEARD = ['finish', 'dialogues', 'notes', 'debate'] as const, ONCE = ['enquiry', 'briefing', 'tutorial', 'lecture'] as const, TWICE = ['clips', 'exchange', 'account'] as const;
export type TwicePhase = (typeof HEARD)[number];
export type OncePhase = (typeof ONCE)[number];
export type TwicePart = (typeof TWICE)[number];
export type HeardPhase = TwicePhase | OncePhase | TwicePart;
/** The kinds of parts that the app can play. Which of them an exam has, and in what order, comes from `mock.parts`, `heard.parts` and `paper.parts` in its content: see `partsOf`. */
export const PHASES = ['topic', 'interactive', 'conversation', 'personal', 'roleplay', 'decide', 'listening', 'talk', 'report', 'ask', 'recordings', 'discuss', 'aloud', 'show', 'look', 'question', ...HEARD, ...ONCE, ...TWICE, ...PAPERS] as const;
export type Phase = (typeof PHASES)[number];
export const isPaper = (p: Phase): p is PaperPhase => (PAPERS as readonly string[]).includes(p);
export const isRead = (p: Phase): p is ReadPhase => ([...READS, ...SECTIONS, ...STUDIES, ...TIERS] as readonly string[]).includes(p);
export const isHeard = (p: Phase): p is HeardPhase => ([...HEARD, ...ONCE, ...TWICE] as readonly string[]).includes(p);
/** A part with the examiner where the learner does not speak: a request is heard, and the right thing is tapped. The app marks it, and it needs no microphone. */
export const isTapped = (p: Phase): boolean => p === 'show';
/** A part where the learner speaks. Only its time is speaking time. */
export const isSpoken = (p: Phase): boolean => !isPaper(p) && !isHeard(p) && !isTapped(p);
/** What the official guide of each exam lists. The content is checked against it: its areas, and the functions of its tasks and questions. */
export const SYLLABUS: Partial<Record<ExamId, { level: Level; areas: readonly string[]; functions: readonly string[] }>> = {
  'gese-7': { level: 'B2', areas: ['education', 'customs', 'places', 'produce', 'memories', 'pollution'], functions: ['advice', 'suggest', 'past', 'possible', 'elicit', 'agree'] },
  'languagecert-b1': { level: 'B1', areas: [], functions: [] }, // its guide lists topics for all levels together, and no areas to choose from
  'ise-2': { level: 'B2', areas: ['society', 'values', 'work', 'environment', 'public-figures'], functions: ['keep', 'expand', 'pros', 'speculate', 'advice', 'agree', 'elicit', 'common'] },
  'ielts-life-b1': { level: 'B1', areas: [], functions: [] }, // the pages about its format name no areas to choose from
  'languagecert-general': { level: 'B2', areas: [], functions: [] }, // one test for A2 to C1. Its handbook lists topics for each level, and no areas to choose from
  'languagecert-academic': { level: 'B2', areas: [], functions: [] }, // one test for B1 to C2. Its handbook names no areas to choose from
  'ielts-ukvi': { level: 'B2', areas: [], functions: [] }, // one test for every level. The pages about its format name no list of subjects
  'skills-b2': { level: 'B2', areas: [], functions: [] }, // its specification lists subjects for the whole level, and no areas to choose from
  'skills-b1': { level: 'B1', areas: [], functions: [] }, // the same
  'gese-2': { level: 'A1', areas: [], functions: [] }, // one conversation. Its guide lists words to know, and no areas to choose from
  'gese-3': { level: 'A2', areas: [], functions: [] }, // the same
  'gese-5': { level: 'B1', areas: ['festivals', 'transport', 'occasions', 'entertainment', 'songs', 'experiences'], functions: ['future', 'prefer', 'recent', 'reason', 'duration', 'quantity'] },
};

/** `by`: whose voice it is, where that is not the examiner: the other candidate, in an exam for two, or somebody in a recording. */
export interface Line { id: string; text: string; by?: 'partner' | 'recording'; turns?: Turn[] } // `turns`: only in what `linesOf` says about a recording with several voices. The content never has it here
/** Who a turn belongs to. `partner`: the other candidate. */
export type Who = 'you' | 'examiner' | 'partner';
export const WHO: Record<Who | 'recording' | 'computer', string> = { you: 'You', examiner: 'Examiner', partner: 'Partner', recording: 'Recording', computer: 'Computer' };
/** Who asks the questions of an exam: somebody, or a computer that plays recordings. For the screens: “the examiner”, “the computer”. */
export const asksIn = (e: Pick<Exam, 'computer'> | null | undefined): 'examiner' | 'computer' => (e?.computer ? 'computer' : 'examiner');
export interface Phrase { text: string; use: string }
export interface Model { text: string; notes: string[] }
export interface Task {
  id: string; title: string; functions: string[]; prompt: Line; replies: { about: string; line: Line }[]; other: Line[]; questions: string[];
  model: { who: 'you' | 'examiner'; text: string }[];
}
/** `back`: the examiner's own answer, where the learner may ask the question back. `title`, `intro`: for a theme, see Area. */
export interface Question { id: string; title?: string; intro?: Line; ask: Line; followUps: Line[]; back?: Line; functions?: string[]; model: Model }
/** `intro` names the subject. Only in an exam where the examiner does that. `after`: the card that it goes on from. Its questions are then themes, which come in their order and share the time. */
export interface Area { id: string; title: string; intro?: Line; after?: string; words?: { word: string; meaning: string }[]; questions: Question[] }
/** A question about the learner, with one good answer. */
export interface Personal { id: string; ask: Line; model: string }
/** A situation. The learner is always themselves. `starts`: who speaks first. `scene` describes it and, where the examiner starts, ends with the first words. `reply` fits whatever the learner has said. `model`: what a learner could say, one text for each turn. */
export interface Play { id: string; title: string; with: string; starts: 'examiner' | 'you'; task: string; scene: Line; reply: Line; model: string[] }
/** Something to decide with the examiner, or with a partner, from a few ideas. `line` is what the other one thinks of each: an opinion and a question. `points`: what there is to plan after the choice. `theme`: see Pair. */
export interface Joint { id: string; title: string; theme?: string; prompt: Line; options: { name: string; picture: string; line: Line }[]; points?: { name: string; line: Line }[]; model: { who: Who; text: string }[] }
/** Something to tap. In a picture it has a letter as its `name`, a place (from 0 to 100, to the right and down) and `tell`: what is there, for somebody who cannot see it, without the word that a request uses. On a card its `name` is all that there is, such as “17”. */
export interface Spot { name: string; x?: number; y?: number; tell?: string }
/** Requests about one picture, or one card. Each has one right thing to tap, and no two the same one, and there are more things than requests: so nobody finds one by leaving out the others. */
export interface ToShow { id: string; title: string; scene?: DrawnId; spots: Spot[]; asks: { ask: Line; answer: string }[] }
/** Questions about one picture, from easy to harder. */
export interface ToLookAt { id: string; title: string; scene: DrawnId; questions: Personal[] }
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
/** `explain`: missing on a role card, where each of the `points` says itself what to do. `describe` is then its title. */
export interface Card { describe: string; points: string[]; explain?: string }
/** A subject for a short talk that the learner does not know before. `after`: the text that comes before it in the exam. `asks`: what the partner asks, where that is done by the partner. `card`: what the learner gets in writing: the subject, three things to say and one to explain. `figures`: what the learner presents. They stay on the screen to the end of the part. */
export interface Surprise { id: string; title: string; after?: string; prompt: Line; card?: Card; figures?: Figure[]; followUp?: Line; asks?: Line[]; model: { text: string; notes: string[] } }
/** A short text to read aloud, and questions about its subject, each with one good answer. `main`: a good answer to what the text is about, which is always asked first. `text`: what the learner reads. In the examiner's voice it is the example, which is heard only afterwards. */
export interface ReadOut { id: string; title: string; text: Line; main: string; asks: { ask: Line; model: string }[] }
/** A recording to report on. `again`: what the examiner asks for before the second time. `points`: what a good report has most of, each with the words of the text that say it. */
export interface Heard { id: string; title: string; subject: string; speaker: string; text: Line; gist: string; again: Line; points: { heading: string; items: { point: string; proof: string }[] }[]; model: string }
/** A text to read. Its paragraphs are split by an empty line. `letter`: where there are several. `[12]` in the text is the gap of question 12. `kind`, `title`: missing where they would give an answer away. `facts` in place of `text`: an infographic, as tables. `lettered`: its paragraphs have letters, because the questions name them. In such an exam `letter` is a number, and a line that begins with “# ” is a heading. */
export interface Passage { letter?: string; kind?: string; title?: string; text?: string; lettered?: true; facts?: { source: string; sections: { heading: string; rows: { label: string; value: string }[] }[] } }
/** What one person says in a recording. `by`: which of the speakers, counted from 0. */
export interface Turn { by: number; text: string }
/** Somebody in a recording. Which voice that is stands in scripts/audio-<exam>.json. `as`: such as “a customer”, for the transcript, where “Man” and “Woman” are not enough. */
export interface Speaker { sex: 'f' | 'm'; as?: string }
/** One sound file with one or more voices. Its id is the name of the file. */
export interface Recording { id: string; speakers: Speaker[]; turns: Turn[] }
/** Why an answer is right: a reason, and the sentence of the text that shows it. `from`: the letter of that text. */
interface Because { why: string; proof: string; from?: string }
/** A flat plan for a listening, 100 units wide and `h` high, with x to the right and y down. `ways` are drawn over `areas`, and `spots` are the letters to choose from. */
export interface Plan { title: string; h: number; north?: true;
  areas: { kind: 'building' | 'green' | 'water'; at: [x: number, y: number, w: number, h: number]; name?: string }[];
  ways: { kind: 'road' | 'path'; points: [x: number, y: number][]; name?: string }[];
  spots: { letter: string; x: number; y: number }[]; start?: { x: number; y: number; name: string } }
/** The kinds of questions, each with only one right answer. `n` is the number on the paper. */
/** The longest answer that a gap takes. A number in words is one number. */
export interface Limit { words: 1 | 2 | 3; number?: boolean }
/** A choice that nothing needs, and why. */
export interface Spare { letter: string; why: string }
/** Those of a text with missing sentences, however many there are. */
export const sparesOf = ({ unused }: { unused: Spare | Spare[] }): Spare[] => [unused].flat();
export type Questions =
  | { type: 'titles'; options: { letter: string; text: string }[]; items: ({ id: string; n: number; paragraph: number; answer: string } & Because)[]; unused: { letter: string; why: string } } // a title for each paragraph, and one too many
  | { type: 'which'; items: ({ id: string; n: number; text: string; answer: string; not?: Not } & Because)[] } // which of the texts
  | { type: 'truths'; id: string; ask?: string; numbers: number[]; options: ({ letter: string; text: string; correct: boolean } & Because)[] } // as many true ones as there are numbers, in any order. `ask`: what they answer, where it is not simply which are true
  | { type: 'agree'; from?: string; views?: true; items: (Matched & { answer: Verdict })[] } // whether a statement agrees with the text. `views`: with what the writer thinks, so the answers are yes and no, and not true and false. `why` for “not given” says what the text does say, and `proof` is where
  | { type: 'gaps'; from?: string; as?: 'notes' | 'table' | 'summary' | 'sentences' | 'answers'; limit?: Limit; groups: { heading?: string; text?: string; items: ({ id: string; n: number; sentence: string; answer: string; accept: string[]; decoys?: string[] } & Because)[] }[] } // `___` is the gap: up to three words of the text. `decoys`: other things of the same kind that a recording names, for the checks only. `text`: lines with `[12]` where the gap of question 12 stands. Lines without a gap are facts that are given, also in the notes of a talk that is heard twice. `as`: in a table, each line of `text` is a row, with ` | ` between its cells, and the first one has the headings. A summary is running text. Sentences, and questions with a short answer, have no `text`
  | { type: 'match'; from?: string; ask: string; options: { letter: string; text?: string }[]; items: Matched[]; once?: true; unused?: { letter: string; why: string }[]; flow?: true; plan?: Plan } // a letter for each question. `once`: no letter is right twice, and `unused` are left over. `flow`: the questions are steps, one after the other, with `___` for the letter. `plan`: the letters are places on a map, and the text of each option says in words where its letter is. Options without a text are the paragraphs of the text, or the texts
  | { type: 'choose'; from?: string; items: Choosing[] } // one of a few choices
  | { type: 'swap'; items: (Choosing & { ask: string; mark: string })[] } // which word can replace `mark`, which stands once in the sentence `ask`
  | { type: 'fill'; items: Choosing[] } // which word fits a gap of the text
  | { type: 'insert'; options: { letter: string; text: string }[]; items: ({ id: string; n: number; answer: string; not: Not } & Because)[]; unused: Spare | Spare[] }; // a sentence for each gap of the text, and one or two too many
/** `from`, on all questions of a kind: the text that they are about, where there are several. */
export type Verdict = 'true' | 'false' | 'yes' | 'no' | 'not given';
/** Why other answers are wrong, by their letters. */
export type Not = Record<string, string | undefined>;
/** `ask` is missing where the choices are what somebody says next. `answer`: “a” is the first of the `options`. `not`: why each of the others is wrong, by its letter. `proof`: words of the recording. It can be missing only where the choices are what somebody says next. `focus`: what the question asks for, such as “reason”, for the checks only. */
export type Matched = { id: string; n: number; text: string; answer: string } & Because;
export interface Choosing { id: string; n: number; ask?: string; options: string[]; answer: string; why: string; not: Not; proof?: string; focus?: string }
/** Something to hear twice, with its questions. `context`: what the narrator says before it. `level`: how hard it is, for the checks only. */
export interface Listen<Q = Extract<Questions, { type: 'choose' | 'gaps' }>> { id: string; title: string; subject: string; level?: 'B1' | 'B2' | 'C1'; context?: Line; recording: Recording; questions: Q }
/** The kinds of questions about something to hear. */
export type Block = Extract<Questions, { type: 'gaps' | 'choose' | 'truths' | 'match' }>;
/** A part of a recording, in a file of its own. `context`: what the narrator says before the time to look at the questions. `look`: that time in seconds, where it is not the usual one. `go`: the call to listen. Without `context` and `go` it follows the one before it after a short silence. */
export interface Stretch extends Listen<Block[]> { go?: Line; look?: number }
export type ToHear = Listen | Stretch;
export const blocksOf = (x: ToHear): Block[] => [x.questions].flat();
/** Whether a part of the listening has questions of this kind. */
export const asked = (e: Exam, part: TwicePart, type: Block['type']): boolean => !!e[part]?.items.some(x => blocksOf(x).some(q => q.type === type));
/** The listening sitting. `sets`: the ids that make one exam. `lines`: what the narrator says: for each part a title, its instructions and its last words, and “Conversation One” and so on. `beep`: a tone. */
export interface TwicePlan {
  minutes: number; parts: { phase: TwicePhase; minutes: number; here?: number; name?: string }[]; sets: { id: string; finish: string[]; dialogues: string[]; notes: string; debate: string }[];
  lines: { titles: Line[]; rules: Line[][]; numbers: Line[]; ends: Line[]; beep: Line };
}
/**
 * The same where everything is heard once. `sets`: the ids of the stretches of each part, in their order.
 * `pauses`, in seconds. `start`: after the opening. `each`: to look at one question, `least`: at a few, and `whole`: at all ten of a part. `gap`: between the narrator and a recording. `rest`: before a stretch without a narrator. `check`: after each part. `final`: at the end, before and after the word that one minute is left.
 */
export interface OncePlan {
  plays: 1; minutes: number; parts: { phase: OncePhase; minutes: number; here?: number; name?: string }[]; sets: ({ id: string } & Record<OncePhase, string[]>)[];
  pauses: { start: number; each: number; least: number; whole: number; gap: number; rest: number; check: number[]; final: [number, number] };
  lines: { opening: Line[]; ends: Line[]; final: Line; minute: Line; over: Line };
}
/**
 * The same where a computer plays everything twice, with the tone of the exam (`beep`) before each time. The exam gives the times to read and to check at the end of a talk. The other pauses are our own choice.
 * `pauses`, in seconds. `start`: after the opening. `read`: to read all the questions of the short recordings. `own`: to read the one question of a short recording, in an exercise. For each part, `between`: after the first time, `after`: before the next recording, and `check`: at its end.
 * `lines.clips`: what is said before the short recordings, which have no words of their own. `lines.ends`: at the end of each part.
 */
export interface StretchPlan {
  plays: 2; minutes: number; parts: { phase: TwicePart; minutes: number; here?: number; name?: string }[]; sets: ({ id: string } & Record<TwicePart, string[]>)[];
  pauses: { start: number; read: number; own: number; between: number[]; after: number[]; check: number[] };
  lines: { opening: Line[]; clips: Line; ends: Line[]; over: Line };
}
export type HeardPlan = TwicePlan | OncePlan | StretchPlan;
/** Made of stretches, each with questions of several kinds: the parts of the others are fixed. */
export const inStretches = (h: HeardPlan): h is OncePlan | StretchPlan => 'plays' in h;
/** Everything is heard once. */
export const isOnce = (h: HeardPlan): h is OncePlan => inStretches(h) && h.plays === 1;
export interface ReadingPaper { id: string; title: string; subject: string; texts: Passage[]; questions: Questions[] }
/**
 * Something to write. The app counts the words and does not mark them. `set`: the reading paper whose texts it uses, and `points`: the ideas in them.
 * `words`: without a `most`, the exam asks for “at least” so many, or for “about” so many where the content says `about`. `style`: how the reader of a letter is spoken to. The app says it only afterwards, because in the exam the learner has to see it from the task.
 * `figures`: what the learner describes, and `features`: what a good text says about it, first the whole picture, with the words of the model answer that do it. Shown only afterwards.
 * `given`: a short text of its own that it goes with, such as an advertisement. `cover`: what the learner has to write about, and the words of the model answer that do it.
 */
export interface WritingTask { id: string; title: string; subject: string; genre: string; prompt: string; words: [least: number, most?: number]; about?: true; style?: 'personal' | 'semi-formal' | 'formal'; checklist: string[]; model: string; set?: string; points?: { point: string; proof: string; from: string }[]; given?: { title: string; text: string }; cover?: { point: string; proof: string }[]; figures?: Figure[]; features?: { point: string; proof: string }[] }

interface Help { phrases: Phrase[]; checklist: string[] }
/** The full mock exam: its parts in the official order, with their minutes and the ids of the lines that lead from one to the next. */
export interface MockPlan {
  minutes: number; start: string[]; end: string[]; one?: true; // minutes: all of it, with the greeting and the goodbye. one: in the real exam this is one conversation without parts. So the mock exam has one clock for all of it, and the time that one part leaves goes to the next
  parts: { phase: Phase; minutes: number; opening: string[]; between?: string; number?: string; name?: string; next: Next[]; short?: string }[]; // short: what happens in the part, where the usual words do not fit. between: said when the subject changes. number, name: what the exam calls the part, where that is not its place in the list, or the name of its kind
}
/** The reading and writing of an exam, without an examiner, apart from the spoken sitting. Minutes: all of it, and the advice for each part. `each`: the reading and the writing are two sittings, each with a clock of its own.
 * `academic`: the test comes as General Training, which is `parts`, and as Academic. These are the sittings of Academic, only those that are not the same: see `inModule`. */
export interface PaperPlan { minutes: number; each?: true; parts: PaperPart[]; academic?: PaperPart[] }
export interface PaperPart { phase: PaperPhase; minutes: number; name?: string }
export type Module = 'general' | 'academic';
/** An exercise for whoever did not tick `item`. `go` is its address in the app, and `name` how it is called. */
export interface Next { item: string; go: string; name: string }
/** A line for the parts that are named. Lines for the same part are said in their order. */
export interface Said { in: Phase[]; line: Line }
/** What the examiner says when the app listens to the words. `again`: they were not understood. `goOn`: the learner stopped in the middle of a sentence. `sexual`, `insult`: one calm sentence after such words. `repeat`: before a question that is asked again. Every one is optional: without it, or without its sound, the part goes on as if nobody had listened. */
export interface Fill { again?: Said[]; goOn?: Said[]; sexual?: Line; insult?: Line; repeat?: Line }
/** Every part is optional: an exam has those that `mock.parts` and `paper.parts` name, and no others. */
/** An exam of which the app has only some skills. `here`: what `mock` holds. `missing`: the rest. `minutes`: all of the real exam. */
export interface Partly { here: string; missing: string[]; minutes: number }
/** `computer`: nobody is there who asks. A computer plays the questions, once each. `beep`: the tone after which the learner speaks. It is not part of what is said. */
export interface Exam {
  computer?: true; beep?: Line;
  id: ExamId; name: string; level: Level; source: string; partly?: Partly; whole?: number; apart?: string[][]; greeting: Line[]; closing: Line[]; mock: MockPlan; heard?: HeardPlan; paper?: PaperPlan; fill?: Fill; partner?: { name: string; goOn?: Line[] }; short?: Line[]; // `whole`: the minutes of an exam with all its skills, where the provider names another number than its parts make. `apart`: ids of which only one of each group comes in a mock exam, because they are about the same thing. An area stands for its questions. `partner`: the exam is taken by two, and the app plays the other. `goOn`: what the examiner says when the partner has said everything once one. `short`: what the examiner says after a very short answer, in `personal` and `conversation`: see SHORT in talk.ts
  topic?: {
    ideas: { title: string; points: string[] }[]; interruptions: Line[]; model: Model & { title: string }; phrases: Phrase[]; checklist: string[];
    /** Only where the examiner leads the topic. The learner prepares as many points as there are `openers`: each of them picks one, and the examiner covers at least `least`. */
    openers?: Line[]; least?: number; advice?: string[]; // `advice` is read before the topic
    answers?: { about: string; line: Line }[]; invite?: string; // the replies to a question that the learner asks, and the interruption that asks for one
    steps?: { title: string; text: string }[]; example?: { title: string; good: string[]; bad: string; why: string }; ask?: string[]; // how to prepare, notes that work and notes that do not, and questions for the examiner
  };
  interactive?: { tasks: Task[]; phrases: Phrase[]; checklist: string[] }; // only in an exam with this part
  conversation?: { areas: Area[]; subjects: number; clarify?: Line[]; neutral?: Line; phrases: Phrase[]; checklist: string[] }; // `subjects`: how many of the areas one exam is about. `clarify`: the examiner asks what an answer meant. `neutral`: what an examiner without opinions says when the learner asks something back
  /** `opening`: asked first, always. Then one question from each of `subjects` areas, or, with a partner, one of `together`. `every`: all the questions of each area, in their order, after its `intro`. The first area is then one of `first`. `check` comes after the opening in a full exam only, `start` before the first area, and `between` before the next ones. Where each question has a time of its own, `openingSecs` are the seconds for each of `opening`, and `secs` those for the questions of an area, in their order. */
  personal?: Help & { every?: { first: string[]; check?: Line; start?: Line; between?: Line[]; secs?: number[] }; opening: Line[]; openingSecs?: number; subjects: number; areas: { id: string; title: string; intro?: Line; questions: Personal[] }[]; together?: Chat[] };
  /** One where the examiner starts, `second`, and one where the learner starts. `whole`: the last words of each are never left out, also when the time is short. */
  roleplay?: Help & { plays: Play[]; second: Line; whole?: boolean };
  /** `other`: what fits anything. `agreed`: the last words. `sooner`: said in place of them when there is still a lot of time. */
  decide?: Help & { tasks: Joint[]; other: Line[]; agreed: Line; sooner: Line };
  /** The learner reads the questions, hears the text twice and answers aloud. */
  listening?: Help & { read: Line; first: Line; again: Line; questions: Line; texts: Hearing[] };
  /** A moment for notes, then a talk without help, then questions: the one of the subject, and some of `more`. `prepare`: the seconds for notes, where they are not 30, with or without a partner. `most`: those for the talk, where they are not 90. `longer`: said once after a talk of less than a minute. `stop`: in place of `thanks` when the time was up. */
  talk?: Help & { prepare?: number; most?: number; notes: Line; begin: Line; longer?: Line; stop?: Line; thanks?: Line; topics: Surprise[]; more?: Line[] };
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
  /** The examiner asks for something in a picture or on a card, and the learner taps it. `picture`, `card`: said before the first request. In a full exam there are `asks` requests about one picture and one card. */
  show?: Help & { picture: Line; card: Line; asks: [picture: number, card: number]; sets: ToShow[] };
  /** Questions about a picture. `first`: said before the first one. In a full exam there are `asks` of them. */
  look?: Help & { first: Line; asks: number; pictures: ToLookAt[] };
  /** The learner asks the examiner something: once in a full exam, and `asks` times in an exercise. `other`: what the examiner says to any other question. */
  question?: Help & { asks: number; other: Line[]; chats: Omit<Chat, 'other'>[] };
  finish?: { items: Listen[] }; dialogues?: { items: Listen[] }; notes?: { items: Listen[] }; debate?: { items: Listen[] }; // see `heard`: the next line of a conversation, conversations, a talk with gaps, a discussion of two or three people
  enquiry?: { items: Stretch[] }; briefing?: { items: Stretch[] }; tutorial?: { items: Stretch[] }; lecture?: { items: Stretch[] }; // the same, heard once: two people about something everyday, one person about it, two about their studies, one about a subject
  clips?: { items: Stretch[] }; exchange?: { items: Stretch[] }; account?: { items: Stretch[] }; // the same, heard twice: short recordings with one question each, a conversation, one person who tells about something
  words?: { papers: ReadingPaper[] }; missing?: { papers: ReadingPaper[] }; // sentences and a text with choices of words; a text without some of its sentences
  reading?: { papers: ReadingPaper[] }; texts?: { papers: ReadingPaper[] }; // one long text; several short ones
  everyday?: { papers: ReadingPaper[] }; workplace?: { papers: ReadingPaper[] }; article?: { papers: ReadingPaper[] }; // the sections of IELTS General Training: two or three short texts, two about work, one long one
  factual?: { papers: ReadingPaper[] }; research?: { papers: ReadingPaper[] }; argued?: { papers: ReadingPaper[] }; // those of IELTS Academic
  several?: { papers: ReadingPaper[] }; inform?: { papers: ReadingPaper[] }; extended?: { papers: ReadingPaper[] }; // the parts of Skills for English: five short texts, one with practical information, one longer article or story
  bank?: Item[]; course?: Course; // an exam of many short items has these and no parts, so `mock` is empty: every page that is for all exams asks for `bank` first. See items/types.ts
  sources?: { tasks: WritingTask[] }; writing?: { tasks: WritingTask[] }; chart?: { tasks: WritingTask[] }; // chart: a text about a graph, a table or a process, in IELTS Academic. writing from the texts of a paper, or from a short text of its own; writing without texts
}
/** Whether the examiner leads the topic and names the subjects, and the learner must ask a question in each part. */
export const isLed = (e: Exam): boolean => !!e.topic?.openers;
/** How many points a topic must have for this exam. 0: as many as the learner likes. */
export const pointsOf = (e: Exam | null): number => e?.topic?.openers?.length ?? 0;
/** The parts of an exam, in its own order: those with the examiner, then those with recordings, then those on paper. `partsOf` has those of both modules, where there are two, and `partsHere` only those of the one in `inModule`. */
export const partsHere = (e: Exam): { phase: Phase; minutes: number; name?: string }[] => [...e.mock.parts, ...(e.heard?.parts ?? []), ...(e.paper?.parts ?? [])];
export function partsOf(e: Exam): { phase: Phase; minutes: number; name?: string }[] { const here = partsHere(e); return [...here, ...(e.paper?.academic ?? []).filter(p => !here.some(x => x.phase === p.phase))]; }
const isReading = (p: PaperPart) => isRead(p.phase);
/** Which skills are not the same in both modules. */
export const differs = (e: Exam): ('reading' | 'writing')[] => (['reading', 'writing'] as const).filter(skill => e.paper?.academic?.some(p => isReading(p) === (skill === 'reading')));
/** The exam as somebody takes it who has chosen a module: `paper.parts` are the sittings of that one, and `paper.academic` holds the others, so that nothing that was practised is lost from sight. */
export function inModule(e: Exam, module: Module): Exam {
  const { paper } = e, other = paper?.academic; if (!other || module === 'general') return e;
  const swaps = differs(e), own = (p: PaperPart) => swaps.includes(isReading(p) ? 'reading' : 'writing'), of = (reading: boolean) => (swaps.includes(reading ? 'reading' : 'writing') ? other : paper.parts).filter(p => isReading(p) === reading);
  return { ...e, paper: { ...paper, parts: [...of(true), ...of(false)], academic: paper.parts.filter(own) } };
}
export const phasesOf = (e: Exam): Phase[] => partsOf(e).map(p => p.phase);
/** Whether the app has several skills of an exam, each with a sitting and a mock exam of its own. The first is the speaking. */
export const bySkill = (e: Exam): boolean => !!e.heard || !!e.paper?.each;
/** The sittings with reading and writing. `minutes`: the clock of each. */
export interface Sitting { skill: 'reading' | 'writing' | 'both'; minutes: number; parts: PaperPart[]; academic?: true }
/** Which skills a sitting holds, and the meeting with an examiner. */
export const withExaminer = (e: Exam): readonly Skill[] => (bySkill(e) ? ['speaking'] : ['speaking', 'listening']);
export const inSitting = ({ skill }: Sitting): readonly Skill[] => (skill === 'both' ? ['reading', 'writing'] : [skill]);
export const sittingsOf = (e: Exam): Sitting[] => {
  if (!e.paper) return []; if (!e.paper.each) return [{ skill: 'both', minutes: e.paper.minutes, parts: e.paper.parts }];
  return (['reading', 'writing'] as const).flatMap(skill => { const parts = e.paper!.parts.filter(p => isRead(p.phase) === (skill === 'reading')); return parts.length ? [{ skill, minutes: parts.reduce((n, p) => n + p.minutes, 0), parts, ...(parts.some(p => ([...STUDIES, 'chart'] as readonly string[]).includes(p.phase)) && { academic: true as const }) }] : []; });
};
/** How long a part takes in this app, where our recordings are shorter or longer than those of the exam (`here`). */
export const hereFor = (e: Exam, phase: Phase): number => e.heard?.parts.find(p => p.phase === phase)?.here ?? minutesOf(e, phase);
/** All of the listening in this app. */
export const heardHere = (e: Exam): number => (e.heard?.parts.some(p => p.here) ? e.heard.parts.reduce((n, p) => n + (p.here ?? p.minutes), 0) : e.heard?.minutes ?? 0);
export const minutesOf = (e: Exam, phase: Phase): number => partsOf(e).find(p => p.phase === phase)?.minutes ?? 0;
/** All of it together. */
export const totalOf = (e: Exam): number => e.whole ?? e.mock.minutes + (e.heard?.minutes ?? 0) + (e.paper?.minutes ?? 0);
/** An exam for beginners: its pages have short sentences and common words. */
export const isEasy = (e: Pick<Exam, 'level'> | null): boolean => e?.level === 'A1' || e?.level === 'A2';
/** What the exam calls a part: its place in the list, unless the content says otherwise. Nothing, where the exam is one conversation and the parts are only ours. */
export const numberOf = (e: Exam, at: number): string => e.mock.one ? '' : e.mock.parts[at]?.number ?? String(at + 1);
/** Minutes as people write them, such as “2½”. */
export const asMinutes = (n: number): string => `${Math.floor(n) || ''}${n % 1 ? '½' : ''}` || '0';
/** The checklist and the phrases of a part. */
export function helpOf(e: Exam, phase: Phase): { checklist: string[]; phrases: Phrase[] } {
  if (phase === 'sources' || phase === 'writing' || phase === 'chart') return { checklist: [...new Set((e[phase]?.tasks ?? []).flatMap(t => t.checklist))], phrases: [] }; // each task has its own list
  return isRead(phase) || isHeard(phase) ? { checklist: [], phrases: [] } : e[phase] ?? { checklist: [], phrases: [] };
}
const linesOfRecorded = (r: Recorded): Line[] => [r.text, ...(r.partner ? [r.partner] : []), ...r.questions.flatMap(q => [q.ask, ...(q.partner ? [q.partner] : [])])];
const linesOfChat = (c: Chat): Line[] => [c.prompt, ...c.replies.map(r => r.line), ...c.other];
/** Everything to hear in the listening with marked answers, part by part. */
export function listensOf(e: Exam, phases: readonly TwicePhase[]): Listen[];
export function listensOf(e: Exam, phases?: readonly HeardPhase[]): ToHear[];
export function listensOf(e: Exam, phases: readonly HeardPhase[] = [...HEARD, ...ONCE, ...TWICE]): ToHear[] { return phases.flatMap((p): ToHear[] => e[p]?.items ?? []); }
/** A recording as one line, so that it is loaded, stored and checked like every other sound. */
export const lineOf = (r: Recording): Line => ({ id: r.id, text: r.turns.map(t => t.text).join(' '), turns: r.turns });
/** What an exam of many short items lets somebody hear, each once. */
export const recordingsOf = (e: Exam): Recording[] => (e.bank ?? []).flatMap(recordingsIn);
/** Those of one item, in the order in which they are heard: a story comes before the questions about it. */
export const recordingsIn = (i: Item): Recording[] => ('recording' in i ? [i.recording, ...('asks' in i ? i.asks.map(a => a.recording) : [])] : []);
/** The sounds of that listening: the narrator, the tone and the recordings. The tone of an exam at a computer is among its other lines. */
export const heardLinesOf = (e: Exam): Line[] => { const { heard: h } = e; return h ? [...(isOnce(h) ? [...h.lines.opening, ...h.lines.ends, h.lines.final, h.lines.minute, h.lines.over] : inStretches(h) ? [...h.lines.opening, h.lines.clips, ...h.lines.ends, h.lines.over] : [...h.lines.titles, ...h.lines.rules.flat(), ...h.lines.numbers, ...h.lines.ends, h.lines.beep]), ...listensOf(e).flatMap(x => [...(x.context ? [x.context] : []), ...('go' in x && x.go ? [x.go] : []), lineOf(x.recording)])] : []; };
/** Everything the examiner can say, and the partner, in the order it appears. Each has its own sound file. */
export const linesOf = (e: Exam): Line[] => [
  ...e.greeting, ...e.closing, ...(e.partner?.goOn ?? []), ...(e.topic?.openers ?? []), ...(e.topic?.interruptions ?? []), ...(e.topic?.answers ?? []).map(a => a.line),
  ...(e.interactive?.tasks ?? []).flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.other]),
  ...(e.conversation?.areas ?? []).flatMap(a => [...(a.intro ? [a.intro] : []), ...a.questions.flatMap(q => [...(q.intro ? [q.intro] : []), q.ask, ...q.followUps, ...(q.back ? [q.back] : [])])]), ...(e.conversation?.clarify ?? []), ...(e.conversation?.neutral ? [e.conversation.neutral] : []), ...(e.short ?? []),
  ...fillLines(e.fill), ...(e.personal ? [...e.personal.opening, ...(e.personal.every ? [...(e.personal.every.check ? [e.personal.every.check] : []), ...(e.personal.every.start ? [e.personal.every.start] : []), ...(e.personal.every.between ?? [])] : []), ...e.personal.areas.flatMap(a => [...(a.intro ? [a.intro] : []), ...a.questions.map(q => q.ask)]), ...(e.personal.together ?? []).flatMap(linesOfChat)] : []),
  ...(e.roleplay ? [e.roleplay.second, ...e.roleplay.plays.flatMap(p => [p.scene, p.reply])] : []),
  ...(e.decide ? [...e.decide.tasks.flatMap(t => [t.prompt, ...[...t.options, ...(t.points ?? [])].map(o => o.line)]), ...e.decide.other, e.decide.agreed, e.decide.sooner] : []),
  ...(e.listening ? [e.listening.read, e.listening.first, e.listening.again, e.listening.questions, ...e.listening.texts.flatMap(t => [t.intro, t.text, ...t.questions.map(q => q.ask)])] : []),
  ...(e.talk ? [e.talk.notes, e.talk.begin, ...(e.talk.longer ? [e.talk.longer] : []), ...(e.talk.stop ? [e.talk.stop] : []), ...(e.talk.thanks ? [e.talk.thanks] : []), ...e.talk.topics.flatMap(t => [t.prompt, ...(t.followUp ? [t.followUp] : []), ...(t.asks ?? [])]), ...(e.talk.more ?? [])] : []),
  ...(e.aloud ? [e.aloud.look, e.aloud.begin, e.aloud.thanks, e.aloud.main, ...e.aloud.passages.flatMap(t => [t.text, ...t.asks.map(q => q.ask)])] : []),
  ...(e.report ? [e.report.first, e.report.ask, e.report.tell, ...e.report.recordings.flatMap(r => [r.again, r.text])] : []),
  ...(e.ask ? [e.ask.listen, e.ask.thanks, ...e.ask.talks.flatMap(t => [t.prompt, t.text, ...t.replies.map(r => r.line)]), ...e.ask.other] : []),
  ...(e.recordings ? [e.recordings.first, e.recordings.second, e.recordings.secondPartner, e.recordings.again, e.recordings.forPartner, e.recordings.forYou, e.recordings.now, ...e.recordings.pairs.flatMap(p => [p.intro, ...p.recordings.flatMap(linesOfRecorded)])] : []),
  ...(e.discuss ? [...e.discuss.other, ...e.discuss.talks.flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.prompts])] : []),
  ...(e.show ? [e.show.picture, e.show.card, ...e.show.sets.flatMap(s => s.asks.map(a => a.ask))] : []),
  ...(e.look ? [e.look.first, ...e.look.pictures.flatMap(p => p.questions.map(q => q.ask))] : []),
  ...(e.question ? [...e.question.other, ...e.question.chats.flatMap(c => [c.prompt, ...c.replies.map(r => r.line)])] : []),
  ...heardLinesOf(e),
  ...recordingsOf(e).map(lineOf), ...(e.beep ? [e.beep] : []),
];
