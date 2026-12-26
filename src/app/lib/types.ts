/** The content format, as agreed in docs/PLAN.md. */
export const FUNCTIONS = ['advice', 'suggest', 'past', 'possible', 'elicit', 'agree'] as const;
export type FunctionId = (typeof FUNCTIONS)[number];
export const AREAS = ['education', 'customs', 'places', 'produce', 'memories', 'pollution'] as const;
export type AreaId = (typeof AREAS)[number];
export const PHASES = ['topic', 'interactive', 'conversation'] as const;
export type Phase = (typeof PHASES)[number];
/** What GESE Grade 5 has instead: other functions and subject areas, and no interactive part. */
export const FUNCTIONS_5 = ['future', 'prefer', 'recent', 'reason', 'duration', 'quantity'] as const;
export type FunctionId5 = (typeof FUNCTIONS_5)[number];
export const AREAS_5 = ['festivals', 'transport', 'occasions', 'entertainment', 'songs', 'experiences'] as const;
export type AreaId5 = (typeof AREAS_5)[number];
export const PHASES_5 = ['topic', 'conversation'] as const satisfies readonly Phase[];

export interface Line { id: string; text: string }
export interface Phrase { text: string; use: string }
export interface Model { text: string; notes: string[] }
export interface Task {
  id: string; title: string; functions: FunctionId[]; prompt: Line; replies: { about: string; line: Line }[]; other: Line[]; questions: string[];
  model: { who: 'you' | 'examiner'; text: string }[];
}
export interface Question<F = FunctionId> { id: string; ask: Line; followUps: Line[]; back: Line; functions: F[]; model: Model }
export interface Area<A = AreaId, F = FunctionId> { id: A; title: string; words: { word: string; meaning: string }[]; questions: Question<F>[] }
/** The full mock exam: its parts in the official order, with their minutes and the ids of the lines that lead from one to the next. */
export interface MockPlan {
  minutes: number; start: string[]; end: string[]; // minutes: all of it, with the greeting and the goodbye
  parts: { phase: Phase; minutes: number; opening: string[]; between?: string; next: Next[] }[]; // between: said when the subject changes
}
/** An exercise for whoever did not tick `item`. `go` is its address in the app, and `name` how it is called. */
export interface Next { item: string; go: string; name: string }
export interface Exam {
  id: 'gese-7'; name: string; level: 'B2'; source: string; greeting: Line[]; closing: Line[]; mock: MockPlan;
  topic: { ideas: { title: string; points: string[] }[]; interruptions: Line[]; model: Model & { title: string }; phrases: Phrase[]; checklist: string[] };
  interactive: { tasks: Task[]; phrases: Phrase[]; checklist: string[] };
  conversation: { areas: Area[]; phrases: Phrase[]; checklist: string[] };
}
/**
 * GESE Grade 5. The examiner leads the topic: `openers` pick one of the five points on the learner's form, `interruptions` ask for more,
 * and `answers` reply to the question that the learner must ask. In the conversation, `intro` names the subject, and `clarify` asks what an answer meant.
 */
export interface Exam5 {
  id: 'gese-5'; name: string; level: 'B1'; source: string; greeting: Line[]; closing: Line[]; mock: MockPlan;
  topic: Exam['topic'] & { advice: string[]; openers: Line[]; answers: { about: string; line: Line }[] };
  conversation: { areas: (Area<AreaId5, FunctionId5> & { intro: Line })[]; clarify: Line[]; phrases: Phrase[]; checklist: string[] };
}
export type AnyExam = Exam | Exam5;
type Spoken = Pick<AnyExam, 'greeting' | 'closing'> & {
  topic: { openers?: Line[]; interruptions: Line[]; answers?: { line: Line }[] }; interactive?: { tasks: Pick<Task, 'prompt' | 'replies' | 'other'>[] };
  conversation: { areas: { intro?: Line; questions: Pick<Question, 'ask' | 'followUps' | 'back'>[] }[]; clarify?: Line[] };
};
/** Everything the examiner can say, in the order it appears. Each has its own sound file. */
export const linesOf = (e: Spoken): Line[] => [
  ...e.greeting, ...e.closing, ...(e.topic.openers ?? []), ...e.topic.interruptions, ...(e.topic.answers ?? []).map(a => a.line),
  ...(e.interactive?.tasks ?? []).flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.other]),
  ...e.conversation.areas.flatMap(a => [...(a.intro ? [a.intro] : []), ...a.questions.flatMap(q => [q.ask, ...q.followUps, q.back])]), ...(e.conversation.clarify ?? []),
];
