import type { JSX } from 'preact';
import type { SceneId } from '../../items/types.ts';
import { kitchen } from './home.tsx';
import { market, park } from './town.tsx';

/** Every picture to describe, by the name that the content gives it. Loaded only with an exam that has some: see items/drawn.ts. */
export const DRAWINGS: Readonly<Record<SceneId, () => JSX.Element>> = { kitchen, park, market };
