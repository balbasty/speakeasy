import type { Leg } from '../lib/whole.ts';

/** On the result page of one skill of a whole exam: what comes next, and the way to it. */
export const Onward = ({ leg }: { leg: Leg }) => <section class="card"><h2>{leg.onward.text}</h2><p>{leg.onward.soon}</p></section>;
export const GoOn = ({ leg, main = true }: { leg: Leg; main?: boolean }) => <button type="button" class={main ? 'btn main' : 'btn'} onClick={leg.onward.go}><span class="short">{leg.onward.name}</span></button>;
