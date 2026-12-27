import { isLed, pointsOf, type Exam, type Phase } from './types.ts';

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
};
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
/** A small number in words. */
export const inLetters = (n: number) => NUMBER[n] ?? String(n);
/** What happens in a part, in one or two sentences. */
export const shortOf = (e: Exam, phase: Phase): string => SHORT[phase](e);
const SHORT: Record<Phase, (e: Exam) => string> = {
  topic: e => isLed(e) ? `The examiner asks about the ${inLetters(pointsOf(e))} points on your form. You ask a question too.` : 'You talk about a topic you prepared. The examiner asks questions.',
  interactive: () => 'The examiner describes a situation. You ask questions and comment.',
  conversation: ({ conversation: { subjects } = { subjects: 0 } }) => `You and the examiner talk about ${inLetters(subjects)} subject ${subjects === 1 ? 'area' : 'areas'}.`,
  personal: () => 'You say your name, spell your family name, and answer questions about your life.',
  roleplay: () => 'The examiner describes a situation, and you talk as if it were real. In one of them, you start.',
  decide: () => 'You look at six ideas with the examiner, and choose one together.',
  listening: () => 'You hear a text twice, then answer three questions aloud.',
  talk: () => 'You get a subject, make notes for 30 seconds, and talk for up to one and a half minutes.',
};
