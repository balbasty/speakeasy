/** What the page and the examiner's worker say to each other. A microphone hears anybody, and the models make of it what they like, so the page believes nothing without a check. */
import type { Common } from '../check/closed.ts';
import { isHeap } from '../check/protocol.ts';
import { isObject } from '../untrusted.ts';
import type { Role, Speech } from '../understand/models.ts';
import { MOST_LETTERS, NUMBERS } from './limits.ts';

/** `parts`: the parts of the files by their SHA-256. The worker has the list of the right ones, and checks them. */
export interface Files { /** The engine. */ wasm: Uint8Array<ArrayBuffer>; parts: Record<string, Blob> }
export type ToWorker = ({ type: 'load'; roles: Role[]; speech: Speech } & Files) | { type: 'hear'; audio: Int16Array<ArrayBuffer> } | { type: 'compare'; texts: string[] };
/** `vectors`: the numbers of all the sentences in a row. */
export type FromWorker = Common | Own;
type Own = { type: 'ready'; heapMB: number } | { type: 'heard'; text: string; heapMB: number } | { type: 'vectors'; vectors: Float32Array };

/** Each sentence is a row of numbers of length 1. Not one of them may be odd, because a single NaN would spoil the choice. */
const isVectors = (x: unknown, count: number): x is Float32Array => {
  if (!(x instanceof Float32Array) || x.length !== count * NUMBERS) return false;
  for (let i = 0; i < count; i++) { let sum = 0; for (let j = 0; j < NUMBERS; j++) sum += x[i * NUMBERS + j]! ** 2; if (!(Math.abs(sum - 1) < 0.01)) return false; }
  return true;
};
/** Copies out what is expected and drops everything else. Null: this is not something the worker may say. `count`: how many sentences it was asked about. */
export function readMessage(x: unknown, count: number): Own | null {
  if (!isObject(x)) return null;
  const { type, heapMB, text, vectors } = x;
  if (type === 'ready') return isHeap(heapMB) ? { type, heapMB } : null;
  if (type === 'heard') return typeof text === 'string' && text.length <= MOST_LETTERS && isHeap(heapMB) ? { type, text, heapMB } : null;
  if (type === 'vectors') return isVectors(vectors, count) ? { type, vectors } : null;
  return null;
}
