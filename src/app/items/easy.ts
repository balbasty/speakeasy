import type { Kind } from './types.ts';

/** The words of the pages for an exam at level A1 or A2, where those for the other exams are too hard. Only what differs is here: short sentences, and common words. */
type Said = 'repeat' | 'picture' | 'retell' | 'hear-answer';
const isIn = <T extends object>(of: T, k: Kind): k is Kind & keyof T => Object.hasOwn(of, k);
/** How an exercise goes, in steps. */
const HOW: Record<Said, string[]> = {
  repeat: ['You hear one sentence, one time.', 'Say the same sentence.', 'Then listen again, and read the sentence.'],
  picture: ['Look at the picture.', 'Say what you can see. What place is it? Who is there? What are they doing?', 'Then read our answer.'],
  retell: ['You hear a short story, one time. You can write words on paper.', 'Then tell the story. Use your own words.', 'Then read our answer.'],
  'hear-answer': ['Two people talk. You hear them one time. You can write words on paper.', 'Then you hear one question. Answer with a few words.', 'Then you see the question and the answer. If you were not right, the conversation comes again at the end.'],
};
/** About the length and the order of a mock exam. `given`: the minutes that the test has. */
export const easyMock = (given: string): string => `Pearson says that the test takes about ${given} minutes. This one is shorter, because we chose the times. The order is the same as on Pearson’s page.`;
/** What to do, on the page of the exercise itself. */
const DO: Record<Said, string> = { repeat: 'Listen. Then say the same sentence.', picture: 'What can you see? Say the place, the people, and what they are doing.', retell: 'Listen to the story. Then tell it in your own words.', 'hear-answer': 'Listen to the two people. Then you hear one question.' };
/** The same on the page with all exercises, in one line. */
const DOOR: Record<Said, string> = { repeat: 'You hear a sentence. Then you say it.', picture: 'You see a picture. Then you say what is there.', retell: 'You hear a short story. Then you tell it.', 'hear-answer': 'Two people talk. Then you answer one question.' };
export const easyDoor = (k: string): string | null => (Object.hasOwn(DOOR, k) ? DOOR[k as Said] : null);
export const easyHow = (k: Kind): string[] | null => (isIn(HOW, k) ? HOW[k] : null);
export const easyDo = (k: Kind): string | null => (isIn(DO, k) ? DO[k] : null);
/** The times of an exercise, and whose they are. `prepare` and `speak` in words. */
export const easyTimes = (prepare: string, speak: string, each: boolean, ours: { prepare: boolean; speak: boolean }): string => `${prepare && `You have ${prepare} to get ready. Then you have `}${prepare ? speak : `You have ${speak}`} ${each ? 'for each answer' : 'to speak'}. ${ours.speak && prepare && ours.prepare ? 'We chose the times. Pearson does not say how long they are in the test.' : ours.speak && !prepare ? 'We chose the time. Pearson does not say how long it is in the test.' : ours.speak ? 'The time to get ready is the same as in the test. We chose the time to speak.' : ''} The microphone starts by itself.`;
export const EASY = {
  group: 'First you listen or look. Then you speak. The app does not give you points. You do not need a microphone.',
  test: { about: 'This is like the real test. There is a clock.', after: 'At the end you can listen to your answers.' },
  judge: 'The app does not give you points.',
  own: 'There is no clock. Tap to start, and tap to stop.',
  sound: 'You need sound. Headphones are best. ',
  care: 'The microphone is on only when you speak. When you go on or leave, your recording is deleted.',
  /** To speak or to type. */
  says: 'In the test you speak too. Then you see the answer, and you say if you had it.', types: 'In the test you speak. Here you can also type. The app checks what you type. There is no clock.',
  typing: 'You need sound. Headphones are best. Do three exercises or more, and the app saves your points. It does not save what you type.',
  /** Before a mock exam. */
  mock: ['You do the exercises one after the other. You hear everything one time. You cannot go back.', 'The sounds and the microphone start by themselves. At the end, you can listen to your answers.'],
  end: 'The app did not give you points for your answers. This is not a test result. We cannot tell you if you will pass.',
} as const;
