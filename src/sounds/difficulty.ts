/** Decides, from all of a learner's tries at one sound, whether to say anything about it. The sound model is often wrong, so one bad result means little.
 *  The numbers come from the measurements in docs/PRONUNCIATION.md. This is never a score, and nothing here should be shown as one. */

/** How the model behaves for one sound: ln(chance of this margin if the other sound was said ÷ chance if the right one was) = shift − slope × margin. */
export interface Ear { shift: number; slope: number }
export interface Try {
  word: string;
  /** Model score of the right word minus the score of the other one. */
  margin: number;
  /** False when the recording fits neither word: then it says nothing. */
  clear: boolean;
}
export type Advice =
  /** Show “This sound may need practice”. */
  | 'practise'
  /** Show “We are not sure. Try again, with other words”. */
  | 'unsure'
  /** Say nothing. */
  | 'quiet';

export const RULE = {
  /** One recording can be badly misheard, so none counts for more than this. */
  most: 2,
  /** Tries by one person share that person's voice, microphone and room, so together they prove less than separate people would. */
  trust: 0.8,
  /** How often the sound goes wrong, in steps, and what we believe before hearing anything: most sounds are mostly fine. */
  rates: [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95],
  before: [0.3, 0.2, 0.12, 0.08, 0.07, 0.06, 0.05, 0.05, 0.04, 0.03],
  /** A real difficulty: the sound goes wrong at least this often. */
  difficult: 0.4,
  practise: 0.85, unsure: 0.6, tries: 5, words: 3,
};

/** What one try says: above 0 towards “the other sound was said”. */
export const evidence = (ear: Ear, t: Try) => (t.clear ? Math.max(-RULE.most, Math.min(RULE.most, ear.shift - ear.slope * t.margin)) : 0);

/** The chance, from 0 to 1, that this sound is a real difficulty. */
export function difficulty(ear: Ear, tries: Try[]): number {
  const seen = new Map<string, number>();
  const logs = RULE.before.map(Math.log);
  for (const t of tries) {
    if (!t.clear) continue;
    const n = (seen.get(t.word) ?? 0) + 1;
    seen.set(t.word, n);
    const ratio = Math.exp(evidence(ear, t));
    // The same word again adds less each time: the model may simply mishear that word.
    RULE.rates.forEach((rate, i) => { logs[i]! += (RULE.trust / n) * Math.log(rate * ratio + 1 - rate); });
  }
  const top = Math.max(...logs), parts = logs.map(l => Math.exp(l - top));
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  return sum(parts.filter((_, i) => RULE.rates[i]! >= RULE.difficult)) / sum(parts);
}

export function advice(ear: Ear, tries: Try[]): Advice {
  const clear = tries.filter(t => t.clear);
  const chance = difficulty(ear, tries);
  const enough = clear.length >= RULE.tries && new Set(clear.map(t => t.word)).size >= RULE.words;
  return chance >= RULE.practise && enough ? 'practise' : chance >= RULE.unsure ? 'unsure' : 'quiet';
}
