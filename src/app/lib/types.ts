/** The content format, as agreed in docs/PLAN.md. */
export const FUNCTIONS = ['advice', 'suggest', 'past', 'possible', 'elicit', 'agree'] as const;
export type FunctionId = (typeof FUNCTIONS)[number];
export const AREAS = ['education', 'customs', 'places', 'produce', 'memories', 'pollution'] as const;
export type AreaId = (typeof AREAS)[number];
export const PHASES = ['topic', 'interactive', 'conversation'] as const;
export type Phase = (typeof PHASES)[number];

export interface Line { id: string; text: string }
export interface Phrase { text: string; use: string }
export interface Model { text: string; notes: string[] }
export interface Task {
  id: string; title: string; functions: FunctionId[]; prompt: Line; replies: { about: string; line: Line }[]; other: Line[]; questions: string[];
  model: { who: 'you' | 'examiner'; text: string }[];
}
export interface Question { id: string; ask: Line; followUps: Line[]; back: Line; functions: FunctionId[]; model: Model }
export interface Area { id: AreaId; title: string; words: { word: string; meaning: string }[]; questions: Question[] }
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
/** Everything the examiner can say, in the order it appears. Each has its own sound file. */
export const linesOf = (e: Exam): Line[] => [
  ...e.greeting, ...e.closing, ...e.topic.interruptions,
  ...e.interactive.tasks.flatMap(t => [t.prompt, ...t.replies.map(r => r.line), ...t.other]),
  ...e.conversation.areas.flatMap(a => a.questions.flatMap(q => [q.ask, ...q.followUps, q.back])),
];
