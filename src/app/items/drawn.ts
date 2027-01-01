import type { JSX } from 'preact';
import type { DrawnId } from './types.ts';

/** The pictures of an exam that has some. They come with its content (lib/exams.ts), so that none is missing once an exercise has begun, and no other exam loads them. */
let all: Readonly<Record<DrawnId, () => JSX.Element>> | null = null;
export const bringDrawings = async (): Promise<void> => { all = (await import('../ui/scenes/index.ts')).ALL; };
/** Nothing, if the exam has not brought any. */
export const drawingOf = (id: DrawnId): JSX.Element | null => all?.[id]() ?? null;
