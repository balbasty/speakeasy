import type { Exam, Line, Model } from '../../src/app/lib/types.ts';
import { SYLLABUS } from '../../src/app/lib/types.ts';

/** Obviously invented content for tests. It is never part of the real app. */
const line = (id: string): Line => ({ id, text: `Fake examiner line ${id}.` });
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i + 1));
const phrases = (p: string) => times(3, i => ({ text: `Fake ${p} phrase ${i}`, use: `Fake use ${i}` }));
const checklist = (p: string) => times(4, i => `Fake ${p} check ${i}`);
const model = (p: string): Model => ({ text: `Fake model answer for ${p}.`, notes: [`Fake note about ${p}`] });

export const fixture = (): Required<Exam> => ({
  id: 'gese-7', name: 'Fake exam for tests', level: 'B2', source: 'https://www.trinitycollege.com/resource?id=5755', greeting: [line('hello'), line('begin')], closing: [line('to-talk'), line('to-chat'), line('change'), line('bye')],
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
export function short(): Exam {
  const { interactive: _, ...e } = fixture();
  return { ...e, id: 'fake-a2', level: 'A2', source: 'https://exams.example/guide', closing: e.closing.filter(l => l.id !== 'to-talk'), mock: { ...e.mock, minutes: 10, parts: e.mock.parts.filter(p => p.phase !== 'interactive') } };
}
/** One where the examiner leads the topic, with other areas and functions and without the interactive part, like GESE Grade 5. */
export function led(): Exam {
  const e = short(), { areas, functions } = SYLLABUS['gese-5']!;
  return {
    ...e, id: 'gese-5', name: 'Fake exam with a form', level: 'B1', source: 'https://www.trinitycollege.com/resource?id=5755',
    topic: { ...e.topic, ideas: times(2, i => ({ title: `Fake form ${i}`, points: times(5, j => `fake point ${i}.${j}`) })), least: 4, advice: ['Fake advice'], openers: times(5, i => line(`point-${i}`)), interruptions: [...times(6, i => line(`more-${i}`)), line('ask-me')], invite: 'ask-me', answers: times(5, i => ({ about: `fake subject ${i}`, line: line(`answer-${i}`) })) },
    conversation: { ...e.conversation, clarify: [line('unclear-1'), line('unclear-2')], areas: e.conversation.areas.map((a, n) => { const id = areas[n]!; return { ...a, id, title: `Fake area ${id}`, intro: line(`${id}-intro`), questions: times(2, i => ({ id: `${id}-${i}`, ask: line(`${id}-${i}-ask`), followUps: times(2, j => line(`${id}-${i}-more-${j}`)), back: line(`${id}-${i}-back`), functions: [functions[0]!], model: model(`${id} ${i}`) })) }; }) },
  };
}
/** What the tests get in place of content/<id>.json: see `alias` in vite.config.ts. */
export const FAKE: Record<string, () => Exam> = { 'gese-7': fixture, 'gese-5': led };
