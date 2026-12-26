/** The content format, as agreed in docs/PLAN.md. */
/** An exam's id, such as “gese-7”. The exams that the app offers are listed in exams.ts, and nowhere else. */
export type ExamId = string;
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];
/** The kinds of parts that the app can play. Which of them an exam has, and in what order, comes from `mock.parts` in its content: see `phasesOf`. */
export const PHASES = ['topic', 'interactive', 'conversation'] as const;
export type Phase = (typeof PHASES)[number];
/** What the official guide of each exam lists. The content is checked against it: its areas, and the functions of its tasks and questions. */
export const SYLLABUS: Partial<Record<ExamId, { level: Level; areas: readonly string[]; functions: readonly string[] }>> = {
  'gese-7': { level: 'B2', areas: ['education', 'customs', 'places', 'produce', 'memories', 'pollution'], functions: ['advice', 'suggest', 'past', 'possible', 'elicit', 'agree'] },
  'gese-5': { level: 'B1', areas: ['festivals', 'transport', 'occasions', 'entertainment', 'songs', 'experiences'], functions: ['future', 'prefer', 'recent', 'reason', 'duration', 'quantity'] },
};

export interface Line { id: string; text: string }
export interface Phrase { text: string; use: string }
export interface Model { text: string; notes: string[] }
export interface Task {
  id: string; title: string; functions: string[]; prompt: Line; replies: { about: string; line: Line }[]; other: Line[]; questions: string[];
  model: { who: 'you' | 'examiner'; text: string }[];
}
export interface Question { id: string; ask: Line; followUps: Line[]; back: Line; functions: string[]; model: Model }
/** `intro` names the subject. Only in an exam where the examiner does that. */
export interface Area { id: string; title: string; intro?: Line; words: { word: string; meaning: string }[]; questions: Question[] }
/** The full mock exam: its parts in the official order, with their minutes and the ids of the lines that lead from one to the next. */
export interface MockPlan {
  minutes: number; start: string[]; end: string[]; // minutes: all of it, with the greeting and the goodbye
  parts: { phase: Phase; minutes: number; opening: string[]; between?: string; next: Next[] }[]; // between: said when the subject changes
}
/** An exercise for whoever did not tick `item`. `go` is its address in the app, and `name` how it is called. */
export interface Next { item: string; go: string; name: string }
export interface Exam {
  id: ExamId; name: string; level: Level; source: string; greeting: Line[]; closing: Line[]; mock: MockPlan;
  topic: {
    ideas: { title: string; points: string[] }[]; interruptions: Line[]; model: Model & { title: string }; phrases: Phrase[]; checklist: string[];
    /** Only where the examiner leads the topic. The learner prepares as many points as there are `openers`: each of them picks one, and the examiner covers at least `least`. */
    openers?: Line[]; least?: number; advice?: string[]; // `advice` is read before the topic
    answers?: { about: string; line: Line }[]; invite?: string; // the replies to the question that the learner must ask, and the interruption that asks for one
  };
  interactive?: { tasks: Task[]; phrases: Phrase[]; checklist: string[] }; // only in an exam with this part
  conversation: { areas: Area[]; subjects: number; clarify?: Line[]; phrases: Phrase[]; checklist: string[] }; // `subjects`: how many of the areas one exam is about. `clarify`: the examiner asks what an answer meant
}
/** Whether the examiner leads the topic and names the subjects, and the learner must ask a question in each part. */
export const isLed = (e: Exam): boolean => !!e.topic.openers;
/** How many points a topic must have for this exam. 0: as many as the learner likes. */
export const pointsOf = (e: Exam | null): number => e?.topic.openers?.length ?? 0;
/** The parts of an exam, in its own order. */
export const phasesOf = (e: Exam): Phase[] => e.mock.parts.map(p => p.phase);
export const minutesOf = (e: Exam, phase: Phase): number => e.mock.parts.find(p => p.phase === phase)?.minutes ?? 0;
/** The checklist and the phrases of a part. */
export const helpOf = (e: Exam, phase: Phase): { checklist: string[]; phrases: Phrase[] } => e[phase] ?? { checklist: [], phrases: [] };
/** Everything the examiner can say, in the order it appears. Each has its own sound file. */
export const linesOf = (e: Exam): Line[] => [
  ...e.greeting, ...e.closing, ...(e.topic.openers ?? []), ...e.topic.interruptions, ...(e.topic.answers ?? []).map(a => a.line),
  ...(e.interactive?.tasks ?? []).flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.other]),
  ...e.conversation.areas.flatMap(a => [...(a.intro ? [a.intro] : []), ...a.questions.flatMap(q => [q.ask, ...q.followUps, q.back])]), ...(e.conversation.clarify ?? []),
];
