import type { JSX } from 'preact';
import type { SceneId } from './types.ts';

/** The pictures of an exam that has some. They come with its content (lib/exams.ts), so that none is missing once an exercise has begun, and no other exam loads them. */
let all: Readonly<Record<SceneId, () => JSX.Element>> | null = null;
export const bringDrawings = async (): Promise<void> => { all = (await import('../ui/scenes/index.ts')).DRAWINGS; };
/** Nothing, if the exam has not brought any. */
export const drawingOf = (id: SceneId): JSX.Element | null => all?.[id]() ?? null;
