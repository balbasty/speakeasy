import type { JSX } from 'preact';
import type { DrawnId, SceneId } from '../../items/types.ts';
import { kitchen, livingRoom, painting } from './home.tsx';
import { cafe, classroom, library, workshop } from './inside.tsx';
import { beach, garden, playground, snow } from './outside.tsx';
import { day, jobs, town, village, weather } from './plans.tsx';
import { bedroom, home, pets } from './rooms.tsx';
import { busStop, market, park, station } from './town.tsx';

/** Every picture to describe, by the name that the content gives it. Loaded only with an exam that has some: see items/drawn.ts. */
export const DRAWINGS: Readonly<Record<SceneId, () => JSX.Element>> = {
  kitchen, park, market, beach, 'bus-stop': busStop, workshop, classroom, cafe, 'living-room': livingRoom, garden, playground, library, station, snow, painting,
};
/** Those, and the ones that only an easy conversation points at. */
export const ALL: Readonly<Record<DrawnId, () => JSX.Element>> = { ...DRAWINGS, home, bedroom, pets, town, village, day, jobs, weather };
