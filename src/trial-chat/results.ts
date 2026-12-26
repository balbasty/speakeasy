import { median } from '../results.ts';
import { is, isNumber, isObject, list, quietly } from '../untrusted.ts';
import { WHY } from './check.ts';
import { clean } from './clean.ts';
import type { By, Outcome } from './course.ts';
import { CHATS } from './models.ts';
import type { Chat } from './models.ts';

/** Starts with the app's own prefix, so that the app's “Delete everything” takes these too. */
export const PREFIX = 'speakeasy:trial-chat:';
const KEY = `${PREFIX}results`, MARKER = `${PREFIX}busy`, VOICE = `${PREFIX}voice`;

/** Who answers: a large model with its checks and its safety net, or prepared lines only. */
export const ARMS = [...CHATS, 'prepared'] as const;
export type Arm = (typeof ARMS)[number];
export const RATINGS = ['good', 'off', 'wrong'] as const;
export type Rating = (typeof RATINGS)[number];
const BY = ['model', 'prepared', 'unkind'] as const satisfies readonly By[]; // a turn that got help instead of a reply is never written down
export const REASONS = [...WHY, 'trick', 'slow', 'failed'] as const;

export interface Turn {
  arm: Arm; by: (typeof BY)[number]; /** The id of the situation or the question. */ where: string; spoken: boolean;
  why?: (typeof REASONS)[number]; problem?: string;
  /** All in milliseconds: writing down the words, then the first words of the model, its whole reply, and the checked reply that is shown. */ hearMs?: number; firstMs?: number; replyMs?: number; ms: number;
  tokens?: number; perSecond?: number;
  rating?: Rating;
  /** The words. They are only shared if the reader ticks a box. */ you: string; reply: string;
}
export interface Load { chat: Chat; ms: number; startMs: number; downloaded: number }
export interface Comparison { where: string; /** The order that was hidden. */ order: Arm[]; turns: Turn[] }
export const STEPS = ['download', 'load', 'open', 'reply', 'hear', 'idle'] as const;
export type Step = (typeof STEPS)[number];
/** What was going on, written down before it starts. `small`: the small models were in memory too. */
export interface Marker { chat: Chat | null; step: Step; small: boolean; hidden: boolean }
export interface Saved { turns: Turn[]; loads: Load[]; comparisons: Comparison[]; failures: { chat: Chat; step: Step; problem: string }[]; crashes: Marker[] }
export const EMPTY: Saved = { turns: [], loads: [], comparisons: [], failures: [], crashes: [] };

export function turnOf(o: Outcome, more: { arm: Arm; where: string; spoken: boolean; hearMs?: number }): Turn | null {
  if (o.by === 'help') return null;
  const { speed: s } = o;
  return {
    arm: more.arm, by: o.by, where: more.where, spoken: more.spoken, ...(o.why && { why: o.why }), ...(o.problem && { problem: o.problem.slice(0, 200) }), ...(more.hearMs !== undefined && { hearMs: more.hearMs }),
    ...(s && { firstMs: s.firstMs, replyMs: s.allMs, ...(s.tokens !== undefined && { tokens: s.tokens }), ...(s.perSecond !== undefined && { perSecond: s.perSecond }) }), ms: o.ms, you: o.you, reply: o.text,
  };
}

const isArm = is(ARMS), isChat = is(CHATS), isStep = is(STEPS), isRating = is(RATINGS), isBy = is(BY), isReason = is(REASONS);
const text = (x: unknown, most = 100): x is string => typeof x === 'string' && x.length <= most;
function readTurn(o: Record<string, unknown>): Turn | undefined {
  const { arm, by, where, spoken, why, problem, ms, rating, you, reply } = o;
  if (!isArm(arm) || !isBy(by) || !text(where) || typeof spoken !== 'boolean' || !isNumber(ms) || !text(you, 5000) || !text(reply, 5000)) return undefined;
  const numbers = Object.fromEntries((['hearMs', 'firstMs', 'replyMs', 'tokens', 'perSecond'] as const).flatMap(k => (isNumber(o[k]) ? [[k, o[k]]] : [])));
  return { arm, by, where, spoken, ms, you: clean(you, 5000), reply: clean(reply, 5000), ...numbers, ...(isReason(why) && { why }), ...(text(problem, 200) && { problem }), ...(isRating(rating) && { rating }) };
}
export const readMarker = (o: unknown): Marker | undefined => (isObject(o) && isStep(o.step) && (o.chat === null || isChat(o.chat)) ? { chat: o.chat, step: o.step, small: o.small === true, hidden: o.hidden === true } : undefined);
export function readSaved(json: string | null): Saved {
  let x: unknown;
  try { x = JSON.parse(json ?? 'null'); } catch { x = null; }
  const o = isObject(x) ? x : {};
  return {
    turns: list(o.turns, readTurn, 1000), crashes: list(o.crashes, readMarker, 50),
    loads: list(o.loads, l => (isChat(l.chat) && isNumber(l.ms) && isNumber(l.startMs) && isNumber(l.downloaded) ? { chat: l.chat, ms: l.ms, startMs: l.startMs, downloaded: l.downloaded } : undefined), 50),
    comparisons: list(o.comparisons, c => (text(c.where) && Array.isArray(c.order) ? { where: c.where, order: c.order.filter(isArm), turns: list(c.turns, readTurn, 100) } : undefined), 100),
    failures: list(o.failures, f => (isChat(f.chat) && isStep(f.step) && text(f.problem, 300) ? { chat: f.chat, step: f.step, problem: f.problem } : undefined), 50),
  };
}
export const loadSaved = () => readSaved(quietly(() => localStorage.getItem(KEY)) ?? null);
export const saveAll = (s: Saved) => quietly(() => localStorage.setItem(KEY, JSON.stringify(s)));
/** As on the other trial pages: if it is still there at the next start, the page died in between. */
export const setMarker = (m: Marker | null) => quietly(() => (m ? localStorage.setItem(MARKER, JSON.stringify(m)) : localStorage.removeItem(MARKER)));
export const getMarker = () => quietly(() => readMarker(JSON.parse(localStorage.getItem(MARKER) ?? 'null')));
export const getVoice = () => quietly(() => localStorage.getItem(VOICE)) ?? '';
export const setVoice = (name: string) => quietly(() => localStorage.setItem(VOICE, name));
export const clearResults = () => quietly(() => localStorage.removeItem(KEY));
/** Removes everything this page has stored, except the model files. */
export const clearStorage = () => quietly(() => { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); });

export interface Summary { arm: Arm; turns: number; /** Replies of the model that were not used. */ replaced: number; firstMs?: number; replyMs?: number; ms: number; perSecond?: number; good: number; off: number; wrong: number; load?: Load }
/** One line for each examiner that has results. Ratings are those of finished comparisons. */
export function summarise({ turns, loads, comparisons }: Saved): Summary[] {
  return ARMS.flatMap(arm => {
    const compared = comparisons.flatMap(c => c.turns).filter(t => t.arm === arm), all = [...turns.filter(t => t.arm === arm), ...compared], load = loads.findLast(l => l.chat === arm);
    if (!all.length && !load) return [];
    const usual = (k: 'firstMs' | 'replyMs' | 'perSecond') => { const xs = all.flatMap(t => t[k] ?? []); return xs.length ? { [k]: median(xs) } : {}; }, rated = (r: Rating) => compared.filter(t => t.rating === r).length;
    return [{ arm, turns: all.length, replaced: arm === 'prepared' ? 0 : all.filter(t => t.why).length, ...usual('firstMs'), ...usual('replyMs'), ...usual('perSecond'), ms: median(all.map(t => t.ms)), good: rated('good'), off: rated('off'), wrong: rated('wrong'), ...(load && { load }) }];
  });
}

export interface Device { userAgent: string; threads: number; deviceMemoryGB?: number; graphics?: Record<string, string | number | boolean> }
/** Exactly what is copied or downloaded: no sound, dates or names, and the words only when asked for. */
export function report(saved: Saved, device: Device, words: boolean): string {
  const round = (_: string, x: unknown) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x), count = (t: string) => t.split(/\s+/).filter(Boolean).length;
  const bare = ({ you, reply, ...t }: Turn) => ({ ...t, yourWords: count(you), replyWords: count(reply), ...(words && { you, reply }) });
  return JSON.stringify({
    page: 'speakeasy chat trial', device, summary: summarise(saved), loads: saved.loads, failures: saved.failures, crashes: saved.crashes,
    turns: saved.turns.map(bare), comparisons: saved.comparisons.map(c => ({ ...c, turns: c.turns.map(bare) })),
  }, round, 1);
}
