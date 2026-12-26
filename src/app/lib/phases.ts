import { isLed, pointsOf, type Exam, type Phase } from './types.ts';

/** The kinds of parts. What else there is to say comes from the content of each exam. */
export const PHASE: Record<Phase, { name: string }> = {
  topic: { name: 'Topic' },
  interactive: { name: 'Interactive' },
  conversation: { name: 'Conversation' },
};
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
/** A small number in words. */
export const inLetters = (n: number) => NUMBER[n] ?? String(n);
/** What happens in a part, in one or two sentences. */
export const shortOf = (e: Exam, phase: Phase): string => ({
  topic: isLed(e) ? `The examiner asks about the ${inLetters(pointsOf(e))} points on your form. You ask a question too.` : 'You talk about a topic you prepared. The examiner asks questions.',
  interactive: 'The examiner describes a situation. You ask questions and comment.',
  conversation: `You and the examiner talk about ${inLetters(e.conversation.subjects)} subject ${e.conversation.subjects === 1 ? 'area' : 'areas'}.`,
})[phase];
