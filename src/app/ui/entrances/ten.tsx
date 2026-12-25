import { range } from '../Scenes.tsx';
import { Both, Guest, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [140, 456, 120], cat: Way['cat'] = [285, 724];
const DOOR = 'M134 450H266V718H134Z', FAN = 'M138 440A62 40 0 0 1 262 440Z', BEHIND = 'M134 444A66 46 0 0 1 266 444Z';
const Porch = () => <>
  <path class="a-stone" fill-rule="evenodd" d={`M104 442A96 60 0 0 1 296 442V722H104ZM134 450H266V718H134Z${FAN}`} />
  <path class="a-stone2" d="M104 442H134V450H104ZM266 442H296V450H266ZM112 462H126V708H112ZM274 462H288V708H274Z" /><path class="a-stone2" d="M88 718H312V734H88Z" />
</>;
const Leaf = () => <><path class="a-cab2" d={DOOR} /><path class="a-cab" d="M146 462H194V478H146ZM206 462H254V478H206ZM146 530H194V592H146ZM206 530H254V592H206ZM146 622H194V702H146ZM206 622H254V702H206Z" /></>;
const RAILS = [...range(-24, 4), ...range(17, 42)].map(i => 16 + i * 18);
/** Whoever lives here, the door knows the cat. */
export const View = () => (
  <Street>
    <Opening shape={DOOR} bar={bar}><path class="a-light" d="M182 590H218L266 718H134Z" /></Opening>
    <path class="spill a-light" d="M134 734H266L380 1010H20Z" />
    <path class="a-far" d={BEHIND} /><path class="glow a-light" d={BEHIND} />
    <Both><Porch /><path class="a-stone" d="M197 402h6v38h-6ZM172 408l5 -3 21 33 -4 3ZM228 408l-5 -3 -21 33 4 3ZM150 422l3 -4 44 19 -2 4ZM250 422l-3 -4 -44 19 2 4Z" /></Both>
    <g class="leaf"><Both><Leaf /></Both><text class="word ten" x="200" y="516">10</text><path class="a-metal" d="M184 604H216V613H184Z" /><circle class="a-metal" cx="143" cy="600" r="5" />
      <g class="cue knock"><path class="a-metal" fill-rule="evenodd" d="M189 540a11 12 0 1 1 22 0a11 12 0 1 1 -22 0ZM194 540a6 7 0 1 0 12 0a6 7 0 1 0 -12 0Z" /></g><circle class="a-metal" cx="200" cy="529" r="5" /></g>
    <Both>{RAILS.map(x => <path key={x} class="a-cab" d={`M${x - 2.500} 634V622L${x} 612 ${x + 2.500} 622V734H${x - 2.500}Z`} />)}<path class="a-cab" d="M-420 638H92V644H-420ZM308 638H780V644H308ZM-420 712H92V718H-420ZM308 712H780V718H308Z" /></Both>
    <Guest at={cat} />
  </Street>
);
