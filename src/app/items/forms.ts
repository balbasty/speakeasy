import type { Skill } from '../../config.ts'; // the type only, as in kinds.ts
import { FRONTS } from './names.ts';
import type { Kind, Place, SectionId, Timing } from './types.ts';

/** What one test does with the kinds of items: what it calls them, how often they come, and its clocks. What a kind is in the app, whatever the test, is in kinds.ts. */
export interface Form {
  /** In the order of the test, as KIND_IDS. A kind that is not here is not in the test. */
  kinds: Readonly<Partial<Record<Kind, Place>>>;
  tests: readonly Skill[];
  sections: readonly SectionId[];
  /** What the app cannot tell somebody, in the words of this test, for the sentence “They are not …”. */
  score: string;
  /** Whether silence can end a recording in the test. Left out where nobody says it. */
  silence?: true;
  /** The level is A1 or A2, so the pages speak in easier words: see easy.ts. */
  easy?: true;
}

const place = (official: string, section: SectionId, counts: readonly Skill[], tags: readonly Skill[], clock: Timing, inTest: readonly [number, number], least: number, look?: number): Place => ({ official, section, counts, tags, clock, inTest, least, ...(look && { look }) });
const SHARED: Timing = { is: 'shared' }, own = (secs: number): Timing => ({ is: 'own', secs }), spoken = (prepare: number, speak: number): Timing => ({ is: 'spoken', prepare, speak });
const L: readonly Skill[] = ['listening'], S: readonly Skill[] = ['speaking'], R: readonly Skill[] = ['reading'], W: readonly Skill[] = ['writing'], LS: readonly Skill[] = ['listening', 'speaking'], LR: readonly Skill[] = ['listening', 'reading'], LW: readonly Skill[] = ['listening', 'writing'], RW: readonly Skill[] = ['reading', 'writing'];

/** Which skill each kind counts for, and how often it comes, is as Pearson's score guide says, in the file of 19 October 2026: many websites still teach older rules. */
const ACADEMIC: Form = {
  tests: ['speaking', 'listening', 'reading', 'writing'], sections: FRONTS['pte-academic']!.sections.map(s => s.id), score: 'a PTE score', silence: true,
  kinds: {
    intro: place('Personal Introduction', 'speaking-writing', [], [], spoken(25, 30), [1, 1], 1),
    'read-aloud': place('Read Aloud', 'speaking-writing', S, S, spoken(35, 40), [6, 7], 7),
    repeat: place('Repeat Sentence', 'speaking-writing', LS, S, spoken(0, 15), [10, 12], 12, 3),
    figure: place('Describe Image', 'speaking-writing', S, S, spoken(25, 40), [5, 6], 6),
    retell: place('Retell Lecture', 'speaking-writing', LS, S, spoken(10, 40), [2, 3], 3, 3),
    'short-answer': place('Answer Short Question', 'speaking-writing', L, S, spoken(0, 10), [5, 6], 6, 3),
    discussion: place('Summarize Group Discussion', 'speaking-writing', LS, S, spoken(10, 120), [2, 3], 3, 3),
    situation: place('Respond to a Situation', 'speaking-writing', S, S, spoken(10, 40), [2, 3], 3, 5),
    'sum-text': place('Summarize Written Text', 'speaking-writing', RW, W, own(600), [2, 2], 2),
    essay: place('Write Essay', 'speaking-writing', W, W, own(1200), [1, 1], 1),
    'gap-list': place('Fill in the Blanks (Dropdown)', 'reading', R, R, SHARED, [5, 6], 6),
    'all-right': place('Multiple Choice, Multiple Answers', 'reading', R, R, SHARED, [2, 3], 3),
    order: place('Reorder Paragraph', 'reading', R, R, SHARED, [2, 3], 3),
    'gap-bank': place('Fill in the Blanks (Drag and Drop)', 'reading', R, R, SHARED, [4, 5], 5),
    'one-right': place('Multiple Choice, Single Answer', 'reading', R, R, SHARED, [2, 3], 3),
    'sum-heard': place('Summarize Spoken Text', 'listening', LW, LW, own(600), [1, 1], 2, 7),
    'hear-all': place('Multiple Choice, Multiple Answers', 'listening', L, L, SHARED, [2, 3], 3, 7),
    'hear-gaps': place('Fill in the Blanks (Type In)', 'listening', L, L, SHARED, [2, 3], 3, 7),
    'hear-summary': place('Highlight Correct Summary', 'listening', LR, L, SHARED, [2, 3], 3, 10),
    'hear-one': place('Multiple Choice, Single Answer', 'listening', L, L, SHARED, [2, 3], 3, 5),
    'hear-end': place('Select Missing Word', 'listening', L, L, SHARED, [1, 2], 3, 7),
    spot: place('Highlight Incorrect Words', 'listening', LR, L, SHARED, [2, 3], 3, 10),
    dictation: place('Write from Dictation', 'listening', LW, L, SHARED, [3, 4], 4, 7),
  },
};
/** How often each kind comes is from Pearson's page about the test, read on 31 December 2026, and, where that has no number, from its specification of June 2022. Neither says how long somebody can speak, but for a story, or get ready, but for a picture. */
const HOME_B1: Form = {
  tests: ['speaking', 'listening'], sections: FRONTS['pte-home-b1']!.sections.map(s => s.id), score: 'a test result',
  kinds: {
    repeat: { ...place('Repeat Sentence', 'speaking-listening', LS, LS, spoken(0, 15), [17, 17], 17, 3), ours: ['speak', 'look'] },
    picture: { ...place('Describe Image', 'speaking-listening', S, S, spoken(25, 40), [4, 5], 5), ours: ['speak'] }, // the 40 seconds are those of the figures in PTE Academic
    retell: { ...place('Retell Story', 'speaking-listening', LS, LS, spoken(10, 30), [4, 5], 5, 3), story: true, ours: ['prepare', 'look'] },
    'hear-answer': { ...place('Story: Listen and Answer', 'speaking-listening', LS, LS, spoken(0, 10), [4, 5], 5, 3), story: true, ours: ['speak', 'look'] }, // the 10 seconds are those of the short questions in PTE Academic
  },
};
/** The same for A1: two people talk, and then there is one question. The time to get ready for a picture stands on its page. */
const HOME_A1: Form = {
  tests: ['speaking', 'listening'], sections: FRONTS['pte-home-a1']!.sections.map(s => s.id), score: 'a test result', easy: true,
  kinds: {
    repeat: { ...place('Repeat Sentence', 'speaking-listening', LS, LS, spoken(0, 15), [22, 22], 22, 3), ours: ['speak', 'look'] },
    picture: { ...place('Describe Image', 'speaking-listening', S, S, spoken(25, 40), [5, 5], 5), ours: ['speak'] },
    'hear-answer': { ...place('Conversation: Listen and Answer', 'speaking-listening', LS, LS, spoken(0, 10), [5, 5], 5, 3), ours: ['speak', 'look'] },
  },
};
/** The same for A2. Its page has no time at all, and speaks of a story under the name “Conversation: Listen and Answer”. Its specification says that it is a story to tell again, and that there is no conversation. So all times are ours: those of B1. */
const HOME_A2: Form = {
  tests: ['speaking', 'listening'], sections: FRONTS['pte-home-a2']!.sections.map(s => s.id), score: 'a test result', easy: true,
  kinds: {
    repeat: { ...place('Repeat Sentence', 'speaking-listening', LS, LS, spoken(0, 15), [22, 23], 23, 3), ours: ['speak', 'look'] },
    picture: { ...place('Describe Image', 'speaking-listening', S, S, spoken(25, 40), [4, 5], 5), ours: ['prepare', 'speak'] },
    retell: { ...place('Retell Story', 'speaking-listening', LS, LS, spoken(10, 30), [4, 5], 5, 3), story: true, ours: ['prepare', 'speak', 'look'] },
  },
};
export const FORMS: Readonly<Record<string, Form>> = { 'pte-academic': ACADEMIC, 'pte-home-b1': HOME_B1, 'pte-home-a1': HOME_A1, 'pte-home-a2': HOME_A2 };
/** Only for an exam with a bank. Nothing falls back on another test: its times would look like facts. */
export const formOf = ({ id }: { id: string }): Form => { const f = Object.hasOwn(FORMS, id) ? FORMS[id] : undefined; if (!f) throw new Error(`“${id}” is not an exam of many short items`); return f; };
/** What the test does with a kind that it has. */
export const placeOf = (form: Form, kind: Kind): Place => { const p = form.kinds[kind]; if (!p) throw new Error(`“${kind}” is not in this test`); return p; };
/** Whether the time to speak of a kind, or to get ready, is our choice. The page that gives it must say so. */
export const isOurs = (form: Form, kind: Kind): boolean => { const { ours = [] } = placeOf(form, kind); return ours.includes('speak') || ours.includes('prepare'); };
/** “once”, “17 times” or “10 to 12 times” */
export const often = ({ inTest: [least, most] }: Pick<Place, 'inTest'>, to = 'to'): string => (most === 1 ? 'once' : least === most ? `${least} times` : `${least} ${to} ${most} times`);
