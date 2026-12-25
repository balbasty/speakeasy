import type { Phase } from './types.ts';

/** What the exam guide says about each part. */
export const PHASE: Record<Phase, { name: string; minutes: number; short: string }> = {
  topic: { name: 'Topic', minutes: 5, short: 'You talk about a topic you prepared. The examiner asks questions.' },
  interactive: { name: 'Interactive', minutes: 4, short: 'The examiner describes a situation. You ask questions and comment.' },
  conversation: { name: 'Conversation', minutes: 5, short: 'You and the examiner talk about two subject areas.' },
};
