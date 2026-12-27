import { useEffect, useRef, useState } from 'preact/hooks';
import type { Ear } from '../lib/ends.ts';
import { BACK } from '../lib/hands.ts';

/**
 * What both screens with turns (Talk.tsx and MockTalk.tsx) need when the microphone opens by itself: what it hears now, one thing that happens in a
 * moment, and the way back after a wrong guess. `T` is what the way back needs. `onLate` runs when it is too late for that.
 */
export function useTurns<T>(onLate: () => void) {
  const [ear, setEar] = useState<Ear | null>(null), [can, setCan] = useState(false), back = useRef<T | null>(null), timer = useRef(0), late = useRef(0), now = useRef<Ear | null>(null);
  const lapse = () => { clearTimeout(late.current); if (back.current === null) return; back.current = null; setCan(false); onLate(); };
  const quiet = () => clearTimeout(timer.current);
  useEffect(() => quiet, []);
  return {
    /** What the microphone hears, or null while it is off. */
    ear, hears: () => now.current, setEar(e: Ear | null) { now.current = e; setEar(e); },
    /** Only the last thing that was asked for happens. */
    later(run: () => void, ms: number) { quiet(); timer.current = window.setTimeout(run, ms); }, quiet,
    /** Whether “I had not finished” is offered. */
    can, holds: () => back.current !== null,
    /** The app has guessed that a turn is over. `until`: for how long, in ms, or null for as long as the screen waits for a tap. */
    offer(x: T) { clearTimeout(late.current); back.current = x; setCan(true); },
    lapseIn(ms = BACK) { clearTimeout(late.current); late.current = window.setTimeout(lapse, ms); },
    lapse,
    /** The learner takes the way back. Null when it is too late, or for the second of two taps. */
    take(): T | null { const x = back.current; clearTimeout(late.current); back.current = null; setCan(false); return x; },
  };
}
