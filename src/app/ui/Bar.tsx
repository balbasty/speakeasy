import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';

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
export const Coupe = ({ x, y, c = 'hot' }: { x: number; y: number; c?: Hue }) => <g transform={`translate(${x} ${y})`}><path class="a-glass" d="M-15 -30H15C14 -18 6 -14 1.500 -13V-3H9V0H-9V-3H-1.500V-13C-6 -14 -14 -18 -15 -30Z" /><path class={`a-${c}`} d="M-12.500 -26H12.500C11 -19 5 -16.500 0 -16.500S-11 -19 -12.500 -26Z" /></g>;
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
export const CatBack = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}>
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
export const Niche = () => <>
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
export const Radio = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path class="a-cool" d="M0 -30q0 -8 8 -8h54q8 0 8 8v27h-70Z" /><path class="a-deep" d="M6 -3h8v3h-8ZM56 -3h8v3h-8Z" /><path class="a-deep" d="M8 -31h26v3h-26ZM8 -25h26v3h-26ZM8 -19h26v3h-26ZM8 -13h26v3h-26Z" /><path class="a-cream" d="M40 -31h22v9h-22Z" /><path class="a-light" d="M41 -14a4 4 0 1 1 8 0 4 4 0 0 1 -8 0ZM53 -14a4 4 0 1 1 8 0 4 4 0 0 1 -8 0Z" /><path class="a-hot" d="M53 -31h2v9h-2Z" /></g>;
export const Plant = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path class="a-cool" d="M0 -16C-22 -18 -26 -32 -24 -44C-10 -42 -2 -32 0 -16ZM0 -16C-6 -34 0 -48 8 -56C16 -44 12 -28 0 -16ZM0 -16C4 -30 14 -38 26 -38C26 -24 14 -16 0 -16Z" /><path class="a-dim" d="M0 -16C-6 -34 0 -48 8 -56C6 -42 4 -28 0 -16Z" /><path class="a-cream" d="M-13 -18h26l-4 18h-18Z" /><path class="a-dim" d="M4 -18h9l-4 18h-7Z" /></g>;
export const Bottles = ({ n }: { n: number }) => <>
  {SHELVES[n]!.map((row, i) => row.map(([x, k, c, top, tag]) => <Bottle key={`${i} ${x}`} x={x} y={i ? B : A} k={k} c={c} top={top} tag={tag} />))}
  {n === 2 && <><Plant x={2} y={A} /><Books x={-68} y={B} /><Tumbler x={-2} y={B} /></>}{n === 3 && <Radio x={-62} y={B} />}{n === 6 && <Plant x={-2} y={A} />}
</>;
/** Hung on the wall in place of shelves: a boat at sea, and a window on the night. The middle is at (0, 0). */
export const Picture = () => <><path class="a-cream" d="M-37 -30H37V30H-37Z" /><path class="a-cool" d="M-31 -24H31V24H-31Z" /><path class="a-light" d="M-23 -14a6 6 0 1 1 12 0 6 6 0 0 1 -12 0Z" /><path class="a-deep" d="M-31 12H31V24H-31Z" /><path class="a-cream" d="M7 8V-18l16 26ZM4 8V-12l-11 20Z" /><path class="a-hot" d="M-11 10h38q-3 7 -9 7h-20q-6 0 -9 -7Z" /></>;
export const Pane = () => <><path class="a-top" d="M-34 26V-26a34 34 0 0 1 68 0v52Z" /><path class="a-sky" d="M-29 20V-26a29 29 0 0 1 58 0v46Z" /><circle class="a-moon" cx="12" cy="-26" r="9" /><path class="a-far" d="M-29 20V4h14v-9h12v14h16v-8h16v19Z" /><path class="a-light" d="M-11 0h4v5h-4ZM18 6h4v5h-4Z" /><path class="a-top" d="M-2 -58h4v80h-4ZM-40 22h80v7h-80Z" /></>;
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
export const Bar = () => <Bays id="bar" bays={useBays()} />;
/** The same with some bays on either side of the middle. */
export function Bays({ id, bays }: { id: string; bays: number }) {
  const at = range(-bays, bays), nth = (i: number, n: number) => ((i % n) + n) % n, x = (i: number) => 200 + i * STEP, lamp = (i: number) => x(i) + STEP / 2, W = 1700;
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

/* ---------- The street. The entrances are in ui/entrances. ---------- */
const BRICKS: [number, number][] = [[54, 300], [84, 300], [69, 314], [300, 288], [330, 288], [315, 302], [343, 302], [330, 316], [52, 452], [82, 452], [67, 466], [97, 466], [322, 436], [337, 450], [307, 450], [322, 464], [62, 600], [92, 600], [77, 614], [310, 566], [340, 566], [325, 580], [84, 388], [328, 640], [313, 654], [140, 330], [155, 344], [262, 338], [96, 536], [81, 550], [296, 516],
  [-40, 300], [-66, 300], [-53, 314], [-300, 420], [-274, 420], [-287, 434], [-60, 610], [-34, 610], [-47, 624], [-250, 690], [-224, 690], [-330, 560], [-304, 560], [-317, 574], [420, 420], [446, 420], [433, 434], [640, 330], [666, 330], [653, 344], [610, 640], [636, 640], [623, 654], [440, 690], [466, 690], [700, 520], [726, 520], [713, 534]]; // the second lot shows on wide screens only
/** The street wall. Drawn twice: by night, and in the light of the lamp. */
export const Wall = () => <>
  <path class="a-wall" d="M-4000 262H4400V740H-4000Z" />
  {BRICKS.map(([x, y]) => <path key={`${x} ${y}`} class="a-wall2" d={`M${x} ${y}h26v10h-26Z`} />)}
  <path class="a-ground" d="M-4000 734H4400V1500H-4000Z" />
</>;
/** A dark window with a lintel and a sill, on either side of the door. On a phone they are out of sight. */
export const Window = ({ x, lit }: { x: number; lit?: boolean }) => <g transform={`translate(${x} 0)`}><path class="a-stone" d="M-58 384H58V398H-58ZM-62 574H62V588H-62ZM-46 398H46V574H-46Z" /><path class="a-far" d="M-38 406H-4V482H-38ZM4 406H38V482H4ZM-38 490H-4V566H-38ZM4 490H38V566H4Z" />{lit && <path class="a-light" d="M4 490H38V566H4Z" />}</g>;
export const CONE = 'M168 358H232L392 744a192 24 0 0 1 -384 0Z';
