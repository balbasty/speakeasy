import type { JSX } from 'preact';
import type { SceneId } from '../../items/types.ts';
import { kitchen, livingRoom, painting } from './home.tsx';
import { cafe, classroom, library, workshop } from './inside.tsx';
import { beach, garden, playground, snow } from './outside.tsx';
import { busStop, market, park, station } from './town.tsx';

/** Every picture to describe, by the name that the content gives it. Loaded only with an exam that has some: see items/drawn.ts. */
export const DRAWINGS: Readonly<Record<SceneId, () => JSX.Element>> = {
  kitchen, park, market, beach, 'bus-stop': busStop, workshop, classroom, cafe, 'living-room': livingRoom, garden, playground, library, station, snow, painting,
};
