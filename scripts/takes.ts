/** Whether a sound says what is written, and what to try when it does not. For make-voice.mjs. */
import { heardWords } from './check-heard.ts';
import type { Own } from './audio-lines.ts';

/** Other ways to write the same words, as speech models do. */
const SAME: Record<string, string> = Object.fromEntries('practice practise|learned learnt|traveling travelling|traveled travelled|favorite favourite|favorites favourites|ok okay|neighbor neighbour|neighbors neighbours|neighborhood neighbourhood|theater theatre|program programme|programs programmes|color colour|colors colours|organized organised|organizing organising|center centre|gray grey|goodby goodbye|practicing practising|apologize apologise|recognize recognise|realized realised|realize realise|behavior behaviour|license licence|mom mum'.split('|').map(x => x.split(' ') as [string, string]));
const SHORT: [RegExp, string][] = [[/\b(i|you|we|they) have\b/g, "$1've"], [/\bi am\b/g, "i'm"], [/\b(they|we|you) are\b/g, "$1're"], [/\b(it|there|that|he|she|what|who|where) is\b/g, "$1's"], [/\b(i|you|we|they|he|she|it) will\b/g, "$1'll"], [/\b(do|does|did|is|are|was|were|have|has|had|would|could|should) not\b/g, "$1n't"], [/\bgood bye\b/g, 'goodbye'], [/\bany more\b/g, 'anymore'], [/\bto day\b/g, 'today']];
/** “the 80s” and “the 1960s”, as they are said. */
const TENS = 'twenties thirties forties fifties sixties seventies eighties nineties'.split(' '), decades = (x: string) => x.replace(/\b(\d\d)?([2-9])0'?s\b/g, (_, c: string | undefined, n: string) => `${c ? `${c} ` : ''}${TENS[Number(n) - 2]}`);
/** “£35”, as it is said. With pence it stays as it is, because there is more than one way to say that. */
const money = (x: string) => x.replace(/£(\d+)\b(?!\.\d)/g, (_, n: string) => `${n} pound${n === '1' ? '' : 's'}`);
/** Only what can be heard: no marks, one spelling, short forms, and numbers in words. */
export const asHeard = (x: string): string => heardWords(SHORT.reduce((s, [from, to]) => s.replace(from, to), decades(money(x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')).replace(/’/g, "'").replace(/(?<=[a-z])-(?=[a-z])/g, ' ')))).trim().split(' ').map(w => SAME[w] ?? w).join(' ');
/** How far what was heard is from the text: 0 for the same words, and up to 1. */
export function far(heard: string, text: string): number {
  const a = asHeard(heard).split(' '), b = asHeard(text).split(' '); let row = b.map((_, i) => i + 1);
  a.forEach((w, i) => { let left = i + 1, corner = i; row = row.map((up, j) => { const n = Math.min(up + 1, left + 1, corner + (w === b[j] ? 0 : 1)); corner = up; return left = n; }); });
  return row.at(-1)! / Math.max(a.length, b.length);
}

export interface Heard { heard: string; secs: number; /** How loud its loudest moment is, from 0 to 1. */ top: number }
/** A text that a model cannot take in one go, which is hardly ever heard without any mistake. */
export const LONG = 26; // seconds
/** Why a sound cannot be right, whatever is heard. `usual`: how long the usual voice takes. In the 2500 sounds that were made by hand, the others took 0.63 to 1.68 times as long. */
export const strange = ({ secs, top }: Pick<Heard, 'secs' | 'top'>, usual: number): string | null => (top < 0.05 ? 'it is silent' : secs < 0.5 * usual ? `it is too short: ${secs.toFixed(1)} s, and ${usual.toFixed(1)} s in the usual voice` : secs > 2 * usual ? `it is too long: ${secs.toFixed(1)} s, and ${usual.toFixed(1)} s in the usual voice` : null);
/** Whether it may stay. */
export const fine = (away: number, secs: number): boolean => away <= (secs > LONG ? 0.03 : 0);

/** How a line is said: nothing for the speed of the person, the words of the text and the first take. */
export interface Way { speed?: number | undefined; spoken?: string | undefined; take?: number | undefined }
/** What to try, one after the other. Piper says a line differently each time, and Kokoro only at another speed. The last mark makes some voices add a sound, so it goes in the end. */
const PIPER: [speed: number | null, cut?: true][] = [[null], [null], [0.9], [0.78], [null], [0.87], [null, true], [0.9, true]], KOKORO: typeof PIPER = [[0.8], [0.95], [0.85], [null, true], [0.85, true]];
/** For a sound that is silent, or far too short or long: that is chance with Piper, so there are more takes, and other speeds for Kokoro. */
const MORE: Record<'piper' | 'kokoro', typeof PIPER> = { piper: [[null], [null], [0.9], [null], [null], [0.85], [null], [null]], kokoro: [[0.9], [0.75], [1]] };
/** `odd`: with those for such a sound at the end. The takes go on from the one before, so that a later release does not try the same ones again. */
export const ways = (piper: boolean, { spoken, take = 0 }: Way, text: string, odd = false): Way[] => [...(piper ? PIPER : KOKORO), ...(odd ? MORE[piper ? 'piper' : 'kokoro'] : [])].map(([speed, cut], n) => ({ speed: speed ?? undefined, spoken: cut ? (spoken ?? text).replace(/[.?!…]$/, '') : spoken, take: piper ? take + n + 1 : undefined }));
export const wayOf = (own: Own, id: string): Way => ({ speed: own.speeds?.[id], spoken: own.spoken?.[id], take: own.takes?.[id] });
/** Notes how a line is said, in order, and leaves out what is empty. */
export function setWay(own: Own, id: string, way: Way) {
  const lists = { spoken: way.spoken, speeds: way.speed, takes: way.take };
  for (const [k, v] of Object.entries(lists) as ['spoken', string | undefined][]) {
    const list = { ...own[k] }; delete list[id]; if (v !== undefined) list[id] = v;
    if (Object.keys(list).length) own[k] = Object.fromEntries(Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1))); else delete own[k];
  }
}
/** The fields in the order in which people look for them. */
export const inOrder = ({ bitrate, spoken, speeds, takes, without, lines, pack }: Own): Own => ({ bitrate, ...(spoken && { spoken }), ...(speeds && { speeds }), ...(takes && { takes }), ...(without && { without }), lines, ...(pack && { pack }) });
