/** Whoever taps the cat in the drawing of a page sees one of the entrances once more: ui/Encore.tsx. Nothing in the app says so. */
export interface Box { left: number; top: number; right: number; bottom: number }
/** A finger finds this much. Nothing else in a drawing can be tapped, so a small cat may be generous. */
export const LEAST = 64;
/** Whether a tap at (x, y) is on the cat, of which each part has a box of its own. A small cat counts as one of 64 by 64. */
export function hit(parts: Box[], x: number, y: number): boolean {
  if (!parts.length) return false;
  const near = (at: number, from: number, to: number) => Math.abs(at - (from + to) / 2) <= Math.max(to - from, LEAST) / 2;
  return near(x, Math.min(...parts.map(p => p.left)), Math.max(...parts.map(p => p.right))) && near(y, Math.min(...parts.map(p => p.top)), Math.max(...parts.map(p => p.bottom)));
}

/** The pictures that can be shown, of which some have come already. One that hangs or fails never stands in the way of the others. */
export class Pictures<T> {
  private here = new Map<string, T>();
  private pending = new Set<string>();
  private failed = new Map<string, number>();
  private waiting = new Set<() => void>();
  constructor(private names: string[], private get: (name: string) => Promise<T>, private chance: () => number = Math.random) {}
  private any = (of: string[]): string | undefined => of[Math.floor(this.chance() * of.length)];
  /** Asks for some more, first for those that have not failed. */
  ahead(count = 1, but?: string): void {
    for (; count > 0; count--) {
      const free = this.names.filter(n => n !== but && !this.here.has(n) && !this.pending.has(n)), least = Math.min(...free.map(n => this.failed.get(n) ?? 0)), name = this.any(free.filter(n => (this.failed.get(n) ?? 0) === least));
      if (!name) return;
      this.pending.add(name);
      this.get(name).then(p => { this.here.set(name, p); }, () => { this.failed.set(name, (this.failed.get(name) ?? 0) + 1); }).then(() => { this.pending.delete(name); for (const f of [...this.waiting]) f(); });
    }
  }
  /** One that is there, but not the last one. */
  ready(last?: string): [string, T] | null { const name = this.any([...this.here.keys()].filter(n => n !== last)); return name ? [name, this.here.get(name)!] : null; }
  /** The same, after a wait of at most `patience` ms if there is none. Rather the last one again than nothing. */
  async one(last: string | undefined, patience: number): Promise<[string, T] | null> {
    if (!this.ready(last)) {
      this.ahead(3, last); let more = this.names.length;
      await new Promise<void>(done => {
        const end = () => { clearTimeout(t); this.waiting.delete(look); done(); }, look = () => { if (this.ready(last)) end(); else if (more-- > 0) this.ahead(1, last); }, t = setTimeout(end, patience);
        this.waiting.add(look);
      });
    }
    return this.ready(last) ?? this.ready();
  }
}
