import { is, isNumber, isObject, list, median, quietly } from '../results.ts';
import type { Step } from '../understand/engine.ts';
import { SPEECH } from '../understand/models.ts';
import type { Speech } from '../understand/models.ts';

/** Starts with the app's own prefix, so that the app's “Delete everything” takes these too. The speech model trial leaves them alone. */
export const PREFIX = 'speakeasy:trial-examiner:';
const KEY = `${PREFIX}results`, MARKER = `${PREFIX}busy`, CHOICE = `${PREFIX}choice`;

/** Which models, and whether both stay in memory. */
export interface Choice { speech: Speech; together: boolean }
export const STEPS = ['load', 'learn', 'hear', 'match'] as const satisfies readonly Step[];
export type Times = Partial<Record<Step, number>>;
const KINDS = ['reply', 'general', 'unsure', 'again', 'nothing', 'question', 'end', 'problem'] as const;
export type Kind = (typeof KINDS)[number];

/** One recorded turn. */
export interface Attempt extends Choice {
  /** The id of the situation or the question. */ where: string;
  kind: Kind;
  /** The recording, in seconds. */ secs: number;
  /** From the end of the recording to the choice, and the part that each step had in it. */ ms: number; times: Times;
  /** What the model wrote down. It is only shared if the reader ticks a box. */ heard: string;
  /** The ids or labels of what it chose, best first, and how sure it was of the first, from 0 to 1. */ chose: string[]; share?: number;
  askedBack?: boolean;
  /** What the reader tapped when the model asked. Null: something else. */ tapped?: string | null;
  good?: boolean;
  /** What would have been right. Null: none of the prepared ones. */ right?: string | null;
  problem?: string;
}
export interface Load extends Choice { ms: number; downloaded: number }
/** What was going on, written down before it starts. `models` are those in memory, or being loaded. */
export interface Marker extends Choice { step: Step | 'record' | 'idle'; models: string[]; hidden: boolean }
export interface Saved { attempts: Attempt[]; loads: Load[]; crashes: Marker[] }
export const EMPTY: Saved = { attempts: [], loads: [], crashes: [] };

const isSpeech = is(SPEECH), isKind = is(KINDS), isStep = is<Marker['step']>([...STEPS, 'record', 'idle']);
const text = (x: unknown, most = 100): x is string => typeof x === 'string' && x.length <= most;
const orNull = (x: unknown): x is string | null => x === null || text(x);
const choice = (o: Record<string, unknown>): Choice | undefined => (isSpeech(o.speech) && typeof o.together === 'boolean' ? { speech: o.speech, together: o.together } : undefined);

function readAttempt(o: Record<string, unknown>): Attempt | undefined {
  const c = choice(o), { where, kind, secs, ms, times, heard, chose, share, askedBack, tapped, good, right, problem } = o;
  if (!c || !text(where) || !isKind(kind) || !isNumber(secs) || !isNumber(ms) || typeof heard !== 'string' || !Array.isArray(chose)) return undefined;
  const t = isObject(times) ? times : {};
  return {
    ...c, where, kind, secs, ms, times: Object.fromEntries(STEPS.flatMap(s => (isNumber(t[s]) ? [[s, t[s]]] : []))), heard: heard.slice(0, 2000), chose: chose.filter(x => text(x)).slice(0, 10),
    ...(isNumber(share) && { share }), ...(typeof askedBack === 'boolean' && { askedBack }), ...(orNull(tapped) && { tapped }), ...(typeof good === 'boolean' && { good }), ...(orNull(right) && { right }), ...(typeof problem === 'string' && { problem: problem.slice(0, 200) }),
  };
}
export function readMarker(o: unknown): Marker | undefined {
  const c = isObject(o) ? choice(o) : undefined;
  return c && isObject(o) && isStep(o.step) ? { ...c, step: o.step, models: Array.isArray(o.models) ? o.models.filter(x => text(x)).slice(0, 2) : [], hidden: o.hidden === true } : undefined;
}
export function readSaved(json: string | null): Saved {
  let x: unknown;
  try { x = JSON.parse(json ?? 'null'); } catch { x = null; }
  const o = isObject(x) ? x : {};
  return {
    attempts: list(o.attempts, readAttempt, 1000),
    loads: list(o.loads, l => { const c = choice(l); return c && isNumber(l.ms) && isNumber(l.downloaded) ? { ...c, ms: l.ms, downloaded: l.downloaded } : undefined; }, 50),
    crashes: list(o.crashes, readMarker, 50),
  };
}

export const loadSaved = () => readSaved(quietly(() => localStorage.getItem(KEY)) ?? null);
export const save = (s: Saved) => quietly(() => localStorage.setItem(KEY, JSON.stringify(s)));
/** As in the speech model trial: if it is still there at the next start, the page died in between. */
export const setMarker = (m: Marker | null) => quietly(() => (m ? localStorage.setItem(MARKER, JSON.stringify(m)) : localStorage.removeItem(MARKER)));
export const getMarker = () => quietly(() => readMarker(JSON.parse(localStorage.getItem(MARKER) ?? 'null')));
export const getChoice = (): Choice => quietly(() => { const o: unknown = JSON.parse(localStorage.getItem(CHOICE) ?? 'null'); return isObject(o) ? choice(o) : undefined; }) ?? { speech: 'moonshine-base', together: true };
export const setChoice = (c: Choice) => quietly(() => localStorage.setItem(CHOICE, JSON.stringify(c)));
export const clearResults = () => quietly(() => localStorage.removeItem(KEY));
/** Removes everything this page has stored, except the model files. */
export const clearStorage = () => quietly(() => { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); });

export interface Summary extends Choice { turns: number; /** Chosen without a tap. */ good: number; bad: number; /** It asked the reader to tap. */ asked: number; /** And the right one was among its guesses. */ guessed: number; nothing: number; problems: number; ms: number; times: Times; load?: Load }
/** One line for each choice of models that has results. */
export function summarise({ attempts, loads }: Saved): Summary[] {
  return SPEECH.flatMap(speech => [true, false].flatMap(together => {
    const own = <T extends Choice>(xs: T[]) => xs.filter(x => x.speech === speech && x.together === together);
    const mine = own(attempts), load = own(loads).at(-1), count = (f: (a: Attempt) => unknown) => mine.filter(f).length, answered = mine.filter(a => a.kind !== 'problem'), alone = answered.filter(a => a.kind !== 'unsure');
    if (!mine.length && !load) return [];
    const times = Object.fromEntries(STEPS.flatMap(s => { const xs = answered.flatMap(a => a.times[s] ?? []); return xs.length ? [[s, median(xs)]] : []; }));
    return [{
      speech, together, turns: mine.length, good: alone.filter(a => a.good === true).length, bad: alone.filter(a => a.good === false).length, asked: count(a => a.kind === 'unsure'),
      guessed: count(a => a.kind === 'unsure' && a.tapped && a.good !== false), nothing: count(a => a.kind === 'nothing'), problems: count(a => a.kind === 'problem'), ms: median(answered.map(a => a.ms)), times, ...(load && { load }),
    }];
  }));
}

export interface Device { userAgent: string; threads: number; deviceMemoryGB?: number }
/** Exactly what is copied or downloaded: no sound, dates or names, and the words that were heard only when asked for. */
export function report(saved: Saved, device: Device, words: boolean): string {
  const round = (_: string, x: unknown) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x);
  return JSON.stringify({
    page: 'speakeasy examiner trial', device, summary: summarise(saved), loads: saved.loads, crashes: saved.crashes,
    turns: saved.attempts.map(({ heard, ...a }) => ({ ...a, words: heard.split(/\s+/).filter(Boolean).length, ...(words && { heard }) })),
  }, round, 1);
}
