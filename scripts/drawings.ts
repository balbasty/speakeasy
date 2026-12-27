import { Fragment, type ComponentChildren, type VNode } from 'preact';
import * as boat from '../src/app/ui/entrances/boat.tsx';
import * as bookshop from '../src/app/ui/entrances/bookshop.tsx';
import * as bricks from '../src/app/ui/entrances/bricks.tsx';
import * as bus from '../src/app/ui/entrances/bus.tsx';
import * as cab from '../src/app/ui/entrances/cab.tsx';
import * as chips from '../src/app/ui/entrances/chips.tsx';
import * as clock from '../src/app/ui/entrances/clock.tsx';
import * as phone from '../src/app/ui/entrances/phone.tsx';
import * as pillar from '../src/app/ui/entrances/pillar.tsx';
import * as ten from '../src/app/ui/entrances/ten.tsx';
import type { Way } from '../src/app/ui/entrances/kit.tsx';

const WAYS: Record<string, Way> = { phone, cab, bus, clock, bookshop, chips, boat, ten, pillar, bricks };
const safe = (x: unknown) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** A drawing as text. Only for components without a state of their own, which all drawings of the entrances are. */
export function asText(x: ComponentChildren): string {
  if (x === null || x === undefined || typeof x === 'boolean') return '';
  if (Array.isArray(x)) return x.map(asText).join('');
  if (typeof x !== 'object') return safe(x);
  const { type, props } = x as VNode<{ children?: ComponentChildren } & Record<string, unknown>>;
  if (type === Fragment) return asText(props.children);
  if (typeof type === 'function') return asText((type as (p: unknown) => ComponentChildren)(props));
  const { children, ...rest } = props, inside = asText(children);
  const set = Object.entries(rest).filter(([k, v]) => k !== 'key' && v !== undefined && v !== null && v !== false).map(([k, v]) => ` ${k}="${v === true && !k.startsWith('aria-') ? '' : safe(v)}"`).join('');
  return inside ? `<${type}${set}>${inside}</${type}>` : `<${type}${set}/>`;
}
/** The closed scene of every entrance, by name, for the panel that shows while the app loads: see src/app/early.js. It is drawn by the same code as the one that moves. */
export const drawings = (): Record<string, string> => Object.fromEntries(Object.entries(WAYS).map(([name, { View }]) => [name, asText(View())]));

/** All of them in few letters: each tag once, and for each drawing the numbers of its tags. Most tags are in every drawing. */
export function packed(all: Record<string, string>): { tags: string[]; ways: Record<string, number[]> } {
  const at = new Map<string, number>(), number = (t: string) => { if (!at.has(t)) at.set(t, at.size); return at.get(t)!; };
  const ways = Object.fromEntries(Object.entries(all).map(([name, text]) => [name, text.split(/(?=<)/).map(number)]));
  return { tags: [...at.keys()], ways };
}
