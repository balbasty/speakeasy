import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { arrival, lookOf } from '../src/app/lib/look.ts';
import { changeSettings, mergeStates, newState, parseState, replaceWith } from '../src/app/lib/state.ts';
import { beam, swing } from '../src/app/ui/Scenes.tsx';

const file = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the entrance', () => {
  const at = { hash: '', been: false, inside: false, still: false, plain: false };
  it('shows in full once, and a short one on later visits', () => {
    for (const hash of ['', '#', '#/', '#/home']) { expect(arrival({ ...at, hash })).toBe('first'); expect(arrival({ ...at, hash, been: true })).toBe('again'); }
  });
  it('never stands in the way of another page', () => { for (const hash of ['#/practise', '#/practise/topic', '#/my-topic', '#/homes', '#/home/x', '#/nothing']) for (const been of [true, false]) expect(arrival({ ...at, hash, been })).toBeNull(); });
  it('shows once for each visit, and not at all without colours', () => { for (const x of [{ inside: true }, { plain: true }]) for (const been of [true, false]) expect(arrival({ ...at, been, ...x })).toBeNull(); });
  it('has no short version for those who ask for less movement', () => { expect(arrival({ ...at, still: true })).toBe('first'); expect(arrival({ ...at, still: true, been: true })).toBeNull(); });
});

describe('the colours', () => {
  it('follow the device unless light or dark was chosen', () => {
    expect([lookOf('system', true), lookOf('system', false)]).toEqual(['light', 'dark']);
    for (const device of [true, false]) expect([lookOf('light', device), lookOf('dark', device)]).toEqual(['light', 'dark']);
  });
  it('are read from settings saved before there was a choice', () => {
    const old = structuredClone(newState(1)) as any; delete old.settings.palette; old.settings.theme = 'light';
    expect(parseState(old).settings).toEqual({ examDate: null, palette: 'a', theme: 'light', text: 'normal' });
    expect(parseState(changeSettings(newState(1), { palette: 'b' })).settings.palette).toBe('b');
    old.settings.palette = '<img>'; expect(parseState(old).settings.palette).toBe('a');
  });
  it('stay with the device when a copy is loaded', () => {
    const mine = changeSettings(newState(1), { palette: 'b', theme: 'dark' }), other = changeSettings(newState(2), { palette: 'a', theme: 'light' });
    for (const s of [mergeStates(mine, other), replaceWith(mine, other)]) expect([s.settings.palette, s.settings.theme]).toEqual(['b', 'dark']);
  });
  it('are the right ones before the app has loaded', () => {
    const css = file('../src/app/styles.css'), code = file('../public/look.js');
    const run = (saved: string | null, light: boolean) => {
      const dataset: Record<string, string> = {}, meta = { content: '' };
      runInNewContext(code, { document: { documentElement: { dataset }, querySelector: () => meta }, localStorage: { getItem: () => saved }, matchMedia: () => ({ matches: light }) });
      return { ...dataset, ground: meta.content };
    };
    const ground = (palette: string, look: string) => css.slice(css.indexOf(look === 'light' ? `[data-theme='light'][data-palette='${palette}'] {` : `[data-palette='${palette}'] {`)).match(/--ground: (#\w+)/)![1];
    for (const palette of ['a', 'b'] as const) for (const theme of ['system', 'light', 'dark'] as const) for (const text of ['normal', 'large', 'larger'] as const) for (const light of [true, false]) {
      const look = lookOf(theme, light);
      expect(run(JSON.stringify(changeSettings(newState(1), { palette, theme, text })), light)).toEqual({ palette, theme: look, text, ground: ground(palette, look) });
    }
    for (const nothing of [null, '', '{', '{}', '[]', 'null', '{"settings":null}', '{"settings":{"palette":"x","theme":"x","text":"x"}}']) expect(run(nothing, true)).toEqual({ palette: 'a', theme: 'light', text: 'normal', ground: ground('a', 'light') });
  });
});

describe('the lamp', () => {
  it('starts where it was and ends where it should', () => { expect(swing(0)).toBe(0); expect(swing(1)).toBe(1); for (let t = 0; t <= 1; t += 0.02) expect(swing(t)).toBeLessThan(1.1); });
  it('lights one side or the other, evenly', () => { const xs = (s: number) => beam(s).match(/-?\d+(\.\d+)?(?= )/g)!.slice(0, 3).map(Number); expect(xs(-1).map(x => 400 - x).slice(0, 2).sort()).toEqual(xs(1).slice(0, 2).sort()); expect(beam(0)).toContain('M174.0 66.0L226.0 66.0'); });
});
