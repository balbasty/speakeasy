import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { recordTurn } from '../src/app/lib/recorder.ts';

/** What happened, in order. The processor is the real one, on the other side of a made-up port. */
let events: string[], ends: boolean, context: EventTarget & { state: string }, track: EventTarget & { stop(): void }, feed: (level: number) => void;
type Port = { onmessage: ((e: { data: unknown }) => void) | null; postMessage(x: unknown): void; close(): void };
const real = (port: Port) => { let made!: new () => { process(x: Float32Array[][]): boolean }; new Function('AudioWorkletProcessor', 'registerProcessor', readFileSync(new URL('../public/turn-recorder.js', import.meta.url), 'utf8'))(class { port = port; }, (_: string, c: typeof made) => { made = c; }); return new made(); };
const audioNode = (name: string) => ({ connect() {}, disconnect() { events.push(`${name} apart`); } });

beforeEach(() => {
  vi.useFakeTimers(); events = []; ends = true;
  context = Object.assign(new EventTarget(), { state: 'running', sampleRate: 48000, destination: {}, resume: async () => {}, audioWorklet: { addModule: async () => {} }, createMediaStreamSource: () => audioNode('microphone'), close: async () => { events.push('closed'); context.state = 'closed'; } });
  track = Object.assign(new EventTarget(), { stop: () => { events.push('microphone off'); } });
  vi.stubGlobal('AudioContext', function () { return context; }); vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) } });
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, baseURI: 'http://localhost/' })); const page = new EventTarget(); vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('AudioWorkletNode', class {
    port: Port = { onmessage: null, postMessage: x => { setTimeout(() => there.onmessage?.({ data: x }), 1); }, close: () => { events.push('port closed'); } }; connect() {} disconnect() { events.push('processor apart'); }
    constructor() { const p = real(there = { onmessage: null, postMessage: x => { setTimeout(() => this.port.onmessage?.({ data: x }), 1); }, close() {} }); let on = true; feed = level => { if (on && context.state === 'running') on = p.process([[new Float32Array(128).fill(level)]]); if (!on && !events.includes('processor ended')) events.push('processor ended'); }; const go = setInterval(() => { if (ends) feed(0.2); if (!on) clearInterval(go); }, 3); }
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
  it('leaves no listener that holds on to the context', async () => {
    const held = [track, context, document].map(x => { const on = new Set<unknown>(), add = x.addEventListener.bind(x); x.addEventListener = ((t: string, fn: EventListener, o?: AddEventListenerOptions) => { on.add(fn); o?.signal?.addEventListener('abort', () => on.delete(fn)); add(t, fn, o); }) as typeof x.addEventListener; const drop = x.removeEventListener.bind(x); x.removeEventListener = ((t: string, fn: EventListener) => { on.delete(fn); drop(t, fn); }) as typeof x.removeEventListener; return on; });
    const r = (await recordTurn(5, new AbortController().signal, () => {}))!; expect(held.map(h => h.size)).toEqual([1, 1, 1]); r.stop(); await vi.advanceTimersByTimeAsync(400); await r.done; expect(held.map(h => h.size)).toEqual([0, 0, 0]);
  });
});
