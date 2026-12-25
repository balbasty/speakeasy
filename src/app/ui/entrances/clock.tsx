import { Both, Guest, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [155, 428, 90], cat: Way['cat'] = [294, 550];
const Tower = () => <>
  <path class="a-roof" d="M120 302L172 238H228L280 302ZM180 228L200 190L220 228Z" /><path class="a-stone" d="M176 226H224V240H176Z" />
  <path class="a-stone" d="M130 300H270V382H130ZM112 380H288V394H112ZM120 394H280V548H120ZM132 560H268V734H132Z" /><path class="a-stone2" d="M96 546H304V558H96ZM108 558H292V566H108ZM120 716H280V734H120ZM112 390H288V396H112Z" />
  <path class="a-stone2" d={`M148 578h12v130h-12ZM240 578h12v130h-12ZM172 578h12v130h-12ZM216 578h12v130h-12ZM194 578h12v130h-12Z`} />
  <path class="a-niche2" d="M142 380V328a11 11 0 0 1 22 0V380ZM236 380V328a11 11 0 0 1 22 0V380Z" />
</>;
const ring = (r: number) => `M${200 - r} 471a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
/** The hands run on to midnight, and the face is a round door. */
export const View = () => (
  <Street arm={false}>
    <Both><Tower /></Both>
    <path class="a-light" d="M146 290l6 -10 6 10v8h-12ZM242 290l6 -10 6 10v8h-12Z" />
    <path class="a-metal" d={`M126 400h16l-16 16ZM274 400h-16l16 16ZM126 542h16l-16 -16ZM274 542h-16l16 -16Z${ring(72)}`} /><path class="a-metal" d="M197 178h6v16h-6Z" /><Opening shape={ring(65)} bar={bar} />
    <g class="leaf">
      <path class="a-cream" d={ring(66)} /><path class="a-deep" fill-rule="evenodd" d={`${ring(58)}${ring(55)}`} />
      {Array.from({ length: 12 }, (_, i) => <path key={i} class="a-deep" d={`M${i % 3 ? 198.500 : 197} 420h${i % 3 ? 3 : 6}v${i % 3 ? 7 : 11}h-${i % 3 ? 3 : 6}Z`} transform={`rotate(${i * 30} 200 471)`} />)}
      <g class="cue hour"><path class="a-deep2" d="M196 478L195 446 200 434 205 446 204 478Z" /></g><g class="cue minute"><path class="a-deep2" d="M197 482L197.500 424 200 416 202.500 424 203 482Z" /></g><circle class="a-hot" cx="200" cy="471" r="5.500" />
    </g>
    <Guest at={cat} />
  </Street>
);
