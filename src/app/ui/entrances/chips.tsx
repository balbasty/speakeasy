import { range } from '../Scenes.tsx';
import { Both, Guest, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [101, 472, 198], cat: Way['cat'] = [268, 664];
const HATCH = 'M94 462H306V664H94Z';
const Shop = () => <>
  <path class="a-stone" fill-rule="evenodd" d={`M58 398H342V734H58Z${HATCH}`} />
  <path class="a-roof" d="M50 388H350V434H50Z" /><path class="a-stone2" d="M58 716H342V734H58ZM84 664H316V674H84Z" />
  {range(0, 10).map(i => range(0, 1).map(j => (i + j) % 2 === 0 && <path key={`${i}${j}`} class="a-tile" d={`M${68 + i * 24} ${680 + j * 18}h24v18h-24Z`} />))}
</>;
const Shutter = () => <><path class="a-shutter" d={HATCH} /><path class="a-dim" d={range(0, 13).map(i => `M94 ${471 + i * 14}H306v5H94Z`).join('')} /><path class="a-metal" d="M94 652H306V664H94ZM184 640h32v6h-32Z" /></>;
const Fish = ({ x, y, flip }: { x: number; y: number; flip?: boolean }) => <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}><path class="a-cream" d="M-17 0C-10 -11 6 -11 12 -2L20 -9V9L12 2C6 11 -10 11 -17 0Z" /><circle class="a-deep" cx="-9" cy="-2" r="1.800" /></g>;
/** Shut for the night, although someone has left a supper on the counter. The cat has seen it. */
export const View = () => (
  <Street>
    <Opening shape={HATCH} bar={bar} />
    <path class="spill a-light" d="M94 734H306L372 1010H28Z" />
    <clipPath id="hatch"><path d={HATCH} /></clipPath><g clip-path="url(#hatch)"><g class="leaf"><Both><Shutter /></Both></g></g>
    <Both><Shop /></Both>
    {range(0, 7).map(i => <path key={i} class={i % 2 ? 'a-cream' : 'a-hot'} d={`M${72 + i * 32} 434h32v28a16 12 0 0 1 -32 0Z`} />)}<path class="a-dim" d="M72 434H328V440H72Z" />
    <text class="word cream chips" x="200" y="419" textLength="154">Fish and chips</text><g class="cue wriggle"><Fish x={88} y={412} /></g><g class="cue wriggle right"><Fish x={312} y={412} flip /></g>
    <g class="clear" transform="translate(150 664)"><path class="a-cool" d="M-24 -24L-20 -46 -34 -62 -14 -58 2 -66 -6 -44 -4 -20Z" /><path class="a-dim" d="M-14 -58L2 -66 -6 -44 -4 -20H-12Z" /><path class="a-light" d="M-4 -20l2 -28 6 .5 -1 28ZM6 -20l5 -24 6 1.500 -4 24ZM15 -18l9 -22 5.500 2.500 -7 22Z" /><path class="a-cream" d="M-32 -30L34 -22 22 0H-22Z" /><path class="a-dim" d="M4 -25L34 -22 22 0H8Z" /></g>
    <Guest at={cat} />
  </Street>
);
