/** What this page saves: its results, and the mark that shows that a round was going on. Never sound. */
import { clean } from '../errors.ts';
import { median } from '../results.ts';
import { is, isNumber, isObject, list, quietly } from '../untrusted.ts';
import { BITS } from './files.ts';
import type { Bits } from './files.ts';
import { isPhrase, MOST_ROUNDS, TEN } from './phrases.ts';
import { MARGIN } from '../check/protocol.ts';

/** Starts with the app's own prefix, so that the app's “Delete everything” takes these too. */
export const PREFIX = 'speakeasy:trial-check:';
const KEY = `${PREFIX}results`, MARK = `${PREFIX}busy`, SETTINGS = `${PREFIX}settings`;

export interface Settings { bits: Bits; /** Read the weights one by one. */ pieces: boolean }
export const USUAL: Settings = { bits: '8', pieces: true };
export const STAGES = ['open', 'files', 'start', 'words'] as const;
export type Stage = (typeof STAGES)[number];
/** In plain words, after “while it was”. */
export const WHILE: Record<Stage, string> = { open: 'opening the worker', files: 'checking the model files', start: 'starting the model', words: 'listening to the phrases' };

/** 1 is our own clips, 2 the reader's voice. */
export type Part = 1 | 2;
/** Written before anything heavy starts, and brought up to date at every stage. */
export interface Mark extends Settings { part: Part; round: number; stage: Stage; /** Phrases that were finished. */ done: number }
export interface Said {
  word: string; /** The length of the recording and the time it took, in ms. */ secs: number; ms: number;
  heard?: 'right' | 'mistake' | 'neither'; margin?: number; fit?: number; /** What the model would write by itself. */ symbols?: string;
  /** Only with the reader's voice: “I said it right”, or not sure. */ sure?: boolean; /** The answer made no sense. */ refused?: true;
}
export const ENDS = ['done', 'stopped', 'hidden', 'failed', 'closed'] as const;
export type End = (typeof ENDS)[number];
export interface Round extends Settings {
  part: Part; round: number; end: End; /** Where it was when it ended early. */ stage?: Stage; message?: string;
  /** Opening the worker, reading and checking the files, starting the model, and everything, in ms. */ openMs?: number; filesMs?: number; startMs?: number; ms?: number;
  /** The most memory the engine asked for. */ heapMB?: number; done: number; words: Said[];
}

const isBits = is(BITS), isStage = is(STAGES), isEnd = is(ENDS), isHeard = is(['right', 'mistake', 'neither'] as const);
const whole = (x: unknown, most: number): x is number => isNumber(x) && Number.isInteger(x) && x >= 0 && x <= most;
const time = (x: unknown): x is number => isNumber(x) && x >= 0 && x < 1e8;
const settings = (o: Record<string, unknown>): Settings | undefined => (isBits(o.bits) && typeof o.pieces === 'boolean' ? { bits: o.bits, pieces: o.pieces } : undefined);
const place = (o: Record<string, unknown>) => ((o.part === 1 || o.part === 2) && whole(o.round, MOST_ROUNDS) && whole(o.done, TEN) ? { part: o.part as Part, round: o.round, done: o.done } : undefined);

export function readMark(o: unknown): Mark | undefined {
  if (!isObject(o)) return undefined;
  const s = settings(o), p = place(o);
  return s && p && isStage(o.stage) ? { ...s, ...p, stage: o.stage } : undefined;
}
function readSaid(o: Record<string, unknown>): Said | undefined {
  const { word, secs, ms, heard, margin, fit, symbols, sure, refused } = o;
  if (!isPhrase(word) || !time(secs) || !time(ms)) return undefined;
  return {
    word, secs, ms, ...(isHeard(heard) && { heard }), ...(isNumber(margin) && Math.abs(margin) <= MARGIN && { margin }), ...(isNumber(fit) && fit <= 0 && { fit }),
    ...(typeof symbols === 'string' && { symbols: clean(symbols) }), ...(typeof sure === 'boolean' && { sure }), ...(refused === true && { refused }),
  };
}
function readRound(o: Record<string, unknown>): Round | undefined {
  const s = settings(o), p = place(o), { end, stage, message, openMs, filesMs, startMs, ms, heapMB } = o;
  if (!s || !p || !isEnd(end)) return undefined;
  return {
    ...s, ...p, end, words: list(o.words, readSaid, TEN), ...(isStage(stage) && { stage }), ...(typeof message === 'string' && { message: clean(message) }),
    ...(time(openMs) && { openMs }), ...(time(filesMs) && { filesMs }), ...(time(startMs) && { startMs }), ...(time(ms) && { ms }), ...(time(heapMB) && { heapMB }),
  };
}
const parse = (json: string | null | undefined): unknown => { try { return JSON.parse(json ?? 'null'); } catch { return null; } };
const MOST = 100;
export const readRounds = (json: string | null): Round[] => { const x = parse(json); return list(isObject(x) ? x.rounds : null, readRound, MOST); };

const read = (key: string) => quietly(() => localStorage.getItem(key)) ?? null;
export const loadRounds = () => readRounds(read(KEY));
export const saveRounds = (rounds: Round[]) => quietly(() => localStorage.setItem(KEY, JSON.stringify({ rounds: rounds.slice(-MOST) })));
export const setMark = (m: Mark | null) => quietly(() => (m ? localStorage.setItem(MARK, JSON.stringify(m)) : localStorage.removeItem(MARK)));
export const getMark = () => readMark(parse(read(MARK)));
export const getSettings = (): Settings => { const o = parse(read(SETTINGS)); return (isObject(o) && settings(o)) || USUAL; };
export const setSettings = (s: Settings) => quietly(() => localStorage.setItem(SETTINGS, JSON.stringify(s)));
export const clearStorage = () => quietly(() => { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); });

export const usual = (r: Round) => (r.words.length ? median(r.words.map(w => w.ms)) : undefined);
export interface Device { userAgent: string; threads: number; deviceMemoryGB?: number; crossOriginIsolated: boolean; serviceWorker: boolean }
/** Exactly what is shared: numbers and our own words. No sound, no dates and no names. */
export function report(rounds: Round[], device: Device, test: unknown): string {
  const round = (_: string, x: unknown) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x);
  const count = (end: End) => rounds.filter(r => r.end === end).length;
  return JSON.stringify({ page: 'speakeasy check trial', device, safetyTest: test, rounds: { all: rounds.length, ...Object.fromEntries(ENDS.map(e => [e, count(e)])) }, each: rounds }, round, 1);
}
