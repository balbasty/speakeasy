import { Wall, range } from '../Scenes.tsx';
import { Both, Guest, Lit, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [139, 434, 122], cat: Way['cat'] = [330, 742];
const TOP = 414, ROWS = range(0, 15), H = 20, edge = (i: number) => (i % 2 ? 20 : 0);
/** The gap in the wall, with the teeth that the bricks leave. */
const GAP = `M200 ${TOP}${ROWS.map(i => `H${130 - edge(i)}V${TOP + (i + 1) * H}`).join('')}${ROWS.toReversed().map(i => `H${270 + edge(i)}V${TOP + i * H}`).join('')}Z`;
/** One half of the bricks in every other row. They meet in the middle, so that the wall looks whole. */
const Half = ({ side, odd }: { side: -1 | 1; odd: number }) => <>{ROWS.filter(i => i % 2 === odd).map(i => range(0, 3).map(j => { const w = 40, mid = 200 + (odd ? 10 : -10), x = side < 0 ? mid - (j + 1) * w : mid + j * w; return <g key={`${i}${j}`}><path class="a-wall" d={`M${x - 0.7} ${TOP + i * H - 0.7}h${w + 1.4}v${H + 1.4}h-${w + 1.4}Z`} /><path class="a-wall2" d={`M${x + 1.500} ${TOP + i * H + 1.500}h${w - 3}v${H - 3}h-${w - 3}Z`} /></g>; }))}</>;
const Around = () => <>{ROWS.map(i => [-3, -2, -1, 0, 1, 2].map(j => { const w = 40, x = 200 + (i % 2 ? 10 : -10) + j * w; return x > 60 && x < 320 && <path key={`${i}${j}`} class="a-wall2" d={`M${x + 1.500} ${TOP + i * H + 1.500}h${w - 3}v${H - 3}h-${w - 3}Z`} />; }))}</>;
/** There is no door. There is a brick that gives way. */
export const View = () => (
  <Street front={<Around />}>
    {/* Until it opens, only the whole wall shows: no edge gives the place away. */}
    <g class="works">
    <Opening shape={GAP} bar={bar}><path class="a-light" d="M182 566H218L272 734H128Z" /></Opening>
    {[false, true].map(lit => ([-1, 1] as const).map(side => [0, 1].map(odd => <g key={`${lit}${side}${odd}`} class={`leaf ${side < 0 ? 'left' : 'right'} ${odd ? 'odd' : ''}`}>{lit ? <Lit><Half side={side} odd={odd} /></Lit> : <Half side={side} odd={odd} />}</g>)))}
    {/* the rest of the wall, in front, so that the bricks slide away behind it */}
    <clipPath id="around"><path clip-rule="evenodd" d={`M0 380H400V740H0Z${GAP}`} /></clipPath><g clip-path="url(#around)"><Both><Wall /><Around /></Both></g>
    </g>
    <path class="cue push a-deep2" d="M191.500 515.500h37v17h-37Z" />
    <path class="spill a-light" d="M128 733H272L392 1010H8Z" />
    <Guest at={cat} />
  </Street>
);
