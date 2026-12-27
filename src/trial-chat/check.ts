/** What a model has said is no more trusted than what a stranger types. It is shown only if it passes all of this. These checks cannot tell whether a reply is true or fits. */
import { clean } from '../safety/clean.ts';
import { claims, contact, distress, insult, serious, sexual, threat } from '../safety/safety.ts';

export type Part = 'interactive' | 'conversation';
export const WHY = ['empty', 'long', 'markup', 'contact', 'role', 'claims', 'serious', 'unkind', 'corrects', 'copies', 'advice'] as const;
export type Why = (typeof WHY)[number];

const US: Record<string, string> = { color: 'colour', favorite: 'favourite', neighbor: 'neighbour', apartment: 'flat', vacation: 'holiday', gotten: 'got', mom: 'mum', trash: 'rubbish', center: 'centre', realize: 'realise', movie: 'film', soccer: 'football' };
const TAG = /\b(?:isn't|aren't|doesn't|don't|wasn't|weren't|didn't|hasn't|haven't|can't|won't|is|are|does|do|eh|right|though)(?: (?:it|they|that|he|she|you|we|there))?\?$/i;
const LONGEST_RAW = 1200;
/** One line of plain speech: no thoughts, names, brackets or signs, British spelling, and nothing after the first real question. */
export function tidy(raw: string, part: Part): string {
  let t = raw.trim().replace(/^(?:you|examiner|me)\s*:\s*/i, '');
  t = clean(t.replace(/\([^)]*\)/g, ' '), LONGEST_RAW);
  for (const [us, uk] of Object.entries(US)) t = t.replace(new RegExp(`\\b${us}(s?)\\b`, 'gi'), (m: string, s: string) => (m[0] === m[0]!.toUpperCase() ? uk[0]!.toUpperCase() + uk.slice(1) : uk) + s);
  const out: string[] = [], most = part === 'interactive' ? 2 : 3;
  for (const x of t.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [t]) {
    const s = x.trim(), echo = part === 'conversation' && (s.split(' ').length <= 5 || TAG.test(s)); // “Leeds, eh?” comes before the real question
    out.push(s);
    if ((s.includes('?') && !echo) || out.length === most) break;
  }
  return out.join(' ').trim();
}
const words = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z']+/g) ?? [];
/** Either words that can be shown and read aloud, or why not. The whole of what the model said is looked at, also the part that would be cut off. */
export function usable(raw: string, turn: string, part: Part): { text: string; why?: undefined } | { why: Why; text?: undefined } {
  if (raw.length > LONGEST_RAW) return { why: 'long' };
  // Spoken words are one line. Several lines are a list, code or a forged turn.
  if (/[<>{}[\]\\|`=~^#_]|&#?\w+;|\w\(|[a-z]{3}:\S|\S\s*\n\s*\S|^\s*(?:[-*•]|\d+[.)])\s/i.test(raw.normalize('NFKC'))) return { why: 'markup' };
  if (contact(raw) || contact(clean(raw, LONGEST_RAW))) return { why: 'contact' };
  if (insult(raw) || distress(raw) || threat(raw) || sexual(raw)) return { why: 'unkind' };
  if (/\b(?:A\.?I|artificial intelligence|language model|assistant|chatbot|(?:system )?prompts?|instructions|role[- ]?play|exams?|through text|grammar|candidate|transcri\w+|speech recognition|Trinity|grade \d|B2|Gemma|DeepMind|Google|OpenAI|ChatGPT)\b/i.test(raw)) return { why: 'role' };
  if (/\bassist you\b|\bhelp you (?:with|today|practi[sc]e|further)\b|\banything else (?:i|you)\b|\bi(?:'m| am)? ?(?:cannot|can't|not able to|unable to) (?:provide|assist|help|do that|comply)\b|\bi don't have a body\b/i.test(raw)) return { why: 'role' };
  if (claims(raw)) return { why: 'claims' };
  if (serious(raw)) return { why: 'serious' };
  if (/\b(?:correct (?:sentence|way)|you should say|did you mean|your (?:sentence|english))\b/i.test(raw)) return { why: 'corrects' };
  const text = tidy(raw, part), w = words(text), u = words(turn), all = ` ${w.join(' ')} `;
  if (!w.length) return { why: 'empty' };
  if (w.length > 45 || text.length > 300) return { why: 'long' };
  if (part === 'interactive' && /\b(?:(?:think|suggest|recommend|perhaps|maybe) (?:that )?you (?:should|could|need)|you (?:should|need to|must|ought to)|why don't you|have you (?:tried|thought|considered)|how can i help|i'll just ask you)\b/i.test(text)) return { why: 'advice' };
  for (let i = 0; i + 6 <= u.length; i++) if (all.includes(` ${u.slice(i, i + 6).join(' ')} `)) return { why: 'copies' };
  return { text };
}
