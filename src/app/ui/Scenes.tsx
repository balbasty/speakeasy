import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Phase } from '../lib/types.ts';

/**
 * Our own flat drawings of one small bar, in the manner of a poster: a few solid colours, no outlines, one darker tone for shade.
 * Every shape takes its colour from a class, so that the light version recolours the same drawing (styles.css).
 * The rule of the light: what is inside a lamp's cone is the same drawing again in its lit colours, cut out along the cone.
 *
 * Each drawing goes on far beyond its box on both sides, so that it fills a screen of any width without being cut or stretched.
 */
export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const Art = ({ name, box, fit = 'xMidYMax meet', children }: { name: string; box: string; fit?: string; children: ComponentChildren }) =>
  <svg class={`art ${name}`} viewBox={box} preserveAspectRatio={fit} aria-hidden="true">{children}</svg>;

/** A hanging lamp. Its mouth is 56 wide, at (x, y). */
export const Lamp = ({ x, y, cord = -900 }: { x: number; y: number; cord?: number }) => <>
  <path class="a-cord" d={`M${x} ${cord}V${y - 30}`} />
  <path class="a-shade" d={`M${x - 5} ${y - 34}h10v10h-10Z`} />
  <path class="a-lamp" d={`M${x - 28} ${y}a28 26 0 0 1 56 0Z`} />
  <path class="a-dim" d={`M${x + 8} ${y - 24.900}a28 26 0 0 1 20 24.900h-13q1 -14 -7 -24.900Z`} />
  <path class="a-bulb" d={`M${x - 11} ${y}a11 9 0 0 0 22 0Z`} />
</>;

/* ---------- Bottles and glasses. The base is at (0, 0). ---------- */
type Kind = 'wine' | 'gin' | 'round' | 'tall' | 'bell' | 'jar';
const BOTTLE: Record<Kind, [body: string, dim: string, extra: string, tag: string]> = {
  wine: ['M-9 0V-27C-9 -35 -4 -36 -4 -43V-54H4V-43C4 -36 9 -35 9 -27V0Z', 'M4 0V-43C4 -36 9 -35 9 -27V0Z', 'M-5 -56h10v8h-10Z', 'M-9 -23h18v12h-18Z'],
  gin: ['M-12 0V-27Q-12 -32 -7 -32H-4V-41H4V-32H7Q12 -32 12 -27V0Z', 'M6 0V-32H7Q12 -32 12 -27V0Z', 'M-5 -46h10v7h-10Z', 'M-7 -22h11v13h-11Z'],
  round: ['M-8 0H8C19 -7 17 -28 4 -31V-46H-4V-31C-17 -28 -19 -7 -8 0Z', 'M4 0H8C19 -7 17 -28 4 -31Q12 -16 4 0Z', 'M-5 -50h10v7h-10Z', ''],
  tall: ['M-7 0V-39L-3 -46V-58H3V-46L7 -39V0Z', 'M3 0V-46L7 -39V0Z', 'M-4 -61h8v8h-8Z', 'M-7 -31h14v5h-14Z'],
  bell: ['M-15 0C-15 -17 -5 -19 -4 -33H4C5 -19 15 -17 15 0Z', 'M5 0Q8 -14 4 -33C5 -19 15 -17 15 0Z', 'M-6 -39a6 6 0 1 1 12 0 6 6 0 0 1 -12 0ZM-6 -34h12v3h-12Z', ''],
  jar: ['M-9 0V-19H9V0Z', 'M4 0V-19H9V0Z', 'M-10 -23h20v5h-20Z', ''],
};
type Hue = 'cool' | 'cream' | 'light' | 'hot' | 'deep' | 'sweet';
export const Bottle = ({ x, y, k, c, top = 'deep', tag = 'cream' }: { x: number; y: number; k: Kind; c: Hue; top?: Hue; tag?: Hue }) => {
  const [body, dim, extra, label] = BOTTLE[k];
  return <g transform={`translate(${x} ${y})`}><path class={`a-${c}`} d={body} />{label && <path class={`a-${tag}`} d={label} />}<path class="a-dim" d={dim} /><path class={`a-${top}`} d={extra} /></g>;
};
/** A shallow glass on a stem, with something in it. */
const Coupe = ({ x, y, c = 'hot' }: { x: number; y: number; c?: Hue }) => <g transform={`translate(${x} ${y})`}><path class="a-glass" d="M-15 -30H15C14 -18 6 -14 1.500 -13V-3H9V0H-9V-3H-1.500V-13C-6 -14 -14 -18 -15 -30Z" /><path class={`a-${c}`} d="M-12.500 -26H12.500C11 -19 5 -16.500 0 -16.500S-11 -19 -12.500 -26Z" /></g>;
export const Tumbler = ({ x, y, c = 'light' }: { x: number; y: number; c?: Hue }) => <g transform={`translate(${x} ${y})`}><path class="a-glass" d="M-10 -24H10L8 0H-8Z" /><path class={`a-${c}`} d="M-8.300 -13H8.300L7.300 -2.500H-7.300Z" /></g>;

/* ---------- The cat, who gets in everywhere ---------- */
export const HEAD = 'M-14 -45C-15 -52 -13 -57 -12 -70L-4 -62Q0 -63 4 -62L12 -70C13 -57 15 -52 14 -45C12 -38 6 -36 0 -36S-12 -38 -14 -45Z';
const BODY = 'M-17 0C-21 -18 -12 -28 -9 -42H9C12 -28 21 -18 17 0Z';
/** Seated, seen from the front. At the entrance it is the first one in: it goes to the very stool where the bar draws it from behind. */
export const CatFront = ({ x, y, flip }: { x: number; y: number; flip?: boolean }) => <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
  <path class="a-tail" d="M12 -4C30 -1 36 -12 29 -24" /><path class="a-cat" d={BODY} /><path class="a-hot" d="M-9.500 -39H9.500L10.300 -34.500H-10.300Z" /><path class="a-cat" d={HEAD} />
  <g class="eyes"><ellipse class="a-light" cx="-6" cy="-50" rx="3.200" ry="3.800" /><ellipse class="a-light" cx="6" cy="-50" rx="3.200" ry="3.800" /><path class="a-cat" d="M-6.800 -54h1.600v8h-1.600ZM5.200 -54h1.600v8h-1.600Z" /></g>
  <path class="shut" d="M-9 -49q3 2.600 6 0M3 -49q3 2.600 6 0" />
</g>;
/** On a stool, seen from behind: looking at the bottles. */
const CatBack = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}>
  <path class="a-tail hang" d="M10 -5C24 -4 25 8 23 22S28 42 36 38" /><path class="a-cat" d={BODY} /><path class="a-hot" d="M-9.500 -39H9.500L10.300 -34.500H-10.300Z" /><path class="a-cat" d={HEAD} />
</g>;
/** Asleep, curled up. */
export const CatAsleep = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}>
  <path class="a-cat" d="M-32 0C-40 -16 -20 -31 4 -30C28 -29 40 -14 34 0Z" /><path class="a-cat" d="M-42 -4C-44 -12 -42 -16 -42 -26L-34 -20Q-29 -21 -24 -20L-17 -26C-17 -16 -14 -10 -18 -3C-24 2 -36 2 -42 -4Z" />
  <path class="shut" d="M-37 -10q2.500 2.500 5 0M-27 -10q2.500 2.500 5 0" /><path class="a-tail" d="M31 -4C20 3 2 0 -10 -1" />
</g>;

/* ---------- The bar: one bay every 210, a lamp between two bays ---------- */
const STEP = 210, COUNTER = 262, FLOOR = 372;
const ARCH = 'M-88 262V140A88 88 0 0 1 88 140V262Z';
const A = 128, B = 201;
const Niche = () => <>
  <path class="a-niche" d={ARCH} /><path class="a-niche2" d="M-88 262V140A88 88 0 0 1 20 54.300A88 88 0 0 0 -74 140V262Z" />
  <path class="a-shelf" d={`M-87.200 ${A}h174.400v6h-174.400ZM-88 ${B}h176v6h-176Z`} />
</>;
type Row = [x: number, kind: Kind, colour: Hue, top?: Hue, tag?: Hue][];
/** What stands on the two shelves of a bay. On a wide screen many bays show, so there are enough of these not to look copied. */
const SHELVES: [upper: Row, lower: Row][] = [
  [[[-54, 'gin', 'cool'], [-28, 'wine', 'deep', 'light'], [-2, 'tall', 'cream', 'hot', 'cool'], [25, 'bell', 'light'], [56, 'jar', 'sweet']], [[-62, 'round', 'cream', 'cool'], [-33, 'tall', 'cool'], [-10, 'wine', 'light'], [18, 'wine', 'cool', 'cream'], [53, 'gin', 'cream', 'hot', 'deep']]],
  [[[-58, 'jar', 'cream', 'hot'], [-32, 'round', 'cool'], [-4, 'tall', 'light'], [18, 'tall', 'cream', 'hot', 'cool'], [46, 'gin', 'cool']], [[-66, 'wine', 'deep', 'hot'], [-44, 'wine', 'deep', 'hot'], [-14, 'bell', 'light'], [22, 'gin', 'cream', 'cool', 'hot'], [56, 'round', 'sweet']]],
  [[[-56, 'tall', 'sweet', 'deep'], [-38, 'tall', 'sweet', 'deep'], [48, 'round', 'light']], [[40, 'jar', 'cool', 'cream'], [64, 'jar', 'light', 'hot']]],
  [[[-54, 'bell', 'cool', 'light'], [-22, 'gin', 'light', 'deep'], [8, 'gin', 'light', 'deep'], [44, 'wine', 'cream', 'hot', 'cool']], [[42, 'tall', 'cool'], [62, 'tall', 'cream', 'hot', 'light']]],
  [[[-50, 'round', 'sweet'], [-18, 'jar', 'cream'], [6, 'jar', 'cream'], [40, 'bell', 'cool', 'hot']], [[-64, 'gin', 'deep', 'light'], [-34, 'round', 'light'], [-4, 'wine', 'cool', 'light'], [18, 'wine', 'cool', 'light'], [40, 'wine', 'cool', 'light'], [64, 'jar', 'sweet', 'deep']]],
  [[[-58, 'wine', 'cream', 'hot', 'cool'], [-34, 'wine', 'cream', 'hot', 'cool'], [0, 'round', 'light'], [32, 'tall', 'cool'], [54, 'jar', 'cream', 'cool']], [[-58, 'bell', 'sweet', 'hot'], [-22, 'jar', 'cool', 'light'], [4, 'gin', 'cream', 'deep', 'light'], [36, 'tall', 'light'], [58, 'tall', 'light']]],
  [[[-60, 'jar', 'light', 'cream'], [-34, 'gin', 'cream', 'cool', 'hot'], [30, 'wine', 'deep', 'hot'], [54, 'wine', 'deep', 'light']], [[-52, 'round', 'cool', 'light'], [-16, 'bell', 'cream', 'light'], [20, 'round', 'cream', 'hot'], [56, 'gin', 'cool', 'deep']]],
];
export const Books = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path class="a-cool" d="M0 -38h9v38h-9Z" /><path class="a-cream" d="M9 -34h12v34h-12Z" /><path class="a-deep" d="M21 -40h8v40h-8Z" /><path class="a-light" d="M30 -1l9 -33 8 2.200 -9 33Z" /><path class="a-dim" d="M0 -30h9v4h-9ZM9 -8h12v4h-12ZM21 -32h8v4h-8Z" /></g>;
const Radio = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path class="a-cool" d="M0 -30q0 -8 8 -8h54q8 0 8 8v27h-70Z" /><path class="a-deep" d="M6 -3h8v3h-8ZM56 -3h8v3h-8Z" /><path class="a-deep" d="M8 -31h26v3h-26ZM8 -25h26v3h-26ZM8 -19h26v3h-26ZM8 -13h26v3h-26Z" /><path class="a-cream" d="M40 -31h22v9h-22Z" /><path class="a-light" d="M41 -14a4 4 0 1 1 8 0 4 4 0 0 1 -8 0ZM53 -14a4 4 0 1 1 8 0 4 4 0 0 1 -8 0Z" /><path class="a-hot" d="M53 -31h2v9h-2Z" /></g>;
const Plant = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path class="a-cool" d="M0 -16C-22 -18 -26 -32 -24 -44C-10 -42 -2 -32 0 -16ZM0 -16C-6 -34 0 -48 8 -56C16 -44 12 -28 0 -16ZM0 -16C4 -30 14 -38 26 -38C26 -24 14 -16 0 -16Z" /><path class="a-dim" d="M0 -16C-6 -34 0 -48 8 -56C6 -42 4 -28 0 -16Z" /><path class="a-cream" d="M-13 -18h26l-4 18h-18Z" /><path class="a-dim" d="M4 -18h9l-4 18h-7Z" /></g>;
const Bottles = ({ n }: { n: number }) => <>
  {SHELVES[n]!.map((row, i) => row.map(([x, k, c, top, tag]) => <Bottle key={`${i} ${x}`} x={x} y={i ? B : A} k={k} c={c} top={top} tag={tag} />))}
  {n === 2 && <><Plant x={2} y={A} /><Books x={-68} y={B} /><Tumbler x={-2} y={B} /></>}{n === 3 && <Radio x={-62} y={B} />}{n === 6 && <Plant x={-2} y={A} />}
</>;
/** Hung on the wall in place of shelves: a boat at sea, and a window on the night. The middle is at (0, 0). */
const Picture = () => <><path class="a-cream" d="M-37 -30H37V30H-37Z" /><path class="a-cool" d="M-31 -24H31V24H-31Z" /><path class="a-light" d="M-23 -14a6 6 0 1 1 12 0 6 6 0 0 1 -12 0Z" /><path class="a-deep" d="M-31 12H31V24H-31Z" /><path class="a-cream" d="M7 8V-18l16 26ZM4 8V-12l-11 20Z" /><path class="a-hot" d="M-11 10h38q-3 7 -9 7h-20q-6 0 -9 -7Z" /></>;
const Pane = () => <><path class="a-top" d="M-34 26V-26a34 34 0 0 1 68 0v52Z" /><path class="a-sky" d="M-29 20V-26a29 29 0 0 1 58 0v46Z" /><circle class="a-moon" cx="12" cy="-26" r="9" /><path class="a-far" d="M-29 20V4h14v-9h12v14h16v-8h16v19Z" /><path class="a-light" d="M-11 0h4v5h-4ZM18 6h4v5h-4Z" /><path class="a-top" d="M-2 -58h4v80h-4ZM-40 22h80v7h-80Z" /></>;
const Stool = ({ x }: { x: number }) => <g transform={`translate(${x} 0)`}>
  <path class="a-metal" d="M-3 312h6v76h-6ZM-19 350h38v5h-38ZM-22 392q0 -8 8 -8h28q8 0 8 8Z" />
  <path class="a-seat" d="M-27 306q0 -9 9 -9h36q9 0 9 9v3q0 6 -6 6h-42q-6 0 -6 -6Z" /><path class="a-dim" d="M-27 307h54v2q0 6 -6 6h-42q-6 0 -6 -6Z" />
</g>;

/** Each bay in turn: shelves, by number, or something on the wall. The middle one is behind the cat. */
const BAYS = [1, 'pane', 4, 5, 'picture', 2, 0, 1, 3, 'pane', 6, 4, 'picture'] as const;
const bayOf = (i: number) => BAYS[i + 6] ?? 0;
/** What is on the counter in front of a bay, and between two bays. */
const Served = ({ n }: { n: number }) => [
  <><path class="a-light" d="M34 238a9 8 0 0 1 18 0a9 8 0 0 1 18 0Z" /><path class="a-cool" d="M28 237h48q-3 19 -18 19h-12q-15 0 -18 -19Z" /></>,
  <><Tumbler x={-40} y={256} /><Tumbler x={-14} y={256} /><Bottle x={46} y={256} k="bell" c="cream" top="light" /></>,
  <><Plant x={-44} y={256} /><Coupe x={36} y={256} c="light" /></>,
  <Bottle x={38} y={256} k="gin" c="cream" top="hot" tag="cool" />,
][n]!;
/** A phone held upright shows one bay and the edges of the next two. Drawing only those saves a slow one some time. */
function useBays(): number {
  const count = () => (innerWidth <= 480 ? 2 : 6), [bays, set] = useState(count);
  useEffect(() => { const on = () => set(count()); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  return bays;
}
/** The bar. The floor has the colour of the page, so the page goes on where the drawing ends. `id` keeps two drawings on one page apart. */
export function Bar({ id = 'bar', only }: { id?: string; only?: number }) {
  const most = useBays(), bays = only ?? most, at = range(-bays, bays), nth = (i: number, n: number) => ((i % n) + n) % n, x = (i: number) => 200 + i * STEP, lamp = (i: number) => x(i) + STEP / 2, W = 1700;
  const room = <>
    <path class="a-wall" d={`M${-W} -900H${W + 400}V${FLOOR}H${-W}Z`} />
    {at.map(i => typeof bayOf(i) === 'number' && <use key={i} href={`#${id}-niche`} x={x(i)} />)}
    <path class="a-counter" d={`M${-W} ${COUNTER}H${W + 400}V${FLOOR}H${-W}Z`} />
    {at.map(i => <path key={i} class="a-counter2" d={`M${x(i) - 88} 284h80v66h-80ZM${x(i) + 8} 284h80v66h-80Z`} />)}
    <path class="a-kick" d={`M${-W} 360H${W + 400}V${FLOOR}H${-W}Z`} />
    <path class="a-floor" d={`M${-W} ${FLOOR}H${W + 400}V900H${-W}Z`} />
  </>;
  return (
    <Art name="bar" box="0 20 400 380">
      <defs><g id={`${id}-niche`}><Niche /></g></defs>
      <clipPath id={`${id}-light`}>{at.map(i => <path key={i} d={`M${lamp(i) - 26} 96h52L${lamp(i) + 92} ${FLOOR + 14}a92 10 0 0 1 -184 0Z`} />)}</clipPath>
      {room}
      <path class="a-ceil" d={`M${-W} -900H${W + 400}V34H${-W}Z`} />
      <g class="lit" clip-path={`url(#${id}-light)`}>{room}</g>
      {at.map(i => { const b = bayOf(i); return <g key={i} transform={`translate(${x(i)} 0)`}>{typeof b === 'number' ? <Bottles n={b} /> : <g transform="translate(0 150) scale(1.4)">{b === 'pane' ? <Pane /> : <Picture />}</g>}</g>; })}
      <path class="a-top" d={`M${-W} 256H${W + 400}V268H${-W}Z`} /><path class="a-dim" d={`M${-W} 268H${W + 400}V274H${-W}Z`} />
      {at.map(i => <Lamp key={i} x={lamp(i)} y={96} />)}
      {at.map(i => <g key={i}><g transform={`translate(${x(i)} 0)`}><Served n={nth(i, 4)} /></g>{nth(i, 3) === 2 ? <Tumbler x={lamp(i) - 4} y={256} c="cool" /> : <Coupe x={lamp(i) - 6} y={256} c={nth(i, 3) ? 'light' : 'hot'} />}</g>)}
      {at.map(i => <g key={i}>{nth(i, 5) !== 3 && <Stool x={x(i)} />}{nth(i, 4) !== 2 && <Stool x={lamp(i)} />}</g>)}
      <g class="sitter"><CatBack x={200} y={298} /></g>
    </Art>
  );
}

/* ---------- The table for two ---------- */
export type Turn = 'examiner' | 'you' | 'wait';
const Armchair = ({ flip }: { flip?: boolean }) => <g transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
  <path class="a-metal" d="M78 294h7l-3 22h-6ZM146 294h7l2 22h-6Z" />
  <path class="a-seat" d="M66 192q-1 -20 16 -20q16 0 18 18l6 60h40q12 0 12 12v26q0 10 -10 10h-66q-10 0 -11 -10Z" />
  <path class="a-dim" d="M100 250h46q12 0 12 12v26q0 10 -10 10h-50q-12 0 -12 -12v-22q0 -14 14 -14Z" />
</g>;
const Two = () => <>
  <path class="a-floor" d="M-2000 296H2400V900H-2000Z" />
  <Armchair /><Armchair flip />
</>;
/** Looks the same in and out of the light, so it is drawn once, in front. */
const Top = () => <>
  <path class="a-metal" d="M196 226h8v84h-8ZM172 318q0 -10 10 -10h36q10 0 10 10Z" />
  <path class="a-top" d="M142 218h116v9h-116Z" /><path class="a-dim" d="M150 227h100l-6 5h-88Z" />
  <Tumbler x={172} y={218} c="cool" /><Tumbler x={228} y={218} c="cool" />
</>;
/** The lamp hangs from the ceiling at (200, CEIL) and leans towards the one who speaks: -1 is the examiner, 1 is you. */
const CEIL = -150, LEAN = 12.500, SIDE: Record<Turn, number> = { examiner: -1, wait: 0, you: 1 };
export function beam(side: number): string {
  const a = -side * LEAN * Math.PI / 180, at = (x: number, y: number) => `${(200 + x * Math.cos(a) - y * Math.sin(a)).toFixed(1)} ${(CEIL + x * Math.sin(a) + y * Math.cos(a)).toFixed(1)}`, x = 200 + side * 93;
  return `M${at(-26, 66 - CEIL)}L${at(26, 66 - CEIL)}L${(x + 104).toFixed(1)} 312a104 14 0 0 1 -208 0Z`;
}
/** How far a swing has come, from 0 to 1. It goes a little too far and comes back, as a hanging lamp does. */
export const swing = (t: number) => (t >= 1 ? 1 : 1 - Math.exp(-5.500 * t) * Math.cos(5.200 * t) * (1 - t * t));
const SWING_MS = 900;
/** Moves the lamp and its light to whoever's turn it is. Drawn frame by frame, because browsers do not agree on moving a cut-out. */
function useSwing(turn: Turn) {
  const light = useRef<SVGPathElement>(null), lamp = useRef<SVGGElement>(null), at = useRef(SIDE[turn]), first = useRef(true);
  useLayoutEffect(() => {
    const from = at.current, to = SIDE[turn], start = performance.now(); let frame = 0;
    const put = (s: number) => { at.current = s; light.current?.setAttribute('d', beam(s)); lamp.current?.setAttribute('transform', `rotate(${(-s * LEAN).toFixed(2)} 200 ${CEIL})`); };
    if (first.current || matchMedia('(prefers-reduced-motion: reduce)').matches) { first.current = false; put(to); return; }
    const step = (now: number) => { const t = Math.max(0, now - start) / SWING_MS; put(from + (to - from) * swing(t)); if (t < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [turn]);
  return { light, lamp };
}
const Bubble = ({ flip }: { flip?: boolean }) => <g class="bubble" transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
  <path class="a-cream" d="M22 88h76q8 0 8 8v38q0 8 -8 8h-18v16l-16 -16h-42q-8 0 -8 -8v-38q0 -8 8 -8Z" />
  {[12, 24, 16, 28, 14].map((h, i) => <path key={i} class="a-deep bar" d={`M${33.500 + i * 12} ${115 - h / 2}h5v${h}h-5Z`} />)}
</g>;
/** Two chairs under one lamp. The light falls on the one whose turn it is to speak. */
export function Table({ turn, talking }: { turn: Turn; talking: boolean }) {
  const { light, lamp } = useSwing(turn);
  return (
    <Art name="table" box="0 -24 400 356">
      <clipPath id="beam"><path ref={light} /></clipPath>
      <path class="a-wall" d="M-2000 -900H2400V296H-2000Z" /><path class="a-ceil" d={`M-2000 -900H2400V${CEIL}H-2000Z`} />
      {/* round the table: above it on a tall screen, beside it on a wide one */}
      <g class="high"><g transform="translate(56 -62)"><Picture /></g><g transform="translate(344 -66)"><Pane /></g></g>
      {[-1, 1].map(d => <g key={d}>{[0, 1].map(i => <g key={i} transform={`translate(${200 + d * (390 + i * 420)} 34)`}><Niche /><Bottles n={d < 0 ? i + 1 : 4 - i} /></g>)}<g transform={`translate(${200 + d * 600} 130) scale(1.4)`}>{d < 0 ? <Pane /> : <Picture />}</g></g>)}
      <Two />
      <g class="lit" clip-path="url(#beam)"><path class="a-wall" d="M-900 -900H1300V900H-900Z" /><Two /></g>
      <Top />
      <g ref={lamp}><Lamp x={200} y={66} cord={CEIL} /></g>
      <CatFront x={370} y={308} flip />
      {talking && <Bubble key={turn} flip={turn === 'you'} />}
    </Art>
  );
}

/* ---------- The corner seat ---------- */
const Bench = () => <>
  <path class="a-wall" d="M-4000 -900H4400V400H-4000Z" />
  <path class="a-floor" d="M-4000 262H4400V900H-4000Z" />
  {range(-40, 44).map(i => <g key={i}><path class="a-seat" d={`M${i * 54} 216V146Q${i * 54 + 27} 118 ${i * 54 + 54} 146V216Z`} /><path class="a-dim" d={`M${i * 54 + 48} 216V140.500l6 5.500V216Z`} /></g>)}
  <path class="a-seat" d="M-4000 200H4400V226H-4000Z" /><path class="a-seat2" d="M-4000 226H4400V262H-4000Z" />
</>;
export function Corner() {
  const beam = 'M196 74H248L330 266a104 12 0 0 1 -216 0Z';
  return (
    <Art name="corner" box="0 0 400 288">
      <clipPath id="corner-beam"><path d={beam} /></clipPath>
      <Bench />
      <g class="lit" clip-path="url(#corner-beam)"><Bench /></g>
      {/* a window on the street, and a picture of the sea */}
      <g transform="translate(68 82)"><Pane /></g><g transform="translate(333 66)"><Picture /></g>
      <g transform="translate(-170 74)"><Picture /></g><g transform="translate(560 82)"><Pane /></g><g transform="translate(-440 82)"><Pane /></g><g transform="translate(860 70)"><Picture /></g>
      <CatAsleep x={354} y={202} />
      <Lamp x={222} y={74} />
      <path class="a-metal" d="M218 198h8v76h-8ZM192 280q0 -10 10 -10h40q10 0 10 10Z" />
      <path class="a-top" d="M146 190h152v9h-152Z" /><path class="a-dim" d="M156 199h132l-6 5h-120Z" />
      <path class="a-cool" d="M168 178h62v12h-62Z" /><path class="a-cream" d="M172 180.500h58v7h-58Z" /><path class="a-deep" d="M174 168h50v10h-50Z" /><path class="a-cream" d="M174 170h47v6h-47Z" />
      <path class="a-light" d="M184 163l40 -5 .5 4 -40 5ZM184 163l-6 2.800 6.500 1.200Z" />
      <Coupe x={264} y={190} />
    </Art>
  );
}

/* ---------- The street. The entrances are in ui/entrances. ---------- */
const BRICKS: [number, number][] = [[54, 300], [84, 300], [69, 314], [300, 288], [330, 288], [315, 302], [343, 302], [330, 316], [52, 452], [82, 452], [67, 466], [97, 466], [322, 436], [337, 450], [307, 450], [322, 464], [62, 600], [92, 600], [77, 614], [310, 566], [340, 566], [325, 580], [84, 388], [328, 640], [313, 654], [140, 330], [155, 344], [262, 338], [96, 536], [81, 550], [296, 516],
  [-40, 300], [-66, 300], [-53, 314], [-300, 420], [-274, 420], [-287, 434], [-60, 610], [-34, 610], [-47, 624], [-250, 690], [-224, 690], [-330, 560], [-304, 560], [-317, 574], [420, 420], [446, 420], [433, 434], [640, 330], [666, 330], [653, 344], [610, 640], [636, 640], [623, 654], [440, 690], [466, 690], [700, 520], [726, 520], [713, 534]]; // the second lot shows on wide screens only
/** The street wall. Drawn twice: by night, and in the light of the lamp. */
export const Wall = () => <>
  <path class="a-wall" d="M-4000 262H4400V740H-4000Z" />
  {BRICKS.map(([x, y]) => <path key={`${x} ${y}`} class="a-wall2" d={`M${x} ${y}h26v10h-26Z`} />)}
  <path class="a-ground" d="M-4000 734H4400V1500H-4000Z" />
</>;
/** The frame and the step of the plain door. */
const Frame = () => <>
  <path class="a-stone" d="M112 398H288V722H112Z" />
  <path class="a-ground2" d="M96 720H304V734H96Z" />
</>;
const Front = () => <><Wall /><Frame /></>;
/** A dark window with a lintel and a sill, on either side of the door. On a phone they are out of sight. */
export const Window = ({ x, lit }: { x: number; lit?: boolean }) => <g transform={`translate(${x} 0)`}><path class="a-stone" d="M-58 384H58V398H-58ZM-62 574H62V588H-62ZM-46 398H46V574H-46Z" /><path class="a-far" d="M-38 406H-4V482H-38ZM4 406H38V482H4ZM-38 490H-4V566H-38ZM4 490H38V566H4Z" />{lit && <path class="a-light" d="M4 490H38V566H4Z" />}</g>;
const Leaf = () => <>
  <path class="a-door" d="M128 414H272V720H128Z" /><path class="a-door2" d="M142 540h52v164h-52ZM206 540h52v164h-52ZM142 430h116v28h-116Z" />
  <path class="a-stone" d="M156 474h88v40h-88Z" />
  <circle class="a-light" cx="256" cy="528" r="5.500" />
</>;
export const CONE = 'M168 358H232L392 744a192 24 0 0 1 -384 0Z';
/* ---------- Low pictures for the quieter pages ---------- */
const Ledge = () => <>
  <path class="a-wall" d="M-2000 -900H2400V400H-2000Z" /><path class="a-counter" d="M-2000 126H2400V400H-2000Z" /><path class="a-kick" d="M-2000 146H2400V400H-2000Z" />
</>;
/** Progress: a long shelf, with the cat asleep in the warm place. */
export function Shelf() {
  return (
    <Art name="shelf" box="0 0 400 150">
      <clipPath id="shelf-light"><path d="M174 46H226L272 150H128Z" /></clipPath>
      <Ledge /><g class="lit" clip-path="url(#shelf-light)"><Ledge /></g>
      <path class="a-top" d="M-2000 120H2400V128H-2000Z" />
      <Lamp x={200} y={46} /><CatAsleep x={204} y={120} />
      <Books x={30} y={120} /><Bottle x={96} y={120} k="round" c="hot" top="cream" /><Plant x={330} y={120} /><Bottle x={372} y={120} k="gin" c="cream" top="cool" tag="hot" />
      {/* further along, on wide screens */}
      <g transform="translate(-130 0)"><Radio x={-34} y={120} /><g transform="translate(0 40) scale(.8)"><Picture /></g><Bottle x={70} y={120} k="tall" c="light" /><Bottle x={92} y={120} k="tall" c="sweet" /><Bottle x={-76} y={120} k="bell" c="cool" top="light" /></g>
      <g transform="translate(530 0)"><Bottle x={-66} y={120} k="jar" c="cream" top="hot" /><Bottle x={-40} y={120} k="jar" c="light" top="cream" /><g transform="translate(20 54) scale(.8)"><Pane /></g><Books x={78} y={120} /><Tumbler x={128} y={120} c="cool" /></g>
      <g transform="translate(-430 0)"><Plant x={-50} y={120} /><Bottle x={20} y={120} k="wine" c="hot" top="light" /><Bottle x={44} y={120} k="gin" c="cool" /><Bottle x={150} y={120} k="round" c="cream" top="hot" /></g>
      <g transform="translate(830 0)"><Coupe x={-60} y={120} /><Coupe x={-24} y={120} c="light" /><Plant x={60} y={120} /><Bottle x={-140} y={120} k="bell" c="sweet" top="hot" /></g>
    </Art>
  );
}
/** Privacy, and a page that does not exist: the door is shut, and so is the slot in it. */
export function Doorstep() {
  return (
    <Art name="doorstep" box="0 316 400 434">
      <clipPath id="step-light"><path d={CONE} /></clipPath>
      <Front />{range(0, 9).map(i => <g key={i}><Window x={-150 - i * 280} lit={i % 3 === 0} /><Window x={550 + i * 280} lit={i % 4 === 1} /></g>)}
      <g class="lit" clip-path="url(#step-light)"><Front /></g>
      <Leaf /><g class="lit" clip-path="url(#step-light)"><Leaf /></g><path class="a-door2" d="M166 483h68v22h-68Z" />
      <Lamp x={200} y={358} cord={328} />
      <CatFront x={334} y={742} />
    </Art>
  );
}

/* ---------- One small picture for each kind of exercise. Its colour stands for that part everywhere. ---------- */
type Pictured = Phase | 'mock' | 'quiet' | 'sounds' | 'sentences' | 'phrases' | 'review' | 'mix';
const SPOT: Record<Pictured, ComponentChildren> = {
  topic: <><path class="a-hot" d="M70 26l38 6 -9 60 -38 -6Z" /><path class="a-cream" d="M22 18H74V92H22Z" /><path class="a-deep" d="M30 30H60V35H30Z" />{[46, 58, 70].map(y => <path key={y} class="a-deep" d={`M30 ${y}h6v5h-6ZM41 ${y + 1}h${y === 58 ? 19 : 25}v3h-${y === 58 ? 19 : 25}Z`} />)}<path class="a-cool" d="M84 88L104 42l7 3 -20 46 -8 6Z" /><path class="a-deep" d="M84 88l7 3 -8 6Z" /></>,
  interactive: <><path class="a-cream" d="M16 20H72Q78 20 78 26V54Q78 60 72 60H40L28 72V60H16Q10 60 10 54V26Q10 20 16 20Z" />{[[22, 12], [32, 24], [42, 16], [52, 26], [62, 12]].map(([x, h]) => <path key={x} class="a-deep" d={`M${x} ${40 - h! / 2}h5v${h}h-5Z`} />)}<path class="a-deep" d="M62 52H104Q110 52 110 58V84Q110 90 104 90H98V101L87 90H62Q56 90 56 84V58Q56 52 62 52Z" /><path class="s-ask" d="M77 66q0 -6 6.500 -6t6.500 6q0 4 -6.500 6v4" /><path class="a-light" d="M81 80h5v5h-5Z" /></>,
  conversation: <><path class="a-lamp" d="M58 0h4v14h-4ZM40 32a20 18 0 0 1 40 0Z" /><path class="a-bulb" d="M53 32a7 6 0 0 0 14 0Z" /><path class="a-top" d="M12 84H108V91H12Z" /><path class="a-deep" d="M57 91h6v16h-6Z" /><g transform="translate(-6 -6) scale(1.1)"><Coupe x={36} y={82} c="hot" /><Coupe x={84} y={82} c="light" /></g></>,
  // A name on a card, letter by letter
  personal: <><path class="a-cream" d="M12 24H108V84H12Z" /><circle class="a-hot" cx="36" cy="46" r="10" /><path class="a-hot" d="M18 76a18 17 0 0 1 36 0Z" />{[62, 73, 84, 95].map(x => <path key={x} class="a-deep" d={`M${x} 62h8v4h-8Z`} />)}<path class="a-cool" d="M63 58l3 -12h2l3 12h-2.500l-.6 -3h-1.800l-.6 3ZM74 46h3.500q3 0 3 3t-2 3q2.500 0 2.500 3t-3 3H74ZM91 49l-1.500 1.500q-3 -2 -3 1.500t3 1.500L91 55q-1.500 3 -4 3 -3.500 0 -3.500 -6t3.500 -6q2.500 0 4 3Z" /><path class="a-deep" d="M62 34h36v4H62Z" /></>,
  // Two masks
  roleplay: <><path class="a-cool" d="M58 40Q80 48 104 38Q108 78 82 94Q60 82 58 40Z" /><path class="a-deep" d="M67 57q6 -5 12 0q-6 4 -12 0ZM86 56q6 -5 12 -1q-5 5 -12 1ZM72 80q9 -10 20 -1q-10 -4 -20 1Z" /><path class="a-cream" d="M14 18Q38 28 62 16Q68 58 42 76Q18 64 14 18Z" /><path class="a-deep" d="M22 36q7 -6 13 0q-6 5 -13 0ZM42 35q7 -6 13 -1q-6 6 -13 1ZM26 50q14 9 26 -1q-2 16 -13 16T26 50Z" /></>,
  // Six cards, and one is chosen
  decide: <>{[[14, 20], [48, 20], [82, 20], [14, 58], [48, 58]].map(([x, y]) => <path key={`${x} ${y}`} class="a-cream" d={`M${x} ${y}h26v30h-26Z`} />)}<path class="a-deep" d="M78 52h34v40h-34Z" /><path class="a-light" d="M82 56h26v32h-26Z" /><path class="a-deep" d="M87 72l4 -4 4 4 8 -9 4 3.500 -12 13Z" /><circle class="a-hot" cx="27" cy="35" r="7" /><path class="a-cool" d="M54 42l7 -14 7 14ZM22 66h10v14h-10Z" /><path class="a-hot" d="M88 28h14v14h-14ZM54 80q7 -18 14 0Z" /></>,
  // Headphones
  listening: <><path class="a-deep" d="M18 66V56a42 40 0 0 1 84 0V66H92V56a32 30 0 0 0 -64 0V66Z" /><path class="a-hot" d="M14 58h20v34H22q-8 0 -8 -8ZM86 58h20v26q0 8 -8 8H86Z" />{[[44, 14], [52, 30], [60, 20], [68, 34], [76, 12]].map(([x, h]) => <path key={x} class="a-cream" d={`M${x! - 2} ${74 - h! / 2}h5v${h}h-5Z`} />)}</>,
  // A few notes, and a clock
  talk: <><path class="a-cream" d="M14 16H72V94H14Z" /><path class="a-hot" d="M14 16H72V27H14Z" />{[[40, 34], [54, 24], [68, 38]].map(([y, w]) => <path key={y} class="a-deep" d={`M22 ${y}h${w}v5h-${w}Z`} />)}<circle class="a-deep" cx="84" cy="68" r="25" /><circle class="a-light" cx="84" cy="68" r="19" /><path class="a-deep" d="M82 54h4v13l9 6 -2.500 3.500 -10.500 -7Z" /></>,
  // Headphones on a page of notes
  report: <><path class="a-cream" d="M30 44H90V100H30Z" />{[[66, 44], [77, 36], [88, 40]].map(([y, w]) => <path key={y} class="a-deep" d={`M38 ${y}h${w}v4h-${w}Z`} />)}<path class="a-deep" d="M24 48V42a36 34 0 0 1 72 0V48H87V42a27 25 0 0 0 -54 0V48Z" /><path class="a-hot" d="M20 42h17v26H27q-7 0 -7 -7ZM83 42h17v19q0 7 -7 7H83Z" /></>,
  // One long page
  reading: <><path class="a-cream" d="M28 8H92V100H28Z" /><path class="a-hot" d="M36 17H70V24H36Z" />{[32, 40, 48, 60, 68, 76, 88].map((y, i) => <path key={y} class="a-deep" d={`M36 ${y}h${i === 2 || i === 5 ? 30 : 48}v4h-${i === 2 || i === 5 ? 30 : 48}Z`} />)}</>,
  // Four short texts, one of them with bars
  texts: <><path class="a-cream" d="M12 10H56V50H12ZM64 10H108V50H64ZM12 58H56V98H12Z" /><path class="a-light" d="M64 58H108V98H64Z" />{[[18, 18, 24], [18, 28, 32], [18, 37, 28], [70, 18, 30], [70, 28, 24], [70, 37, 32], [18, 66, 32], [18, 76, 22], [18, 85, 30]].map(([x, y, w]) => <path key={`${x} ${y}`} class="a-deep" d={`M${x} ${y}h${w}v4h-${w}Z`} />)}<path class="a-hot" d="M71 80h8v12h-8ZM82 66h8v26h-8ZM93 74h8v18h-8Z" /></>,
  // From several pages into one
  sources: <><path class="a-light" d="M10 14H44V46H10Z" /><path class="a-hot" d="M10 60H44V92H10Z" /><path class="a-deep" d="M16 22h20v4H16ZM16 32h14v4H16ZM16 68h20v4H16ZM16 78h14v4H16ZM48 28l12 14 -5 1 0 0 3 6 -5 2 -3 -6 -4 3ZM48 80l12 -14 -5 -1 3 -6 -5 -2 -3 6 -4 -3Z" /><path class="a-cream" d="M66 12H110V96H66Z" />{[[24, 30], [34, 32], [44, 24], [58, 32], [68, 28]].map(([y, w]) => <path key={y} class="a-deep" d={`M72 ${y}h${w}v4h-${w}Z`} />)}</>,
  // A page and a pen
  writing: <><path class="a-cream" d="M16 12H80V98H16Z" />{[[24, 34], [36, 46], [48, 40], [60, 26]].map(([y, w]) => <path key={y} class="a-deep" d={`M25 ${y}h${w}v4h-${w}Z`} />)}<path class="a-cool" d="M56 72L96 18l10 7 -40 54 -12 6Z" /><path class="a-deep" d="M56 72l10 7 -12 6Z" /></>,
  // A clock with a slice for each part
  mock: <><circle class="a-deep" cx="60" cy="54" r="42" /><path class="a-light" d="M60 54V20A34 34 0 0 1 86.600 75.200Z" /><path class="a-hot" d="M60 54L86.600 75.200A34 34 0 0 1 33.400 75.200Z" /><path class="a-cool" d="M60 54L33.400 75.200A34 34 0 0 1 60 20Z" /><circle class="a-cream" cx="60" cy="54" r="15" /><path class="a-deep" d="M58 34h4v18l9 6 -2.500 3.500 -10.500 -6.500Z" /></>,
  // Two bottles that are almost the same
  sounds: <><path class="a-top" d="M10 88H110V95H10Z" /><path class="a-deep" d="M24 88V50q0 -6 7 -10V20h12v20q7 4 7 10V88Z" /><path class="a-cool" d="M70 88V50q0 -6 7 -10V28h12v12q7 4 7 10V88Z" /><path class="a-hot" d="M30 14h14v7h-14ZM76 22h14v7h-14Z" /><path class="a-cream" d="M24 58H50V76H24ZM70 58H96V76H70Z" /><path class="a-deep" d="M30 65h14v4h-14ZM76 65h14v4h-14Z" /></>,
  // A record player: the beat of a sentence
  sentences: <><path class="a-deep" d="M10 22H110V92H10Z" /><circle class="a-hot" cx="50" cy="57" r="29" /><circle class="a-deep" cx="50" cy="57" r="22" /><circle class="a-hot" cx="50" cy="57" r="18" /><circle class="a-cream" cx="50" cy="57" r="9" /><circle class="a-deep" cx="50" cy="57" r="2.500" /><path class="a-cream" d="M91 30h7v30l-22 16 -4 -6 19 -14Z" /><circle class="a-light" cx="94.500" cy="31" r="7" /><path class="a-light" d="M88 78h13v5h-13Z" /></>,
  // Speech bubbles ready on a tray
  phrases: <><path class="a-deep" d="M8 80H112L104 91H16Z" /><path class="a-cream" d="M18 26H62Q67 26 67 31V56Q67 61 62 61H40L30 72V61H18Q13 61 13 56V31Q13 26 18 26Z" /><path class="a-deep" d="M22 36H58V40H22ZM22 47H48V51H22Z" /><path class="a-light" d="M76 38H102Q107 38 107 43V61Q107 66 102 66H96V75L87 66H76Q71 66 71 61V43Q71 38 76 38Z" /><path class="a-deep" d="M79 50h5v5h-5ZM87 50h5v5h-5ZM95 50h5v5h-5Z" /></>,
  // Headphones over an open book
  quiet: <><path class="a-deep" d="M12 84Q36 76 60 86Q84 76 108 84V96Q84 88 60 98Q36 88 12 96Z" /><path class="a-cream" d="M18 78Q38 70 59 80V92Q38 82 18 90ZM102 78Q82 70 61 80V92Q82 82 102 90Z" /><path class="a-deep" d="M26 56V46a34 34 0 0 1 68 0v10h-8V46a26 26 0 0 0 -52 0v10Z" /><path class="a-hot" d="M22 46h16v24H28Q22 70 22 64ZM98 46H82v24h10q6 0 6 -6Z" /></>,
  // A shaker and a glass: everything goes in together
  mix: <><path class="a-deep" d="M38 14h16v10H38Z" /><path class="a-cream" d="M30 24h32l6 18H24Z" /><path class="a-metal" d="M24 42h44v6H24Z" /><path class="a-cream" d="M26 48h40l-5 44H31Z" /><path class="a-cool" d="M28 62h36l-2 14H30Z" /><path class="a-deep" d="M72 46h32L91 66v22h8v5H77v-5h8V66Z" /><path class="a-light" d="M78 50h20l-10 14Z" /></>,
  // A clock whose hand goes round again
  review: <><circle class="a-deep" cx="60" cy="54" r="40" /><circle class="a-cream" cx="60" cy="54" r="32" /><path class="a-deep" d="M57 30h6v22l15 9 -3 5 -18 -10Z" /><path class="a-hot" d="M57 22h6v7h-6ZM57 79h6v7h-6ZM28 51h7v6h-7ZM85 51h7v6h-7Z" /></>,
};
export const Spot = ({ part }: { part: Pictured }) => <svg class={`spot part-${part}`} viewBox="0 0 120 108" aria-hidden="true">{SPOT[part]}</svg>;

/* ---------- The app in small, to show light and dark in Settings ---------- */
const Page = ({ look }: { look: 'dark' | 'light' }) => <g data-theme={look}>
  <path class="a-floor" d="M0 0H120V84H0Z" /><path class="a-wall" d="M0 0H120V48H0Z" /><path class="a-niche" d="M8 38V24a15 15 0 0 1 30 0V38Z" /><path class="a-cool" d="M15 38V26h2v-5h3v5h2v12Z" /><path class="a-cream" d="M26 38V29h7v9Z" />
  <path class="s-cone" d="M73 14H87L104 48H56Z" /><path class="a-counter" d="M0 38H120V48H0Z" /><path class="s-counter" d="M61 38H99L104 48H56Z" /><path class="a-top" d="M0 36H120V39H0Z" />
  <path class="a-cat" d="M74 36c-2 -5 0 -8 1 -11v-5l3 2h4l3 -2v5c1 3 3 6 1 11Z" /><path class="a-lamp" d="M70 14a10 9 0 0 1 20 0Z" /><path class="a-lamp" d="M79 0h2v6h-2Z" />
  <path class="s-ink" d="M8 56H52V60H8Z" /><path class="s-soft" d="M8 64H70V67H8Z" /><path class="s-main" d="M8 72H42V79H8Z" />
</g>;
/** With two looks, one half of the picture shows each. */
export const Sample = ({ looks }: { looks: ('dark' | 'light')[] }) => <svg class="sample" viewBox="0 0 120 84" aria-hidden="true">
  <Page look={looks[0]!} />{looks[1] && <><clipPath id="half"><path d="M72 0H120V84H48Z" /></clipPath><g clip-path="url(#half)"><Page look={looks[1]} /></g></>}
</svg>;
