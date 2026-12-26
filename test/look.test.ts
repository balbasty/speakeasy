import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { arrival, lookOf } from '../src/app/lib/look.ts';
import { exportState, openFile } from '../src/app/lib/backup.ts';
import { changeSettings, mergeStates, newState, parseState, replaceWith } from '../src/app/lib/state.ts';
import { beam, swing } from '../src/app/ui/Scenes.tsx';
import { GOLDEN } from './fixture/golden.ts';
import { parseState as parse4 } from './fixture/state-4.ts';

const file = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the entrance', () => {
  const at = { hash: '', been: false, inside: false, plain: false, opening: 'short' as const };
  it('shows in full once, and a short one on later visits', () => {
    for (const hash of ['', '#', '#/', '#/home']) { expect(arrival({ ...at, hash })).toBe('first'); expect(arrival({ ...at, hash, been: true })).toBe('again'); }
  });
  it('shows in full each time, or never, for anyone who chose that', () => {
    for (const been of [true, false]) { expect(arrival({ ...at, been, opening: 'full' })).toBe('first'); expect(arrival({ ...at, been, opening: 'off' })).toBeNull(); }
    for (const x of [{ inside: true }, { plain: true }, { hash: '#/practise' }]) expect(arrival({ ...at, been: true, opening: 'full', ...x })).toBeNull();
  });
  it('never stands in the way of another page', () => { for (const hash of ['#/practise', '#/practise/topic', '#/my-topic', '#/homes', '#/home/x', '#/nothing']) for (const been of [true, false]) expect(arrival({ ...at, hash, been })).toBeNull(); });
  it('shows once for each visit, and not at all without colours', () => { for (const x of [{ inside: true }, { plain: true }]) for (const been of [true, false]) expect(arrival({ ...at, been, ...x })).toBeNull(); });

  const ways = file('../index.html').match(/<meta name="entrances" content="([^"]+)"/)![1]!.split(' ');
  /** Runs public/look.js as the page does. Returns the chosen entrance and what it asked for early. */
  const choose = ({ last = null as string | null, hash = '', inside = null as string | null, content = ways.map(w => `${w}:assets/${w}-1.js`).join(' '), blocked = false, chance = 0.5, opening = undefined as unknown } = {}) => {
    const dataset: Record<string, string> = {}, asked: string[] = [], no = () => { throw new Error('blocked'); };
    runInNewContext(file('../public/look.js'), { document: { documentElement: { dataset }, querySelector: () => ({ content }), createElement: () => ({}), head: { append: (l: { rel: string; href: string }) => asked.push(`${l.rel} ${l.href}`) } }, location: { hash }, matchMedia: () => ({ matches: false }), Math: { random: () => chance, floor: Math.floor },
      localStorage: { getItem: (k: string) => (blocked ? no() : k === 'speakeasy:entrance' ? last : k === 'speakeasy:state' && opening !== undefined ? JSON.stringify({ settings: { opening } }) : null) }, sessionStorage: { getItem: () => (blocked ? no() : inside) } });
    return { way: dataset.entrance, asked };
  };
  it('is any of them, but never the same twice in a row, and only that one is loaded early', () => {
    for (const last of [null, ...ways]) {
      const seen = new Set<string>();
      for (let chance = 0; chance < 1; chance += 0.04) { const { way, asked } = choose({ last, chance }); seen.add(way!); expect(asked).toEqual([`modulepreload ./assets/${way}-1.js`]); }
      expect([...seen].sort()).toEqual(ways.filter(w => w !== last).sort());
    }
  });
  it('copes with a strange note, and with none', () => { for (const last of ['', 'x', '1', 'door', '__proto__', '{"a":1}', 'PHONE']) expect(ways).toContain(choose({ last }).way); expect(choose({ blocked: true })).toEqual({ way: undefined, asked: [] }); });
  it('asks for nothing when there is none to show', () => { for (const x of [{ hash: '#/practise' }, { hash: '#/homes' }, { inside: '1' }, { opening: 'off' }]) expect(choose(x)).toEqual({ way: undefined, asked: [] }); expect(choose({ content: ways.join(' ') }).asked).toEqual([]); for (const opening of ['short', 'full', 'x', null, ['off']]) expect(ways).toContain(choose({ opening }).way); });
  it('has a drawing for each name', () => { const app = file('../src/app/ui/Entrance.tsx'); for (const w of ways) { expect(app).toContain(`${w}: () => import('./entrances/${w}.tsx')`); expect(existsSync(new URL(`../src/app/ui/entrances/${w}.tsx`, import.meta.url)), w).toBe(true); } expect(app.match(/import\('/g)).toHaveLength(ways.length); });
});

describe('the colours', () => {
  it('follow the device unless light or dark was chosen', () => {
    expect([lookOf('system', true), lookOf('system', false)]).toEqual(['light', 'dark']);
    for (const device of [true, false]) expect([lookOf('light', device), lookOf('dark', device)]).toEqual(['light', 'dark']);
  });
  it('were once a choice: a saved one is dropped, and nothing else', () => {
    const old = structuredClone(newState(1)) as any, settings = { theme: 'light', text: 'large', opening: 'full' };
    for (const palette of ['a', 'b', '<img>', '__proto__', null, 1, {}, ['b']]) { old.settings = { palette, ...settings }; expect(parseState(old)).toEqual({ ...newState(1), settings }); expect(openFile(JSON.stringify({ ...JSON.parse(exportState(newState(1))), state: old })).settings).toEqual(settings); }
    // An earlier app takes its own colours when a file names none.
    const file = JSON.parse(GOLDEN[4]!); delete file.settings.palette; expect(parse4(file).settings.palette).toBe('a');
  });
  it('and the opening are read from settings of any age', () => {
    const old = structuredClone(newState(1)) as any; delete old.settings.opening; old.settings.theme = 'light';
    expect(parseState(old).settings).toEqual({ theme: 'light', text: 'normal', opening: 'short' });
    for (const opening of ['short', 'full', 'off'] as const) expect(parseState(changeSettings(newState(1), { opening })).settings.opening).toBe(opening);
    for (const x of ['FULL', '', null, 1, true, ['full'], { full: 1 }, '__proto__']) { old.settings.opening = x; expect(parseState(old).settings.opening).toBe('short'); }
  });
  it('stay with the device when a copy is loaded', () => {
    const mine = changeSettings(newState(1), { theme: 'dark', opening: 'full' }), other = changeSettings(newState(2), { theme: 'light', opening: 'off' });
    for (const s of [mergeStates(mine, other), replaceWith(mine, other)]) expect([s.settings.theme, s.settings.opening]).toEqual(['dark', 'full']);
  });
  it('are the right ones before the app has loaded', () => {
    const css = file('../src/app/styles.css'), code = file('../public/look.js');
    const run = (saved: string | null, light: boolean) => {
      const dataset: Record<string, string> = {}, meta = { content: '' };
      runInNewContext(code, { document: { documentElement: { dataset }, querySelector: () => meta }, localStorage: { getItem: () => saved }, matchMedia: () => ({ matches: light }) });
      return { ...dataset, ground: meta.content };
    };
    const ground = (look: string) => css.slice(css.indexOf(`[data-theme='${look}'] {`)).match(/--ground: (#\w+)/)![1];
    for (const palette of ['a', 'b', undefined]) for (const theme of ['system', 'light', 'dark'] as const) for (const text of ['normal', 'large', 'larger'] as const) for (const light of [true, false]) {
      const look = lookOf(theme, light);
      expect(run(JSON.stringify({ settings: { palette, theme, text } }), light)).toEqual({ palette: 'a', theme: look, text, ground: ground(look) });
    }
    for (const nothing of [null, '', '{', '{}', '[]', 'null', '{"settings":null}', '{"settings":{"palette":"x","theme":"x","text":"x"}}']) expect(run(nothing, true)).toEqual({ palette: 'a', theme: 'light', text: 'normal', ground: ground('light') });
  });
});

describe('the lamp', () => {
  it('starts where it was and ends where it should', () => { expect(swing(0)).toBe(0); expect(swing(1)).toBe(1); for (let t = 0; t <= 1; t += 0.02) expect(swing(t)).toBeLessThan(1.1); });
  it('lights one side or the other, evenly', () => { const xs = (s: number) => beam(s).match(/-?\d+(\.\d+)?(?= )/g)!.slice(0, 3).map(Number); expect(xs(-1).map(x => 400 - x).slice(0, 2).sort()).toEqual(xs(1).slice(0, 2).sort()); expect(beam(0)).toContain('M174.0 66.0L226.0 66.0'); });
});
