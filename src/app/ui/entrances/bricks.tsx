import { range } from '../Scenes.tsx';
import { Guest, Lit, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [139, 434, 122], cat: Way['cat'] = [330, 742];
const TOP = 414, ROWS = range(0, 15), W = 40, H = 20, edge = (i: number) => (i % 2 ? 20 : 0), middle = (i: number) => (i % 2 ? 210 : 190);
/** The gap in the wall, with the teeth that the bricks leave. */
const GAP = `M200 ${TOP}${ROWS.map(i => `H${130 - edge(i)}V${TOP + (i + 1) * H}`).join('')}${ROWS.toReversed().map(i => `H${270 + edge(i)}V${TOP + i * H}`).join('')}Z`;
const brick = (x: number, i: number) => `M${x + 1.5} ${TOP + i * H + 1.5}h${W - 3}v${H - 3}h-${W - 3}Z`;
const AROUND = ROWS.flatMap(i => range(-3, 3).map(j => middle(i) + j * W).filter(x => x > 60 && x < 320).map(x => brick(x, i))).join('');
/** The bricks that move: every other row of one half, as one shape, because many small ones are slow on a phone. The halves meet in the middle, so that the wall looks whole. */
const HALVES = [-1, 1].flatMap(side => [0, 1].map(odd => {
  const rows = ROWS.filter(i => i % 2 === odd), xs = (i: number) => range(0, 3).map(j => middle(i) + (side < 0 ? -(j + 1) : j) * W);
  return { name: `leaf ${side < 0 ? 'left' : 'right'} ${odd ? 'odd' : ''}`, wall: rows.map(i => `M${Math.min(...xs(i)) - 0.7} ${TOP + i * H - 0.7}h${4 * W + 1.4}v${H + 1.4}h-${4 * W + 1.4}Z`).join(''), bricks: rows.flatMap(i => xs(i).map(x => brick(x, i))).join('') };
}));
const Bricks = () => <>{HALVES.map(h => <g key={h.name} class={h.name}><path class="a-wall" d={h.wall} /><path class="a-wall2" d={h.bricks} /></g>)}</>;
/** There is no door. There is a brick that gives way. */
export const View = () => (
  <Street front={<path class="a-wall2" d={AROUND} />}>
    {/* Until it opens, only the whole wall shows: no edge gives the place away. */}
    <g class="works"><Opening shape={GAP} bar={bar}><path class="a-light" d="M182 566H218L272 734H128Z" /><Bricks /><Lit><Bricks /></Lit></Opening></g>
    <path class="cue push a-deep2" d="M191.5 515.5h37v17h-37Z" />
    <path class="spill a-light" d="M128 733H272L392 1010H8Z" />
    <Guest at={cat} />
  </Street>
);
