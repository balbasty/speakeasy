import type { Choosing, Exam, Line, Listen, Turn, TwicePlan } from '../../src/app/lib/types.ts';

/** A made-up listening with marked answers, for tests: two sets in the amounts and the balance that scripts/check-heard.ts asks for. */
const line = (id: string, text = `Fake narrator line ${id}.`): Line => ({ id, text });
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const NUMBER = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'], FRUIT = ['lemon', 'melon', 'grape', 'peach', 'berry', 'mango'], WORD = ['garden', 'window', 'ladder', 'fifteen', 'basket', 'candle', 'silver spoon'], OTHER = ['kitchen', 'mirror', 'hammer', 'sixteen', 'bucket', 'pencil', 'copper kettle'];
const count = (ts: readonly Turn[]) => ts.reduce((n, t) => n + t.text.split(' ').length, 0);
/** Makes a recording longer, a sentence at a time, until it has enough words. */
const filled = (ts: Turn[], least: number): Turn[] => { for (let i = 0; count(ts) < least; i++) { const t = ts[i % ts.length]!; t.text += ' So we go on, bit by bit.'; } return ts; };
/** Which letters are right in one set: as often as each other, and never in a long row. */
const RIGHT = 'abcabca' + 'bcabcabcab' + 'cabcab';
const letter = (n: number, set: number) => 'abc'[('abc'.indexOf(RIGHT[n < 18 ? n - 1 : n - 8]!) + set - 1) % 3]!;
/** The wrong ones use a word that is heard, and the right one does not. */
const choice = (id: string, n: number, set: number, next = false): Choosing => {
  const answer = letter(n, set), k = 'abc'.indexOf(answer), not = Object.fromEntries([...'abc'].filter(l => l !== answer).map(l => [l, `Fake reason why ${l} is wrong in ${n}.`]));
  return { id: `${id}-q${n}`, n, ...(!next && { ask: `Fake question number ${n}?` }), options: times(3, i => (i - 1 === k ? `Tick ${['these', 'this one here', 'this'][n % 3]} for number ${n}` : `Fake ${FRUIT[(n + i) % 6]} for number ${n}`)), answer, why: `Fake reason why ${answer} is right in ${n}.`, not, ...(!next && { proof: `The proof for ${n} is here.` }), focus: next || n > 24 ? `fake focus ${n}` : `fake focus ${n % 4}` };
};
const FRUITS = `Fake talk of ${FRUIT.join(', ')}.`;
const two = [{ sex: 'f' as const }, { sex: 'm' as const }];
const set = (s: number): { finish: Listen[]; dialogues: Listen[]; notes: Listen; debate: Listen } => ({
  finish: times(7, i => ({ id: `next-${s}-${i}`, title: `Fake short talk ${s}.${i}`, subject: `fake subject ${s}.${i}`, level: 'B2', recording: { id: `next-${s}-${i}-heard`, speakers: two, turns: [{ by: 0, text: `Hello, this is number ${i} of ${s}.` }, { by: 1, text: FRUITS }, { by: 0, text: 'And what do you say now?' }] }, questions: { type: 'choose', items: [choice(`next-${s}-${i}`, i, s, true)] } })),
  dialogues: times(5, i => { const id = `pair-${s}-${i}`, n = 6 + 2 * i; return { id, title: `Fake conversation ${s}.${i}`, subject: `fake matter ${s}.${i}`, level: 'B1', context: line(`${id}-context`, `You hear two fake people talking about matter ${s}.${i}.`), recording: { id: `${id}-heard`, speakers: [{ sex: 'f' }, { sex: 'm', as: 'a fake customer' }], turns: filled([{ by: 0, text: `Good morning ${i} of ${s}. The proof for ${n} is here.` }, { by: 1, text: FRUITS }, { by: 0, text: 'I see.' }, { by: 1, text: `The proof for ${n + 1} is here.` }, { by: 0, text: 'Thank you.' }], 120) }, questions: { type: 'choose', items: [choice(id, n, s), choice(id, n + 1, s)] } }; }),
  notes: { id: `pad-${s}`, title: `Fake talk ${s}`, subject: `fake theme ${s}`, level: 'B2', recording: { id: `pad-${s}-heard`, speakers: [{ sex: 'f' }], turns: filled(times(7, i => ({ by: 0, text: `Fake point ${i} of ${s}: it is the ${WORD[i - 1]}, and not the ${OTHER[i - 1]}.` })), 470) },
    questions: { type: 'gaps', groups: [{ heading: `Fake notepad ${s}`, items: times(7, i => ({ id: `pad-${s}-q${17 + i}`, n: 17 + i, sentence: `Fake label ${i}: ___`, answer: WORD[i - 1]!, accept: [WORD[i - 1]!, ...(i === 4 ? ['15'] : []), ...(i === 7 ? ['spoon of silver'] : [])], decoys: [OTHER[i - 1]!], why: `Fake reason for label ${i}.`, proof: `it is the ${WORD[i - 1]}` })) }] } },
  debate: { id: `views-${s}`, title: `Fake discussion ${s}`, subject: `fake question ${s}`, level: 'C1', recording: { id: `views-${s}-heard`, speakers: two, turns: filled(times(20, i => ({ by: (i + 1) % 2, text: i === 1 ? `Fake views ${s}. ${FRUITS}` : i % 3 === 2 && i < 18 ? `The proof for ${24 + (i + 1) / 3} is here.` : `Fake turn ${i}.` })), 550) }, questions: { type: 'choose', items: times(6, i => choice(`views-${s}`, 24 + i, s)) } },
});
/** An exam whose listening is heard twice. */
export type Twice = Omit<Exam, 'heard'> & { heard?: TwicePlan };
/** The same exam, now with a listening. */
export function withListening(e: Exam): Twice {
  const sets = times(2, set);
  return {
    ...e, partly: { ...e.partly!, here: 'speaking and listening', missing: ['reading', 'writing'] },
    heard: { minutes: 35, parts: [{ phase: 'finish', minutes: 5 }, { phase: 'dialogues', minutes: 12 }, { phase: 'notes', minutes: 8 }, { phase: 'debate', minutes: 9 }], sets: sets.map((s, i) => ({ id: `heard-${i + 1}`, finish: s.finish.map(x => x.id), dialogues: s.dialogues.map(x => x.id), notes: s.notes.id, debate: s.debate.id })),
      lines: { titles: times(4, i => line(`part-${i}`)), rules: [[line('part-1-rules')], [line('part-2-rules')], [line('part-3-rules'), line('part-3-time', 'Fake rule: you have thirty seconds to look at the notes.')], [line('part-4-rules'), line('part-4-time', 'Fake rule: you have one minute to read the questions.')]], numbers: NUMBER.map((n, i) => line(`number-${i + 1}`, `Conversation ${n}.`)), ends: times(4, i => line(`part-${i}-end`)), beep: line('beep', 'Beep.') } },
    finish: { items: sets.flatMap(s => s.finish) }, dialogues: { items: sets.flatMap(s => s.dialogues) }, notes: { items: sets.map(s => s.notes) }, debate: { items: sets.map(s => s.debate) },
  };
}
