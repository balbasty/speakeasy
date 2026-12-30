import type { Course, Item, ItemOf, Kind } from '../../src/app/items/types.ts';
import type { Exam } from '../../src/app/lib/types.ts';

/** One item of each kind, as the design has them. */
export const EXAMPLES: Item[] = [
  { "kind": "gap-list", "id": "gl-001", "title": "Street trees", "level": "B2",
    "text": "City councils once planted trees mainly for decoration. Today trees are [1] as part of the public health system. A mature tree can [2] the temperature of the air around it by several degrees. The difficulty is cost: a young tree must be watered for three years, and many councils [3] the money to do it.",
    "gaps": [
      { "options": ["looked", "regarded", "thought", "believed"], "answer": "regarded", "why": "“Regarded as” means “seen as”.",
        "not": { "looked": "It needs “on”: “looked on as”.", "thought": "It needs “of”: “thought of as”.", "believed": "It is followed by “to be”, not by “as”." } },
      { "options": ["low", "fall", "lower", "decline"], "answer": "lower", "why": "“Lower” is a verb with an object: the tree lowers the temperature.",
        "not": { "low": "It is an adjective, and “can” needs a verb.", "fall": "It takes no object: the temperature falls.", "decline": "With an object it means “refuse”." } },
      { "options": ["lack", "lacks", "lacking", "short"], "answer": "lack", "why": "“Many councils” is plural, in the present.",
        "not": { "lacks": "That is for one council.", "lacking": "The sentence would have no verb.", "short": "It is not a verb: “are short of the money”." } } ] },
  { "kind": "gap-bank", "id": "gb-001", "title": "Honey", "level": "B1",
    "text": "Bees do not [1] honey for us. They make it as food for the winter, when there are no flowers. A beekeeper can take only what the colony does not [2], and in a poor summer there is [3] to take.",
    "gaps": [ { "answer": "produce", "why": "After “do not” comes a verb, and the next sentence says “make”." },
              { "answer": "need", "why": "The colony keeps what it needs for the winter." },
              { "answer": "nothing", "why": "A poor summer leaves no honey over." } ],
    "spares": [ { "word": "product", "why": "A noun cannot follow “do not”." }, { "word": "needs", "why": "After “does not” the verb has no “s”." }, { "word": "anything", "why": "“There is anything” is not English without “not”." } ] },
  { "kind": "order", "id": "or-001", "title": "The paper mill", "level": "B1",
    "parts": [ "In 1998 the town closed its last paper mill.", "The building then stood empty for more than ten years.", "During that time, a group of former workers began to collect its machines and photographs.", "Their collection is now the centre of a museum, which opened in the old mill in 2012." ],
    "links": [ "“The building” is the mill, and “then” needs something before it.", "“That time” is the ten years.", "“Their collection” is what the workers collected." ],
    "start": [2, 0, 3, 1] },
  { "kind": "all-right", "id": "ar-001", "title": "Local newspapers", "level": "B2",
    "text": "Most adults in Britain now read the news on a phone, and sales of newspapers have fallen every year since 2005. Local papers have suffered most: more than three hundred have closed. Researchers compared towns that lost their paper with similar towns that kept one. In the towns without a paper, fewer people voted in local elections, and councils borrowed money at a higher cost. The researchers think that nobody was watching how the money was spent.",
    "ask": "What does the text say about towns that lost their local paper?",
    "options": [
      { "text": "Fewer people voted in local elections.", "correct": true, "why": "The text says so directly.", "proof": "fewer people voted in local elections" },
      { "text": "People stopped reading the news on their phones.", "why": "Phones are named for the whole country, not for these towns." },
      { "text": "Their councils paid more to borrow money.", "correct": true, "why": "“At a higher cost” means that borrowing cost more.", "proof": "councils borrowed money at a higher cost" },
      { "text": "They were smaller than the towns that kept a paper.", "why": "The towns were similar." },
      { "text": "Their councils spent more money.", "why": "Borrowing cost more. The text does not say that more was spent." } ] },
  { "kind": "one-right", "id": "on-001", "title": "Walking to work", "level": "B2",
    "text": "A study followed 4,000 office workers for a year. Those who walked or cycled to work took fewer days off sick than those who drove, even when the journey was short. The writers are careful, however: healthy people may simply be more likely to walk, so the journey itself may not be the cause.",
    "ask": "Why are the writers of the study careful?",
    "options": [
      { "text": "The study lasted only a year.", "why": "The text gives the length, and does not call it a problem." },
      { "text": "There may be another reason for the result.", "correct": true, "why": "Healthy people may choose to walk, so health could be the cause and not the result.", "proof": "the journey itself may not be the cause" },
      { "text": "Too few people took part.", "why": "4,000 people took part, and the writers do not say that this is few." },
      { "text": "The drivers had longer journeys.", "why": "The result held “even when the journey was short”." } ] },
  { "kind": "hear-gaps", "id": "hg-001", "title": "The night market", "level": "B1",
    "text": "The market in our street opens only at night, when the shops have closed. It began ten years ago with one woman who sold [1] from a small table. Today there are more than sixty stands, and people come from other towns to eat there. The council wanted to move it to a car park, but the shop owners said no: their own [2] sell more on market days. The one problem that is left is the [3]. In summer people sit outside until midnight, and the families above the shops cannot [4].",
    "gaps": [{ "answer": "soup" }, { "answer": "bakeries" }, { "answer": "noise" }, { "answer": "sleep" }],
    "recording": { "id": "hg-001", "speakers": [{ "sex": "f" }], "turns": [{ "by": 0, "text": "The market in our street opens only at night, when the shops have closed. It began ten years ago with one woman who sold soup from a small table. Today there are more than sixty stands, and people come from other towns to eat there. The council wanted to move it to a car park, but the shop owners said no: their own bakeries sell more on market days. The one problem that is left is the noise. In summer people sit outside until midnight, and the families above the shops cannot sleep." }] } },
  { "kind": "hear-end", "id": "he-001", "title": "Before the trip", "level": "B1",
    "options": [
      { "text": "a warm coat", "correct": true, "why": "It gets cold on the boat after dark, so that is what they still need.", "proof": "it gets very cold after dark" },
      { "text": "a packed lunch", "why": "There is food on the boat, and it is paid for." },
      { "text": "a train ticket", "why": "Everybody travels to the harbour by bus." } ],
    "recording": { "id": "he-001", "speakers": [{ "sex": "f" }, { "sex": "m" }], "turns": [
      { "by": 0, "text": "So the bus leaves from the college at noon on Saturday, and it takes us to the harbour." },
      { "by": 1, "text": "Good. Do we have to bring something to eat?" },
      { "by": 0, "text": "No, dinner on the boat is paid for. But we stay out on the water until ten, and it gets very cold after dark. So please tell everybody to bring" }] } },
  { "kind": "spot", "id": "sp-001", "title": "A school for clowns", "level": "B2",
    "text": "The school in the old station takes only twelve students a year. They learn to fall, to juggle and to say nothing for an hour. Most of them had another job before: there is a nurse, a lawyer and a retired pilot. The course is cheap, but it is not easy. Half of the students leave before the summer.",
    "wrong": [{ "at": 8, "said": "twenty" }, { "at": 37, "said": "baker" }, { "at": 50, "said": "short" }, { "at": 58, "said": "winter" }],
    "recording": { "id": "sp-001", "speakers": [{ "sex": "m" }], "turns": [{ "by": 0, "text": "" }] } },
  { "kind": "dictation", "id": "wd-001", "title": "After the show", "level": "B1", "text": "Our neighbours don't clap until the lights are on.", "accept": { "neighbours": ["neighbors"] },
    "recording": { "id": "wd-001", "speakers": [{ "sex": "f" }], "turns": [{ "by": 0, "text": "Our neighbours don't clap until the lights are on." }] } },
];
/** The text of a `spot` with its other words, as somebody says it. */
const saidFor = (text: string, wrong: { at: number; said: string }[]): string => text.split(' ').map((w, k) => { const x = wrong.find(y => y.at === k); return x ? w.replace(/[\p{L}']+/u, x.said) : w; }).join(' ');
for (const i of EXAMPLES) if (i.kind === 'spot') i.recording.turns[0]!.text = saidFor(i.text, i.wrong);
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1)), pad = (n: number) => String(n).padStart(3, '0'), WHY = 'A made-up reason for tests.';
const fake = 'This made-up text is only here for the tests of the app, and nobody should learn anything from it at all.';
/** Obviously invented items, in the same form. The right word of a gap, and the right option, begin with “right”. */
const list = (n: number): ItemOf<'gap-list'> => ({ kind: 'gap-list', id: `gl-9${pad(n)}`, title: `Fake list ${n}`, level: 'B2', text: `${fake} The first gap is [1] here, and it has four words. ${fake} The second gap is [2] here. The third gap is [3] here.`, gaps: times(3, g => { const options = ['a', 'b', 'c'].map(x => `wrong${x}${g}`); options.splice((n + g) % 4, 0, `right${g}`); return { options, answer: `right${g}`, why: WHY, not: Object.fromEntries(options.filter(o => !o.startsWith('right')).map(o => [o, WHY])) }; }) });
const words = (n: number): ItemOf<'gap-bank'> => ({ kind: 'gap-bank', id: `gb-9${pad(n)}`, title: `Fake words ${n}`, level: 'B1', text: `${fake} The first gap is [1] here. The second gap is [2] here. The third gap is [3] here, and then it ends.`, gaps: times(3, g => ({ answer: `right${g}`, why: WHY })), spares: ['another', 'spare'].map(word => ({ word, why: WHY })) });
const order = (n: number): ItemOf<'order'> => ({ kind: 'order', id: `or-9${pad(n)}`, title: `Fake order ${n}`, level: 'B2', parts: times(5, i => `This is part ${i} of the made-up text ${n}, and it has a few more words so that it is long enough.`), links: times(4, i => `A made-up reason for link ${i}.`), start: [4, 2, 0, 3, 1] });
const choice = (kind: 'all-right' | 'one-right', n: number): Item => ({ kind, id: `${kind === 'all-right' ? 'ar' : 'on'}-9${pad(n)}`, title: `Fake ${kind === 'all-right' ? 'choices' : 'choice'} ${n}`, level: 'B2', text: times(kind === 'all-right' ? 4 : 2, () => fake).join(' '), ask: 'Which of these is right?', options: times(kind === 'all-right' ? 5 : 4, i => ((kind === 'all-right' ? [1, 3, 4].slice(n % 2) : [1 + (n % 4)]).includes(i) ? { text: `right option ${i}`, correct: true, why: WHY, proof: 'only here for the tests' } : { text: `wrong option ${i}`, why: WHY })) });
const recording = (id: string, text: string) => ({ id, speakers: [{ sex: 'f' as const }], turns: [{ by: 0, text }] });
const missing = (n: number): ItemOf<'hear-gaps'> => { const text = `${fake} The first is [1] here. ${fake} The second is [2] here. The third is [3] here, and the last one is [4]. That is all that there is to hear.`, words = ['rightone', 'righttwo', 'rightthree', 'rightfour'], id = `hg-9${pad(n)}`; return { kind: 'hear-gaps', id, title: `Fake missing ${n}`, level: 'B1', text, gaps: words.map(answer => ({ answer })), recording: recording(id, text.replace(/\[(\d)\]/g, (_, k: string) => words[Number(k) - 1]!)) }; };
const end = (n: number): ItemOf<'hear-end'> => { const id = `he-9${pad(n)}`; return { kind: 'hear-end', id, title: `Fake ending ${n}`, level: 'B2', options: times(4, i => (i === 1 + (n % 4) ? { text: `right words ${i}`, correct: true, why: WHY, proof: 'only here for the tests' } : { text: `wrong words ${i}`, why: WHY })), recording: recording(id, `${fake} ${fake} And so the last thing that we all need is`) }; };
const changed = (n: number): ItemOf<'spot'> => { const id = `sp-9${pad(n)}`, text = `${fake} ${fake}`, wrong = [[2, 'first'], [7, 'there'], [13, 'thing'], [30, 'last']].map(([at, said]) => ({ at: at as number, said: said as string })); return { kind: 'spot', id, title: `Fake changes ${n}`, level: 'B1', text, wrong, recording: recording(id, saidFor(text, wrong)) }; };
const sentence = (n: number): ItemOf<'dictation'> => { const id = `wd-9${pad(n)}`, text = `This sentence is only here for the tests ${'again and again'.split(' ').slice(0, n % 4).join(' ')}`.trim() + '.'; return { kind: 'dictation', id, title: `Fake dictation ${n}`, level: 'B1', text, recording: recording(id, text) }; };
const talk = (n: number) => `${times(9, () => fake).join(' ')} That was talk ${['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n - 1]}.`;
const asked = (kind: 'hear-all' | 'hear-one' | 'hear-summary', n: number): Item => { const short = { 'hear-all': 'ha', 'hear-one': 'ho', 'hear-summary': 'hs' }[kind], id = `${short}-9${pad(n)}`, right = kind === 'hear-all' ? [1, 3, 4].slice(n % 2) : [1 + (n % 4)], more = kind === 'hear-summary' ? `, and then it goes on ${times(5, () => 'with some more words').join(' and ')} until it is long enough` : '';
  return { kind, id, title: `Fake ${{ 'hear-all': 'statements', 'hear-one': 'question', 'hear-summary': 'summaries' }[kind]} ${n}`, level: 'B2', ...(kind !== 'hear-summary' && { ask: 'Which of these is right?' }), options: times(kind === 'hear-all' ? 5 : 4, i => (right.includes(i) ? { text: `right option ${i}${more}`, correct: true, why: WHY, proof: 'only here for the tests' } : { text: `wrong option ${i}${more}`, why: WHY })), recording: recording(id, kind === 'hear-one' ? times(5, () => fake).join(' ') : talk(n)) } as Item; };
const points = times(3, i => `This is the made-up point ${i}.`);
const oneLine = (n: number): Item => ({ kind: 'sum-text', id: `st-9${pad(n)}`, title: `Fake text ${n}`, level: 'B2', text: [1, 2].map(() => times(5, () => fake).join(' ')).join('\n\n'), points, model: 'This made-up model is one long sentence that is only here for the tests, and it goes on for a while, so that it has enough words to be a model.' });
const long = (n: number): Item => ({ kind: 'essay', id: `es-9${pad(n)}`, title: `Fake essay ${n}`, level: 'B2', prompt: 'This is a made-up question that is only here for the tests. Do you think that anybody should learn something from it?', checklist: times(5, i => `I did the made-up thing ${i}.`), model: times(3, () => times(4, () => fake).join(' ')).join('\n\n') });
const spokenTalk = (n: number): Item => { const id = `sh-9${pad(n)}`; return { kind: 'sum-heard', id, title: `Fake talk ${n}`, level: 'B2', points, model: `${times(2, () => fake).join(' ')} It has a few more words, so that it is long enough.`, recording: recording(id, talk(n)) }; };
/** What is spoken. The answer to a fake question is “right”. */
const WORD = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], model = `${times(3, () => fake).join(' ')} That is the whole made-up model.`;
const myself = (): Item => ({ kind: 'intro', id: 'in-9001', title: 'Fake introduction', level: 'B1', prompt: 'This is a made-up question that is only here for the tests. What do you want to say about yourself?' });
const aloud = (n: number): Item => ({ kind: 'read-aloud', id: `ra-9${pad(n)}`, title: `Fake reading ${n}`, level: 'B1', text: `${fake} ${fake}` });
const same = (n: number): Item => { const id = `rp-9${pad(n)}`; return { kind: 'repeat', id, title: `Fake sentence ${n}`, level: 'B1', recording: recording(id, `This made-up sentence has the number ${WORD[n - 1]}.`) }; };
const short = (n: number): Item => { const id = `sa-9${pad(n)}`; return { kind: 'short-answer', id, title: `Fake riddle ${n}`, level: 'B1', accept: ['correct', 'a correct one', '3 of them'], recording: recording(id, `What is the made-up answer to question ${WORD[n - 1]}?`) }; };
const drawn = (n: number): Item => ({ kind: 'figure', id: `fg-9${pad(n)}`, title: `Fake figure ${n}`, level: 'B2', points: ['This is the first made-up point.', 'This is the next made-up point.', 'This is the last made-up point.'], model, figure: n % 3 === 1 ? { type: 'line', title: `Made-up visitors ${n}`, unit: 'thousand', across: ['2000', '2005', '2010', '2015'], series: [{ name: 'cats', values: [3, 5, 8, 13] }, { name: 'dogs', values: [9, 7, 4, 2] }] } : n % 3 === 2 ? { type: 'pie', title: `Made-up shares ${n}`, unit: '%', parts: [{ name: 'red', value: 50 }, { name: 'blue', value: 30 }, { name: 'green', value: 20 }] } : { type: 'table', title: `Made-up table ${n}`, head: ['Animal', 'Legs'], rows: [['bird', '2'], ['cat', '4'], ['ant', '6']] } });
const told = (n: number): Item => { const id = `rt-9${pad(n)}`; return { kind: 'retell', id, title: `Fake story ${n}`, level: 'B2', points, model, recording: recording(id, talk(n)) }; };
const three = (n: number): Item => { const id = `ds-9${pad(n)}`; return { kind: 'discussion', id, title: `Fake discussion ${n}`, level: 'B2', points, model: `${times(4, () => fake).join(' ')}\n\n${times(4, () => fake).join(' ')}`, recording: { id, speakers: [{ sex: 'f' }, { sex: 'm' }, { sex: 'f' }], turns: times(6, k => ({ by: (k - 1) % 3, text: times(3, () => fake).join(' ') })) } }; };
const scene = (n: number): Item => { const id = `si-9${pad(n)}`, text = `${fake} ${fake} What do you say?`; return { kind: 'situation', id, title: `Fake situation ${n}`, level: 'B1', text, model, recording: recording(id, text) }; };
/** The same sections as in the real content, and a short test for the browser. */
const blocks = (of: Partial<Record<Kind, number>>) => Object.entries(of).map(([kind, count]) => ({ kind: kind as Kind, count }));
export const COURSE: Course = { sections: [{ id: 'speaking-writing', minutes: 76, blocks: blocks({ intro: 1, 'read-aloud': 6, repeat: 10, figure: 5, retell: 2, 'short-answer': 5, discussion: 2, situation: 2, 'sum-text': 2, essay: 1 }) },
  { id: 'reading', minutes: 27, clock: 27, blocks: blocks({ 'gap-list': 5, 'all-right': 2, order: 2, 'gap-bank': 4, 'one-right': 2 }) }, { id: 'listening', minutes: 35, clock: 23, blocks: blocks({ 'sum-heard': 1, 'hear-all': 2, 'hear-gaps': 2, 'hear-summary': 2, 'hear-one': 2, 'hear-end': 2, spot: 2, dictation: 3 }) }] };
export const SHORT: Course = { sections: [{ id: 'speaking-writing', minutes: 76, blocks: blocks({ intro: 1, 'read-aloud': 1, repeat: 2, figure: 1, retell: 1, 'short-answer': 1, discussion: 1, situation: 1, 'sum-text': 1, essay: 1 }) },
  { id: 'reading', minutes: 27, clock: 27, blocks: blocks({ 'gap-list': 1, 'all-right': 1, order: 1, 'gap-bank': 1, 'one-right': 1 }) }, { id: 'listening', minutes: 35, clock: 23, blocks: blocks({ 'sum-heard': 1, 'hear-all': 1, 'hear-gaps': 1, 'hear-summary': 1, 'hear-one': 1, 'hear-end': 1, spot: 1, dictation: 2 }) }] };
/** An exam of many short items, with enough of each kind. */
export const banked = (): Exam & Required<Pick<Exam, 'bank'>> => ({ id: 'pte-academic', name: 'PTE Academic UKVI', level: 'B2', source: 'https://www.pearsonpte.com/pte-academic-ukvi/', greeting: [], closing: [], mock: { minutes: 0, start: [], end: [], parts: [] }, course: COURSE,
  bank: [...EXAMPLES, ...times(9, list), ...times(9, words), ...times(9, order), ...times(9, n => choice('all-right', n)), ...times(9, n => choice('one-right', n)), ...times(9, missing), ...times(9, end), ...times(9, changed), ...times(9, sentence),
    ...times(10, n => asked('hear-all', n)), ...times(10, n => asked('hear-one', n)), ...times(10, n => asked('hear-summary', n)), ...times(3, oneLine), ...times(3, long), ...times(3, spokenTalk),
    myself(), ...times(10, aloud), ...times(12, same), ...times(10, short), ...times(6, drawn), ...times(3, told), ...times(3, three), ...times(3, scene)] });
