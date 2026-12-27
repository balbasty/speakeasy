import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { recordTurn } from '../src/app/lib/recorder.ts';

/** What happened, in order. The processor is the real one, on the other side of a made-up port. */
let events: string[], ends: boolean, context: EventTarget & { state: string }, track: EventTarget & { stop(): void }, feed: (level: number) => void, level: number, fail: string;
type Port = { onmessage: ((e: { data: unknown }) => void) | null; postMessage(x: unknown): void; close(): void };
const real = (port: Port) => { let made!: new () => { process(x: Float32Array[][]): boolean }; new Function('AudioWorkletProcessor', 'registerProcessor', readFileSync(new URL('../public/turn-recorder.js', import.meta.url), 'utf8'))(class { port = port; }, (_: string, c: typeof made) => { made = c; }); return new made(); };
const audioNode = (name: string) => ({ connect() {}, disconnect() { events.push(`${name} apart`); } });

beforeEach(() => {
  vi.useFakeTimers(); events = []; ends = true; level = 0.2; fail = '';
  context = Object.assign(new EventTarget(), { state: 'running', sampleRate: 48000, destination: {}, resume: async () => {}, audioWorklet: { addModule: async () => { if (fail === 'module') throw new Error('x'); } }, createMediaStreamSource: () => { if (fail === 'source') throw new Error('x'); return audioNode('microphone'); }, close: async () => { events.push('closed'); context.state = 'closed'; } });
  track = Object.assign(new EventTarget(), { stop: () => { events.push('microphone off'); } });
  vi.stubGlobal('AudioContext', function () { return context; }); vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) } });
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, baseURI: 'http://localhost/' })); const page = new EventTarget(); vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('AudioWorkletNode', class {
    port: Port = { onmessage: null, postMessage: x => { setTimeout(() => there.onmessage?.({ data: x }), 1); }, close: () => { events.push('port closed'); } }; connect() {} disconnect() { events.push('processor apart'); }
    constructor() { if (fail === 'node') throw new Error('x'); const p = real(there = { onmessage: null, postMessage: x => { setTimeout(() => this.port.onmessage?.({ data: x }), 1); }, close() {} }); let on = true; feed = level => { if (on && context.state === 'running') on = p.process([[new Float32Array(128).fill(level)]]); if (!on && !events.includes('processor ended')) events.push('processor ended'); }; const go = setInterval(() => { if (ends) feed(level); if (!on) clearInterval(go); }, 3); }
  });
});
let there: Port;
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('the end of a recording', () => {
  it('lets the processor end before the context is closed, so that Safari lets go of its thread', async () => {
    const r = (await recordTurn(5, new AbortController().signal, () => {}))!; await vi.advanceTimersByTimeAsync(400); r.stop(); await vi.advanceTimersByTimeAsync(200); const take = (await r.done)!; await vi.advanceTimersByTimeAsync(50);
    expect(events).toEqual(['microphone apart', 'microphone off', 'processor ended', 'port closed', 'processor apart', 'closed']); expect(take.secs).toBeGreaterThan(0.2); expect(take.silent).toBe(false);
  });
  it('switches the microphone off at once and closes in any case when the page is left', async () => {
    ends = false; const leave = new AbortController(), r = (await recordTurn(5, leave.signal, () => {}))!; leave.abort(); expect(events).toContain('microphone off'); expect(await r.done).toBeNull(); expect(events).not.toContain('closed'); await vi.advanceTimersByTimeAsync(400); expect(events.at(-1)).toBe('closed'); expect(events.filter(e => e === 'closed')).toHaveLength(1);
  });
  // The loudness step comes after the end and uses no audio context. Whatever it finds, everything has been let go.
  it.each<[string, () => void, (r: { stop(): void }, leave: AbortController) => void, object | null]>([
    ['stop', () => {}, r => r.stop(), { silent: false }], ['silence', () => { level = 0; }, r => r.stop(), { silent: true }], ['a very faint sound that is no speech', () => { level = 0.0005; }, r => r.stop(), { silent: true }],
    ['the limit', () => {}, () => {}, { cut: 'limit' }], ['leaving', () => {}, (_, leave) => leave.abort(), null], ['a page that is hidden', () => {}, () => { (document as unknown as { hidden: boolean }).hidden = true; document.dispatchEvent(new Event('visibilitychange')); }, { cut: 'hidden' }],
    ['a microphone that is unplugged', () => {}, () => track.dispatchEvent(new Event('ended')), { cut: 'mic' }], ['a phone call', () => {}, () => { context.state = 'suspended'; context.dispatchEvent(new Event('statechange')); }, { cut: 'mic' }],
  ])('lets go of everything after %s', async (_, before, act, want) => {
    before(); const leave = new AbortController(), r = (await recordTurn(1, leave.signal, () => {}))!; await vi.advanceTimersByTimeAsync(300); act(r, leave); await vi.advanceTimersByTimeAsync(2500); const take = await r.done;
    if (want) expect(take).toMatchObject(want); else expect(take).toBeNull(); for (const e of ['microphone off', 'port closed', 'processor apart', 'closed']) expect(events.filter(x => x === e), e).toHaveLength(1); expect(events.at(-1)).toBe('closed'); expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
  });
  it.each(['module', 'node', 'source'])('lets go of everything when it cannot start: %s', async what => {
    fail = what; await expect(recordTurn(1, new AbortController().signal, () => {})).rejects.toThrow('x'); await vi.advanceTimersByTimeAsync(500); expect(events).toContain('microphone off'); expect(events.at(-1)).toBe('closed'); expect(events.filter(x => x === 'closed')).toHaveLength(1); if (what === 'source') expect(events).toContain('port closed');
  });
  // An iPhone may take the sound away for a moment whenever the microphone opens or closes.
  const shared = (onMic = (_: number) => {}) => ({ audio: () => context as unknown as AudioContext, onSound() {}, onMic });
  const taken = (ms: number) => { const change = (s: string) => { context.state = s; context.dispatchEvent(new Event('statechange')); }, till = Date.now() + ms; change('interrupted'); Object.assign(context, { resume: async () => { if (Date.now() < till) throw new Error('InvalidStateError'); if (context.state !== 'running') change('running'); } }); };
  it.each([100, 300, 500])('goes on when a shared context is taken away for %i ms, before and after the microphone is on', async ms => {
    taken(ms); const asked = recordTurn(5, new AbortController().signal, () => {}, shared()); await vi.advanceTimersByTimeAsync(ms + 250); const r = (await asked)!; let over = false; void r.done.then(() => { over = true; });
    await vi.advanceTimersByTimeAsync(400); taken(ms); await vi.advanceTimersByTimeAsync(ms + 600); expect(over).toBe(false); r.stop(); await vi.advanceTimersByTimeAsync(500); const take = (await r.done)!; expect(take.cut).toBeUndefined(); expect(take.secs).toBeGreaterThan(0.3); expect(events).not.toContain('closed');
  });
  it('stops when a shared context stays away, as in a phone call', async () => { const r = (await recordTurn(9, new AbortController().signal, () => {}, shared()))!; await vi.advanceTimersByTimeAsync(400); taken(60_000); await vi.advanceTimersByTimeAsync(2500); expect(await r.done).toMatchObject({ cut: 'mic' }); expect(events).toContain('microphone off'); });
  it('does not open a turn in a shared context that never comes back', async () => { taken(60_000); const asked = expect(recordTurn(9, new AbortController().signal, () => {}, shared())).rejects.toMatchObject({ problem: 'busy' }); await vi.advanceTimersByTimeAsync(4000); await asked; expect(events).toContain('microphone off'); });
  it('leaves no listener that holds on to the context', async () => {
    const held = [track, context, document].map(x => { const on = new Set<unknown>(), add = x.addEventListener.bind(x); x.addEventListener = ((t: string, fn: EventListener, o?: AddEventListenerOptions) => { on.add(fn); o?.signal?.addEventListener('abort', () => on.delete(fn)); add(t, fn, o); }) as typeof x.addEventListener; const drop = x.removeEventListener.bind(x); x.removeEventListener = ((t: string, fn: EventListener) => { on.delete(fn); drop(t, fn); }) as typeof x.removeEventListener; return on; });
    const r = (await recordTurn(5, new AbortController().signal, () => {}))!; expect(held.map(h => h.size)).toEqual([1, 1, 1]); r.stop(); await vi.advanceTimersByTimeAsync(400); await r.done; expect(held.map(h => h.size)).toEqual([0, 0, 0]);
  });
});
