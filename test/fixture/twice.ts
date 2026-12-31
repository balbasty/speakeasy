import type { Block, Exam, Line, Stretch, StretchPlan, TwicePart } from '../../src/app/lib/types.ts';

/** A made-up listening like that of Skills for English, where a tone comes before each of two times: two sets, in the amounts that scripts/check-twice.ts asks for. */
const line = (id: string, text: string): Line => ({ id, text }), times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const WORD = ['garden', 'window', 'ladder', 'fifteen', 'basket', 'candle', 'blanket', 'saddle', 'ribbon', 'lantern', 'pepper', 'marble', 'copper'], OTHER = ['kitchen', 'mirror', 'hammer', 'sixteen', 'bucket', 'pencil', 'pillow', 'bridle', 'button', 'torch', 'ginger', 'granite', 'silver'], FRUIT = ['lemon', 'melon', 'grape', 'peach', 'berry', 'mango'];
const RIGHT = { clips: ['bacacbabcb', 'cabbcabaca'], exchange: ['bcabcab', 'cabacbc'], whole: ['bcabcabacb', 'cabacbcabc'] };
/** What is said for one question, and the question. */
type Asked = { said: string; q: { id: string; n: number; why: string; proof: string } };
const gap = (id: string, n: number, i: number, before: string): Asked & { q: { sentence: string; answer: string; accept: string[]; decoys: string[] } } => {
  const right = WORD[i]!, wrong = OTHER[i]!, proof = `no, it is the ${right}`;
  return { said: `For point ${n} some say the ${wrong}, but ${proof}.`, q: { id: `${id}-q${n}`, n, sentence: `${before}___.`, answer: right, accept: [right, ...(right === 'fifteen' ? ['15'] : [])], decoys: [wrong], why: `Fake reason for ${n}.`, proof } };
};
const choice = (id: string, n: number, answer: string, open = false) => {
  const said = [FRUIT[n % 6]!, FRUIT[(n + 1) % 6]!], wrong = [...said], proof = `At point ${n} there was`;
  return { said: `${proof} a ${said.join(' and a ')}.`, q: { id: `${id}-q${n}`, n, ask: open ? `The fake thing at ${n} is…` : `Fake question about ${n}?`, options: [...'abc'].map(l => (l === answer ? `tick here for ${n}` : `one ${wrong.shift()} for ${n}`)), answer, why: `Fake reason for ${n}.`, not: Object.fromEntries([...'abc'].filter(l => l !== answer).map(l => [l, `Fake reason against ${l}.`])), proof, focus: 'fact' } };
};
/** The turns: something for each question, and then filled up to so many words. */
function told(id: string, voices: readonly { sex: 'f' | 'm'; as: string }[], said: string[], words: number) {
  const turns = [`Hello from ${id.replaceAll('-', ' ')}.`, ...said, ...((said.length + 1) % voices.length ? ['That was all.'] : [])].map((text, i) => ({ by: i % voices.length, text })), count = () => turns.reduce((n, t) => n + t.text.split(' ').length, 0);
  for (let i = 0; count() < words; i++) turns[i % turns.length]!.text += ' So we go on, bit by bit.';
  return { id: `${id}-heard`, speakers: voices.map(v => ({ ...v })), turns };
}
const ANA = { sex: 'f', as: 'Ana' } as const, BEN = { sex: 'm', as: 'Ben' } as const, CY = { sex: 'f', as: 'Cy' } as const;
const LIMIT = { words: 2, number: true } as const;
const clip = (s: number, n: number): Stretch => { const id = `clip-${s}-${n}`, { said, q } = choice(id, n, RIGHT.clips[s - 1]![n - 1]!, n % 3 === 0); return { id, title: `Fake short recording ${s}.${n}`, subject: `fake short ${s}.${n}`, recording: told(id, n % 2 ? [ANA, BEN] : [n % 4 ? ANA : BEN], [said], 62), questions: [{ type: 'choose', items: [q] }] }; };
const exchange = (s: number, half: 'a' | 'b'): Stretch => {
  const id = `exchange-${s}-${half}`, gaps = times(3, n => gap(id, n, n - 1, `Fake thing ${n} is by the `)), asks = [...RIGHT.exchange[s - 1]!].map((x, i) => choice(id, i + 4, x, i % 2 > 0)), first = half === 'a', all: Asked[] = first ? gaps : asks;
  return { id, title: `Fake conversation ${s}, section ${first ? 1 : 2}`, subject: `fake conversation ${s}`, context: line(`${id}-context`, first ? `Part 2. You hear Ana, Ben and Cy talking about fake matter ${s}. Look at questions 1 to 3.` : `Now you hear more of fake matter ${s}. Look at questions 4 to 10.`), look: first ? 20 : 40, recording: told(id, [ANA, BEN, CY], all.map(x => x.said), first ? 260 : 420), questions: [first ? { type: 'gaps', limit: LIMIT, groups: [{ items: gaps.map(x => x.q) }] } : { type: 'choose', items: asks.map(x => x.q) }] as Block[] };
};
const account = (s: number): Stretch => {
  const id = `account-${s}`, all = times(10, n => gap(id, n, n + 2, `Thing ${n}: the `));
  return { id, title: `Fake talk ${s}`, subject: `fake talk ${s}`, context: line(`${id}-context`, `Part 3. You hear a fake guide talking about fake talk ${s}. Look at questions 1 to 10.`), look: 60, recording: told(id, [{ sex: 'm', as: 'a guide' }], all.map(x => x.said), 480), questions: [{ type: 'gaps', limit: LIMIT, groups: [['Fake start', 1, 5], ['Fake end', 6, 10]].map(([heading, from, to]) => ({ heading: String(heading), text: [`A fact that is given`, ...all.slice(Number(from) - 1, Number(to)).map(x => x.q.sentence.replace('___', `[${x.q.n}]`))].join('\n'), items: all.slice(Number(from) - 1, Number(to)).map(x => x.q) })) }] };
};
/** At B1: one conversation with ten questions, and a talk with two lists of words. */
const talkOf2 = (s: number): Stretch => {
  const id = `exchange-${s}`, asks = [...RIGHT.whole[s - 1]!].map((x, i) => choice(id, i + 1, x, i % 3 === 0));
  return { id, title: `Fake conversation ${s}`, subject: `fake conversation ${s}`, context: line(`${id}-context`, `Part 2. You hear Ana talking to Ben about fake matter ${s}. Look at questions 1 to 10.`), look: 60, recording: told(id, [ANA, BEN], asks.map(x => x.said), 660), questions: [{ type: 'choose', items: asks.map(x => x.q) }] };
};
const lists = (s: number): Stretch => {
  const { questions: _, ...rest } = account(s), of = (from: number): Block => {
    const all = times(5, k => gap(rest.id, from + k - 1, from + k + 1, 'Thing')), words = times(5, k => [WORD[from + k + 1]!, OTHER[from + k + 1]!]).flat().sort(), letter = (w: string) => String.fromCharCode(65 + words.indexOf(w)), right = all.map(x => letter(x.q.answer));
    return { type: 'match', ask: 'Which word completes each sentence?', options: words.map(text => ({ letter: letter(text), text })), items: all.map(({ q: { id, n, why, proof, answer } }) => ({ id, n, text: `Fake thing ${n} is by the ___.`, answer: letter(answer), why, proof })), once: true, unused: words.map(letter).filter(l => !right.includes(l)).map(l => ({ letter: l, why: `Fake reason why nobody needs ${l}.` })) };
  };
  return { ...rest, questions: [of(1), of(6)] };
};
const sets = [1, 2], PLAN: StretchPlan = {
  plays: 2, minutes: 40, parts: [{ phase: 'clips', minutes: 15 }, { phase: 'exchange', minutes: 13 }, { phase: 'account', minutes: 10 }],
  sets: sets.map(s => ({ id: `twice-${s}`, clips: times(10, n => `clip-${s}-${n}`), exchange: [`exchange-${s}-a`, `exchange-${s}-b`], account: [`account-${s}`] })),
  pauses: { start: 3, read: 60, own: 10, between: [5, 10, 10], after: [8, 10, 10], check: [20, 25, 30] },
  lines: { opening: [line('twice-opening-1', 'Fake listening one.'), line('twice-opening-2', 'Fake listening two.')], clips: line('twice-clips', 'Part 1. You hear ten fake recordings. Look at questions 1 to 10.'), ends: times(3, i => line(`twice-end-${i}`, `Fake end of part ${i}.`)), over: line('twice-over', 'Fake end of the listening.') },
};
const parts = (): Record<TwicePart, { items: Stretch[] }> => ({ clips: { items: sets.flatMap(s => times(10, n => clip(s, n))) }, exchange: { items: sets.flatMap(s => [exchange(s, 'a'), exchange(s, 'b')]) }, account: { items: sets.map(account) } });
/** An exam whose listening is like this. */
export type Doubled = Omit<Exam, 'heard'> & { heard?: StretchPlan };
/** The same exam, now with a listening. `lower`: that of B1. */
export function withTwice(e: Exam, lower = false): Doubled { const { partly, ...rest } = e, missing = partly!.missing.filter(s => s !== 'listening'); return structuredClone({ ...rest, ...(missing.length && { partly: { ...partly!, here: 'speaking and listening', missing } }), ...parts(), heard: PLAN, ...(lower && { exchange: { items: sets.map(talkOf2) }, account: { items: sets.map(lists) }, heard: { ...PLAN, parts: PLAN.parts.map(p => (p.phase === 'account' ? { ...p, name: 'A talk with word lists' } : p)), sets: PLAN.sets.map((s, i) => ({ ...s, exchange: [`exchange-${i + 1}`] })) } }) }); }
