/** What the page and the worker say to each other. The worker runs a large engine and a model, so the page believes nothing it says without a check. */
import { RATE } from '../audio.ts';
import { clean } from '../errors.ts';
import { is, isNumber, isObject } from '../untrusted.ts';

/** The longest recording, in seconds. It is cut in the page and again in the worker. */
export const LONGEST = 4;
export const MOST_SAMPLES = LONGEST * RATE;

/** The phrase said right, with a mistake, and in ways that say nothing about it, each in all the ways the model may write them. */
export type Spoken = [right: string[], wrong: string[], neither: string[]];
export interface Load { type: 'load'; /** The engine. */ wasm: Uint8Array; parts: Blob[]; hashes: string[]; vocab: Record<string, number>; /** Read the weights one by one. */ pieces: boolean }
export type ToWorker = Load | { type: 'run'; audio: Float32Array; sounds: Spoken };

export interface Tested { /** The policy refused the network. */ network: boolean; /** It refused to run text as code. */ text: boolean; /** What could not be taken away. */ left: string[] }
/** `heard`: 0 is the word said right, 1 the mistake, null neither. */
export interface Answer { heard: 0 | 1 | null; margin: number; fit: number; symbols: string; heapMB: number; /** Which spelling of the better side fits best: its place in that list, or -1. */ way: number }
export type FromWorker = ({ type: 'tested' } & Tested) | { type: 'stage'; stage: 'files' | 'start' } | { type: 'ready'; heapMB: number } | ({ type: 'answer' } & Answer) | { type: 'error'; message: string };

const within = (x: unknown, from: number, to: number): x is number => isNumber(x) && x >= from && x <= to;
const isHeap = (x: unknown): x is number => within(x, 0, 5000);
const isStage = is(['files', 'start'] as const), isHeard = is([0, 1, null] as const);
/** The margins of 144 test phrases stayed far inside this. */
export const MARGIN = 50;

/** Symbols that the model really has, in a list that is not too long. */
export const isSymbols = (x: unknown, vocab: Record<string, number>): x is string => typeof x === 'string' && x.length <= 600 && (x === '' || x.split(' ').every(s => Object.hasOwn(vocab, s)));

/** Copies out what is expected and drops everything else. Null: this is not something the worker may say. */
export function readMessage(x: unknown, vocab: Record<string, number>): FromWorker | null {
  if (!isObject(x)) return null;
  const { type, network, text, left, stage, heapMB, heard, margin, fit, symbols, message, way } = x;
  if (type === 'tested') return typeof network === 'boolean' && typeof text === 'boolean' && Array.isArray(left) && left.length <= 30 && left.every(l => typeof l === 'string' && /^\w{1,30}$/.test(l)) ? { type, network, text, left: [...left] as string[] } : null;
  if (type === 'stage') return isStage(stage) ? { type, stage } : null;
  if (type === 'ready') return isHeap(heapMB) ? { type, heapMB } : null;
  if (type === 'answer') return isHeard(heard) && within(margin, -MARGIN, MARGIN) && within(fit, -1000, 0) && isSymbols(symbols, vocab) && isHeap(heapMB) ? { type, heard, margin, fit, symbols, heapMB, way: within(way, 0, 10_000) && Number.isInteger(way) ? way : -1 } : null;
  if (type === 'error') return typeof message === 'string' ? { type, message: clean(message.slice(0, 2000)) || 'no reason was given' } : null;
  return null;
}
