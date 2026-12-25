/** What was going on when a model failed. `page`: this page's own files are gone. `engine`: one of the engine's helper threads failed. */
export const STAGES = ['page', 'download', 'engine', 'model', 'first', 'run'] as const;
export type Stage = (typeof STAGES)[number];

const LONGEST = 300;
/** Text that can be shown and shared: one line, not long, no markup, and of every address only the name of the file. */
export const clean = (text: string) => text
  .replace(/\b(?:blob:)?(?:https?|file):\/\/(?:[^\s"'()<>]*[^\s"'()<>,.;:])?/gi, a => a.replace(/[?#].*$/, '').split('/').at(-1)!.replace(/^[\da-f-]{36}$/i, 'worker') || 'page')
  .replace(/[<>\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, LONGEST);

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
/** Anything that can be thrown, in words. An event says “[object ErrorEvent]” by itself, which helps nobody. */
export function describe(e: unknown, depth = 0): string {
  const say = (): string => {
    if (typeof e === 'number') return `the engine stopped with code ${e}`;
    if (!isObject(e)) return e === undefined || e === null || e === '' ? 'no reason was given' : String(e);
    if ('reason' in e && depth < 3) return describe(e.reason, depth + 1); // a promise that nobody listened to
    const { name, message, filename, lineno, error } = e, inner = isObject(error) && depth < 3 ? describe(error, depth + 1) : '';
    const text = typeof message === 'string' && message && !/^(Uncaught )?\[object \w+\]$/.test(message) ? message : inner;
    const where = typeof filename === 'string' && filename ? ` (${filename}${typeof lineno === 'number' && lineno ? `, line ${lineno}` : ''})` : '';
    if (!text) return `${typeof name === 'string' && name ? name : e.type === 'error' ? 'an error without a message' : 'something without a message'}${where}`;
    return `${typeof name === 'string' && name && name !== 'Error' && !text.startsWith(name) ? `${name}: ` : ''}${text}${where}`;
  };
  try { return clean(say()) || 'no reason was given'; } catch { return 'no reason was given'; }
}

export const UPDATED = 'This page has been updated. Reload it.';
/** A model could not start or work. `final`: starting the engine in another way would not help. */
export class ModelFailed extends Error {
  readonly stage: Stage; readonly model: string | undefined; readonly threads: number;
  constructor(message: string, stage: Stage, threads: number, model?: string) { super(message); this.stage = stage; this.threads = threads; this.model = model; }
  get final() { return this.stage === 'page' || this.stage === 'download'; }
}

const NAMES: Record<string, string> = { hear: 'speech model', match: 'matching model' };
const DURING: Record<Stage, (model: string) => string> = { page: () => 'Opening the files of this page', download: m => `Getting the ${m}`, engine: m => `Starting the engine for the ${m}`, model: m => `Starting the ${m}`, first: m => `Trying the ${m}`, run: m => `Using the ${m}` };
/** For the reader: at which step it failed, and why. */
export const explain = (e: unknown) => (e instanceof ModelFailed && e.message !== UPDATED ? `${DURING[e.stage](NAMES[e.model ?? ''] ?? 'model')}: ${e.message}` : describe(e));
