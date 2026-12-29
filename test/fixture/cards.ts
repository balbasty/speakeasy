import type { Exam } from '../../src/app/lib/types.ts';
import { carded } from './content.ts';

const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1)), words = (n: number, of: string) => times(n / 10, i => `Fake words ${i} about ${of} go on until the end.`).join(' ');
/** Obviously invented, like the exam it comes from, but of the size that the real content has: it passes every check. */
export const whole = (): Exam => {
  const e = carded(), line = (id: string, text = `Is ${id} a fake question?`) => ({ id, text }), model = (n: number, of: string, notes: number) => ({ text: words(n, of), notes: times(notes, i => `Fake note ${i}`) });
  const help = (p: string) => ({ phrases: times(6, i => ({ text: `Fake ${p} phrase ${i}`, use: 'Fake use' })), checklist: times(6, i => `Fake ${p} check ${i}`) });
  return { ...e, closing: e.closing.map(l => (l.id === 'to-talk' ? line('to-talk', 'Now you will talk for up to two minutes.') : l)),
    personal: { ...e.personal!, ...help('personal'), areas: times(12, i => ({ id: `self-${i}`, title: `Fake subject ${i}`, intro: line(`self-${i}-intro`, `Let's talk about fake thing ${i}.`), questions: times(4, j => ({ id: `self-${i}-${j}`, ask: line(`self-${i}-${j}-ask`), model: words(30, `${i}.${j}`) })) })) },
    talk: { ...e.talk!, ...help('talk'), notes: line('talk-notes', 'You have one minute to prepare.'), topics: times(14, i => ({ id: `card-${i}`, title: `Fake card ${i}`, prompt: line(`card-${i}-prompt`, `Please describe fake thing ${i}.`), card: { describe: `Describe fake thing ${i}.`, points: times(3, j => `where fake thing ${j} was`), explain: 'and explain why it was only invented.' }, asks: times(2, j => line(`card-${i}-ask-${j}`)), model: model(200, `card ${i}`, 3) })) },
    conversation: { ...e.conversation!, ...help('conversation'), areas: times(14, i => ({ id: `discuss-${i}`, title: `Fake discussion ${i}`, after: `card-${i}`, questions: times(2, j => ({ id: `discuss-${i}-${j}`, title: `Fake theme ${i}.${j}`, intro: line(`discuss-${i}-${j}-intro`, `Now for fake theme ${i}.${j}.`), ask: line(`discuss-${i}-${j}-ask`), followUps: times(2, k => line(`discuss-${i}-${j}-follow-${k}`)), model: model(70, `${i}.${j}`, 0) })) })) } };
};
