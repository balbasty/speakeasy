import { useEffect, useState } from 'preact/hooks';
import { PREFIX, store } from './store.ts';

/**
 * Keeps an open or installed app current. The service worker stores a new version by itself (../sw.js says how), and the next opening shows it. A page
 * that is open goes on with the old one until it reloads. That happens unasked only on coming back to an ordinary page, and otherwise on request.
 */
export interface Moment {
  session: boolean; // a practice fills the screen, perhaps with recordings that exist nowhere else
  plain: boolean; // an ordinary page with nothing opened on it and nothing half done
  typing: boolean; saved: boolean;
  back: boolean; // the app has just come back into view, and nobody has touched it yet. At any other time somebody may be reading
}
export const safe = (m: Moment) => !m.session && m.plain && !m.typing && m.saved && m.back;

/** What the worker in charge holds. Its files name the page's own scripts when both are the same version. */
export interface Held { version: string; files: string[] }
export type Check = 'unknown' | 'checking' | 'loading' | 'current' | 'failed';
/** `ready` is the version waiting for a reload. `asked`: a person wanted to know. `wanted`: a person wants it now. */
export interface Status { ready: string | null; check: Check; asked: boolean; wanted: boolean }

/** Everything outside that matters here, so that tests can stand in for the browser. */
export interface World {
  controller: () => object | null;
  ask: () => void; // the worker answers through `heard`
  look: () => Promise<{ installing: boolean }>; // asks the server for a newer worker
  assets: () => string[]; // what this page was built from
  moment: () => Moment;
  reload: () => void;
  tried: { get: () => string | null; set: (version: string) => void }; // outlives a reload
  now: () => number;
}
export const EVERY = 30 * 60e3, SOONEST = 10 * 60e3;

export class Updates {
  status: Status = { ready: null, check: 'unknown', asked: false, wanted: false };
  private known: object | null; private last = -Infinity; private closed: string | null = null;
  private listeners = new Set<() => void>();
  private is = (check: Check) => this.status.check === check;
  constructor(private world: World) { this.known = world.controller(); }
  private set(change: Partial<Status>) { this.status = { ...this.status, ...change }; for (const fn of [...this.listeners]) fn(); }
  subscribe(fn: () => void): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }

  /** A different worker may have taken over: on being told, or on coming back, because a sleeping page can miss it. */
  changed() {
    const c = this.world.controller();
    if (c === this.known) return;
    const first = !this.known;
    this.known = c;
    if (first || !c) { if (this.is('loading')) this.set({ check: 'current' }); return; } // the first visit: page and worker belong together
    this.world.ask();
  }
  heard({ version, files }: Held) {
    if (this.world.assets().every(a => files.includes(a))) return this.set({ ready: null, check: 'current' }); // this page came from the server already new
    this.set({ ready: version, check: 'current' });
    this.tick();
  }
  async look(asked = false): Promise<void> {
    if (this.is('checking') || (!asked && this.world.now() - this.last < SOONEST)) return;
    this.last = this.world.now();
    this.set({ check: 'checking', asked });
    try {
      const { installing } = await this.world.look();
      if (this.is('checking')) this.set({ check: installing ? 'loading' : 'current' });
    } catch { this.last = -Infinity; this.set({ check: 'failed' }); }
  }
  /** The new version could not be stored. The old one goes on working. */
  dropped() { if (this.is('loading')) this.set({ check: 'failed' }); }

  /** Whether this page is the newest that is stored. Then the worker can let the earlier ones go. */
  get current(): boolean { return this.is('current') && !this.status.ready && !!this.known; }

  /** Reloads if this is the moment. By itself only once for each version: if that did not bring it, trying again would not either. */
  tick() {
    const { ready, wanted } = this.status;
    if (!ready) return;
    const m = this.world.moment();
    if (wanted ? m.session : !safe(m) || this.world.tried.get() === ready) return;
    this.world.tried.set(ready);
    if (this.world.tried.get() === ready || wanted) this.world.reload(); // where nothing can be noted down, only on request
  }
  /** On request. */
  now() { this.set({ wanted: true }); this.tick(); }
  /** Whether to mention it on this page. Not where a reload would lose what the browser refused to save. */
  offer(): boolean { const { ready } = this.status, m = this.world.moment(); return !!ready && this.closed !== ready && this.world.tried.get() !== ready && m.saved; }
  close() { this.closed = this.status.ready; this.set({}); }
}

const TRIED = `${PREFIX}updated`;
const TYPED = 'input:not([type=checkbox], [type=radio], [type=date], [type=button]), textarea';
const BACK = 2000; // long enough for the worker to say what it holds
let shown = -Infinity;
function moment(): Moment {
  const at = document.activeElement, on = (css: string) => !!document.querySelector(css);
  return {
    session: !on('.frame'), plain: !on('dialog[open], .preview, main details[open], [aria-busy=true]'),
    typing: !!at?.matches('input:not([type=checkbox], [type=radio]), textarea, select') || [...document.querySelectorAll<HTMLInputElement>(TYPED)].some(i => i.value !== ''),
    saved: store.status === 'ok', back: document.visibilityState === 'visible' && Date.now() - shown < BACK,
  };
}
interface Mark { version: string; at: number; y: number }
function mark(): Mark | null { try { return JSON.parse(sessionStorage.getItem(TRIED) ?? 'null') as Mark | null; } catch { return null; } }

let place = mark();
/** How far down to open the first page: where it was, straight after an update, otherwise the top. */
export function firstPlace(): number { const m = place; place = null; return m && Date.now() - m.at < 20e3 ? m.y : 0; }

/** When this version was built, or null while developing. */
export const built = (): number | null => { const t = Date.parse(document.querySelector<HTMLMetaElement>('meta[name=built]')?.content ?? ''); return Number.isNaN(t) ? null : t; };

let updates: Updates | null = null;
export function startUpdates() {
  const sw = import.meta.env.PROD ? navigator.serviceWorker as ServiceWorkerContainer | undefined : undefined;
  if (!sw) return;
  const here = () => [...document.querySelectorAll('script[src], link[rel=stylesheet]')].map(e => (e instanceof HTMLScriptElement ? e.src : (e as HTMLLinkElement).href));
  const u = updates = new Updates({
    controller: () => sw.controller, ask: () => sw.controller?.postMessage({ app: 'which' }), assets: here, moment, now: Date.now, reload: () => location.reload(),
    look: async () => {
      const r = await sw.ready;
      await r.update();
      const next = r.installing ?? r.waiting;
      next?.addEventListener('statechange', () => { if (next.state === 'redundant') u.dropped(); });
      return { installing: !!next };
    },
    tried: { get: () => mark()?.version ?? null, set: version => { try { sessionStorage.setItem(TRIED, JSON.stringify({ version, at: Date.now(), y: scrollY } satisfies Mark)); } catch { /* then it only reloads on request */ } } },
  });
  sw.addEventListener('controllerchange', () => u.changed());
  sw.addEventListener('message', e => { const h = (e.data as { app?: Held } | null)?.app; if (h) u.heard({ ...h, files: h.files.map(f => new URL(f, location.href).href) }); });
  for (const type of ['pointerdown', 'touchmove', 'wheel', 'keydown', 'input']) addEventListener(type, () => { shown = -Infinity; }, { passive: true, capture: true });
  const back = () => { if (document.visibilityState === 'visible') { shown = Date.now(); u.changed(); void u.look(); u.tick(); } };
  document.addEventListener('visibilitychange', back); addEventListener('pageshow', e => { if (e.persisted) back(); });
  addEventListener('online', () => void u.look());
  setInterval(() => void u.look(), EVERY);
  setInterval(() => u.tick(), 1000);
  void sw.ready.then(() => setTimeout(() => void u.look(), 3000));
  setTimeout(() => { if (u.current) sw.controller?.postMessage({ tidy: here() }); }, 15e3);
}

/** Null where the browser will not run a service worker: there, every opening of the page brings the newest version. */
export function useUpdates(): Updates | null {
  const [, redraw] = useState(0);
  useEffect(() => updates?.subscribe(() => redraw(n => n + 1)), []);
  return updates;
}
