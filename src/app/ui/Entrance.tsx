import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dropPanel, isOpen, tapped } from '../lib/early.ts';
import { arrive, chosenWay, inside, lessMovement, playing } from '../lib/look.ts';
import { Street, type Way } from './entrances/kit.tsx';
import { Bays } from './Bar.tsx';

/** What the bar is hidden in this time. Each is loaded only when it is played; public/look.js chooses one and asks for it early. */
export const WAYS: Record<string, () => Promise<Way>> = {
  phone: () => import('./entrances/phone.tsx'), cab: () => import('./entrances/cab.tsx'), bus: () => import('./entrances/bus.tsx'), clock: () => import('./entrances/clock.tsx'),
  bookshop: () => import('./entrances/bookshop.tsx'), chips: () => import('./entrances/chips.tsx'), boat: () => import('./entrances/boat.tsx'), ten: () => import('./entrances/ten.tsx'), pillar: () => import('./entrances/pillar.tsx'), bricks: () => import('./entrances/bricks.tsx'),
};
/** What happens, and for how long (ms). The movements themselves are in styles.css. */
type Step = 'shut' | 'open' | 'fade';
const LENGTH = { first: { open: 1480, fade: 220 }, again: { open: 720, fade: 220 } }, STILL = 500;

/** How the walk ends: with the bar in the street exactly over the one on the home page. And how the cat gets to its stool. */
function measure(box: HTMLElement, { bar: [x, y, w], cat }: Way) {
  const walk = box.querySelector<HTMLElement>('.walk')!, fit = (e: Element, w: number, h: number) => { const r = e.getBoundingClientRect(), s = Math.min(r.width / w, r.height / h); return { s, x: r.x + (r.width - w * s) / 2, y: r.bottom - h * s }; }; // both are drawn as wide or as high as fits, in the middle, at the bottom
  const street = fit(walk, 400, 860), home = document.querySelector('.scene .bar'), k = w / 400, stool = { x: x + 200 * k - cat[0], y: y + 278 * k - cat[1] };
  box.style.setProperty('--stool', `translate(${stool.x}px, ${stool.y}px) scale(${k})`);
  box.style.setProperty('--leap', `translate(${stool.x * 0.7}px, ${stool.y * 0.8 - 24}px) scale(${0.35 + 0.65 * k + 0.2})`);
  if (!home) return;
  box.style.setProperty('--floor-top', `${home.getBoundingClientRect().bottom}px`);
  const end = fit(home, 400, 380), s = end.s / (street.s * k);
  // The same bar once more at its final size, growing in step with the street: Safari enlarges the street as a picture, which is not sharp.
  const close = box.querySelector<HTMLElement>('.close')!.style;
  close.left = `${end.x}px`; close.top = `${end.y}px`; close.width = `${400 * end.s}px`; close.height = `${380 * end.s}px`;
  box.style.setProperty('--away', `translate(${street.x + x * street.s - end.x}px, ${street.y + (y - 26) * street.s - end.y}px) scale(${1 / s})`);
  box.style.setProperty('--home', `translate(${end.x - (street.x + x * street.s) * s}px, ${end.y - (street.y + (y - 26) * street.s) * s}px) scale(${s})`);
}

/**
 * A street, and something in it that hides the bar, drawn over a page that is already there and usable. It never holds anyone up:
 * any key goes straight to the page, a second tap skips the rest, and a screen reader starts on the page itself.
 * The same street, closed, is on the screen before this has loaded (../early.js). It lies on top until the drawing here is ready, so nothing jumps.
 */
export function Entrance() {
  const [visit] = useState(arrive), [name] = useState(() => chosenWay(Object.keys(WAYS))), [way, setWay] = useState<Way | null>(null), [still] = useState(lessMovement);
  const [hasty] = useState(() => visit === 'again' && tapped()), [step, setStep] = useState<Step | null>(visit && (visit === 'first' ? 'shut' : hasty ? null : 'open')), stopped = useRef(false), box = useRef<HTMLDivElement>(null), on = step !== null;
  useLayoutEffect(() => { const d = document.documentElement; d.classList.toggle('outside', on); if (!on) return; return () => d.classList.remove('outside'); }, [on]);
  /** Straight in, from wherever we are. */
  const skip = () => { if (stopped.current) return; stopped.current = true; inside(); if (!way) dropPanel(true); setStep(way ? 'fade' : null); };
  const open = () => { inside(); if (still) skip(); else setStep('open'); };
  useEffect(() => { if (on) WAYS[name]!().then(w => { setWay(w); playing(name); }, skip); }, []); // if it cannot be had, nobody waits for it
  useLayoutEffect(() => { if (hasty) { inside(); dropPanel(true); } else if (way || !visit) dropPanel(); }, [way]);
  useEffect(() => { if (!on || (way && step === 'shut')) isOpen(); }, [on, way, step]);
  useLayoutEffect(() => { if (way && step === 'open' && !still && box.current) measure(box.current, way); }, [way, step]);
  useEffect(() => {
    if (step === null || step === 'shut' || !visit || (step === 'open' && !way)) return;
    const t = setTimeout(() => setStep(step === 'open' ? 'fade' : null), still && step === 'open' ? STILL : LENGTH[visit][step]);
    return () => clearTimeout(t);
  }, [step, way]);
  // Before the next picture, so that a key never meets the listener of a moment ago.
  useLayoutEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      if (e.target instanceof HTMLButtonElement && e.target.closest('.entrance') && [' ', 'Enter'].includes(e.key)) return; // the button does it
      if (step === 'shut' && e.key === 'Enter') { e.preventDefault(); open(); } else skip();
    };
    const used = (e: Event) => { const at = e.target as Element, early = at.closest?.('#early'); if (early ? visit === 'again' : !at.closest?.('.entrance')) skip(); }; // something on the page itself was used, for example with a screen reader
    addEventListener('keydown', key); addEventListener('click', used); addEventListener('hashchange', skip);
    return () => { removeEventListener('keydown', key); removeEventListener('click', used); removeEventListener('hashchange', skip); };
  }, [on, step, way]);

  if (!on) return null;
  const View = way?.View, moving = View && step !== 'shut' && (still ? visit === 'again' && 'opened' : 'go');
  return (
    <div ref={box} class={`entrance ${visit} ${name} ${moving || ''}`} data-step={step} onClick={() => { if (step !== 'shut') skip(); }}>
      <div class="walk">{View ? <View /> : <Street />}</div><div class="floor" />{View && !still && <div class="close"><Bays id="close" bays={1} /></div>}
      {visit === 'first' && <><p class="name" aria-hidden="true">Speakeasy</p><button type="button" class="btn main" onClick={e => { if (step === 'shut') { e.stopPropagation(); open(); } }}>Open</button></>}
    </div>
  );
}
