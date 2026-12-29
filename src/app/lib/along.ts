import type { Plan } from './types.ts';

/** The middle of the longest piece of a way, and how far to turn its name so that it runs along it, always readable from left to right. */
export function along(points: Plan['ways'][number]['points']): { x: number; y: number; turn: number } {
  let best = { x: 0, y: 0, turn: 0 }, longest = -1;
  points.slice(1).forEach(([x2, y2], i) => { const [x1, y1] = points[i]!, long = Math.hypot(x2 - x1, y2 - y1); if (long > longest) { const turn = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI; longest = long; best = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, turn: turn > 90 ? turn - 180 : turn <= -90 ? turn + 180 : turn }; } });
  return best;
}
