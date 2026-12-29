import type { Fill, Line, Phase, Said } from './types.ts';
/** Every line of a `Fill` that is there. In a file of its own, so that the first download of the app does not hold it. */
export const fillLines = (f: Fill | null | undefined): Line[] => (f ? [...[...(f.again ?? []), ...(f.goOn ?? [])].map(s => s.line), ...(f.sexual ? [f.sexual] : []), ...(f.insult ? [f.insult] : []), ...(f.repeat ? [f.repeat] : [])] : []);
/** Those for one part. */
export const linesFor = (said: readonly Said[] | undefined, phase: Phase): Line[] => (said ?? []).filter(s => s.in.includes(phase)).map(s => s.line);
/** What the examiner said last that is worth saying again: not “Mm-hm”, and not that something was unclear. */
export const lastAsked = (turns: readonly ({ who: 'examiner'; line: Line } | { who: 'you' })[], f: Fill | null | undefined): Line | null => { const not = new Set(fillLines(f).map(l => l.id)), t = turns.findLast(x => x.who === 'examiner' && !not.has(x.line.id)); return t?.who === 'examiner' ? t.line : null; };
