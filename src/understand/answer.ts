import type { Line } from '../app/lib/types.ts';
import { dot } from './choose.ts';
import type { Vectors } from './choose.ts';
import { isQuestion } from './text.ts';

/**
 * The follow-ups in the order to ask them. The one least like anything the learner said comes first: a follow-up that is close
 * to a sentence of the answer has usually been answered already. The learner's own questions answer nothing, so they do not count.
 */
export function followUpOrder(said: readonly string[], left: readonly Line[], vectors: Vectors): Line[] {
  const told = said.filter(s => !isQuestion(s)), like = new Map(left.map(l => [l, Math.max(-1, ...told.map(s => dot(vectors(s), vectors(l.text))))]));
  return left.toSorted((a, b) => like.get(a)! - like.get(b)!);
}
