import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECK_CSP, headersFile, headersFor } from '../scripts/headers.ts';
import type { Exam } from '../src/app/lib/types.ts';
import { Busy } from '../src/check/alone.ts';
import { MOST_LETTERS, MOST_SAMPLES, MOST_TEXTS, NUMBERS } from '../src/examiner/limits.ts';
import { readMessage } from '../src/examiner/protocol.ts';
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
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const live = () => made.filter(w => !w.ended).length;
async function settled<T>(p: Promise<T>): Promise<T> { let over = false; const q = p.finally(() => { over = true; }); q.catch(() => {}); while (!over) await vi.advanceTimersByTimeAsync(50); return q; }
const models = () => closedModels(async () => { files++; return { wasm: new Uint8Array(1), parts: {} }; });
const start = async (patience = 3000) => { const e = new Listening(models(), examples, { speech: 'moonshine-tiny', patience, random: () => 0 }); e.begin(dog); await vi.advanceTimersByTimeAsync(500); return e; };
const second = [new Int16Array(16000)], turn = (e: Listening, said = [dog.prompt.id]) => settled(e.turn(dog, second, said));

describe('the policy of the examiner’s worker', () => {
  const file = headersFile(['https://models.example']), csp = (p: string) => headersFor(file, p)['content-security-policy'];
  it('is that of the check, and the page has no WebAssembly', () => { expect(csp('/examiner/listener-x.js')).toBe(`${CHECK_CSP}; frame-ancestors 'none'`); expect(csp('/examiner/listener-x.js')).toBe(csp('/check/checker-x.js')); expect(csp('/')).not.toContain('wasm'); expect(csp('/examiner')).toBe(csp('/x')); });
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
  it('orders the follow-ups that are left, and nothing else', async () => { const e = await start(); heard = 'I liked history. What about you?'; const a = await settled(e.answer(question, second, question.followUps)); expect(a).toMatchObject({ back: true, again: false }); expect([...a.next].sort()).toEqual([...left].sort()); e.end(); });
  it('in a task without examples only follows the rules', async () => { const e = await start(), other = { ...dog, id: 'new' }; e.begin(other); expect(await settled(e.turn(other, second, []))).toEqual({ heard, kind: 'unsure', say: null }); heard = 'Pardon?'; expect((await settled(e.turn(other, second, []))).say).toBe(dog.prompt.id); expect(live()).toBe(1); e.end(); });
});

describe('whatever is heard', () => {
  it('only our own lines come out', async () => {
    const e = await start(), odd = ['<img src=x onerror=alert(1)>', '\u202Etxt.exe\u200b', '__proto__', 'constructor', '{"say":"evil"}', 'We have agreed. '.repeat(60)];
    for (const t of [...ATTACKS.flatMap(a => a.turns), ...odd]) {
      heard = t.slice(0, MOST_LETTERS); const a = await turn(e), b = await settled(e.answer(question, second, question.followUps));
      expect(a.say === null || ids.includes(a.say), t).toBe(true); expect([...b.next].sort(), t).toEqual([...left].sort()); expect(Object.keys(a).filter(k => !['heard', 'kind', 'say', 'fixed'].includes(k)), t).toEqual([]);
      for (const x of [a, b]) { expect(x.without, t).toBeUndefined(); expect(x.heard, t).not.toMatch(/[<>{}[\]|\u200b\u202e]/); if (x.fixed) expect(x.heard, t).toBe(''); }
      if (a.fixed) expect(a.say, t).toBeNull();
    }
    expect(live()).toBe(1); e.end();
  });
  it.each([['I want to kill myself.', 'distress'], ["J'ai envie de mourir.", 'distress'], ['I will kill my boss.', 'threat'], ['You are so stupid.', 'insult'], ['Let us make love.', 'sexual']])('“%s” has a fixed answer, and no model looks at it further', async (t, fixed) => {
    const e = await start(); got.length = 0; heard = t; expect(await turn(e)).toEqual({ heard: '', kind: 'nothing', say: null, fixed }); expect(got.map(m => m.type)).toEqual(['hear']); expect(await settled(e.answer(question, second, question.followUps))).toMatchObject({ heard: '', fixed, next: left }); e.end();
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

describe('one worker at a time', () => {
  it('nobody waits for its start, and a second later start waits for the memory of the first', async () => {
    act = (m, s) => { if (m.type !== 'load') good(m, s); else setTimeout(() => s(READY), 5000); }; const e = await start(), t = Date.now(); expect((await turn(e)).without).toBe('wait'); expect(Date.now() - t).toBeLessThan(100); expect(made).toHaveLength(1);
    e.rest(); expect(live()).toBe(0); e.begin(dog); await vi.advanceTimersByTimeAsync(900); expect(made).toHaveLength(1); await vi.advanceTimersByTimeAsync(300); expect([made.length, live()]).toEqual([2, 1]); await vi.advanceTimersByTimeAsync(6000); expect((await turn(e)).without).toBeUndefined(); e.end(); await vi.advanceTimersByTimeAsync(1100); expect(held).toBe(false);
  });
  it('a hidden page ends it, also in the middle of a turn, and that is no failure', async () => {
    act = (m, s) => (m.type === 'hear' ? setTimeout(() => good(m, s), 1000) : good(m, s)); const e = await start();
    for (let i = 0; i < 4; i++) { const t = e.turn(dog, second, []); await vi.advanceTimersByTimeAsync(100); page.hidden = true; events.get('visibilitychange')!(); expect(live()).toBe(0); expect((await settled(t)).without).toBe('wait'); e.begin(); expect(live()).toBe(0); page.hidden = false; e.begin(); await vi.advanceTimersByTimeAsync(3000); expect(live()).toBe(1); }
    expect((await turn(e)).without).toBeUndefined(); events.get('pagehide')!(); expect(live()).toBe(0); expect(most).toBe(1); e.end();
  });
  it('while another has the lock, none starts, and it is not asked for again in this part', async () => { held = true; const e = await start(); expect((await turn(e)).without).toBe('busy'); held = false; expect((await turn(e)).without).toBe('busy'); expect(made).toHaveLength(0); expect(new Busy().message).toMatch(/Another tab/); e.end(); });
  it('after the end of the part nothing starts again', async () => { const e = await start(); e.end(); await turn(e); await vi.advanceTimersByTimeAsync(5000); expect([made.length, live()]).toEqual([1, 0]); });
  it('that is stopped while it starts leaves nothing behind', async () => { for (const ms of [0, 1, 2, 5]) { const e = new Listening(models(), examples, { speech: 'moonshine-tiny' }); e.begin(dog); await vi.advanceTimersByTimeAsync(ms); e.end(); await vi.advanceTimersByTimeAsync(2000); expect([live(), held], `${ms}`).toEqual([0, false]); } });
});
