import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { arrive, inside } from '../lib/look.ts';
import { Street } from './Scenes.tsx';

/** What the door does, and for how long (ms). The movements themselves are in styles.css. */
type Step = 'shut' | 'open' | 'fade';
const LENGTH = { first: { open: 1190, fade: 220 }, again: { open: 890, fade: 220 } };

/**
 * The street and the door, drawn over a page that is already there and usable. It never holds anyone up: any key goes straight
 * to the page, a second tap skips the rest, and a screen reader starts on the page itself.
 */
export function Entrance() {
  const [visit] = useState(arrive), [step, setStep] = useState<Step | null>(visit && (visit === 'first' ? 'shut' : 'open')), stopped = useRef(false), on = step !== null;
  useLayoutEffect(() => { const d = document.documentElement; d.classList.toggle('outside', on); if (!on) return; return () => d.classList.remove('outside'); }, [on]);
  /** Straight in, from wherever the door is. */
  const skip = () => { if (stopped.current) return; stopped.current = true; inside(); setStep('fade'); };
  const open = () => { inside(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) skip(); else setStep('open'); };
  useEffect(() => {
    if (step === null || step === 'shut' || !visit) return;
    const t = setTimeout(() => setStep(step === 'open' ? 'fade' : null), LENGTH[visit][step]);
    return () => clearTimeout(t);
  }, [step]);
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      if (e.target instanceof HTMLButtonElement && e.target.closest('.entrance') && [' ', 'Enter'].includes(e.key)) return; // the button does it
      if (step === 'shut' && e.key === 'Enter') { e.preventDefault(); open(); } else skip();
    };
    const used = (e: Event) => { if (!(e.target as Element).closest?.('.entrance')) skip(); }; // something on the page itself was used, for example with a screen reader
    addEventListener('keydown', key); addEventListener('click', used); addEventListener('hashchange', skip);
    return () => { removeEventListener('keydown', key); removeEventListener('click', used); removeEventListener('hashchange', skip); };
  }, [on, step]);

  if (!on) return null;
  return (
    <div class={`entrance ${visit}`} data-step={step} onClick={() => { if (step !== 'shut') skip(); }}>
      <div class="walk"><Street /></div>
      {visit === 'first' && <><p class="name" aria-hidden="true">Speakeasy</p><button type="button" class="btn main" onClick={e => { if (step === 'shut') { e.stopPropagation(); open(); } }}>Open</button></>}
    </div>
  );
}
