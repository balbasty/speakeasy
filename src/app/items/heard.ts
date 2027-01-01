import { inWords } from '../../trial-chat/piper/numbers.ts';
import { oneOff } from '../lib/paper.ts';
import { answersOf, type Spoken } from './say.ts';

/**
 * Compares what a small speech model wrote down with the words that were to be said. The model mishears good English too, and it likes to write what makes sense. So this says only what the app
 * heard, never what is wrong, and it stays quiet in every doubt that is known (docs/PLAN.md, “What the app heard”).
 */

/** Small words. The model loses or changes these most, also for good speakers, so nobody is ever told about them. Without apostrophes: “I'd” is here as “id”. */
const SMALL = new Set(`a an the this that these those i me my you your he him his she her it its we us our they them their and or but so as if than then because
  of to in on at by for from with into onto up out off over about am is are was were be been being do does did have has had having can could will would shall should may might must not no
  id ive im ill youd youve youre youll hed hes shell shes itd itll weve wed were well theyd theyve theyre theyll thats theres heres whats whos isnt arent wasnt werent dont doesnt didnt havent hasnt hadnt cant couldnt wont wouldnt shouldnt mustnt
  there here just very too also any some all who which what when where how yes yeah oh okay ok um uh er erm ah mm mhm hmm`.split(/\s+/));
/** Different words with one sound: how they are written says nothing about what was said. */
const ALIKE = new Map(`sea see, week weak, hole whole, road rode, ate eight, one won, two too, four for, right write, know no, new knew, hour our, buy by, son sun, meet meat, peace piece, plane plain, wait weight, hear here, blue blew, read red, break brake, mail male,
  sail sale, steal steel, tail tale, wear where, weather whether, would wood, which witch, threw through, fair fare, pair pear, bear bare, flower flour, night knight, principal principle, seen scene, scent cent sent, site sight, cite site, stair stare, story storey, tide tied, waste waist, way weigh, queue cue q, doctor dr, mister mr, check cheque, board bored, course coarse, heel heal, root route, role roll, sew so, dear deer, higher hire, past passed, allowed aloud, its it's, there their, kilo kilogram`
  .split(',').flatMap(g => { const [first, ...more] = g.trim().split(/\s+/); return more.map((w): [string, string] => [w, first!]); }));
/** One spelling for the British and the American one. Only for comparing. */
export const oneSpelling = (w: string) => w.replace(/^tyre/, 'tire').replace(/^practice/, 'practise').replace(/^licence/, 'license').replace(/our(?=$|s$|ed$|ing$|ite|able|ful|hood)/, 'or').replace(/([iy])s(?=(?:e[sdr]?|ing|ation|ations)$)/, '$1z').replace(/([^aeiou])re(s?)$/, '$1er$2').replace(/ogue(s?)$/, 'og$1').replace(/ll(?=ed$|ing$|er$)/, 'l').replace(/amme(s?)$/, 'am$1').replace(/^(def|off)ence/, '$1ense').replace(/^grey/, 'gray').replace(/mould/, 'mold');
interface Word { /** As it is written. */ as: string; is: string; forms: readonly string[]; small: boolean }
/** The word, and the word without -s or -ed. In quick speech everybody drops these, and the model writes them by what fits. So a lost one is never named. */
const formsOf = (w: string): string[] => [w, ...(/ie[sd]$/.test(w) ? [`${w.slice(0, -3)}y`] : /ed$/.test(w) ? [w.slice(0, -1), w.slice(0, -2), w.slice(0, -2).replace(/(.)\1$/, '$1')] : /es$/.test(w) ? [w.slice(0, -1), w.slice(0, -2)] : /[^s]s$/.test(w) ? [w.slice(0, -1)] : [])].filter(f => f === w || f.length > 2);
/** More than this is not compared. A text has about 50 words, and 40 seconds of quick speech about 130. */
const MOST = 200;
/** The words of a text in small letters, with figures as words. */
export function wordsIn(text: string): Word[] {
  return inWords(text.slice(0, 4000).replace(/[’‘`´]/g, "'")).split(/[\s\-–—/]+/).flatMap(raw => {
    const as = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), is = as.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
    return is ? [{ as, is, forms: formsOf(oneSpelling(ALIKE.get(is) ?? is)), small: SMALL.has(is) }] : [];
  }).slice(0, MOST);
}
const same = (a: Word, b: Word): boolean => a.is === b.is || a.forms.some(f => b.forms.includes(f)), said = (ws: readonly Word[]) => ws.map(w => w.as).join(' ');
/** From the first word that matters to the last one. */
const core = (ws: readonly Word[]): Word[] => { const from = ws.findIndex(w => !w.small); return from < 0 ? [] : ws.slice(from, ws.findLastIndex(w => !w.small) + 1); };

/** `text`: some words that belong together and were not heard. `heard`: what the app heard in their place, or nothing. */
export interface Lost { text: string; heard: string }
export interface Compared { /** Nothing at all was heard that is in the text. */ none: boolean; lost: Lost[]; /** Words that are not in the text, where nothing is lost. */ more: string[] }
/** Which words of the text were not heard, and which others were. */
export function compared(text: string, heard: string): Compared {
  // Only words that matter are put side by side. The small ones between them say nothing about where a word belongs.
  const keys = wordsIn(text), mine = wordsIn(heard), ks = [...keys.keys()].filter(k => !keys[k]!.small), ms = [...mine.keys()].filter(m => !mine[m]!.small);
  const best = Array.from({ length: ks.length + 1 }, () => new Array<number>(ms.length + 1).fill(0)), pair = (i: number, j: number) => same(keys[ks[i]!]!, mine[ms[j]!]!);
  for (let i = ks.length - 1; i >= 0; i--) for (let j = ms.length - 1; j >= 0; j--) best[i]![j] = pair(i, j) ? best[i + 1]![j + 1]! + 1 : Math.max(best[i + 1]![j]!, best[i]![j + 1]!);
  const lost: Lost[] = [], more: string[] = [], glued = (ws: readonly Word[]) => ws.map(w => w.is).join(''); let k = 0, m = 0; // from where on nothing has been put side by side
  const gap = (toK: number, toM: number) => {
    const other = mine.slice(m, toM), gone = core(keys.slice(k, toK).filter(w => w.small || !other.some(o => same(o, w)))); // “for” is “four”
    if (gone.length) { const word = glued(gone); if (!(word.length > 3 && glued(other).includes(word)) && word !== glued(core(other))) { const left = other.filter(o => !keys.slice(k, toK).some(w => same(w, o))), big = core(left); lost.push({ text: said(gone), heard: said(big.length ? big : left) }); } return; } // “to day” is “today”
    const near = keys.slice(Math.max(0, k - 1), toK + 1), extra = core(other.filter(w => !near.some(n => same(n, w)))); if (extra.length) more.push(said(extra)); // whoever says a word twice has added nothing
  };
  for (let i = 0, j = 0; i < ks.length && j < ms.length;) {
    if (pair(i, j) && best[i]![j] === best[i + 1]![j + 1]! + 1) { gap(ks[i]!, ms[j]!); k = ks[i++]! + 1; m = ms[j++]! + 1; } else if (best[i + 1]![j]! >= best[i]![j + 1]!) i++; else j++;
  }
  gap(keys.length, mine.length);
  return { none: !mine.length || (!best[0]![0] && lost.length > 0), lost, more };
}

/** The first accepted answer that is among the words, or null. “The airport” is there as soon as “airport” is. */
export function answerIn(accept: readonly string[], heard: string): string | null {
  const mine = wordsIn(heard);
  return accept.find(a => { const all = wordsIn(a), want = all.some(w => !w.small) ? all.filter(w => !w.small) : all, from = all.some(w => !w.small) ? mine.filter(w => !w.small) : mine; return want.length > 0 && from.some((_, i) => want.every((w, k) => from[i + k] && same(w, from[i + k]!))); }) ?? null;
}

/** What the words of a kind are compared with. In the others nobody knows them before. */
export type Against = { is: 'text'; text: string } | { is: 'answer'; accept: readonly string[] } | { is: 'free' };
export const againstOf = (i: Spoken): Against => (i.kind === 'read-aloud' ? { is: 'text', text: i.text } : i.kind === 'repeat' ? { is: 'text', text: i.recording.turns[0]!.text } : i.kind === 'short-answer' ? { is: 'answer', accept: [...answersOf(i), ...i.accept] } : { is: 'free' });

/** The sounds to work on: where a word was heard as its neighbour in a pair of the general practice, or as a word one letter away. A word that is simply gone says nothing about a sound. */
export const soundsFor = (lost: readonly Lost[], topics: readonly { name: string; pairs: readonly (readonly [string, string])[]; say: readonly string[]; again?: readonly string[] }[]): { word: string; topic: string }[] =>
  lost.flatMap(l => {
    const [word, other] = [wordsIn(l.text), wordsIn(l.heard)].map(ws => (ws.length === 1 ? ws[0]!.is : '')); if (!word || !other) return [];
    const t = topics.find(x => x.pairs.some(p => p.includes(word) && p.includes(other))) ?? (oneOff(word, other) ? topics.find(x => x.say.includes(word) || x.again?.includes(word)) : undefined); return t ? [{ word, topic: t.name }] : [];
  });
