import type { Line } from '../app/lib/types.ts';
import { dot } from './choose.ts';
import type { Vectors } from './choose.ts';

/**
 * The follow-ups in the order to ask them. The one least like anything the learner said comes first: a follow-up that is close
 * to a sentence of the answer has usually been answered already.
 */
export function followUpOrder(said: readonly string[], left: readonly Line[], vectors: Vectors): Line[] {
  const like = new Map(left.map(l => [l, Math.max(...said.map(s => dot(vectors(s), vectors(l.text))))]));
  return left.toSorted((a, b) => like.get(a)! - like.get(b)!);
}
