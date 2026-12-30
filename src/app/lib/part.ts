import { useEffect, useState } from 'preact/hooks';

/**
 * A part of the app that lies in a file of its own, so that the first page does not have to wait for it. It is loaded when it is needed, or once
 * there is nothing else to do. The service worker stores it with the rest, so it is there without a connection too.
 */
export class Part<T extends object> {
  now: T | null = null;
  failed = false;
  private coming: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  constructor(private get: () => Promise<T>) {}
  /** Never rejects: `failed` says that it did not come. Asking again tries again. */
  load = (): Promise<void> => this.coming ??= this.get().then(m => { this.now = m; this.failed = false; }, () => { this.failed = true; this.coming = null; }).then(() => { for (const fn of [...this.listeners]) fn(); });
  subscribe(fn: () => void): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
}
/** What the part holds, or null until it is there. Asks for it if it is `wanted`. */
export function usePart<T extends object>(part: Part<T>, wanted = true): T | null {
  const [, redraw] = useState(0), { now, failed } = part;
  // It may have come after this was drawn and before anybody listened, for example when somebody goes on while the page still loads.
  useEffect(() => { if (part.now !== now || part.failed !== failed) redraw(n => n + 1); return part.subscribe(() => redraw(n => n + 1)); }, []);
  useEffect(() => { if (wanted && !part.now) void part.load(); }, [wanted]);
  return part.now;
}
