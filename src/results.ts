import { PREFIX } from './config.ts';
import { MODELS } from './models.ts';
import type { Engine, ModelId } from './models.ts';
import { GROUPS, PAIRS } from './pairs.ts';
import type { Group, Target } from './pairs.ts';

export type Outcome = 'right' | 'other' | 'neither';
export interface ModelResult { model: ModelId; engine: Engine; outcome: Outcome; text: string; ms: number; margin?: number; fit?: number }
export interface Attempt { pair: string; index: 0 | 1; sure: boolean; results: ModelResult[] }
export interface Load { model: ModelId; engine: Engine; loadMs: number; startMs: number; downloaded: boolean }
export interface Marker { model: ModelId; engine: Engine; step: 'loading' | 'running' | 'idle'; hidden: boolean; /** Models in memory at the time, this one included. Older records do not say. */ loaded?: number }
export interface Saved { attempts: Attempt[]; loads: Load[]; crashes: Marker[] }

// Other pages on this address can write to the same storage, so nothing read from it is trusted.
export const is = <T,>(options: readonly T[]) => (x: unknown): x is T => options.includes(x as T);
const isModel = is(MODELS.map(m => m.id)), isEngine = is<Engine>(['wasm', 'webgpu']), isStep = is<Marker['step']>(['loading', 'running', 'idle']), isOutcome = is<Outcome>(['right', 'other', 'neither']);
export const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
export const list = <T,>(x: unknown, read: (o: Record<string, unknown>) => T | undefined, most = 5000): T[] =>
  (Array.isArray(x) ? x.slice(-most) : []).flatMap(o => { const v = isObject(o) ? read(o) : undefined; return v === undefined ? [] : [v]; });

const readResult = (o: Record<string, unknown>): ModelResult | undefined =>
  isModel(o.model) && isEngine(o.engine) && isOutcome(o.outcome) && typeof o.text === 'string' && isNumber(o.ms)
    ? { model: o.model, engine: o.engine, outcome: o.outcome, text: o.text.slice(0, 60), ms: o.ms, ...(isNumber(o.margin) && { margin: o.margin }), ...(isNumber(o.fit) && { fit: o.fit }) } : undefined;
export const readMarker = (o: unknown): Marker | undefined =>
  isObject(o) && isModel(o.model) && isEngine(o.engine) && isStep(o.step) ? { model: o.model, engine: o.engine, step: o.step, hidden: o.hidden === true, ...(isNumber(o.loaded) && { loaded: o.loaded }) } : undefined;

export function readSaved(json: string | null): Saved {
  let x: unknown;
  try { x = JSON.parse(json ?? 'null'); } catch { x = null; }
  const o = isObject(x) ? x : {};
  return {
    attempts: list(o.attempts, a => {
      if (!PAIRS.some(p => p.id === a.pair) || (a.index !== 0 && a.index !== 1) || typeof a.sure !== 'boolean') return undefined;
      return { pair: a.pair as string, index: a.index, sure: a.sure, results: list(a.results, readResult, 10) };
    }),
    loads: list(o.loads, l => (isModel(l.model) && isEngine(l.engine) && isNumber(l.loadMs) && isNumber(l.startMs) ? { model: l.model, engine: l.engine, loadMs: l.loadMs, startMs: l.startMs, downloaded: l.downloaded === true } : undefined), 50),
    crashes: list(o.crashes, readMarker, 50),
  };
}

const KEY = `${PREFIX}results`, MARKER = `${PREFIX}busy`, SEVERAL = `${PREFIX}several`;
export const quietly = <T,>(f: () => T): T | undefined => { try { return f(); } catch { return undefined; } }; // storage may be blocked or full

export const loadSaved = () => readSaved(quietly(() => localStorage.getItem(KEY)) ?? null);
export const save = (s: Saved) => quietly(() => localStorage.setItem(KEY, JSON.stringify(s)));

/** The marker is written before a model starts to load and stays as long as one is in memory. If it is still there at the next start, the page died in between. */
export const setMarker = (m: Marker | null) => quietly(() => (m ? localStorage.setItem(MARKER, JSON.stringify(m)) : localStorage.removeItem(MARKER)));
export const getMarker = () => quietly(() => readMarker(JSON.parse(localStorage.getItem(MARKER) ?? 'null')));

/** Whether to keep several models loaded: the reader's choice, or undefined if there is none. */
export const getSeveral = () => quietly(() => ({ yes: true, no: false } as Record<string, boolean>)[localStorage.getItem(SEVERAL) ?? '']);
export const setSeveral = (on: boolean) => quietly(() => localStorage.setItem(SEVERAL, on ? 'yes' : 'no'));

export const clearResults = () => quietly(() => localStorage.removeItem(KEY));
/** Removes everything this page has stored, except the model files. */
export function clearStorage() {
  quietly(() => { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); });
}

export interface Counts { right: number; other: number; neither: number }
export interface Summary extends Counts { model: ModelId; engine: Engine; medianMs: number; load?: Load; groups: Partial<Record<Group, Counts>> }

export function median(xs: number[]): number {
  const s = xs.toSorted((a, b) => a - b), m = s.length >> 1;
  return !s.length ? 0 : s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** One line for each model and engine that has results or was loaded. */
export function summarise({ attempts, loads }: Saved, sureOnly: boolean): Summary[] {
  const none = (): Counts => ({ right: 0, other: 0, neither: 0 });
  return MODELS.flatMap(({ id }) => (['wasm', 'webgpu'] as const).flatMap(engine => {
    const load = loads.findLast(l => l.model === id && l.engine === engine);
    const used = attempts.filter(a => a.sure || !sureOnly).flatMap(a => a.results.filter(r => r.model === id && r.engine === engine).map(r => ({ ...r, group: PAIRS.find(p => p.id === a.pair)!.group })));
    if (!used.length && !load) return [];
    const total = none(), groups: Summary['groups'] = {};
    for (const r of used) { total[r.outcome]++; (groups[r.group] ??= none())[r.outcome]++; }
    return [{ model: id, engine, ...total, medianMs: median(used.map(r => r.ms)), ...(load && { load }), groups }];
  }));
}

/** Words that were tried least come first, in random order. */
export function nextTarget(targets: Target[], attempts: Attempt[], last?: Target, random = Math.random): Target {
  const count = (t: Target) => attempts.filter(a => a.pair === t.pair.id && a.index === t.index).length;
  const others = targets.filter(t => t !== last);
  const least = Math.min(...others.map(count));
  const choice = others.filter(t => count(t) === least);
  return choice[Math.floor(random() * choice.length)]!;
}

export interface Device { userAgent: string; webgpu: boolean; threads: number; deviceMemoryGB?: number }

/** Exactly what is copied or downloaded: no sound, dates or names. */
export function report(saved: Saved, device: Device): string {
  const round = (_: string, x: unknown) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x);
  return JSON.stringify({
    page: 'speakeasy speech model trial', device,
    saidRight: summarise(saved, true), all: summarise(saved, false), soundGroups: GROUPS, crashes: saved.crashes,
    attempts: saved.attempts.map(a => ({ pair: a.pair, word: PAIRS.find(p => p.id === a.pair)!.words[a.index].text, said: a.sure ? 'right' : 'not sure', results: a.results })),
  }, round, 1);
}
