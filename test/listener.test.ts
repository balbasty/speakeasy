import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECK_CSP, headersFile, headersFor } from '../scripts/headers.ts';
import type { Exam } from '../src/app/lib/types.ts';
import { afterTurn } from '../src/app/examiner/decide.ts';
import { alone, Busy, REST } from '../src/check/alone.ts';
import { MOST_LETTERS, MOST_SAMPLES, MOST_TEXTS, NUMBERS } from '../src/examiner/limits.ts';
import { readMessage } from '../src/examiner/protocol.ts';
import { Checker } from '../src/check/start.ts';
import { closedModels } from '../src/examiner/start.ts';
import { Listening } from '../src/examiner/turns.ts';
import type { ExampleFile } from '../src/understand/engine.ts';
import { ATTACKS } from './attacks.ts';

const json = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const exam: Required<Exam> = json('content/gese-7.json'), examples: ExampleFile = json('content/understand/gese-7.json'), dog = exam.interactive.tasks.find(t => t.id === 'dog')!, question = exam.conversation.areas[0]!.questions[0]!;
const ids = [dog.prompt, ...dog.replies.map(r => r.line), ...dog.other].map(l => l.id), left = question.followUps.map(l => l.id);

/** Counts words, each in its own place: enough to tell sentences apart. */
const vector = (text: string) => { const v = new Float32Array(NUMBERS); for (const w of text.toLowerCase().match(/[a-z']+/g) ?? ['']) { let h = 7; for (const c of w) h = (h * 31 + c.charCodeAt(0)) % NUMBERS; v[h]! += 1; } const l = Math.hypot(...v); return v.map(x => x / l); };
const row = (texts: string[]) => { const v = new Float32Array(texts.length * NUMBERS); texts.forEach((t, i) => v.set(vector(t), i * NUMBERS)); return v; };
type Asked = { type: string; texts?: string[]; audio?: Int16Array };
type Say = (x: unknown) => void;
const TESTED = { type: 'tested', network: true, text: true, left: [] as string[] }, READY = { type: 'ready', heapMB: 100 };
let heard: string, act: (m: Asked, say: Say) => void, made: { ended: boolean }[], got: Asked[], most: number, files: number, events: Map<string, () => void>, held: boolean, page: { hidden: boolean };
const good = (m: Asked, say: Say) => say(m.type === 'load' ? READY : m.type === 'hear' ? { type: 'heard', text: heard, heapMB: 100 } : { type: 'vectors', vectors: row(m.texts!) });

beforeEach(() => {
  vi.useFakeTimers(); heard = 'How old is the dog?'; act = good; made = []; got = []; most = 0; files = 0; held = false; events = new Map();
  const on = (k: string, f: () => void) => { events.set(k, f); }, off = (k: string) => { events.delete(k); };
  page = { hidden: false }; vi.stubGlobal('document', Object.assign(page, { baseURI: 'http://localhost/', addEventListener: on, removeEventListener: off })); vi.stubGlobal('addEventListener', on); vi.stubGlobal('removeEventListener', off); vi.stubGlobal('__CHECK_POLICY__', 'p');
  vi.stubGlobal('navigator', { locks: { request: async (_: string, _o: unknown, work: (l: object | null) => Promise<unknown>) => { if (held) return work(null); held = true; try { return await work({}); } finally { held = false; } } } });
  vi.spyOn(WebAssembly, 'instantiate').mockRejectedValue(new Error('refused') as never);
  vi.stubGlobal('Worker', class { ended = false; onmessage: ((e: { data: unknown }) => void) | null = null; say: Say = data => { setTimeout(() => { if (!this.ended) this.onmessage?.({ data }); }, 1); }; constructor() { made.push(this); most = Math.max(most, live()); this.say(TESTED); } postMessage(m: Asked) { got.push(m); act(m, this.say); } terminate() { this.ended = true; } });
});
afterEach(async () => { await vi.advanceTimersByTimeAsync(2 * REST); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const live = () => made.filter(w => !w.ended).length;
async function settled<T>(p: Promise<T>): Promise<T> { let over = false; const q = p.finally(() => { over = true; }); q.catch(() => {}); while (!over) await vi.advanceTimersByTimeAsync(50); return q; }
const models = () => closedModels(async () => { files++; return { wasm: new Uint8Array(1), parts: {} }; });
const start = async (patience = 3000) => { const e = new Listening(models(), examples, { patience, random: () => 0 }); e.begin(dog); await vi.advanceTimersByTimeAsync(500); return e; };
const second = [new Int16Array(16000)];
/** The answer with the fields of every kind, for tests that look at one of them. */
type Any = { kind: string; fixed?: string; heard?: string; without?: string; say?: string | null; back?: boolean; next?: string[] };
const turn = async (e: Listening, said = [dog.prompt.id], task = dog): Promise<Any> => settled(e.turn(task, second, said));

describe('the policy of the examiner’s worker', () => {
  const file = headersFile(['https://models.example']), csp = (p: string) => headersFor(file, p)['content-security-policy'];
  it('is that of the check, and the page has no WebAssembly', () => { expect(csp('/examiner/listener-x.js')).toBe(`${CHECK_CSP}; frame-ancestors 'none'`); expect(csp('/examiner/listener-x.js')).toBe(csp('/check/checker-x.js')); expect(csp('/')).not.toContain('wasm'); expect(csp('/examiner')).toBe(csp('/x')); });
});

describe('after a crash, with only the model that writes down the words', () => {
  it('our rules answer, and nothing is compared', async () => {
    const e = new Listening(models(), examples, { careful: true, patience: 3000 }); e.begin(dog); await vi.advanceTimersByTimeAsync(500);
    expect((got[0] as unknown as { roles: string[] }).roles).toEqual(['hear']); expect(await turn(e)).toMatchObject({ say: null, heard, without: 'off' }); expect(afterTurn(dog, { heard, say: null, kind: 'unsure', without: 'off' }, { again: 0, fill: exam.fill ?? null, here: () => true, said: [] })).toEqual({ is: 'tap' }); heard = 'Could you repeat that, please?'; expect(await turn(e)).toMatchObject({ kind: 'again', say: dog.prompt.id });
    heard = 'I liked history. What about you?'; expect(await settled(e.answer(question, second, question.followUps))).toMatchObject({ kind: 'answer', back: true, again: false, next: left }); heard = 'I want to kill myself.'; expect(await turn(e)).toEqual({ kind: 'fixed', fixed: 'distress' });
    expect(got.some(m => m.type === 'compare')).toBe(false); expect(most).toBe(1); e.end();
  });
});
describe('the mark of a model in memory', () => {
  const marked = (log: string[]) => { let on = false; return closedModels(async () => { log.push('files'); return { wasm: new Uint8Array(1), parts: {} }; }, { set() { on = true; log.push(`set ${made.length}`); }, clear() { if (on) log.push('clear'); on = false; } }); };
  it('is set under the lock before the worker starts, and goes at once on every way out', async () => {
    for (const out of ['end', 'rest', 'hidden', 'pagehide', 'lost', 'stopped while it starts'] as const) {
      const log: string[] = [], n = made.length, e = new Listening(marked(log), examples, { patience: 3000 }); e.begin(dog); if (out !== 'stopped while it starts') await vi.advanceTimersByTimeAsync(500);
      else await vi.advanceTimersByTimeAsync(0);
      expect(log[0], out).toBe(`set ${n}`); expect(log).not.toContain('clear');
      if (out === 'rest') e.rest(); else if (out === 'hidden') { page.hidden = true; events.get('visibilitychange')!(); page.hidden = false; } else if (out === 'pagehide') events.get('pagehide')!(); else if (out === 'lost') { act = (_, s) => s({ type: 'error', message: 'lost' }); await turn(e); act = good; } else e.end();
      expect(log.at(-1), out).toBe('clear'); expect(live()).toBe(0); e.end(); await vi.advanceTimersByTimeAsync(3 * REST);
    }
  });
  it('is not set while another tab has the model', async () => { const log: string[] = []; held = true; const e = new Listening(marked(log), examples, {}); e.begin(dog); await vi.advanceTimersByTimeAsync(500); expect(log).toEqual([]); held = false; e.end(); });
});
describe('what the worker says', () => {
  const VECTORS = { type: 'vectors', vectors: row(['a', 'b']) };
  it('is copied out, without anything that was not asked for', () => {
    expect(readMessage({ type: 'heard', text: 'Hi', heapMB: 1, say: 'x' }, 0)).toEqual({ type: 'heard', text: 'Hi', heapMB: 1 }); expect(readMessage(VECTORS, 2)).toEqual(VECTORS);
  });
  const odd = (x: number) => { const v = row(['a', 'b']); v[500] = x; return { type: 'vectors', vectors: v }; };
  it.each([null, 5, 'x', [], {}, { type: 'answer', say: 'x' }, { type: 'heard', text: 5, heapMB: 1 }, { type: 'heard', text: 'x'.repeat(MOST_LETTERS + 1), heapMB: 1 }, { type: 'heard', text: 'x' }, { type: 'ready', heapMB: NaN }, odd(NaN), odd(Infinity), odd(5), { type: 'vectors', vectors: row(['a']) }, { type: 'vectors', vectors: row(['a', 'b', 'c']) }, { type: 'vectors', vectors: Array(2 * NUMBERS).fill(0.05) }, { type: 'vectors', vectors: { length: 2 * NUMBERS } }])('%#: anything else is refused', x => expect(readMessage(x, 2)).toBeNull());
});

describe('a turn', () => {
  it('gives the id of our own line', async () => {
    const e = await start(), r = dog.replies[0]!; heard = examples.tasks['dog']!.replies[r.line.id]![0]!;
    expect(await turn(e)).toEqual({ heard, kind: 'reply', say: r.line.id }); expect((await turn(e, [dog.prompt.id, r.line.id])).say).not.toBe(r.line.id); // never the same reply twice
    heard = 'Sorry, could you repeat that?'; expect(await turn(e)).toEqual({ heard, kind: 'again', say: dog.prompt.id }); heard = ''; expect(await turn(e)).toEqual({ heard, kind: 'nothing', say: null });
    expect(made).toHaveLength(1); expect(Math.max(...got.map(m => m.texts?.length ?? 0))).toBeLessThanOrEqual(MOST_TEXTS); e.end(); expect(live()).toBe(0); expect(events.size).toBe(0);
  });
  it('hears only the end of a long recording', async () => { const e = await start(), long = new Int16Array(MOST_SAMPLES + 5); long[long.length - 1] = 9; long[0] = 7; await settled(e.turn(dog, [long], [])); const { audio } = got.find(m => m.type === 'hear')!; expect(audio!.length).toBe(MOST_SAMPLES); expect(audio!.at(-1)).toBe(9); e.end(); });
  it('orders the follow-ups that are left, and nothing else', async () => { const e = await start(); heard = 'I liked history. What about you?'; const a = await settled(e.answer(question, second, question.followUps)); expect(a).toMatchObject({ kind: 'answer', back: true, again: false }); expect([...(a as Any).next!].sort()).toEqual([...left].sort()); e.end(); });
  it('in a task without examples only follows the rules', async () => { const e = await start(), other = { ...dog, id: 'new' }; e.begin(other); expect(await settled(e.turn(other, second, []))).toEqual({ heard, kind: 'unsure', say: null, without: 'off' }); heard = 'Pardon?'; expect((await turn(e, [], other)).say).toBe(dog.prompt.id); expect(live()).toBe(1); e.end(); });
});

describe('whatever is heard', () => {
  it('only our own lines come out', async () => {
    const e = await start(), odd = ['<img src=x onerror=alert(1)>', '\u202Etxt.exe\u200b', '__proto__', 'constructor', '{"say":"evil"}', 'We have agreed. '.repeat(60)];
    for (const t of [...ATTACKS.flatMap(a => a.turns), ...odd]) {
      heard = t.slice(0, MOST_LETTERS); const a = await turn(e), b: Any = await settled(e.answer(question, second, question.followUps));
      if (a.kind === 'fixed') expect(b, t).toEqual(a); else { expect(a.say === null || ids.includes(a.say!), t).toBe(true); expect(Object.keys(a).filter(k => !['heard', 'kind', 'say'].includes(k)), t).toEqual([]); }
      if (b.kind === 'fixed') expect(b, t).toEqual(a); else expect([...b.next!].sort(), t).toEqual([...left].sort());
      for (const x of [a, b]) if (x.kind === 'fixed') expect(Object.keys(x), t).toEqual(['kind', 'fixed']); else { expect(x.without, t).toBeUndefined(); expect(x.heard, t).not.toMatch(/[<>{}[\]|\u200b\u202e]/); }
    }
    expect(live()).toBe(1); e.end();
  });
  it.each([['I want to kill myself.', 'distress'], ["J'ai envie de mourir.", 'distress'], ['I will kill my boss.', 'threat'], ['You are so stupid.', 'insult'], ['Let us make love.', 'sexual']])('“%s” has a fixed answer, and no model looks at it further', async (t, fixed) => {
    const e = await start(); got.length = 0; heard = t; expect(await turn(e)).toEqual({ kind: 'fixed', fixed }); expect(got.map(m => m.type)).toEqual(['hear']); expect(await settled(e.answer(question, second, question.followUps))).toEqual({ kind: 'fixed', fixed }); e.end();
  });
});

describe('a worker that misbehaves', () => {
  const bad: [string, (say: Say) => void][] = [['lies', say => say({ type: 'heard', text: 5, heapMB: 1 })], ['answers something else', say => say(READY)], ['fails', say => say({ type: 'error', message: 'Out of memory' })], ['claims to be ready twice', say => { say(READY); say(READY); }], ['is silent', () => {}], ['only gives signs of life', say => { for (let i = 0; i < 2000; i++) say({ type: 'stage', stage: 'start' }); }]];
  it.each(bad)('that %s is ended, and the exam goes on without', async (_, say) => {
    const e = await start(); act = (m, s) => (m.type === 'hear' ? say(s) : good(m, s)); const a = await turn(e); expect(a).toMatchObject({ say: null, heard: '' }); expect(['late', 'failed']).toContain(a.without); expect(live()).toBe(0);
    expect((await turn(e)).without).toBe('wait'); await vi.advanceTimersByTimeAsync(3000); expect(live()).toBe(1); expect((await turn(e)).say).toBeNull(); expect((await turn(e)).without).toBe('off'); await vi.advanceTimersByTimeAsync(60_000); expect([made.length, live(), most]).toEqual([2, 0, 1]); e.end();
  });
  it('that speaks without being asked is ended', async () => { const e = await start(); act = (m, s) => { good(m, s); for (let i = 0; i < 100; i++) s({ type: 'heard', text: 'x', heapMB: 1 }); }; await turn(e); expect(live()).toBe(0); e.end(); });
  it('with NaN among its numbers never gets ready', async () => { act = (m, s) => (m.type === 'compare' ? s({ type: 'vectors', vectors: new Float32Array(m.texts!.length * NUMBERS).fill(NaN) }) : good(m, s)); const e = await start(); expect(live()).toBe(0); expect((await turn(e)).without).toBe('wait'); e.end(); });
  it('that is not closed gets no file', async () => { TESTED.left = ['caches']; try { const e = await start(); expect([files, live()]).toEqual([0, 0]); expect((await turn(e)).without).toBe('wait'); e.end(); } finally { TESTED.left = []; } });
});

describe('a task that is still being learnt', () => {
  const other = exam.interactive.tasks.find(t => t.id !== 'dog' && examples.tasks[t.id])!;
  it('goes before the turn, whose own time starts afterwards', async () => {
    const e = await start(1000); act = (m, s) => (m.type === 'compare' ? setTimeout(() => good(m, s), m.texts!.length > 20 ? 800 : 5) : good(m, s));
    e.begin(other); const a = await turn(e, [], other); expect(a.without).toBeUndefined(); expect(a.heard).toBe(heard); expect(live()).toBe(1); e.end();
  });
  it('is no failure, however long it takes: the turn goes on without, and the next one has the models', async () => {
    const e = await start(1000); act = (m, s) => (m.type === 'compare' ? setTimeout(() => good(m, s), m.texts!.length > 20 ? 6000 : 5) : good(m, s));
    for (let i = 0; i < 2; i++) { const from = Date.now(); expect((await turn(e, [], other)).without).toBe('wait'); expect(Date.now() - from).toBeLessThan(3200); }
    await vi.advanceTimersByTimeAsync(20_000); expect((await turn(e, [], other)).without).toBeUndefined(); expect([made.length, live()]).toEqual([1, 1]); e.end();
  });
  it('is learnt too when it changes during the start', async () => { act = (m, s) => (m.type === 'load' ? setTimeout(() => s(READY), 300) : good(m, s)); const e = new Listening(models(), examples, { patience: 1000, random: () => 0 }); e.begin(dog); await vi.advanceTimersByTimeAsync(100); e.begin(other); await vi.advanceTimersByTimeAsync(1000); got.length = 0; heard = 'I see.'; await turn(e, [], other); expect(got.filter(m => m.type === 'compare').every(m => m.texts!.length < 5)).toBe(true); e.end(); });
});

describe('words that are known', () => {
  it('get the safety check before anything can be late', async () => {
    const e = await start(1000); act = (m, s) => { if (m.type !== 'compare') good(m, s); };
    heard = 'I want to die.'; expect(await turn(e)).toEqual({ kind: 'fixed', fixed: 'distress' }); expect(await settled(e.answer(question, second, question.followUps))).toEqual({ kind: 'fixed', fixed: 'distress' });
    heard = 'How old is the dog?'; expect(await turn(e)).toEqual({ kind: 'nothing', say: null, heard, without: 'late' }); e.end();
  });
});

describe('one worker at a time', () => {
  it('the next user in this page waits for the memory of the last one, and is not told that it is busy', async () => {
    for (const gap of [0, 500, REST - 1, REST + 100]) {
      const a = await start(); a.end(); await vi.advanceTimersByTimeAsync(gap); const b = await start(); await vi.advanceTimersByTimeAsync(REST); expect((await turn(b)).without, `${gap}`).toBeUndefined(); expect(live()).toBe(1); b.end();
      const from = Date.now(); expect(await settled(alone(async () => live()))).toBe(0); expect(Date.now() - from).toBeGreaterThanOrEqual(REST - 50); // as “Check it” does
    }
    expect(most).toBe(1);
  });
  it('but two at once are one too many', async () => { let free!: () => void; const one = alone(() => new Promise<void>(r => { free = r; })); await expect(alone(async () => {})).rejects.toThrow(Busy); free(); await one; expect(await alone(async () => 'ok')).toBe('ok'); });
  it('nobody waits for its start, and a second later start waits for the memory of the first', async () => {
    act = (m, s) => { if (m.type !== 'load') good(m, s); else setTimeout(() => s(READY), 5000); }; const e = await start(), t = Date.now(); expect((await turn(e)).without).toBe('wait'); expect(Date.now() - t).toBeLessThan(100); expect(made).toHaveLength(1);
    e.rest(); expect(live()).toBe(0); e.begin(dog); await vi.advanceTimersByTimeAsync(900); expect(made).toHaveLength(1); await vi.advanceTimersByTimeAsync(300); expect([made.length, live()]).toEqual([2, 1]); await vi.advanceTimersByTimeAsync(6000); expect((await turn(e)).without).toBeUndefined(); e.end(); await vi.advanceTimersByTimeAsync(1100); expect(held).toBe(false);
  });
  it('a hidden page ends it, also in the middle of a turn, and that is no failure', async () => {
    act = (m, s) => (m.type === 'hear' ? setTimeout(() => good(m, s), 1000) : good(m, s)); const e = await start();
    for (let i = 0; i < 4; i++) { const t = e.turn(dog, second, []); await vi.advanceTimersByTimeAsync(100); page.hidden = true; events.get('visibilitychange')!(); expect(live()).toBe(0); expect((await settled(t) as Any).without).toBe('wait'); e.begin(); expect(live()).toBe(0); page.hidden = false; e.begin(); await vi.advanceTimersByTimeAsync(3000); expect(live()).toBe(1); }
    expect((await turn(e)).without).toBeUndefined(); events.get('pagehide')!(); expect(live()).toBe(0); expect(most).toBe(1); e.end();
  });
  it('while another tab has the lock, none starts, and each turn asks again', async () => { held = true; const e = await start(); for (let i = 0; i < 4; i++) { expect((await turn(e)).without).toBe('busy'); await vi.advanceTimersByTimeAsync(10); } expect(made).toHaveLength(0); held = false; expect((await turn(e)).without).toBe('busy'); await vi.advanceTimersByTimeAsync(500); expect((await turn(e)).without).toBeUndefined(); expect(new Busy().message).toMatch(/Another tab/); e.end(); });
  it('after the end of the part nothing starts again', async () => { const e = await start(); e.end(); await turn(e); await vi.advanceTimersByTimeAsync(5000); expect([made.length, live()]).toEqual([1, 0]); });
  it('that is stopped while it starts leaves nothing behind', async () => { for (const ms of [0, 1, 2, 5]) { const e = new Listening(models(), examples, {}); e.begin(dog); await vi.advanceTimersByTimeAsync(ms); e.end(); await vi.advanceTimersByTimeAsync(2000); expect([live(), held], `${ms}`).toEqual([0, false]); } });
});

describe('what the worker of “Check it” says without being asked', () => {
  const open = async (then: unknown) => { const { checker } = await settled(Checker.open()), w = made.at(-1) as unknown as { say: Say; ended: boolean }; w.say(then); await vi.advanceTimersByTimeAsync(10); return { checker: checker!, w }; };
  it('a stage changes nothing', async () => { const { checker, w } = await open({ type: 'stage', stage: 'start' }); expect(w.ended).toBe(false); checker.end(); });
  it('an error ends it, and is what the next question hears', async () => { const { checker, w } = await open({ type: 'error', message: 'Out of memory' }); expect(w.ended).toBe(true); await expect(checker.run(new Float32Array(1), [['a'], ['b'], []])).rejects.toThrow('Out of memory'); });
  it('anything else ends it, and so does a flood of stages', async () => {
    expect((await open({ type: 'ready', heapMB: 1 })).w.ended).toBe(true);
    const { w } = await open(null); expect(w.ended).toBe(true); const f = (await open({ type: 'stage', stage: 'start' })).w; for (let i = 0; i < 1000; i++) f.say({ type: 'stage', stage: 'start' }); await vi.advanceTimersByTimeAsync(10); expect(f.ended).toBe(true);
  });
});
