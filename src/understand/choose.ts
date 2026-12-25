import { freshLine, reply, type Chance } from '../app/lib/talk.ts';
import type { Line, Task } from '../app/lib/types.ts';
import { isQuestion, sentences } from './text.ts';

/** Things learners may say in one task, from content/understand/<exam>.json. */
export interface Examples { /** By the id of the reply's line. */ replies: Record<string, string[]>; /** Questions with no prepared reply. */ question: string[]; /** Suggestions and comments. */ comment: string[] }
/** The meaning of a text as a list of numbers of length 1, from the sentence model. */
export type Vector = ArrayLike<number>;
export type Vectors = (text: string) => Vector;
export const dot = (a: Vector, b: Vector) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!; return s; };

export type Understood =
  | { kind: 'reply'; about: string } // sure enough to answer without a tap
  | { kind: 'general'; to: 'question' | 'comment' } // sure that no prepared reply suits it
  | { kind: 'unsure'; guesses: string[] } // show these labels to tap, best first, and always “something else”
  | { kind: 'again' } // the learner wants to hear the situation again
  | { kind: 'nothing' }; // no words were heard

/** How well a prepared reply suits, from 0 to 1. `about` is null for a general reply, to a question or to a comment. */
export interface Share { about: string | null; share: number; to: 'question' | 'comment' }

/** Below this share the app asks instead of answering. Chosen on the development turns, never on the held-out ones. */
export const SURE = 0.4;
/** A general reply needs more: a question that was heard badly often looks like a comment. */
export const SURE_GENERAL = 0.5;
const KEEP = 1; // how much the examples are smoothed: more is safer with odd examples, less follows them closely
const SPREAD = 0.2; // turns scores into shares

const unit = (a: number[]) => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

/** Solves (K)w = y for each y, where K is symmetric and positive (Cholesky). */
function solve(K: number[][], ys: number[][]): number[][] {
  const n = K.length, L = K.map(() => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = K[i]![j]!;
    for (let k = 0; k < j; k++) s -= L[i]![k]! * L[j]![k]!;
    L[i]![j] = i === j ? Math.sqrt(s) : s / L[j]![j]!;
  }
  return ys.map(y => {
    const w = [...y];
    for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) w[i]! -= L[i]![k]! * w[k]!; w[i]! /= L[i]![i]!; }
    for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) w[i]! -= L[k]![i]! * w[k]!; w[i]! /= L[i]![i]!; }
    return w;
  });
}

/** What the sentence model reads. Without punctuation, because the speech model loses much of it in a noisy recording. */
export const plain = (text: string) => text.toLowerCase().replace(/[.?!,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
/** The parts of a turn that are compared with the examples, and how much each counts. Next to a question, a statement counts less. */
export function parts(turn: string): { text: string; weight: number }[] {
  const s = sentences(turn), asks = s.map(isQuestion), any = asks.includes(true);
  return s.length === 1 ? [{ text: plain(s[0]!), weight: 1 }] : [{ text: plain(s.join(' ')), weight: 0.95 }, ...s.map((x, i) => ({ text: plain(x), weight: any && !asks[i] ? 0.8 : 1 }))];
}
export const textsOf = (e: Examples): string[] => [...Object.values(e.replies).flat(), ...e.question, ...e.comment].map(plain);

/** Learns one task from its examples (ridge regression on the vectors, which takes a few milliseconds). */
export class Chooser {
  private readonly task: Task;
  private readonly kinds: string[];
  private readonly mean: number[];
  private readonly points: number[][];
  private readonly weights: number[][];
  constructor(task: Task, examples: Examples, vectors: Vectors) {
    this.task = task;
    const groups = [...task.replies.map(r => [r.about, examples.replies[r.line.id] ?? []] as const), ['?', examples.question] as const, ['.', examples.comment] as const];
    this.kinds = groups.map(([k]) => k);
    const all = groups.flatMap(([k, xs]) => xs.map(x => [k, vectors(plain(x))] as const));
    this.mean = Array.from(all[0]![1], (_, i) => all.reduce((s, [, v]) => s + v[i]!, 0) / all.length);
    this.points = all.map(([, v]) => this.centred(v));
    this.weights = solve(this.points.map((a, i) => this.points.map((b, j) => dot(a, b) + 1 + (i === j ? KEEP : 0))), this.kinds.map(k => all.map(([own]) => +(own === k))));
  }
  private centred(v: Vector) { return unit(this.mean.map((m, i) => v[i]! - m)); }

  /** How well each prepared reply suits the turn, best first. The shares add up to 1. The two general kinds count as one, `null`. */
  shares(turn: string, vectors: Vectors): Share[] {
    const best = this.kinds.map(() => -Infinity);
    for (const { text, weight } of parts(turn)) {
      const v = this.centred(vectors(text)), near = this.points.map(p => dot(p, v) + 1);
      this.weights.forEach((w, k) => { best[k] = Math.max(best[k]!, weight * dot(w, near)); });
    }
    const top = Math.max(...best), e = best.map(b => Math.exp((b - top) / SPREAD)), sum = e.reduce((a, b) => a + b, 0), n = this.task.replies.length;
    const to = e[n]! >= e[n + 1]! ? 'question' as const : 'comment' as const;
    return [...this.task.replies.map((r, i) => ({ about: r.about as string | null, share: e[i]! / sum, to })), { about: null, share: (e[n]! + e[n + 1]!) / sum, to }].sort((a, b) => b.share - a.share);
  }

  /** `vectors` must know the parts of the turn. `said` holds the ids of the lines the examiner has said: those are never offered again. */
  understand(turn: string, vectors: Vectors, said: readonly string[] = []): Understood {
    if (!sentences(turn).length) return { kind: 'nothing' };
    const all = this.shares(turn, vectors), first = all[0]!;
    if (first.share >= (first.about === null ? SURE_GENERAL : SURE)) return first.about === null ? { kind: 'general', to: first.to } : { kind: 'reply', about: first.about };
    const old = new Set(this.task.replies.filter(r => said.includes(r.line.id)).map(r => r.about));
    return { kind: 'unsure', guesses: all.flatMap(x => (x.about !== null && !old.has(x.about) ? [x.about] : [])).slice(0, 3) };
  }
}

/** The line to play, or null when the learner has to choose first. The first of the task's general replies suits a question, the others a comment. */
export function lineFor(task: Task, u: Understood, said: readonly string[], random: Chance = Math.random): Line | null {
  if (u.kind === 'again') return task.prompt;
  if (u.kind === 'reply') return reply(task, u.about, said, random);
  if (u.kind !== 'general') return null;
  const suits = (u.to === 'question' ? task.other.slice(0, 1) : task.other.slice(1)).filter(l => !said.includes(l.id));
  return freshLine(suits.length ? suits : task.other, said, random);
}
