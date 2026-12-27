import { render } from 'preact';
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
const PATIENCE = 3000;
/** The second tap of a double one does not skip what the first one started. */
const DOUBLE = 400;

export const another = (ways: string[], last: string | undefined, chance: number): string => { const others = ways.filter(w => w !== last); return others[Math.floor(chance * others.length)]!; };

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

let busy = false, last: string | undefined;
/** `scene` is what the page shows of its drawing, and `at` when the cat was tapped. */
export async function encore(scene: HTMLElement, at: number): Promise<void> {
  const art = scene.querySelector('.art');
  if (busy || !art || matchMedia('(forced-colors: active)').matches) return;
  busy = true;
  try {
    const name = another(Object.keys(WAYS), last ?? document.documentElement.dataset.entrance, Math.random()), way = await WAYS[name]!();
    // The page may be another one by now, or a practice.
    if (performance.now() - at > PATIENCE || !scene.isConnected || scene.getBoundingClientRect().bottom <= 0 || document.querySelector('.entrance, .session, dialog[open]')) return;
    last = name;
    await play(name, way, scene, art);
  } finally { busy = false; }
}

function play(name: string, way: Way, scene: HTMLElement, art: Element): Promise<void> {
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

  return new Promise(done => {
    const began = performance.now(), off = new AbortController(), on = { signal: off.signal };
    let next = 0;
    const gone = () => { off.abort(); clearTimeout(next); host.remove(); done(); };
    const fade = () => { if (box.dataset.step === 'fade') return; clearTimeout(next); if (box.dataset.step === 'shown') return gone(); box.dataset.step = 'fade'; next = window.setTimeout(gone, LENGTH.fade); };
    next = window.setTimeout(() => { box.dataset.step = 'open'; if (!still) box.classList.add('go'); next = window.setTimeout(fade, still ? LENGTH.still : LENGTH.open); }, LENGTH.shown);
    addEventListener('keydown', e => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) fade(); }, on);
    addEventListener('click', e => { if (!box.contains(e.target as Node) || performance.now() - began > DOUBLE) fade(); }, on);
    addEventListener('hashchange', gone, on); addEventListener('resize', gone, on); // it no longer fits
    box.addEventListener('wheel', e => e.preventDefault(), { ...on, passive: false }); // the page stays where it is
  });
}
