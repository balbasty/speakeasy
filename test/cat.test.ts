import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { hit } from '../src/app/lib/cat.ts';
import { another, fit, lead } from '../src/app/ui/Encore.tsx';

describe('a tap on the cat', () => {
  const box = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });
  it('counts 22 to each side of a small one, and no further', () => {
    const cat = [box(90, 90, 20, 20), box(95, 100, 10, 10)];
    for (const [x, y] of [[100, 100], [78, 100], [122, 100], [100, 78], [122, 122]]) expect(hit(cat, x!, y!)).toBe(true);
    for (const [x, y] of [[77, 100], [123, 100], [100, 77], [100, 123], [0, 0]]) expect(hit(cat, x!, y!)).toBe(false);
  });
  it('counts all of a large one, and nothing without a cat', () => { const cat = [box(0, 0, 60, 20), box(40, 10, 60, 70)]; expect(hit(cat, 1, 79)).toBe(true); expect(hit(cat, 101, 40)).toBe(false); expect(hit([], 0, 0)).toBe(false); });
});

describe('one more entrance', () => {
  it('is any of them, but never the last one again', () => {
    const ways = ['a', 'b', 'c'];
    for (const last of [undefined, 'none', ...ways]) { const seen = new Set<string>(); for (let c = 0; c < 1; c += 0.05) seen.add(another(ways, last, c)); expect([...seen]).toEqual(ways.filter(w => w !== last)); }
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
  it('leaves no trace', () => { for (const f of ['ui/Encore.tsx', 'lib/cat.ts']) expect(readFileSync(new URL(`../src/app/${f}`, import.meta.url), 'utf8')).not.toMatch(/Storage|store|inside\(|playing\(|arrive\(/); });
});
