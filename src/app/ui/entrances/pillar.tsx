import { CatFront } from '../Scenes.tsx';
import { Both, Guest, Nap, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [157, 534, 86], cat: Way['cat'] = [200, 476];
const FRONT = 'M152 526H248V704H152Z';
const Box = () => <>
  <path class="a-red" fill-rule="evenodd" d={`M144 506H256V712H144Z${FRONT}M134 492Q138 474 200 472Q262 474 266 492V508H134Z`} /><path class="a-red2" d="M134 500H266V508H134ZM144 508H256V514H144ZM250 514H256V712H250Z" />
  <path class="a-cab" d="M138 708H262V734H138Z" />
</>;
const Front = () => <><path class="a-red" d={FRONT} /><path class="a-red2" d="M238 526H248V704H238ZM158 586H232V590H158Z" /></>;
/** Far too small for anybody but a cat. */
export const View = () => (
  <Street>
    <Opening shape={FRONT} bar={bar}><path class="a-light" d="M186 634H214L248 704H152Z" /></Opening>
    <path class="spill a-light" d="M138 734H262L340 1010H60Z" />
    <Both><Box /></Both>
    <g class="leaf"><Both><Front /></Both><path class="a-red2" d="M160 542H236V548H160Z" /><path class="a-deep2" d="M164 548H232V559H164Z" />
      <path class="a-cream" d="M172 604H222V656H172Z" /><path class="a-deep" d="M179 613H215V617H179ZM179 624H207V627H179ZM179 633H211V636H179ZM179 642H201V645H179Z" /><circle class="a-metal" cx="236" cy="612" r="4" /></g>
    <Nap><CatFront x={318} y={742} /></Nap><g class="cue leap"><CatFront x={0} y={0} /></g><Guest at={cat} late />
  </Street>
);
