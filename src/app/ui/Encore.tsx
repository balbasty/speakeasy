import { render } from 'preact';
import { hit, Pictures } from '../lib/cat.ts';
import { lessMovement } from '../lib/look.ts';
import { WAYS } from './Entrance.tsx';
import type { Spot, Way } from './entrances/kit.tsx';

/**
 * An entrance for whoever taps the cat (lib/cat.ts). It is the one of Entrance.tsx, but behind the disguise is the drawing of the page that is open,
 * and the walk ends with it exactly over that drawing. It lies on top of the page, outside the app, so the page knows nothing of it.
 * It notes nothing down: what the opening shows next, and how, stays as it was.
 */

/** How long each part takes (ms). `shown`: the street comes up over the page. */
const LENGTH = { shown: 200, open: 1480, still: 500, fade: 200 };
/** Whoever has to wait longer than this has gone on to something else. */
const PATIENCE = 1500;
/** The second tap of a double one does not skip what the first one started. */
const DOUBLE = 400;
/** For so long before the end it already looks like the page, so a tap on the cat is meant for the page. */
const LATE = 250;

/** A drawing of `w` by `h` in a box: as wide or as high as fits, in the middle, at the bottom. `s` is its scale. */
export const fit = (r: { x: number; width: number; height: number; bottom: number }, w: number, h: number) => { const s = Math.min(r.width / w, r.height / h); return { s, x: r.x + (r.width - w * s) / 2, y: r.bottom - h * s }; };
type Fit = ReturnType<typeof fit>;
/**
 * The way from the street to the drawing of the page. `spot` is where the disguise has room for a drawing, and this one stands on the bottom of it.
 * `size` and `seat` are the size of the drawing and where its cat is, `end` is where the page shows it, and `scene` is the corner of the part that the page shows.
 */
export function lead({ street, spot: [x, y, w], cat, size: [wide, high], seat, end, scene }: { street: Fit; spot: Spot; cat: Way['cat']; size: [number, number]; seat: [number, number]; end: Fit; scene: { x: number; y: number } }) {
  const k = w / wide, top = y + w * 0.95 - high * k, s = end.s / (street.s * k), from = { x: street.x + x * street.s, y: street.y + (top - 26) * street.s }, stool = { x: x + seat[0] * k - cat[0], y: top + seat[1] * k - cat[1] };
  return {
    inside: { y: top, height: high * k },
    '--stool': `translate(${stool.x}px, ${stool.y}px) scale(${k})`, '--leap': `translate(${stool.x * 0.7}px, ${stool.y * 0.8 - 24}px) scale(${0.35 + 0.65 * k + 0.2})`,
    '--home': `translate(${end.x - from.x * s}px, ${end.y - from.y * s}px) scale(${s})`,
    '--away': `translate(${from.x - scene.x - (end.x - scene.x) / s}px, ${from.y - scene.y - (end.y - scene.y) / s}px) scale(${1 / s})`,
    '--aside': `${Math.max(0, end.x - scene.x)}px`,
  };
}

/** The drawing as it is on the page at this moment. Its names get another ending, so that each of the copies uses its own. */
function copy(art: Element, ending: string): Element {
  const c = art.cloneNode(true) as Element;
  c.classList.add('seen');
  for (const e of c.querySelectorAll('[id], [clip-path], [href]')) for (const [name, was] of [['id', /$/], ['href', /$/], ['clip-path', /(?=\)$)/]] as const) { const v = e.getAttribute(name); if (v) e.setAttribute(name, v.replace(was, ending)); }
  return c;
}
/** The outermost shape of the cat, whose place is that of its feet. */
const catIn = (art: Element) => art.querySelector('.a-cat')!.closest('g[transform]')!;

/** How often a file came but did not load. */
const broken = new Map<string, number>();
/**
 * Safari remembers for as long as the page is open that an `import` failed, and nothing can end one that hangs. So the file is fetched first, which can be given up
 * and asked again. It comes from what the service worker keeps, if there is one. Should the import fail all the same, the next one goes by another address.
 */
async function fetchWay(name: string): Promise<Way> {
  const file = document.querySelector<HTMLMetaElement>('meta[name=entrances]')?.content.split(' ').map(w => w.split(':')).find(([n]) => n === name)?.[1];
  if (!file) return WAYS[name]!(); // while developing
  const address = new URL(`./${file}`, document.baseURI).href, times = broken.get(name) ?? 0, got = await fetch(address, { signal: AbortSignal.timeout(5000) });
  if (!got.ok) throw new Error(`${got.status} ${file}`);
  await got.arrayBuffer();
  try { return times ? await (import(/* @vite-ignore */ `${address}?${times}`) as Promise<Way>) : await WAYS[name]!(); } catch (e) { broken.set(name, times + 1); throw e; }
}
const pictures = new Pictures<Way>(Object.keys(WAYS), fetchWay);
/** The one that is playing: when it came up, whether it is about to be over, and two ways to end it. */
interface Play { began: number; late: () => boolean; fade: () => void; gone: () => void }
let now: Play | null = null, waiting = false, last: string | undefined;

/** The drawing at the top of the page. A practice has another one, in which nothing happens. */
const drawing = () => document.querySelector<HTMLElement>('.frame > .scene');
const onCat = (scene: HTMLElement, x: number, y: number) => hit([...scene.querySelectorAll('.a-cat')].map(c => c.getBoundingClientRect()), x, y);
async function encore(scene: HTMLElement): Promise<void> {
  if (waiting || matchMedia('(forced-colors: active)').matches) return;
  last ??= document.documentElement.dataset.entrance;
  let found = pictures.ready(last);
  if (!found) { waiting = true; try { found = await pictures.one(last, PATIENCE); } finally { waiting = false; } }
  pictures.ahead();
  // The page may be another one by now, or a practice.
  const art = scene.querySelector('.art');
  if (!found || !art || now || drawing() !== scene || scene.getBoundingClientRect().bottom <= 0 || document.querySelector('.session, dialog[open]')) return;
  last = found[0]; now = play(found[0], found[1], scene, art);
}

/**
 * Listens for taps, from when the other pages have loaded: see rest.tsx. It does not wait for a click, which Safari leaves out at times: on what does not look
 * like a button, or when the page changes under the finger. A finger that moves on scrolls the page, and the browser says so.
 */
export function listen(): void {
  let down: { id: number; x: number; y: number; at: number; over: boolean; scene: Element | null } | null = null;
  const ours = (e: Event) => !!(e.target as Element | null)?.closest?.('.encore');
  addEventListener('pointerdown', e => { down = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), over: ours(e), scene: (e.target as Element | null)?.closest?.('.frame > .scene') ?? null } : null; }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('pointerup', e => {
    if (!down || down.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || performance.now() - down.at > 700) return;
    const scene = drawing(), cat = !!scene && (down.over || down.scene === scene) && onCat(scene, e.clientX, e.clientY);
    if (now) {
      if (performance.now() - now.began <= DOUBLE) return;
      if (!cat || !now.late()) return now.fade();
      now.gone();
    }
    if (cat) void encore(scene);
  }, true);
  // The click that belongs to a tap on the entrance is not for what lies below it. Any other one is for the page, for example from a screen reader.
  addEventListener('click', e => {
    const d = down; down = null;
    if (d?.over && performance.now() - d.at < 1000) { e.preventDefault(); e.stopPropagation(); } else if (now && !d?.scene) now.fade();
  }, true);
  setTimeout(() => pictures.ahead(2, document.documentElement.dataset.entrance), 3000); // so that there is one at the first tap
}

function play(name: string, way: Way, scene: HTMLElement, art: Element): Play {
  const still = lessMovement(), host = document.body.appendChild(document.createElement('div')), View = way.View;
  render(<div class={`entrance encore ${still ? 'again opened' : 'first'} ${name}`} data-step="shown" aria-hidden="true"><div class="walk"><View /></div><div class="floor" />{!still && <div class="close" />}</div>, host);
  const box = host.firstElementChild as HTMLElement, inside = box.querySelector('.inside')!, close = box.querySelector<HTMLElement>('.close'), peek = copy(art, '-peek'), cat = catIn(peek);
  const [left, up, wide, high] = art.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number, number], feet = /translate\((\S+) (\S+)\)/.exec(cat.getAttribute('transform')!)!, r = scene.getBoundingClientRect();
  const { inside: room, ...path } = lead({ street: fit(box.querySelector('.walk')!.getBoundingClientRect(), 400, 860), spot: way.bar, cat: way.cat, size: [wide, high], seat: [Number(feet[1]) - left, Number(feet[2]) - up], end: fit(r, wide, high), scene: r });
  for (const [k, v] of Object.entries(path)) box.style.setProperty(k, v);
  box.style.setProperty('--floor-top', `${r.bottom}px`);
  // Behind the disguise. The page goes on below its drawing, so the same colour does here.
  cat.classList.add('sitter');
  const below = document.createElementNS('http://www.w3.org/2000/svg', 'path'); below.setAttribute('class', 'a-floor'); below.setAttribute('d', `M-4000 ${up + high}H4400v4000H-4000Z`); peek.append(below);
  for (const [k, v] of Object.entries({ y: room.y, height: room.height, viewBox: `0 0 ${wide} ${high}` })) inside.setAttribute(k, String(v));
  inside.replaceChildren(peek);
  // Close by, all that the page shows of it, in its final size.
  if (close) { Object.assign(close.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }); close.append(copy(art, '-close')); }

  // The toolbar of a phone comes and goes, and changes the height of the window. The street keeps its size meanwhile.
  const walk = box.querySelector<HTMLElement>('.walk')!, size = walk.getBoundingClientRect(); Object.assign(walk.style, { right: 'auto', bottom: 'auto', width: `${size.width}px`, height: `${size.height}px` });

  const began = performance.now(), off = new AbortController(), on = { signal: off.signal };
  let next = 0, opened = Infinity;
  const gone = () => { off.abort(); clearTimeout(next); host.remove(); now = null; };
  const fade = () => { if (box.dataset.step === 'fade') return; clearTimeout(next); if (box.dataset.step === 'shown') return gone(); box.dataset.step = 'fade'; next = window.setTimeout(gone, LENGTH.fade); };
  next = window.setTimeout(() => { opened = performance.now(); box.dataset.step = 'open'; if (!still) box.classList.add('go'); next = window.setTimeout(() => { box.classList.add('over'); fade(); }, still ? LENGTH.still : LENGTH.open); }, LENGTH.shown);
  addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) fade(); }, on);
  addEventListener('hashchange', gone, on); document.addEventListener('visibilitychange', gone, on);
  addEventListener('resize', () => { const n = scene.getBoundingClientRect(); if (['x', 'y', 'width', 'height'].some(k => Math.abs(n[k as 'x'] - r[k as 'x']) > 1)) gone(); }, on); // it no longer fits
  box.addEventListener('wheel', e => e.preventDefault(), { ...on, passive: false }); // the page stays where it is
  return { began, fade, gone, late: () => box.dataset.step === 'fade' || performance.now() - opened > (still ? LENGTH.still : LENGTH.open) - LATE };
}
