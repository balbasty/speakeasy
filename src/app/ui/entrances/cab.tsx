import { Both, Guest, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [151, 562, 82], cat: Way['cat'] = [267, 651];
const SHELL = 'M42 718V656Q42 630 58 622L70 566Q75 544 98 544H254Q276 544 287 562L318 618L372 630Q392 635 392 658V718Z', DOOR = 'M146 556H238V720H146Z';
const Body = () => <>
  <path class="a-cab" fill-rule="evenodd" d={`${SHELL}${DOOR}M77 616L87 568Q89 560 98 560H138V616ZM248 616V560H252Q268 560 275 571L299 616Z`} />
  <path class="a-cab2" d="M42 694H392V718H42ZM60 622H146V627H60ZM238 622H330V627H238ZM305 622h4v96h-4ZM240 556h4v162h-4Z" />
</>;
const Wheel = ({ x }: { x: number }) => <><path class="a-cab2" d={`M${x - 39} 718a39 39 0 0 1 78 0Z`} /><circle class="a-deep2" cx={x} cy="713" r="31" /><circle class="a-metal" cx={x} cy="713" r="15" /><circle class="a-deep2" cx={x} cy="713" r="6" /></>;
const Leaf = () => <><path class="a-cab" fill-rule="evenodd" d={`${DOOR}M156 566H228V616H156Z`} /><path class="a-cab2" d="M146 694H238V720H146ZM146 622H238V627H146Z" /></>;
/** Small outside. The driver sleeps until someone wants a cab, and then climbs over into the back. */
export const View = () => (
  <Street near={false}>
    <g class="cue bounce">
      <path class="a-light" d="M74 556H142V620H74ZM244 556H272L302 620H244Z" />
      <Opening shape={DOOR} bar={bar}><path class="a-light" d="M180 650H208L238 722H146Z" /></Opening>
      <clipPath id="cabin"><path d="M146 556H238V720H146ZM248 616V560H252Q268 560 275 571L299 616Z" /></clipPath>
      <g class="leaf"><path class="a-light" d="M150 560H234V620H150Z" /></g>
      <g clip-path="url(#cabin)"><Guest at={cat} flip /></g>
      <path class="a-deep2" d="M289 616l-9 -13 4 -3 12 16Z" />
      <Both><Body /></Both>
      <path class="a-metal" d="M36 700h22v8h-22ZM376 700h22v8h-22ZM250 636h16v5h-16Z" /><circle class="a-cream" cx="378" cy="652" r="10" /><path class="a-hot" d="M42 640h8v20h-8Z" />
      <path class="a-cab2" d="M160 538H232V545H160Z" /><path class="sign a-light" d="M164 518Q164 512 170 512H222Q228 512 228 518V539H164Z" /><path class="cue off a-metal" d="M164 518Q164 512 170 512H222Q228 512 228 518V539H164Z" /><text class="word" x="196" y="533" textLength="40">Taxi</text>
      <Wheel x={98} /><Wheel x={326} />
      <g class="leaf"><Both><Leaf /></Both><path class="a-metal" d="M212 636h16v5h-16Z" /></g>
    </g>
    <path class="spill a-light" d="M146 734H238L312 1010H72Z" />
  </Street>
);
