import { range } from '../Scenes.tsx';
import { Both, Guest, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [141, 566, 108], cat: Way['cat'] = [54, 742];
const DOOR = 'M136 560H254V724H136Z', END = 1010;
/** Windows as wide as `w`, one every `step`. */
const panes = (from: number, to: number, y: number, h: number) => range(0, Math.floor((to - from) / 74)).map(i => `M${from + i * 74} ${y}h64v${h}h-64Z`).join('');
const UP = panes(128, END - 80, 420, 62), DOWN = panes(266, END - 80, 562, 62);
const Body = () => <>
  <path class="a-red" fill-rule="evenodd" d={`M88 728V566Q86 480 92 414Q94 392 116 392H${END - 20}Q${END} 392 ${END} 412V728ZM136 560H254V724H136ZM96 420H118V482H95ZM96 566H126V640H95Z${UP}${DOWN}`} />
  <path class="a-red2" d={`M90 700H136V728H89ZM254 700H${END}V728H254ZM116 392H${END - 20}Q${END - 4} 392 ${END} 404H94Q100 392 116 392Z`} />
  <path class="a-top" d={`M90 494H${END}V504H90Z`} />
</>;
const Wheel = ({ x }: { x: number }) => <><path class="a-deep2" d={`M${x - 42} 728a42 42 0 0 1 84 0Z`} /><circle class="a-deep" cx={x} cy="714" r="32" /><circle class="a-metal" cx={x} cy="714" r="15" /><circle class="a-deep2" cx={x} cy="714" r="6" /></>;
const Half = ({ x }: { x: number }) => <><path class="a-red" fill-rule="evenodd" d={`M${x} 560h59v164h-59ZM${x + 8} 570h43v112h-43Z`} /><path class="a-red2" d={`M${x} 690h59v34h-59Z`} /></>;
/** The last bus: dark, but for one window. The cat waits its turn at the stop, although it is the only one. */
export const View = () => (
  <Street near={false} windows={false}>
    <path class="a-far" d={`M92 414H${END - 6}V490H92ZM92 560H${END - 6}V646H92Z`} /><path class="a-light" d="M276 418h64v66h-64Z" />
    <g class="glow"><path class="a-light" d={`M262 556H${END - 10}V630H262Z`} />{range(0, 8).map(i => <path key={i} class="a-hot" d={`M${280 + i * 74} 624v-26l3 -5v-10h6v10l3 5v26ZM${302 + i * 74} 624v-20h16v20Z`} />)}</g>
    <Opening shape={DOOR} bar={bar}><path class="a-light" d="M178 676H212L254 724H136Z" /></Opening>
    <path class="spill a-light" d="M136 734H254L346 1010H44Z" />
    <g class="leaf left"><path class="a-far" d="M140 566h52v120h-52Z" /></g><g class="leaf right"><path class="a-far" d="M198 566h52v120h-52Z" /></g>
    <Both><Body /></Both>
    <path class="a-deep2" d="M150 512H240V552H150Z" /><text class="word number" x="195" y="544">7</text>
    <path class="a-cream" d="M88 664h8v16h-8Z" /><Wheel x={318} /><Wheel x={820} />
    <g class="leaf left"><Both><Half x={136} /></Both></g><g class="leaf right"><Both><Half x={195} /></Both></g>
    <path class="a-metal" d="M20 470h6v264h-6Z" /><path class="a-cool" d="M10 440h52v44h-52Z" /><path class="a-cream" d="M16 448h40v5h-40ZM16 460h28v4h-28ZM16 470h34v4h-34Z" />
    <Guest at={cat} />
  </Street>
);
