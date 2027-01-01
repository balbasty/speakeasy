import type { Exam, Line } from '../../src/app/lib/types.ts';

const line = (id: string): Line => ({ id, text: `Fake easy line ${id}.` }), times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const help = (p: string) => ({ phrases: times(3, i => ({ text: `Fake ${p} phrase ${i}`, use: `Fake use ${i}` })), checklist: times(4, i => `Fake ${p} check ${i}`) });
const SPOTS = [[20, 20], [50, 20], [80, 20], [20, 75], [50, 75], [80, 75]] as const;
/** An exam for beginners: one conversation, with things to tap. All of it is invented. */
export const easy = (): Exam => ({
  id: 'gese-2', name: 'Fake easy exam', level: 'A1', source: 'https://www.trinitycollege.com/resource?id=5755', greeting: [line('easy-hello'), line('easy-start')], closing: [line('easy-to-show'), line('easy-to-look'), line('easy-to-question'), line('easy-bye')],
  mock: { minutes: 6, start: ['easy-hello'], one: true, end: ['easy-bye'], parts: [
    { phase: 'personal', minutes: 2, opening: ['easy-start'], short: 'The examiner asks fake short questions.', next: [] }, { phase: 'show', minutes: 1, opening: ['easy-to-show'], next: [] }, { phase: 'look', minutes: 1.5, opening: ['easy-to-look'], next: [] }, { phase: 'question', minutes: 1, opening: ['easy-to-question'], next: [] },
  ] },
  personal: { opening: [line('easy-name')], subjects: 4, areas: times(5, i => ({ id: `easy-${i}`, title: `Fake easy subject ${i}`, questions: times(3, j => ({ id: `easy-${i}-${j}`, ask: line(`easy-${i}-${j}-ask`), model: `Fake easy answer ${i}.${j}.` })) })), ...help('personal') },
  show: { picture: line('easy-picture'), card: line('easy-card'), asks: [3, 2], ...help('show'), checklist: [], sets: [
    ...(['home', 'pets', 'bedroom'] as const).map((scene, n) => ({ id: `easy-set-${n + 1}`, title: `Fake picture ${n + 1}`, scene, spots: SPOTS.map(([x, y], i) => ({ name: 'ABCDEF'[i]!, x, y, tell: `fake thing ${i + 1}` })), asks: times(4, i => ({ ask: line(`easy-set-${n + 1}-${i}`), answer: 'ABCD'[i - 1]! })) })),
    { id: 'easy-set-4', title: 'Fake card', spots: times(6, i => ({ name: String(10 + i) })), asks: times(3, i => ({ ask: line(`easy-set-4-${i}`), answer: String(10 + i) })) },
  ] },
  look: { first: line('easy-first'), asks: 2, ...help('look'), pictures: (['home', 'pets', 'bedroom'] as const).map((scene, n) => ({ id: `easy-look-${n + 1}`, title: `Fake view ${n + 1}`, scene, questions: times(3, j => ({ id: `easy-look-${n + 1}-${j}`, ask: line(`easy-look-${n + 1}-${j}-ask`), model: `Fake sight ${n + 1}.${j}.` })) })) },
  question: { asks: 3, other: times(3, i => line(`easy-other-${i}`)), ...help('question'), chats: times(2, i => ({ id: `easy-chat-${i}`, title: `Fake easy chat ${i}`, prompt: line(`easy-chat-${i}-prompt`), replies: times(4, j => ({ about: `Fake thing ${i}.${j}`, line: line(`easy-chat-${i}-${j}`) })), model: times(4, j => ({ who: j % 2 ? 'you' as const : 'examiner' as const, text: `Fake turn ${i}.${j}.` })) })) },
});
export default easy();
