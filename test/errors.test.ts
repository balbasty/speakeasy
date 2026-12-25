import { describe as group, expect, it } from 'vitest';
import { clean, describe, explain, ModelFailed, UPDATED } from '../src/errors.ts';
import { isPhone, threads } from '../src/threads.ts';

group('errors in words', () => {
  const event = (x: object) => Object.assign(Object.create({ toString: () => '[object ErrorEvent]', [Symbol.toStringTag]: 'ErrorEvent' }), { type: 'error' }, x);
  it.each([
    ['an event', event({ message: 'Out of memory', filename: 'https://speakeazy.pages.dev/engine/ort.mjs?1a', lineno: 7 }), 'Out of memory (ort.mjs, line 7)'],
    ['an event about an event', event({ message: 'Uncaught [object ErrorEvent]', error: event({ message: 'CompileError: Refused' }) }), 'CompileError: Refused'],
    ['an event that says nothing', event({ message: '' }), 'an error without a message'],
    ['a named error', new RangeError('Out of memory'), 'RangeError: Out of memory'], ['a plain error', new Error('Download failed (503)'), 'Download failed (503)'],
    ['a stopped request', new DOMException('The operation was aborted.', 'AbortError'), 'AbortError: The operation was aborted.'], ['a promise', { reason: new TypeError('x') }, 'TypeError: x'],
    ['a number', 12345, 'the engine stopped with code 12345'], ['text', 'no available backend', 'no available backend'], ['an object', { a: 1 }, 'something without a message'], ['nothing', undefined, 'no reason was given'], ['no text', '', 'no reason was given'],
  ])('%s', (_, e, says) => { expect(describe(e)).toBe(says); expect(describe(e)).not.toMatch(/\[object/); });
  it('are safe to show and share', () => {
    expect(clean('<b>x</b>\n\u202Ey blob:https://a.example/0f0e0d0c-1111-2222-3333-444455556666 https://a.example/ https://a.example/x/y.js?key=1')).toBe('b x /b y worker page y.js'); expect(clean('x'.repeat(999))).toHaveLength(300);
    expect(describe({ get message() { throw new Error('x'); } })).toBe('no reason was given');
    const loop: Record<string, unknown> = {}; loop.reason = loop; expect(describe(loop)).toBeTruthy();
  });
  it('say at which step it was', () => {
    expect(explain(new ModelFailed('Out of memory', 'model', 2, 'hear'))).toBe('Starting the speech model: Out of memory'); expect(explain(new ModelFailed('x', 'first', 1, 'moonshine-tiny'))).toBe('Trying the model: x');
    expect(explain(new ModelFailed(UPDATED, 'page', 1))).toBe(UPDATED); expect(explain(new Error('x'))).toBe('x');
    expect([new ModelFailed('', 'download', 1).final, new ModelFailed('', 'page', 1).final, new ModelFailed('', 'engine', 1).final]).toEqual([true, true, false]);
  });
});

it('uses one thread on iPhones and iPads, and several elsewhere', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)';
  expect([phone, 'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile Safari', mac, 'Mozilla/5.0 (Linux; Android 15) Chrome/140 Safari'].map(isPhone)).toEqual([true, true, false, false]);
  expect(threads({ userAgent: phone, hardwareConcurrency: 4 }, true)).toBe(1); expect(threads({ userAgent: mac, maxTouchPoints: 5, hardwareConcurrency: 8 }, true)).toBe(1);
  expect(threads({ userAgent: mac, maxTouchPoints: 0, hardwareConcurrency: 12 }, true)).toBe(4); expect(threads({ userAgent: 'Linux; Android 15', maxTouchPoints: 5, hardwareConcurrency: 8 }, true)).toBe(4); expect(threads({ userAgent: mac, hardwareConcurrency: 12 }, false)).toBe(1);
});
