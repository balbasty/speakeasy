import type { Exam, Line, Model, ReadingPaper, WritingTask } from '../../src/app/lib/types.ts';
import { SYLLABUS } from '../../src/app/lib/types.ts';
import { withReading } from './read.ts';
import { withLetters, withWriting } from './write.ts';
import { withListening, type Twice } from './heard.ts';
import { withOnce, type Single } from './once.ts';
import { withStudies } from './academic.ts';
import { withCharts } from './charts.ts';
import { withSections } from './sections.ts';
import { withTiers } from './tiers.ts';
import { lowered } from './lower.ts';
import { withTwice } from './twice.ts';
import { withFigures } from './scholar.ts';
import { banked } from './bank.ts';
import { easy } from './gese-2.ts';
import { easyA2 } from './gese-3.ts';
import { homelyA1 } from './pte-home-a1.ts';
import { homelyA2 } from './pte-home-a2.ts';
import { homely } from './pte-home-b1.ts';

/** Obviously invented content for tests. It is never part of the real app. */
const line = (id: string): Line => ({ id, text: `Fake examiner line ${id}.` });
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const phrases = (p: string) => times(3, i => ({ text: `Fake ${p} phrase ${i}`, use: `Fake use ${i}` }));
const checklist = (p: string) => times(4, i => `Fake ${p} check ${i}`);
const model = (p: string): Model => ({ text: `Fake model answer for ${p}.`, notes: [`Fake note about ${p}`] });

/** An exam with a topic and a conversation, which its content must have but the type does not promise. */
export type Talked = Exam & Required<Pick<Exam, 'topic' | 'conversation'>>;
export const fixture = (): Talked & Required<Pick<Exam, 'interactive'>> => ({
  id: 'gese-7', name: 'Fake exam for tests', level: 'B2', source: 'https://www.trinitycollege.com/resource?id=5755', greeting: [line('hello'), line('begin')], closing: [line('to-talk'), line('to-chat'), line('change'), line('bye')],
  fill: { again: [{ in: ['interactive'], line: line('fill-ask-1') }, { in: ['interactive'], line: line('fill-ask-2') }, { in: ['conversation'], line: line('fill-once-more') }], goOn: [{ in: ['interactive', 'conversation'], line: line('fill-go-on') }], sexual: line('fill-not-this'), insult: line('fill-kindly') },
  mock: { minutes: 15, start: ['hello'], end: ['bye'], parts: [
    { phase: 'topic', minutes: 5, opening: ['begin'], next: [{ item: 'Fake topic check 1', go: 'my-topic', name: 'Fake exercise: notes' }, { item: 'Fake topic check 2', go: 'practise/phrases/asking-back', name: 'Fake exercise: asking' }, { item: 'Fake topic check 3', go: 'practise/quiet', name: 'Fake exercise: reading' }] },
    { phase: 'interactive', minutes: 4, opening: ['to-talk'], next: [{ item: 'Fake interactive check 1', go: 'practise/phrases/asking-back', name: 'Fake exercise: asking' }] },
    { phase: 'conversation', minutes: 5, opening: ['to-chat'], between: 'change', next: [] },
  ] },
  topic: { ideas: times(2, i => ({ title: `Fake idea ${i}`, points: times(4, j => `fake point ${i}.${j}`) })), interruptions: times(3, i => line(`stop-${i}`)), model: { title: 'Fake topic', ...model('the topic') }, phrases: phrases('topic'), checklist: checklist('topic') },
  interactive: {
    tasks: times(2, t => ({
      id: `task-${t}`, title: `Fake situation ${t}`, functions: ['advice', 'elicit'], prompt: { id: `task-${t}-prompt`, text: `Fake prompt ${t}. I am a test and I need more words.` },
      replies: times(5, i => ({ about: `fake thing ${i}`, line: line(`task-${t}-reply-${i}`) })), other: times(2, i => line(`task-${t}-other-${i}`)), questions: times(6, i => `Fake question ${i}?`),
      model: times(8, i => ({ who: i % 2 ? 'you' : 'examiner', text: `Fake turn ${i}.` })),
    })),
    phrases: phrases('interactive'), checklist: checklist('interactive'),
  },
  conversation: {
    subjects: 2,
    areas: SYLLABUS['gese-7']!.areas.map(id => ({
      id, title: `Fake area ${id}`, words: times(10, i => ({ word: `fakeword${i}`, meaning: `fake meaning ${i}` })),
      questions: times(2, i => ({ id: `${id}-${i}`, ask: line(`${id}-${i}-ask`), followUps: times(2, j => line(`${id}-${i}-more-${j}`)), back: line(`${id}-${i}-back`), functions: ['agree'], model: model(`${id} ${i}`) })),
    })),
    phrases: phrases('conversation'), checklist: checklist('conversation'),
  },
});
/** Another invented exam, of another provider, with two parts: without the one where the learner leads. */
export function short(): Talked {
  const { interactive: _, fill: __, ...e } = fixture();
  return { ...e, id: 'fake-a2', level: 'A2', source: 'https://exams.example/guide', closing: e.closing.filter(l => l.id !== 'to-talk'), mock: { ...e.mock, minutes: 10, parts: e.mock.parts.filter(p => p.phase !== 'interactive') } };
}
/** One where the examiner leads the topic, with other areas and functions and without the interactive part, like GESE Grade 5. */
export function led(): Talked {
  const e = short(), { areas, functions } = SYLLABUS['gese-5']!;
  return {
    ...e, id: 'gese-5', name: 'Fake exam with a form', level: 'B1', source: 'https://www.trinitycollege.com/resource?id=5755',
    topic: { ...e.topic, ideas: times(2, i => ({ title: `Fake form ${i}`, points: times(5, j => `fake point ${i}.${j}`) })), least: 4, advice: ['Fake advice'], openers: times(5, i => line(`point-${i}`)), interruptions: [...times(6, i => line(`more-${i}`)), line('ask-me')], invite: 'ask-me', answers: times(5, i => ({ about: `fake subject ${i}`, line: line(`answer-${i}`) })) },
    conversation: { ...e.conversation, clarify: [line('unclear-1'), line('unclear-2')], areas: e.conversation.areas.map((a, n) => { const id = areas[n]!; return { ...a, id, title: `Fake area ${id}`, intro: line(`${id}-intro`), questions: times(2, i => ({ id: `${id}-${i}`, ask: line(`${id}-${i}-ask`), followUps: times(2, j => line(`${id}-${i}-more-${j}`)), back: line(`${id}-${i}-back`), functions: [functions[0]!], model: model(`${id} ${i}`) })) }; }) },
  };
}
/** One whose parts follow a script, like the LanguageCert exam: no greeting of its own, numbers such as “4A”, and half minutes. */
export const scripted = (): Exam => ({
  id: 'languagecert-b1', name: 'Fake exam with scripts', level: 'B1', source: 'https://selt.languagecert.org/b1-speaking-and-listening-test', greeting: [line('hello')], closing: [line('to-plays'), line('to-plan'), line('to-hear'), line('to-speech'), line('bye')],
  mock: { minutes: 13, start: [], end: ['bye'], parts: [
    { phase: 'personal', number: '1', minutes: 2.5, opening: ['hello'], next: [{ item: 'Fake personal check 1', go: 'practise/quiet', name: 'Fake exercise: reading' }] }, { phase: 'roleplay', number: '2', minutes: 2, opening: ['to-plays'], next: [] }, { phase: 'decide', number: '3', minutes: 2.5, opening: ['to-plan'], next: [] },
    { phase: 'listening', number: '4A', minutes: 3, opening: ['to-hear'], next: [] }, { phase: 'talk', number: '4B', minutes: 3, opening: ['to-speech'], next: [] },
  ] },
  personal: { opening: [line('your-name'), line('your-home')], subjects: 4, areas: times(5, i => ({ id: `me-${i}`, title: `Fake subject ${i}`, questions: times(4, j => ({ id: `me-${i}-${j}`, ask: line(`me-${i}-${j}-ask`), model: `Fake answer ${i}.${j}.` })) })), phrases: phrases('personal'), checklist: checklist('personal') },
  roleplay: { plays: times(6, i => ({ id: `play-${i}`, title: `Fake scene ${i}`, with: 'a fake neighbour', starts: i % 2 ? 'examiner' : 'you', task: `Fake thing to do ${i}.`, scene: line(`play-${i}-scene`), reply: line(`play-${i}-reply`), model: [`Fake first words ${i}.`, `Fake last words ${i}.`] })), second: line('play-second'), phrases: phrases('roleplay'), checklist: checklist('roleplay') },
  decide: {
    tasks: times(2, i => ({ id: `plan-${i}`, title: `Fake choice ${i}`, prompt: line(`plan-${i}-prompt`), options: ['plant', 'book', 'cup', 'photo', 'plate', 'bag'].map((picture, j) => ({ name: `Fake idea ${j + 1}`, picture, line: line(`plan-${i}-${j + 1}`) })), model: times(4, j => ({ who: j % 2 ? 'you' : 'examiner', text: `Fake turn ${j}.` })) })),
    other: times(2, i => line(`plan-other-${i}`)), agreed: line('plan-agreed'), sooner: line('plan-sooner'), phrases: phrases('decide'), checklist: checklist('decide'),
  },
  listening: { read: line('hear-read'), first: line('hear-first'), again: line('hear-again'), questions: line('hear-questions'), texts: times(3, i => ({ id: `hear-${i}`, title: `Fake text ${i}`, intro: line(`hear-${i}-intro`), text: line(`hear-${i}-text`), questions: times(3, j => ({ ask: line(`hear-${i}-ask-${j}`), answer: `Fake fact ${j}.`, quote: `hear-${i}-text` })) })), phrases: phrases('listening'), checklist: checklist('listening') },
  talk: { notes: line('talk-notes'), begin: line('talk-begin'), thanks: line('talk-thanks'), topics: times(6, i => ({ id: `talk-${i}`, title: `Fake surprise ${i}`, after: `hear-${1 + i % 3}`, prompt: line(`talk-${i}-prompt`), followUp: line(`talk-${i}-more`), model: model(`surprise ${i}`) })), more: times(3, i => line(`talk-more-${i}`)), phrases: phrases('talk'), checklist: checklist('talk') },
});
const because = (text: string, from?: string) => ({ why: `Fake reason about ${text}.`, proof: text, ...(from && { from }) });
/** Fifteen questions. The right answers: titles and texts in the order of the letters, statements A to E, and the word “fact” with its number. */
const reading = (id: string, many: boolean): ReadingPaper => {
  const n = many ? 16 : 1, of = (i: number) => (many ? 'ABCD'[(i - 1) % 4]! : ''), said = (i: number) => (many ? `Fake sentence with fact${of(i)}.` : `Fake paragraph ${i} with fact${i}.`), word = (i: number) => (many ? `fact${of(i)}` : `fact${i}`);
  return {
    id, title: `Fake reading ${id}`, subject: 'fake subject',
    texts: !many ? [{ kind: 'article', title: `Fake long text ${id}`, text: times(5, said).join('\n\n') }] : times(4, i => ({ letter: of(i), kind: i === 2 ? 'infographic' : 'email', title: `Fake text ${of(i)} of ${id}`, ...(i === 2 ? { facts: { source: said(2), sections: [{ heading: 'Fake shares', rows: [{ label: 'Fake most', value: '70%' }, { label: 'Fake rest', value: '30%' }] }, { heading: 'Fake counts', rows: [{ label: 'Fake things', value: '12 a day' }] }] } } : { text: said(i) }) })),
    questions: [
      many ? { type: 'which', items: times(5, i => ({ id: `${id}-q${i}`, n: n + i - 1, text: `Fake statement ${i}.`, answer: of(i), ...because(said(i)) })) } : { type: 'titles', options: times(6, i => ({ letter: 'ABCDEF'[i - 1]!, text: `Fake title ${i}` })), items: times(5, i => ({ id: `${id}-q${i}`, n: i, paragraph: i, answer: 'ABCDE'[i - 1]!, ...because(said(i)) })), unused: { letter: 'F', why: 'Fake reason for no paragraph.' } },
      { type: 'truths', id: `${id}-true`, numbers: times(5, i => n + 4 + i), options: times(8, i => ({ letter: 'ABCDEFGH'[i - 1]!, text: `Fake claim ${i}.`, correct: i < 6, ...because(said(1 + i % 4), of(1 + i % 4)) })) },
      { type: 'gaps', groups: [{ ...(many && { heading: 'Fake notes' }), items: times(5, i => ({ id: `${id}-q${10 + i}`, n: n + 9 + i, sentence: `Fake words before ___ and after ${i}.`, answer: word(i), accept: [word(i), `the ${word(i)}`], ...because(said(i), of(i)) })) }] },
    ],
  };
};
const toWrite = (id: string, set?: string): WritingTask => ({ id, title: `Fake writing ${id}`, subject: 'fake subject', genre: 'informal email', prompt: `Fake thing to write about for ${id}.`, words: [150, 180], checklist: times(5, i => `Fake writing check ${i}`), model: `Fake greeting ${id},\n\nFake text.\n\nFake name`, ...(set && { set, points: times(4, i => ({ point: `Fake point ${i}`, proof: `Fake sentence with fact${'ACDA'[i - 1]}.`, from: 'ACDA'[i - 1]! })) }) });
/** One with all four skills, like ISE II: a topic where both ask, one subject to talk about, a recording to report on, and a second sitting on paper. */
export function skilled(): Exam {
  const e = fixture(), { areas, functions } = SYLLABUS['ise-2']!;
  return {
    ...e, id: 'ise-2', name: 'Fake exam with four skills', source: 'https://www.trinitycollege.com/resource?id=6298', closing: [line('to-talk'), line('to-chat'), line('to-hear'), line('bye')],
    mock: { minutes: 20, start: ['hello'], end: ['bye'], parts: [{ ...e.mock.parts[0]!, minutes: 4 }, { ...e.mock.parts[1]!, name: 'Fake task name' }, { phase: 'conversation', minutes: 2, opening: ['to-chat'], next: [] }, { phase: 'report', minutes: 8, opening: ['to-hear'], next: [{ item: 'Fake report check 1', go: 'practise/quiet', name: 'Fake exercise: reading' }] }] },
    paper: { minutes: 120, parts: [{ phase: 'reading', minutes: 20 }, { phase: 'texts', minutes: 20, name: 'Fake name for texts' }, { phase: 'sources', minutes: 40 }, { phase: 'writing', minutes: 40 }] },
    topic: { ...e.topic, advice: ['Fake advice'], steps: times(2, i => ({ title: `Fake step ${i}.`, text: 'Do it.' })), example: { title: 'Fake notes', good: times(3, i => `fake note ${i}`), bad: 'Fake sentence learned by heart.', why: 'Fake reason.' }, ask: times(3, i => `Fake question for the examiner ${i}?`), answers: times(3, i => ({ about: `fake subject ${i}`, line: line(`answer-${i}`) })) },
    interactive: { ...e.interactive, tasks: e.interactive.tasks.map(t => ({ ...t, functions: ['keep', 'elicit'] })) },
    conversation: { ...e.conversation, subjects: 1, areas: areas.map(id => ({ id, title: `Fake area ${id}`, words: e.conversation.areas[0]!.words, questions: times(3, i => ({ id: `${id}-${i}`, ask: line(`${id}-${i}-ask`), followUps: [line(`${id}-${i}-more-1`)], back: line(`${id}-${i}-back`), functions: [functions[1]!], model: model(`${id} ${i}`) })) })) },
    report: { first: line('hear-first'), ask: line('hear-ask'), tell: line('hear-tell'), recordings: times(2, i => ({ id: `told-${i}`, title: `Fake recording ${i}`, subject: 'fake subject', speaker: 'a fake speaker', text: line(`told-${i}-text`), gist: `Fake gist ${i}.`, again: line(`told-${i}-again`), points: [{ heading: 'Fake heading', items: times(3, j => ({ point: `Fake heard ${j}`, proof: `told-${i}-text` })) }], model: `Fake report ${i}.` })), phrases: phrases('report'), checklist: checklist('report') },
    reading: { papers: times(2, i => reading(`long-${i}`, false)) }, texts: { papers: times(2, i => reading(`set-${i}`, true)) }, sources: { tasks: times(2, i => toWrite(`from-${i}`, `set-${i}`)) }, writing: { tasks: times(2, i => toWrite(`own-${i}`)) },
  };
}
/** One for two: the app plays the partner too. */
const partner = (id: string): Line => ({ id, text: `Fake partner line ${id}.`, by: 'partner' });
const chat = (id: string, n: number) => ({ replies: times(n, i => ({ about: `fake thing ${i}`, line: partner(`${id}-${i}`) })), model: times(4, j => ({ who: j % 2 ? 'you' as const : 'partner' as const, text: `Fake turn ${j} of ${id}.` })) });
export const duo = (): Exam => ({
  id: 'ielts-life-b1', name: 'Fake exam for two', level: 'B1', source: 'https://ielts.org/', greeting: [line('hello')], closing: [line('to-talk'), line('to-ask'), line('to-recordings'), line('to-plan'), line('to-discuss'), line('bye')], partner: { name: 'Fakename', goOn: times(2, i => line(`go-on-${i}`)) },
  mock: { minutes: 22, start: [], end: ['bye'], parts: [
    { phase: 'personal', number: '1A', minutes: 3, opening: ['hello'], name: 'Fake questions for two', short: 'fake words about it', next: [] }, { phase: 'talk', number: '1B', minutes: 4, opening: ['to-talk'], next: [] }, { phase: 'ask', number: '1B', minutes: 3, opening: ['to-ask'], short: 'fake words about asking', next: [] },
    { phase: 'recordings', number: '2A', minutes: 5, opening: ['to-recordings'], next: [] }, { phase: 'decide', number: '2B', minutes: 3, opening: ['to-plan'], name: 'Fake plan', next: [] }, { phase: 'discuss', number: '2B', minutes: 4, opening: ['to-discuss'], next: [] },
  ] },
  personal: { opening: [line('your-name'), line('your-home')], subjects: 0, areas: [], together: times(3, i => ({ id: `two-${i}`, title: `Fake subject for two ${i}`, prompt: line(`two-${i}-prompt`), ...chat(`two-${i}`, 4), other: [partner(`two-${i}-a`), partner(`two-${i}-b`), partner(`two-${i}-c`)] })), phrases: phrases('personal'), checklist: checklist('personal') },
  talk: { prepare: 60, notes: line('talk-notes'), begin: line('talk-begin'), thanks: line('talk-thanks'), topics: times(3, i => ({ id: `say-${i}`, title: `Fake talk ${i}`, prompt: line(`say-${i}-prompt`), asks: times(3, j => partner(`say-${i}-${j}`)), model: model(`talk ${i}`) })), phrases: phrases('talk'), checklist: checklist('talk') },
  ask: { listen: line('ask-listen'), thanks: line('ask-thanks'), talks: times(3, i => ({ id: `told-${i}`, title: `Fake partner talk ${i}`, prompt: line(`told-${i}-prompt`), text: partner(`told-${i}-text`), ...chat(`told-${i}`, 5) })), other: times(3, i => partner(`ask-other-${i}`)), phrases: phrases('ask'), checklist: checklist('ask') },
  recordings: { first: line('pair-first'), second: line('pair-second'), secondPartner: line('pair-second-partner'), again: line('pair-again'), forPartner: line('pair-for-partner'), forYou: line('pair-for-you'), now: line('pair-now'), pairs: times(3, i => ({
    id: `pair-${i}`, title: `Fake pair ${i}`, theme: `fake theme ${i}`, intro: { id: `pair-${i}-intro`, text: `Fake intro ${i}: fake choice 1, fake choice 2 or fake choice 3?` }, choices: times(3, j => `fake choice ${j}`),
    recordings: times(2, n => ({ text: { id: `pair-${i}-text-${n}`, text: `Fake recording ${i}.${n}, with a and b.`, by: 'recording' as const }, answer: `fake choice ${n}`, ...(n === 2 && { partner: partner(`pair-${i}-main`) }), questions: ['a', 'b'].map(q => ({ ask: line(`pair-${i}-ask-${n}${q}`), answer: `Fake fact ${n}${q}.`, quote: q, ...(n === 1 && { partner: partner(`pair-${i}-partner-${q}`) }) })) })),
  })), phrases: phrases('recordings'), checklist: checklist('recordings') },
  decide: { tasks: times(3, i => ({ id: `do-${i}`, title: `Fake plan ${i}`, theme: `fake theme ${i}`, prompt: line(`do-${i}-prompt`), options: ['box', 'pan', 'map'].map((picture, j) => ({ name: `Fake idea ${j + 1}`, picture, line: partner(`do-${i}-${j + 1}`) })), points: times(3, j => ({ name: `Fake point ${j}`, line: partner(`do-${i}-${j + 3}`) })), model: times(4, j => ({ who: j % 2 ? 'you' as const : 'partner' as const, text: `Fake turn ${j} of do-${i}.` })) })), other: times(4, i => partner(`do-other-${i}`)), agreed: partner('do-agreed'), sooner: partner('do-sooner'), phrases: phrases('decide'), checklist: checklist('decide') },
  discuss: { talks: times(3, i => ({ id: `both-${i}`, title: `Fake discussion ${i}`, theme: `fake theme ${i}`, prompt: line(`both-${i}-prompt`), ...chat(`both-${i}`, 4), prompts: times(2, j => line(`both-${i}-help-${j}`)) })), other: times(4, i => partner(`both-other-${i}`)), phrases: phrases('discuss'), checklist: checklist('discuss') },
});
/** One of which the app has only the speaking, like LanguageCert General: a text to read aloud, and a longer talk with questions of the examiner. */
export const general = (): Exam => {
  const { personal, roleplay, talk } = scripted();
  return {
    id: 'languagecert-general', name: 'Fake exam to read aloud in', level: 'B2', source: 'https://selt.languagecert.org/general-a2-c1-test', partly: { here: 'speaking', missing: ['listening', 'reading', 'writing'], minutes: 142 }, apart: [['aloud-1', 'about-1'], ['ask-1', 'about-2'], ['ask-2-1', 'aloud-2', 'about-3']], greeting: [line('hello')], closing: [line('to-plays'), line('to-aloud'), line('to-speech'), line('bye')],
    mock: { minutes: 12, start: [], end: ['bye'], parts: [
      { phase: 'personal', number: '1', minutes: 2.5, opening: ['hello'], next: [] }, { phase: 'roleplay', number: '2', minutes: 2, opening: ['to-plays'], next: [] },
      { phase: 'aloud', number: '3', minutes: 3.5, opening: ['to-aloud'], next: [{ item: 'Fake aloud check 1', go: 'practise/quiet', name: 'Fake exercise: reading' }] }, { phase: 'talk', number: '4', minutes: 4, opening: ['to-speech'], next: [] },
    ] },
    personal: { ...personal!, subjects: 5, areas: times(6, i => ({ id: `ask-${i}`, title: `Fake subject ${i}`, questions: times(4, j => ({ id: `ask-${i}-${j}`, ask: line(`ask-${i}-${j}-ask`), model: `Fake answer ${i}.${j}.` })) })) },
    roleplay: { ...roleplay!, whole: true, plays: roleplay!.plays.map(p => ({ ...p, id: `scene-${p.id}` })) },
    aloud: { prepare: 20, look: line('aloud-look'), begin: line('aloud-begin'), thanks: line('aloud-thanks'), main: line('aloud-main'), passages: times(3, i => ({ id: `aloud-${i}`, title: `Fake passage ${i}`, text: { id: `aloud-${i}-text`, text: `Fake sentence to read ${i}. Another fake sentence, a little longer than the first one.` }, main: `Fake main point ${i}.`, asks: times(3, j => ({ ask: line(`aloud-${i}-${j}`), model: `Fake reply ${i}.${j}.` })) })), phrases: phrases('aloud'), checklist: checklist('aloud') },
    talk: { most: 120, notes: talk!.notes, begin: talk!.begin, thanks: talk!.thanks, phrases: talk!.phrases, checklist: talk!.checklist, topics: times(4, i => ({ id: `about-${i}`, title: `Fake surprise ${i}`, prompt: line(`about-${i}-prompt`), asks: times(3, j => line(`about-${i}-${j}`)), model: model(`surprise ${i}`) })) },
  };
};
/** The same with a listening that is marked. */
export const hearing = (): Twice => withListening(general());
/** The same with a reading too. */
export const reader = (): Exam => withReading(hearing());
export const writer = (): Exam => withWriting(reader());
/** One like it in LanguageCert Academic: three people in the discussion, eight sentences for six gaps, and figures to write and to talk about. */
export const scholar = (): Exam => withFigures(writer());
/** The one with cards, and with a writing too: a letter and an essay. */
export const penned = (): Exam => withLetters(carded());
/** The same with a listening that is heard once. */
export const single = (): Single => withOnce(penned());
/** The same with a reading: all four skills. */
export const complete = () => withSections(single());
/** The same with the reading of Academic. */
export const studied = () => withStudies(complete());
/** And with its writing too. */
export const twofold = () => withCharts(studied());
/** One with a card for the talk, and a discussion that goes on from it. */
export const carded = (): Exam => ({
  id: 'ielts-ukvi', name: 'Fake exam with a card', level: 'B2', source: 'https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration', partly: { here: 'speaking', missing: ['listening', 'reading', 'writing'], minutes: 165 }, apart: [['self-1', 'card-1'], ['self-2', 'card-2'], ['self-3', 'self-4']],
  greeting: [line('hello')], closing: [line('to-talk'), line('to-conversation'), line('bye')], short: times(3, i => line(`more-${i}`)),
  fill: { again: [{ in: ['conversation'], line: line('fill-again') }], goOn: [{ in: ['conversation'], line: line('fill-go-on') }], sexual: line('fill-not-this'), insult: line('fill-kindly'), repeat: line('fill-repeat') },
  mock: { minutes: 13, start: [], end: ['bye'], parts: [
    { phase: 'personal', number: '1', minutes: 4.5, opening: ['hello'], short: 'Fake words about the questions.', next: [] },
    { phase: 'talk', number: '2', name: 'Talk from a card', minutes: 4, opening: ['to-talk'], short: 'Fake words about the card.', next: [{ item: 'Fake talk check 1', go: 'practise/quiet', name: 'Fake exercise: talking' }] },
    { phase: 'conversation', number: '3', name: 'Discussion', minutes: 4.5, opening: ['to-conversation'], short: 'Fake words about the discussion.', next: [] },
  ] },
  personal: { every: { first: ['self-1', 'self-2'], check: line('ask-document'), start: line('to-questions'), between: [line('next-1'), line('next-2')] }, opening: [line('ask-name'), line('ask-call')], subjects: 3, areas: times(5, i => ({ id: `self-${i}`, title: `Fake subject ${i}`, intro: line(`self-${i}-intro`), questions: times(4, j => ({ id: `self-${i}-${j}`, ask: line(`self-${i}-${j}-ask`), model: `Fake answer ${i}.${j}.` })) })), phrases: phrases('personal'), checklist: checklist('personal') },
  talk: { prepare: 60, most: 120, notes: line('talk-notes'), begin: line('talk-begin'), longer: line('talk-longer'), stop: line('talk-stop'), thanks: line('talk-thanks'), phrases: phrases('talk'), checklist: checklist('talk'), topics: times(4, i => ({ id: `card-${i}`, title: `Fake card ${i}`, prompt: line(`card-${i}-prompt`), card: { describe: `Describe fake thing ${i}.`, points: times(3, j => `fake point ${i}.${j}`), explain: `and explain fake reason ${i}.` }, asks: times(2, j => line(`card-${i}-ask-${j}`)), model: model(`card ${i}`) })) },
  conversation: { subjects: 1, neutral: line('no-opinion'), phrases: phrases('conversation'), checklist: checklist('conversation'), areas: times(4, i => ({ id: `discuss-${i}`, title: `Fake discussion ${i}`, after: `card-${i}`, questions: times(2, j => ({ id: `discuss-${i}-${j}`, title: `Fake theme ${i}.${j}`, intro: line(`discuss-${i}-${j}-intro`), ask: line(`discuss-${i}-${j}-ask`), followUps: times(2, k => line(`discuss-${i}-${j}-follow-${k}`)), model: model(`theme ${i}.${j}`) })) })) },
});
const spoken = (id: string): Line => ({ id, text: `Fake computer line ${id}.` });
/** One where a computer asks, with a tone after each question, a time for each answer, and a role card for the talk. */
export const recorded = (): Exam => ({
  id: 'skills-b2', name: 'Fake exam at a computer', level: 'B2', source: 'https://skillsforenglish.com/test/prepare/', partly: { here: 'speaking', missing: ['listening', 'reading', 'writing'], minutes: 190 }, computer: true, beep: spoken('beep'), apart: [['near-1', 'role-1'], ['far-1', 'role-2']],
  greeting: [spoken('hello')], closing: [spoken('to-talk'), spoken('bye')],
  mock: { minutes: 15, start: [], end: ['bye'], parts: [
    { phase: 'personal', number: '1 and 2', minutes: 9, name: 'Questions about two fake subjects', opening: ['hello'], short: 'Fake words about the questions.', next: [{ item: 'Fake personal check 1', go: 'practise/quiet', name: 'Fake exercise: reading' }] },
    { phase: 'talk', number: '3', name: 'Talk from a role card', minutes: 6, opening: ['to-talk'], short: 'Fake words about the role card.', next: [] },
  ] },
  personal: { every: { first: ['near-1', 'near-2'], secs: [30, 30, 30, 30, 40] }, opening: times(5, i => spoken(`ask-${i}`)), openingSecs: 10, subjects: 2, areas: ['near', 'far'].flatMap(of => times(2, i => ({ id: `${of}-${i}`, title: `Fake ${of} subject ${i}`, intro: spoken(`${of}-${i}-intro`), questions: times(5, j => ({ id: `${of}-${i}-${j}`, ask: spoken(`${of}-${i}-${j}-ask`), model: `Fake answer ${i}.${j}.` })) }))), phrases: phrases('personal'), checklist: checklist('personal') },
  talk: { prepare: 60, most: 300, notes: spoken('talk-notes'), begin: spoken('talk-begin'), phrases: phrases('talk'), checklist: checklist('talk'), topics: times(3, i => ({ id: `role-${i}`, title: `Giving fake advice ${i}`, prompt: spoken(`role-${i}-prompt`), card: { describe: `Giving fake advice ${i}.`, points: times(5, j => `Explain fake thing ${i}.${j}.`) }, model: model(`role ${i}`) })) },
});
/** The same with all four skills. */
export const doubled = () => withTwice(withTiers(recorded()));
/** The same exam at B1, with all four skills. */
export const lower = () => withTwice(lowered(recorded()), true);
/** What the tests get in place of content/<id>.json: see `alias` in vite.config.ts. */
export const FAKE: Record<string, () => Exam> = { 'gese-7': fixture, 'gese-5': led, 'gese-2': easy, 'gese-3': easyA2, 'languagecert-b1': scripted, 'ise-2': skilled, 'ielts-life-b1': duo, 'languagecert-general': writer, 'languagecert-academic': scholar, 'ielts-ukvi': twofold, 'pte-academic': banked, 'pte-home-a1': homelyA1, 'pte-home-a2': homelyA2, 'pte-home-b1': homely, 'skills-b1': lower, 'skills-b2': doubled };
