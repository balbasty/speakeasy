import type { Phase } from './types.ts';

/** What the exam guides say about each kind of part. Its minutes are in the content of each exam. */
export const PHASE: Record<Phase, { name: string; short: string }> = {
  topic: { name: 'Topic', short: 'You talk about a topic you prepared. The examiner asks questions.' },
  interactive: { name: 'Interactive', short: 'The examiner describes a situation. You ask questions and comment.' },
  conversation: { name: 'Conversation', short: 'You and the examiner talk about two subject areas.' },
};
