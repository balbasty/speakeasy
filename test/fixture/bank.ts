import type { Item, ItemOf } from '../../src/app/items/types.ts';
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
];
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1)), pad = (n: number) => String(n).padStart(3, '0'), WHY = 'A made-up reason for tests.';
const fake = 'This made-up text is only here for the tests of the app, and nobody should learn anything from it at all.';
/** Obviously invented items, in the same form. The right word of a gap, and the right option, begin with “right”. */
const list = (n: number): ItemOf<'gap-list'> => ({ kind: 'gap-list', id: `gl-9${pad(n)}`, title: `Fake list ${n}`, level: 'B2', text: `${fake} The first gap is [1] here, and it has four words. ${fake} The second gap is [2] here. The third gap is [3] here.`, gaps: times(3, g => { const options = ['a', 'b', 'c'].map(x => `wrong${x}${g}`); options.splice((n + g) % 4, 0, `right${g}`); return { options, answer: `right${g}`, why: WHY, not: Object.fromEntries(options.filter(o => !o.startsWith('right')).map(o => [o, WHY])) }; }) });
const words = (n: number): ItemOf<'gap-bank'> => ({ kind: 'gap-bank', id: `gb-9${pad(n)}`, title: `Fake words ${n}`, level: 'B1', text: `${fake} The first gap is [1] here. The second gap is [2] here. The third gap is [3] here, and then it ends.`, gaps: times(3, g => ({ answer: `right${g}`, why: WHY })), spares: ['another', 'spare'].map(word => ({ word, why: WHY })) });
const order = (n: number): ItemOf<'order'> => ({ kind: 'order', id: `or-9${pad(n)}`, title: `Fake order ${n}`, level: 'B2', parts: times(5, i => `This is part ${i} of the made-up text ${n}, and it has a few more words so that it is long enough.`), links: times(4, i => `A made-up reason for link ${i}.`), start: [4, 2, 0, 3, 1] });
const choice = (kind: 'all-right' | 'one-right', n: number): Item => ({ kind, id: `${kind === 'all-right' ? 'ar' : 'on'}-9${pad(n)}`, title: `Fake ${kind === 'all-right' ? 'choices' : 'choice'} ${n}`, level: 'B2', text: times(kind === 'all-right' ? 4 : 2, () => fake).join(' '), ask: 'Which of these is right?', options: times(kind === 'all-right' ? 5 : 4, i => ((kind === 'all-right' ? [1, 3, 4].slice(n % 2) : [1 + (n % 4)]).includes(i) ? { text: `right option ${i}`, correct: true, why: WHY, proof: 'only here for the tests' } : { text: `wrong option ${i}`, why: WHY })) });
/** An exam of many short items, with enough of each kind. */
export const banked = (): Exam & Required<Pick<Exam, 'bank'>> => ({ id: 'pte-academic', name: 'PTE Academic UKVI', level: 'B2', source: 'https://www.pearsonpte.com/pte-academic-ukvi/', greeting: [], closing: [], mock: { minutes: 0, start: [], end: [], parts: [] },
  bank: [...EXAMPLES, ...times(9, list), ...times(9, words), ...times(9, order), ...times(9, n => choice('all-right', n)), ...times(9, n => choice('one-right', n))] });
