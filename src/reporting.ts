/** For the workers: tells the page what is going on, and in words what went wrong, also when it happened in one of the engine's helper threads. */
import { describe } from './errors.ts';
import type { Stage } from './errors.ts';

let stage: Stage = 'download', model: string | undefined;
/** The page also uses this to notice an engine that never starts. */
export function at(now: Stage, which: string | undefined = model) { stage = now; model = which; postMessage({ type: 'stage', stage, model }); }
export const failed = (e: unknown, id?: number) => postMessage({ type: 'error', ...(id !== undefined && { id }), message: describe(e), stage, model });

// When a helper thread fails, the engine throws the event it got, and nobody catches it.
const loose = (e: Event, what: unknown) => { e.preventDefault(); if (what instanceof ErrorEvent) stage = 'engine'; failed(what); };
addEventListener('error', e => loose(e, e.error ?? e));
addEventListener('unhandledrejection', e => loose(e, e.reason));
