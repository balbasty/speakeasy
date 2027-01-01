/** @jsxImportSource preact */
import type { ComponentChildren, JSX } from 'preact';

/**
 * The pieces of the pictures that a learner describes: flat shapes, one list of colours, and people who all stand on the same skeleton. A picture is 400 wide and 300 high. The colours are
 * classes, in styles.css under “drawn”, so that a picture follows the look of the app. In the dark look it is still day, because what is true of a picture must be true in both.
 * The first line of these files is for vite.config.ts: it reads the list of exams, which reaches them, and it does not read tsconfig.json.
 */
export type Colour = 'wall' | 'wall2' | 'floor' | 'sky' | 'cloud' | 'far' | 'grass' | 'path' | 'water' | 'road' | 'glass' | 'house' | 'house2' | 'house3' | 'snow' | 'sand'
  | 'light' | 'cream' | 'hot' | 'hot2' | 'cool' | 'cool2' | 'sweet' | 'metal' | 'metal2' | 'wood' | 'brown' | 'leaf' | 'leaf2' | 'navy' | 'navy2' | 'line' | 'steel' | 'paper' | 'plum' | 'skin1' | 'skin2' | 'skin3' | 'skin4';
type Point = readonly [x: number, y: number];

/** A filled shape. */
export const shape = (c: Colour, d: string): JSX.Element => <path class={`c-${c}`} d={d} />;
export const box = (c: Colour, x: number, y: number, w: number, h: number, r = 0): JSX.Element => <rect class={`c-${c}`} x={x} y={y} width={w} height={h} rx={r} />;
export const disc = (c: Colour, x: number, y: number, rx: number, ry = rx): JSX.Element => <ellipse class={`c-${c}`} cx={x} cy={y} rx={rx} ry={ry} />;
/** A line with round ends: by its path, or from point to point. */
export const curve = (c: Colour, width: number, d: string): JSX.Element => <path class={`c-${c} drawn-line`} stroke-width={width} d={d} />;
export const line = (c: Colour, width: number, ...points: Point[]): JSX.Element => curve(c, width, `M${points.map(p => p.join(' ')).join('L')}`);
/** Something at another place, in another size, or the other way round. */
export const at = (x: number, y: number, size: number, what: ComponentChildren, flip = false): JSX.Element => <g transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size})`}>{what}</g>;
/** A name on a sign, its middle at `x`. Only a map has some: what a picture shows is never written in it. */
export const word = (c: Colour, x: number, y: number, size: number, text: string): JSX.Element => <text class={`c-${c}`} x={x} y={y} font-size={size}>{text}</text>;
export const turned = (degrees: number, x: number, y: number, what: ComponentChildren): JSX.Element => <g transform={`rotate(${degrees} ${x} ${y})`}>{what}</g>;

/* ---------- People ---------- */
export type Hair = 'short' | 'long' | 'bun' | 'pony' | 'bob' | 'bald' | 'curly' | 'scarf' | 'cap' | 'hat' | 'sunhat';
/** Where the legs are. `drop`: how much lower the upper half is than in somebody who stands. */
const POSES = {
  stand: { drop: 0, legs: [[[-6, -64], [-8, -6]], [[6, -64], [9, -6]]], feet: [[-8, 0], [9, 0]] }, wide: { drop: 2, legs: [[[-6, -62], [-17, -6]], [[6, -62], [16, -6]]], feet: [[-17, 0], [16, 0]] },
  walk: { drop: 1, legs: [[[-5, -63], [-9, -34], [-23, -8]], [[5, -63], [14, -35], [16, -6]]], feet: [[-24, -3], [16, 0]] },
  sit: { drop: 14, legs: [[[-2, -48], [26, -46], [25, -6]], [[0, -50], [30, -50], [31, -6]]], feet: [[25, 0], [31, 0]] },
  kneel: { drop: 36, legs: [[[-6, -28], [-4, -7], [-28, -6]], [[4, -28], [22, -30], [20, -6]]], feet: [[-36, -1], [20, 0]] },
  none: { drop: 0, legs: [], feet: [] }, // whoever runs or climbs has legs of their own
  floor: { drop: 52, legs: [[[-2, -11], [22, -20], [34, -6]], [[0, -9], [26, -8], [42, -6]]], feet: [[36, 0], [44, 0]] },
} as const;
/** `near` and `far`: an arm, as the places of its elbow and its hand. They are those of somebody who stands, whatever the pose. `lean`: degrees. `bare`: short sleeves. */
export interface Person {
  skin: 1 | 2 | 3 | 4; hair: Colour; cut: Hair; top: Colour; low: Colour; shoe?: Colour; hat?: Colour; pose?: keyof typeof POSES; skirt?: true; bare?: true; lean?: number; glasses?: true; beard?: true; apron?: Colour;
  near?: readonly [ex: number, ey: number, hx: number, hy: number]; far?: readonly [ex: number, ey: number, hx: number, hy: number]; /** What is in front of the body, and behind the near arm. */ holds?: ComponentChildren;
}
const skinOf = (p: Person): Colour => `skin${p.skin}` as const;
/** The head looks to the right. Its middle is at 0, 0. */
export function head(p: Pick<Person, 'skin' | 'hair' | 'cut' | 'hat' | 'glasses' | 'beard'>): JSX.Element {
  const { hair, cut, hat = 'hot' } = p, skin = `skin${p.skin}` as const, crown = 'M-15 2Q-18 -18 0 -18Q17 -18 15 0Q11 -8 3 -9Q-9 -8 -10 3Z';
  return <>
    {cut === 'long' ? shape(hair, 'M-16 -2Q-18 -19 0 -19Q17 -19 16 -2L17 20Q12 26 6 20L-8 20Q-16 26 -18 18Z') : cut === 'bun' ? disc(hair, -11, -16, 7.5) : cut === 'pony' ? shape(hair, 'M-10 -10Q-28 -10 -25 14Q-15 10 -10 2Z') : cut === 'bob' ? shape(hair, 'M-16 -2Q-18 -19 0 -19Q17 -19 16 -2L16 10H-17Z') : cut === 'scarf' && shape(hair, 'M-17 0Q-18 -19 0 -19Q17 -19 16 0L15 14Q14 24 -2 24Q-20 24 -17 8Z')}
    {box(skin, -5, 8, 10, 14, 4)}{cut === 'scarf' ? <>{shape(hair, 'M-14 8H13L15 22Q0 28 -17 22Z')}{disc(skin, 2, 0, 12, 13)}</> : disc(skin, 0, 0, 14)}
    {p.beard && shape(hair, 'M-12 2Q-10 17 2 16Q14 15 14 2Q12 6 7 5Q0 8 -7 5Z')}
    {cut === 'bald' ? shape(hair, 'M-14 -3Q-17 7 -11 10L-9 0Z') : cut === 'curly' ? ([[-12, -5], [-9, -12], [-1, -16], [7, -13], [12, -7]] as const).map(([x, y]) => <g key={x}>{disc(hair, x, y, 7)}</g>) : cut === 'scarf' ? shape(hair, 'M-15 4Q-19 -19 0 -19Q18 -19 16 0Q12 -12 2 -12Q-9 -11 -10 4Z') : shape(hair, crown)}
    {cut === 'cap' && shape(hat, 'M-16 -3Q-17 -20 0 -20Q15 -20 15 -7H25Q26 -3 22 -3Z')}{cut === 'sunhat' && <>{shape(hat, 'M-13 -9Q-12 -25 0 -25Q12 -25 13 -9Z')}{disc(hat, 0, -8, 27, 5)}{shape('hot', 'M-13 -9L-12.500 -14H12.500L13 -9Z')}</>}{cut === 'hat' && <>{shape(hat, 'M-16 -4Q-16 -22 0 -22Q16 -22 16 -4Z')}{box('cream', -17, -8, 34, 6, 3)}{disc('cream', 0, -23, 4.500)}</>}
    {disc('line', 3, 0, 1.7)}{disc('line', 10, 0, 1.7)}{p.glasses && <>{curve('line', 1.3, 'M-1 0a4 4 0 0 1 8 0a4 4 0 0 1 -8 0M7 0a3.500 4 0 0 1 7 0a3.500 4 0 0 1 -7 0M-1 -1L-10 -2')}</>}
    {curve(p.beard ? 'cream' : 'line', 1.6, 'M3 7Q7 10 10 6.500')}
  </>;
}
const arm = (p: Person, x: number, [ex, ey, hx, hy]: readonly [number, number, number, number]): JSX.Element => <>{line(skinOf(p), 8, [x, -102], [ex, ey], [hx, hy])}{disc(skinOf(p), hx, hy, 5.5)}{p.bare ? line(p.top, 11, [x, -102], [(x + ex) / 2, (-102 + ey) / 2]) : line(p.top, 10, [x, -102], [ex, ey], [ex * 0.25 + hx * 0.75, ey * 0.25 + hy * 0.75])}</>;
/** Somebody whose feet stand at 0, 0. */
export function person(p: Person): JSX.Element {
  const { drop, legs, feet } = POSES[p.pose ?? 'stand'], shoe = p.shoe ?? 'line', bare = p.skirt && p.pose !== 'sit' && p.pose !== 'floor';
  const upper = <>{p.far && arm(p, -12, p.far)}{shape(p.top, 'M-17 -104Q-17 -112 -8 -112H8Q17 -112 17 -104L15 -58H-15Z')}{p.apron && shape(p.apron, 'M-10 -108H10V-84Q16 -66 15 -36H-15Q-16 -66 -10 -84Z')}{at(1, -128, 1, head(p))}</>;
  const front = <>{p.holds}{p.near && arm(p, 12, p.near)}</>, moved = (what: ComponentChildren) => <g transform={`translate(0 ${drop})${p.lean ? ` rotate(${p.lean} 0 -62)` : ''}`}>{what}</g>;
  return <>{legs.map((l, k) => <g key={k}>{line(bare ? skinOf(p) : p.low, bare ? 8 : 13, ...l)}{shape(shoe, `M${feet[k]![0] - 6} ${feet[k]![1]}v-8h10q9 1 9 8Z`)}</g>)}{!p.skirt && (p.pose ?? 'stand') === 'stand' && box(p.low, -14, -68, 28, 14)}{moved(upper)}{bare && shape(p.low, `M-15 ${-66 + drop}H15L21 ${Math.min(-14, -26 + drop)}H-21Z`)}{moved(front)}</>;
}

/* ---------- Things that are in more than one picture ---------- */
export const sky = (ground = 300): JSX.Element => box('sky', 0, 0, 400, ground);
export const cloud = (x: number, y: number, size = 1): JSX.Element => at(x, y, size, shape('cloud', 'M0 0q4 -14 19 -11q10 -13 24 -2q16 -2 16 13Z'));
export const sun = (x: number, y: number): JSX.Element => disc('light', x, y, 19);
export const room = (floor = 226): JSX.Element => <>{box('wall', 0, 0, 400, floor)}{box('floor', 0, floor, 400, 300 - floor)}{box('wall2', 0, floor - 4, 400, 6)}</>;
export const window_ = (x: number, y: number, w = 96, h = 78): JSX.Element => <>{box('cream', x, y, w, h, 3)}{box('sky', x + 6, y + 6, w - 12, h - 12)}{shape('leaf', `M${x + 6} ${y + h - 18}q${(w - 12) / 4} -14 ${(w - 12) / 2} -3t${(w - 12) / 2} -4V${y + h - 6}H${x + 6}Z`)}{box('cream', x + w / 2 - 2.5, y + 4, 5, h - 8)}{box('cream', x - 8, y + h - 2, w + 16, 7, 2)}</>;
export const tree = (x: number, y: number, size = 1): JSX.Element => at(x, y, size, <>{box('wood', -7, -70, 14, 72)}{line('wood', 7, [0, -50], [18, -72])}{disc('leaf', -22, -88, 27)}{disc('leaf', 20, -92, 30)}{disc('leaf', -2, -116, 30)}{disc('leaf2', -26, -82, 13)}{disc('leaf2', 20, -106, 12)}</>);
export const plant = (x: number, y: number, size = 1): JSX.Element => at(x, y, size, <>{shape('cool', 'M0 -18Q-14 -26 -12 -40Q0 -34 0 -18ZM0 -18Q14 -26 14 -42Q2 -36 0 -18ZM-3 -18Q-4 -40 2 -46Q8 -36 3 -18Z')}{shape('hot', 'M-10 -18H10L8 0H-8Z')}</>);
/** It looks to the right. */
export const dog = (c: Colour = 'brown', collar: Colour = 'hot'): JSX.Element => <>{shape(c, 'M-26 -24Q-26 -34 -14 -33H10L16 -46L22 -40L32 -37Q36 -32 30 -29L22 -28Q20 -18 12 -16H-18Q-26 -16 -26 -24Z')}{line(c, 6, [-20, -18], [-24, -3])}{line(c, 6, [-14, -18], [-12, -3])}{line(c, 6, [8, -18], [5, -3])}{line(c, 6, [14, -18], [18, -3])}{curve(c, 5, 'M-25 -30Q-38 -36 -36 -46')}{shape('line', 'M14 -44L10 -28L18 -30Z')}{disc('line', 25, -37, 1.5)}{disc('line', 33, -34, 2.2)}{line(collar, 5, [13, -28], [18, -26])}</>;
export const cat = (): JSX.Element => <>{shape('line', 'M0 0Q-4 -26 12 -28L12 -36L18 -32H24L30 -36V-26Q34 -20 30 -14L32 0Z')}{curve('line', 5, 'M2 -3Q-16 -2 -14 -16')}{disc('light', 20, -24, 1.6)}{disc('light', 27, -24, 1.6)}</>;
export const house = (c: Colour, x: number, y: number, w: number, ground: number, roof?: Colour): JSX.Element => <>{box(c, x, y, w, ground - y)}{roof && shape(roof, `M${x - 4} ${y}L${x + w / 2} ${y - 32}L${x + w + 4} ${y}Z`)}{[0, 1].map(k => <g key={k}>{at(x + w * (k ? 0.72 : 0.28) - 11, y + 20, 1, <>{box('cream', 0, 0, 22, 30, 2)}{box('glass', 3, 3, 16, 24)}{box('cream', 10, 3, 2, 24)}</>)}</g>)}</>;
export const table = (x: number, y: number, w: number, ground: number): JSX.Element => <>{box('metal2', x + 9, y + 6, 8, ground - y - 6)}{box('metal2', x + w - 17, y + 6, 8, ground - y - 6)}{box('metal', x, y, w, 9, 3)}</>;
export const books = (x: number, y: number, of: readonly (readonly [Colour, number, number])[]): JSX.Element => { let from = x; return <>{of.map(([c, w, h], k) => { const left = from; from += w + 1; return <g key={k}>{box(c, left, y - h, w, h, 1)}</g>; })}</>; };
