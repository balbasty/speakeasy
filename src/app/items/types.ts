import type { Skill } from '../../config.ts';
import type { Figure } from '../lib/figures.ts';
import type { Recording } from '../lib/types.ts';

/** An exam of many short items, such as PTE Academic or PTE Home: its content is one flat list, `bank`, and each item names its kind. What a kind is in the app is in kinds.ts, and what a test does with it in forms.ts. Skills are only labels there. */
export const READ_KINDS = ['gap-list', 'all-right', 'order', 'gap-bank', 'one-right'] as const; // in the order of the test, as all three lists are
export const HEAR_KINDS = ['sum-heard', 'hear-all', 'hear-gaps', 'hear-summary', 'hear-one', 'hear-end', 'spot', 'dictation'] as const;
export const SAY_KINDS = ['intro', 'read-aloud', 'repeat', 'figure', 'picture', 'retell', 'hear-answer', 'short-answer', 'discussion', 'situation', 'sum-text', 'essay'] as const;
export const KIND_IDS = [...SAY_KINDS, ...READ_KINDS, ...HEAR_KINDS] as const;
export type Kind = (typeof KIND_IDS)[number];
/** What a practice of several kinds is stored as. No name here may be a `Phase`: a test says so. */
export const MIXED = 'mixed';
export type SectionId = 'speaking-writing' | 'reading' | 'listening' | 'speaking-listening';

/** The pictures that there are to describe: our own drawings, in src/app/ui/scenes/. */
export const SCENES = ['kitchen', 'park', 'market', 'beach', 'bus-stop', 'workshop', 'classroom', 'cafe', 'living-room', 'garden', 'playground', 'library', 'station', 'snow', 'painting'] as const;
export type SceneId = (typeof SCENES)[number];
/** Drawings that only an easy conversation points at: see `show` in lib/types.ts. The second line is for A2: two maps, what one man does in a day, people at work, and kinds of weather. */
export const ROOMS = ['home', 'bedroom', 'pets',
  'town', 'village', 'day', 'jobs', 'weather'] as const;
export type DrawnId = SceneId | (typeof ROOMS)[number];

interface Base { id: string; title: string; level: 'A1' | 'A2' | 'B1' | 'B2' }
/** `proof`: the words of the text that show it, for a right one. */
export interface Opt { text: string; correct?: true; why: string; proof?: string }
/** Something heard once. `look`: seconds before the sound, where it is not the usual one of its kind. */
interface Sound { recording: Recording; look?: number }
/** Questions with options. */
type Asked<K extends string, More> = K extends string ? { kind: K; options: Opt[] } & More : never;
/** In a text, `[1]` is gap 1, and `gaps[0]` belongs to it. */
export type Item = Base & (
  | { kind: 'gap-list'; text: string; gaps: { options: string[]; answer: string; why: string; not: Record<string, string> }[] }
  | { kind: 'gap-bank'; text: string; gaps: { answer: string; why: string }[]; spares: { word: string; why: string }[] }
  /** `parts`: in the right order. `links[i]`: why part i+2 follows part i+1. `start`: the order on the screen, as places in `parts`, counted from 0. */
  | { kind: 'order'; parts: string[]; links: string[]; start: number[] }
  | Asked<'all-right' | 'one-right', { text: string; ask: string }>
  | Asked<'hear-all' | 'hear-one', { ask: string } & Sound> | Asked<'hear-summary', Sound>
  /** The end is missing, and a tone stands in its place: scripts/audio-lines.ts puts it there. */
  | Asked<'hear-end', Sound>
  | ({ kind: 'hear-gaps'; text: string; gaps: { answer: string; accept?: string[] }[] } & Sound)
  /** `text` is what the page shows, and `at` the place of a word that was changed, counted from 0. The recording has `said` there. */
  | ({ kind: 'spot'; text: string; wrong: { at: number; said: string }[] } & Sound)
  /** `accept`: other spellings that count, by the word in small letters. */
  | ({ kind: 'dictation'; text: string; accept?: Record<string, string[]> } & Sound)
  /** Something to write, which nobody marks. `points`: what matters most in the text or the talk. */
  | { kind: 'sum-text'; text: string; points: string[]; model: string } | { kind: 'essay'; prompt: string; checklist: string[]; model: string } | ({ kind: 'sum-heard'; points: string[]; model: string } & Sound)
  /** Something to say, which nobody marks either. `accept`: the answers, without “a” or “the”. In a `situation` the recording reads the text. */
  | ({ kind: 'repeat' } & Sound) | ({ kind: 'short-answer'; accept: string[] } & Sound)
  /** A story, and questions that are heard too, each once. `accept`: the answers that count, the best one first. `not`: words that are only one letter away from an answer, and mean something else: “house” for “mouse”. */
  | ({ kind: 'hear-answer'; asks: { recording: Recording; accept: string[]; not?: string[] }[] } & Sound)
  | ({ kind: 'retell'; points: string[]; model: string } & Sound)
  | ({ kind: 'discussion'; points: string[]; model: string } & Sound)
  | ({ kind: 'situation'; text: string; model: string } & Sound) | { kind: 'read-aloud'; text: string } | { kind: 'intro'; prompt: string }
  | { kind: 'figure'; figure: Figure; points: string[]; model: string }
  /** `place`: where it is, such as “a kitchen”, and all that is said about it before somebody has described it. `shows`: what is in it, for afterwards. */
  | { kind: 'picture'; scene: SceneId; place: string; shows: string; points: string[]; model: string });
export type ItemOf<K extends Kind> = Extract<Item, { kind: K }>;

/** How the time of a kind runs with the clock on. `shared`: the clock of its section. `own`: seconds for each item. `spoken`: seconds to prepare and to speak. */
export type Timing = { is: 'shared' } | { is: 'own'; secs: number } | { is: 'spoken'; prepare: number; speak: number };
/** What a kind is in the app, whatever the test. */
export interface KindInfo {
  name: string;
  needs: { sound?: true; mic?: true };
  marked: 'exact' | 'length' | 'self'; minus?: true; // `minus`: a wrong choice takes a point away
}
/** What one test does with a kind. */
export interface Place {
  official: string; section: SectionId;
  counts: readonly Skill[]; // what the test counts it for, as far as its makers say: one or two
  tags: readonly Skill[]; // the skills that the app may not call complete without it
  clock: Timing; look?: number; // `look`: seconds before the sound
  story?: true; // what is heard is a short story, and not a talk. The page calls it so
  ours?: readonly ('speak' | 'prepare' | 'look')[]; // the times that are our choice, because nobody says what the test gives. The page must say so
  inTest: readonly [number, number]; least: number; // `least`: items that the bank must hold before the kind is offered
}
/** The sections of the whole test, with how many items of each kind. All minutes are ours, inside the official span. `minutes`: how long it takes here. `clock`: the one clock of all items without a time of their own. */
export interface Section { id: SectionId; minutes: number; clock?: number; blocks: { kind: Kind; count: number }[] }
export interface Course { sections: Section[] }
