import { CatFront, range } from '../Scenes.tsx';
import { Both, Guest, Nap, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [147, 566, 106], cat: Way['cat'] = [270, 540];
const HATCH = 'M142 560H258V688H142Z', END = 940;
const Water = () => <><path class="a-stone2" d="M-4000 690H4400V704H-4000Z" /><path class="a-water" d="M-4000 704H4400V1500H-4000Z" /></>;
const Boat = () => <>
  <path class="a-door" fill-rule="evenodd" d={`M92 548H${END}V650H84ZM142 560H258V650H142Z`} />
  <path class="a-door2" d={`M98 640H142V650H98ZM258 640H${END}V650H258Z`} />
  <path class="a-red" d={`M84 538H${END + 8}V549H84Z`} />
  <path class="a-cab" fill-rule="evenodd" d={`M36 640Q40 636 52 638L84 650H${END + 30}L${END + 60} 634V668Q${END + 30} 722 ${END - 40} 722H74Q42 716 36 640ZM142 650H258V688H142Z`} /><path class="a-cab2" d={`M46 690H142V696H48ZM258 690H${END + 20}V696H258Z`} />
</>;
/** Our own pattern: a row of diamonds. */
const Pattern = ({ x, n }: { x: number; n: number }) => <><path class="a-cream" d={`M${x} 566h${n * 18}v24h-${n * 18}Z`} />{range(0, n - 1).map(i => <path key={i} class={i % 2 ? 'a-hot' : 'a-cool'} d={`M${x + 9 + i * 18} 568l8 10 -8 10 -8 -10Z`} />)}</>;
const Port = ({ x }: { x: number }) => <><circle class="a-metal" cx={x} cy="616" r="16" /><circle class="a-light" cx={x} cy="616" r="11" /></>;
/** The cat on its way to the hatch. */
const Walker = () => <g class="cue walker"><g transform="translate(340 540)">
  <path class="a-cat" d="M-26 -14C-26 -30 14 -30 22 -26L22 -14Q0 -8 -26 -14Z" /><path class="a-tail" d="M18 -22C30 -24 28 -40 36 -46" />
  <g transform="translate(-28 16) scale(.92)"><path class="a-cat" d="M-14 -45C-15 -52 -13 -57 -12 -70L-4 -62Q0 -63 4 -62L12 -70C13 -57 15 -52 14 -45C12 -38 6 -36 0 -36S-12 -38 -14 -45Z" /><ellipse class="a-light" cx="-7" cy="-50" rx="2.800" ry="3.600" /></g>
  <path class="a-cat pace" d="M-24 -18h7l-3 18h-6ZM-12 -18h7l4 18h-6ZM8 -18h7l-3 18h-6ZM16 -20h7l4 20h-6Z" /><path class="a-cat pace other" d="M-24 -18h7l4 18h-6ZM-12 -18h7l-4 18h-6ZM8 -18h7l5 18h-6ZM16 -20h7l-3 20h-6Z" />
</g></g>;
/** Down the steps: far longer inside than it can be. */
export const View = () => (
  <Street near={false} windows={false}>
    <Water />
    <g class="cue rock">
      <Opening shape={HATCH} bar={bar}><path class="a-light" d="M176 664H224V669H176ZM168 672H232V678H168ZM158 681H242V688H158Z" /></Opening>
      <Both><Boat /></Both>
      <path class="a-metal" d="M20 602l42 26 -3 5 -42 -26ZM60 612h6v28h-6Z" /><path class="a-light" d={`M92 552H${END}V556H92Z`} /><Port x={112} /><Pattern x={270} n={7} /><Pattern x={620} n={7} />{[290, 340, 420, 480, 540, 640, 690, 780, 840, 900].map(x => <Port key={x} x={x} />)}
      <path class="a-cab" d="M102 500h14v38h-14ZM98 496h22v7h-22Z" /><path class="a-metal" d="M102 512h14v5h-14Z" /><g transform="translate(560 538)"><path class="a-cool" d="M0 -16C-22 -18 -26 -32 -24 -44C-10 -42 -2 -32 0 -16ZM0 -16C-6 -34 0 -48 8 -56C16 -44 12 -28 0 -16ZM0 -16C4 -30 14 -38 26 -38C26 -24 14 -16 0 -16Z" /><path class="a-hot" d="M-13 -18h26l-4 18h-18Z" /></g>
      <g class="leaf left"><Both><path class="a-door" d="M142 560H200V688H142Z" /><path class="a-door2" d="M150 570H192V612H150Z" /></Both><path class="a-hot" d="M171 574l14 17 -14 17 -14 -17Z" /></g>
      <g class="leaf right"><Both><path class="a-door" d="M200 560H258V688H200Z" /><path class="a-door2" d="M208 570H250V612H208Z" /></Both><path class="a-hot" d="M229 574l14 17 -14 17 -14 -17Z" /><path class="a-metal" d="M204 626h5v16h-5Z" /></g>
      <Nap><CatFront x={340} y={540} /></Nap><Walker /><Guest at={cat} late />
    </g>
    {/* on the water, everything lies flat */}
    <path class="a-ripple" d="M60 736H330V741H60ZM420 744H760V749H420ZM120 752H210V756H120ZM250 760H352V764H250ZM-180 740H-20V745H-180ZM-420 770H-250V775H-420ZM500 780H640V785H500Z" />
    <path class="a-glint" d="M88 728H136V733H88ZM98 744H126V748H98ZM266 728H316V733H266ZM278 746H304V750H278Z" />
    <path class="spill a-light" d="M142 734H258V741H142ZM132 750H268V758H132ZM150 768H250V776H150ZM120 788H280V797H120ZM146 810H254V819H146ZM110 834H290V844H110Z" />
  </Street>
);
