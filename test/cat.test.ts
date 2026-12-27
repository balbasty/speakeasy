import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { hit, LEAST, Pictures } from '../src/app/lib/cat.ts';
import { fit, lead } from '../src/app/ui/Encore.tsx';

describe('a tap on the cat', () => {
  const box = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });
  it('counts half a finger to each side of a small one, and no further', () => {
    const cat = [box(90, 90, 20, 20), box(95, 100, 10, 10)], h = LEAST / 2; expect(LEAST).toBeGreaterThanOrEqual(44);
    for (const [x, y] of [[100, 100], [100 - h, 100], [100 + h, 100], [100, 100 - h], [100 + h, 100 + h]]) expect(hit(cat, x!, y!)).toBe(true);
    for (const [x, y] of [[99 - h, 100], [101 + h, 100], [100, 99 - h], [100, 101 + h], [0, 0]]) expect(hit(cat, x!, y!)).toBe(false);
  });
  it('counts all of a large one, and nothing without a cat', () => { const cat = [box(0, 0, 60, 20), box(40, 10, 60, 90)]; expect(hit(cat, 1, 79)).toBe(true); expect(hit(cat, 101, 40)).toBe(false); expect(hit([], 0, 0)).toBe(false); });
});

describe('one more entrance', () => {
  const names = ['a', 'b', 'c', 'd'], hangs = () => new Promise<string>(() => {}), soon = () => new Promise(r => setTimeout(r, 5));
  it('is any that has come, but never the last one again', async () => {
    let c = 0; const p = new Pictures(names, async n => n, () => c); p.ahead(4); expect(p.ready()).toBeNull(); await soon();
    for (const last of [undefined, 'none', ...names]) { const seen = new Set<string>(); for (c = 0; c < 1; c += 0.05) seen.add(p.ready(last)![0]); expect([...seen].sort()).toEqual(names.filter(n => n !== last)); }
  });
  it('does not wait for one that hangs, and asks for another when one fails', async () => {
    const good = (ok: string) => new Pictures(names, n => (n === ok ? Promise.resolve(n) : n === 'a' ? hangs() : Promise.reject(new Error(n))));
    for (let i = 0; i < 20; i++) expect((await good('d').one(undefined, 1000))![0]).toBe('d');
    const dead = new Pictures(names, hangs); for (let i = 0; i < 3; i++) expect(await dead.one(undefined, 10)).toBeNull();
  });
  it('is rather the last one than nothing, and soon another once they come', async () => {
    let works = false; const asked: string[] = [], p = new Pictures(names, n => { asked.push(n); return works || n === 'a' ? Promise.resolve(n) : Promise.reject(new Error(n)); });
    p.ahead(4); await soon(); expect((await p.one('a', 20))![0]).toBe('a'); expect(asked.length).toBeLessThan(20); expect(asked.length).toBeGreaterThan(4);
    works = true; expect((await p.one('a', 1000))![0]).not.toBe('a');
  });
  it('ends exactly over the drawing of the page, whatever its size and wherever it is', () => {
    const moved = (t: string, x: number, y: number) => { const [a, b, s] = t.match(/-?[\d.]+(e-?\d+)?/g)!.map(Number) as [number, number, number]; return [a + x * s, b + y * s]; };
    for (const [high, seat, scene] of [[380, [200, 278], { x: 0, y: 0, width: 375, height: 193 }], [150, [204, 120], { x: 0, y: 65, width: 1280, height: 176 }], [434, [334, 426], { x: 0, y: -40, width: 820, height: 208 }]] as const) {
      const street = fit({ x: 0, width: 375, height: 629, bottom: 629 }, 400, 860), end = fit({ ...scene, bottom: scene.y + scene.height }, 400, high), spot = [142, 456, 116] as const, cat = [332, 742] as const, k = 116 / 400;
      const { x: left, y: top } = scene, to = lead({ street, spot: [...spot], cat: [...cat], size: [400, high], seat: [...seat], end, scene: { x: left, y: top } });
      for (const [x, y] of [[0, 0], [400, high], seat]) {
        const there = [end.x + x! * end.s, end.y + y! * end.s], inStreet = [street.x + (spot[0] + x! * k) * street.s, street.y + (to.inside.y + y! * k - 26) * street.s];
        moved(to['--home'], inStreet[0]!, inStreet[1]!).forEach((v, i) => expect(v).toBeCloseTo(there[i]!, 6)); // the street, grown
        const [cx, cy] = moved(to['--away'], there[0]! - scene.x, there[1]! - scene.y); expect(scene.x + cx!).toBeCloseTo(inStreet[0]!, 6); expect(scene.y + cy!).toBeCloseTo(inStreet[1]!, 6); // the sharp copy, small
      }
      expect(to.inside.y + to.inside.height).toBeCloseTo(456 + 116 * 0.95, 6); // on the floor of the disguise
      const [sx, sy] = moved(to['--stool'], 0, 0); expect(cat[0] + sx!).toBeCloseTo(142 + seat[0] * k, 6); expect(cat[1] + sy!).toBeCloseTo(to.inside.y + seat[1] * k, 6); // the cat lands on its place
    }
  });
  it('leaves no trace', () => { for (const f of ['ui/Encore.tsx', 'lib/cat.ts']) expect(readFileSync(new URL(`../src/app/${f}`, import.meta.url), 'utf8')).not.toMatch(/Storage|store|\binside\(|\bplaying\(|\barrive\(/); });
});
