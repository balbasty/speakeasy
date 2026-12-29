import type { Block, Exam, Line, OncePhase, OncePlan, Plan, Stretch, Turn } from '../../src/app/lib/types.ts';

/** A made-up listening where everything is heard once: one set with every kind of question, in the amounts that scripts/check-once.ts asks for, and with the pauses of the official practice recording. */
const line = (id: string, text: string): Line => ({ id, text });
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const WORD = ['garden', 'window', 'ladder', 'fifteen', 'basket', 'candle', 'blanket', 'saddle', 'ribbon', 'lantern', 'pepper', 'marble', 'copper', 'feather', 'timber', 'velvet'], OTHER = ['kitchen', 'mirror', 'hammer', 'sixteen', 'bucket', 'pencil', 'pillow', 'bridle', 'button', 'torch', 'ginger', 'granite', 'silver', 'needle', 'plaster', 'cotton'];
const PLACE = ['the old mill', 'the rose garden wall', 'the north gate', 'the small lake', 'the tea room'], FRUIT = ['lemon', 'melon', 'grape', 'peach', 'berry', 'mango'];
/** What is said for one question: a wrong thing first, then the right one. */
const spoken = new Map<number, string>();
const gap = (n: number, i: number, before: string, after = '') => {
  const right = WORD[i]!, wrong = OTHER[i]!, proof = `no, it is the ${right}`; spoken.set(n, `For point ${n} some say the ${wrong}, but ${proof}.`);
  return { id: `once-q${n}`, n, sentence: `${before}___${after}`, answer: right, accept: [right, ...(right === 'fifteen' ? ['15'] : [])], decoys: [wrong], why: `Fake reason for ${n}.`, proof };
};
const choice = (n: number) => {
  const answer = 'abc'[n % 3]!, said = [FRUIT[n % 6]!, FRUIT[(n + 1) % 6]!], wrong = [...said]; spoken.set(n, `At point ${n} there was a ${said.join(' and a ')}.`);
  return { id: `once-q${n}`, n, ask: `Fake question about ${n}?`, options: [...'abc'].map(l => (l === answer ? `tick here for ${n}` : `one ${wrong.shift()} for ${n}`)), answer, why: `Fake reason for ${n}.`, not: Object.fromEntries([...'abc'].filter(l => l !== answer).map(l => [l, `Fake reason against ${l}.`])), proof: `At point ${n} there was`, focus: 'fact' };
};
const several = (id: string, ask: string, numbers: number[], letters: string, right: string): Block => { spoken.set(numbers[0]!, [...letters].map(l => `Case ${l} of ${numbers[0]} is ${right.includes(l) ? 'fine' : 'out'}.`).join(' ')); return { type: 'truths', id, ask, numbers, options: [...letters].map((letter, i) => ({ letter, text: `fake thing number ${i + 1}`, correct: right.includes(letter), why: `Fake reason for ${letter}.`, proof: `Case ${letter} of ${numbers[0]} is` })) }; };
const matching = (from: number, answers: string, letters: string, name: (i: number) => string, extra: { once?: true; flow?: true }): Block => ({
  type: 'match', ask: extra.flow ? 'What will they do at each step?' : 'What does the speaker say about each place?', ...extra, options: [...letters].map((letter, i) => ({ letter, text: `makes fake promise ${i + 1} to guests` })),
  items: [...answers].map((answer, i) => { const n = from + i, text = name(i); spoken.set(n, `Then at point ${n} we come to ${extra.flow ? 'the next step' : text}.`); return { id: `once-q${n}`, n, text, answer, why: `Fake reason for ${n}.`, proof: `Then at point ${n} we come to` }; }),
  ...(extra.once && { unused: [...letters].filter(l => !answers.includes(l)).map(letter => ({ letter, why: `Fake reason why nobody needs ${letter}.` })) }),
});
const count = (ts: readonly Turn[]) => ts.reduce((n, t) => n + t.text.split(' ').length, 0);
const WHO = { enquiry: [{ sex: 'f', as: 'a caller' }, { sex: 'm', as: 'a clerk' }], briefing: [{ sex: 'f', as: 'a guide' }], tutorial: [{ sex: 'f', as: 'Ana' }, { sex: 'm', as: 'Ben' }], lecture: [{ sex: 'm', as: 'a teacher' }] } as const, WORDS = { enquiry: 220, briefing: 335, tutorial: 370, lecture: 340 };
function stretch(phase: OncePhase, half: 'a' | 'b', from: number, to: number, questions: Block[], look = to): Stretch {
  const id = `once-${phase}-${half}`, speakers = WHO[phase].map(s => ({ ...s })), part = Object.keys(WHO).indexOf(phase) + 1, told = times(to - from + 1, i => spoken.get(from + i - 1)).filter(x => x !== undefined);
  const turns = [`Hello from ${id.replaceAll('-', ' ')}.`, ...told, ...(told.length % 2 ? [] : ['That was all.'])].map((text, i) => ({ by: i % speakers.length, text })); for (let i = 0; count(turns) < WORDS[phase]; i++) turns[i % turns.length]!.text += ' So we go on, bit by bit.';
  const led = phase !== 'lecture' || half === 'a', ask = `questions ${from} to ${look}`;
  return { id, title: `Fake ${phase} ${half}`, subject: `fake ${phase} matter`, ...(led && { context: line(`${id}-context`, `${half === 'a' ? `Part ${part}. You will hear fake people in part ${part}. ` : `More of part ${part} is coming. `}Please look at ${ask}.`), go: line(`${id}-go`, `Now listen, and answer ${ask}.`) }), recording: { id: `${id}-heard`, speakers, turns }, questions };
}
const MAP: Plan = {
  title: 'Fake harbour', h: 60, north: true, areas: [{ kind: 'water', at: [0, 0, 100, 16], name: 'Fake lake' }, { kind: 'green', at: [6, 34, 30, 20], name: 'Park' }, { kind: 'building', at: [62, 32, 30, 14], name: 'Museum' }],
  ways: [{ kind: 'road', points: [[0, 24], [100, 24]], name: 'Shore Road' }, { kind: 'path', points: [[50, 24], [50, 58]] }], spots: [{ letter: 'A', x: 12, y: 24 }, { letter: 'B', x: 44, y: 44 }, { letter: 'C', x: 84, y: 24 }, { letter: 'D', x: 88, y: 53 }], start: { x: 50, y: 56, name: 'You are here' },
};
const parts = (): Record<OncePhase, Stretch[]> => ({
  enquiry: [
    stretch('enquiry', 'a', 1, 6, [{ type: 'gaps', limit: { words: 1, number: true }, groups: [{ heading: 'Fake form', text: 'A fact that is given\nName: [1]\nPlace: by the [2]\nTool: [3]', items: [gap(1, 0, 'Name: '), gap(2, 1, 'Place: by the '), gap(3, 2, 'Tool: ')] }, { heading: 'Fake price', text: 'Price: £[4] a day\nBring: a [5]\nLight: [6]', items: [gap(4, 3, 'Price: £', ' a day'), gap(5, 4, 'Bring: a '), gap(6, 5, 'Light: ')] }] }]),
    stretch('enquiry', 'b', 7, 10, [{ type: 'gaps', limit: { words: 1, number: true }, groups: [{ heading: 'Fake visit', text: 'First: [7]\nSecond: [8]\nThird: [9]\nLast: [10]', items: ['First', 'Second', 'Third', 'Last'].map((l, i) => gap(7 + i, 6 + i, `${l}: `)) }] }])],
  briefing: [
    stretch('briefing', 'a', 11, 15, [matching(11, 'FBHAD', 'ABCDEFGH', i => PLACE[i]!, { once: true })]),
    stretch('briefing', 'b', 16, 20, [several('once-q16-17', 'Which two things are free?', [16, 17], 'ABCDE', 'BE'), { type: 'choose', items: [choice(18), choice(19), choice(20)] }])],
  tutorial: [
    stretch('tutorial', 'a', 21, 25, [matching(21, 'CEAFB', 'ABCDEF', i => `In week ${i + 1}, they will ___.`, { once: true, flow: true })]),
    stretch('tutorial', 'b', 26, 30, [several('once-q26-28', 'Which three things did they change?', [26, 27, 28], 'ABCDEFG', 'ADF'), { ...matching(29, 'CC', 'ABCD', i => ['the old pier', 'the tea hut'][i]!, {}), plan: MAP } as Block])],
  lecture: [
    stretch('lecture', 'a', 31, 34, [{ type: 'choose', items: [31, 32, 33, 34].map(choice) }], 40),
    stretch('lecture', 'b', 35, 40, [{ type: 'gaps', limit: { words: 1 }, groups: [['Fake stone', 35], ['Fake wood', 37], ['Fake cloth', 39]].map(([heading, n]) => ({ heading: String(heading), text: `Colour: [${n}]\nFound in: [${Number(n) + 1}]`, items: [gap(Number(n), Number(n) - 25, 'Colour: '), gap(Number(n) + 1, Number(n) - 24, 'Found in: ')] })) }])],
});
const PLAN = (of: Record<OncePhase, Stretch[]>): OncePlan => ({
  plays: 1, minutes: 30, parts: [{ phase: 'enquiry', minutes: 6 }, { phase: 'briefing', minutes: 7 }, { phase: 'tutorial', minutes: 7 }, { phase: 'lecture', minutes: 8 }],
  sets: [{ id: 'once-1', enquiry: of.enquiry.map(x => x.id), briefing: of.briefing.map(x => x.id), tutorial: of.tutorial.map(x => x.id), lecture: of.lecture.map(x => x.id) }],
  pauses: { start: 5, each: 5, least: 15, whole: 65, gap: 4, rest: 5, check: [60, 45, 30, 45], final: [60, 60] },
  lines: { opening: [line('once-opening-1', 'Fake opening one.'), line('once-opening-2', 'Fake opening two.')], ends: ['one minute', '45 seconds', '30 seconds', '45 seconds'].map((t, i) => line(`once-end-${i + 1}`, `Fake end of part ${i + 1}. You have ${t} to check.`)), final: line('once-final', 'You have two minutes to check everything.'), minute: line('once-minute', 'You have one minute left.'), over: line('once-over', 'Fake end of the test.') },
});
/** An exam whose listening is heard once. */
export type Single = Omit<Exam, 'heard'> & { heard?: OncePlan };
/** The same exam, now with a listening. */
export function withOnce(e: Exam): Single {
  const of = parts(), { partly, ...rest } = e, missing = partly!.missing.filter(s => s !== 'listening');
  return { ...rest, ...(missing.length && { partly: { ...partly!, here: ['speaking', 'listening', ...(missing.includes('writing') ? [] : ['writing'])].join(', ').replace(/, (\w+)$/, ' and $1'), missing } }), heard: PLAN(of), enquiry: { items: of.enquiry }, briefing: { items: of.briefing }, tutorial: { items: of.tutorial }, lecture: { items: of.lecture } } as Single;
}
