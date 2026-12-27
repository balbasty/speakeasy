/** Whoever taps the cat in the drawing of a page sees one of the entrances once more: ui/Encore.tsx. Nothing in the app says so. */
export interface Box { left: number; top: number; right: number; bottom: number }
/** The least that a finger finds. */
const LEAST = 44;
/** Whether a tap at (x, y) is on the cat, of which each part has a box of its own. A small cat counts as one of 44 by 44. */
export function hit(parts: Box[], x: number, y: number): boolean {
  if (!parts.length) return false;
  const near = (at: number, from: number, to: number) => Math.abs(at - (from + to) / 2) <= Math.max(to - from, LEAST) / 2;
  return near(x, Math.min(...parts.map(p => p.left)), Math.max(...parts.map(p => p.right))) && near(y, Math.min(...parts.map(p => p.top)), Math.max(...parts.map(p => p.bottom)));
}
/** For the drawing at the top of a page. If the file cannot be had, nothing happens. */
export function onCat(e: MouseEvent): void {
  const scene = e.currentTarget as HTMLElement, at = performance.now();
  if (hit([...scene.querySelectorAll('.a-cat')].map(c => c.getBoundingClientRect()), e.clientX, e.clientY)) import('../ui/Encore.tsx').then(m => m.encore(scene, at)).catch(() => {});
}
