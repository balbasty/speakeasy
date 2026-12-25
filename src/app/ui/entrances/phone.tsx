import { Both, Guest, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [142, 456, 116], cat: Way['cat'] = [332, 742];
const Box = () => <>
  <path class="a-red" d="M118 414V406H130Q134 384 200 382Q266 384 270 406H282V414ZM122 414H278V446H122ZM124 446H140V720H124ZM260 446H276V720H260Z" />
  <path class="a-red2" d="M118 412H282V417H118ZM122 440H278V446H122ZM136 446H140V720H136ZM116 716H284V734H116ZM272 446H276V716H272Z" />
</>;
/** Five rows of glass, wide in the middle and narrow at the sides. */
const Glazed = () => <>
  <path class="a-red" fill-rule="evenodd" d={`M140 446H260V716H140Z${[0, 1, 2, 3, 4].map(i => [[149, 13], [166, 68], [238, 13]].map(([x, w]) => `M${x} ${455 + i * 46.500}h${w}v42.500h-${w}Z`).join('')).join('')}`} />
  <path class="a-red2" d="M140 692H260V716H140Z" /><path class="a-metal" d="M252 584h5v26h-5Z" />
</>;
/** Nobody has a coin, but the cat knows who is calling: the back of the box is a door too. */
export const View = () => (
  <Street>
    <Opening shape="M140 446H260V716H140Z" bar={bar}><path class="a-light" d="M184 580H216L260 716H140Z" /></Opening>
    <path class="spill a-light" d="M140 734H260L372 1010H28Z" />
    <g class="leaf back">
      <path class="a-top" d="M140 446H260V716H140Z" /><path class="a-dim" d="M140 640H260V716H140Z" />
      <path class="a-deep" d="M172 512H228V596H172Z" /><path class="a-deep2" d="M172 588H228V596H172Z" />
      <circle class="a-cream" cx="200" cy="556" r="19" /><circle class="a-deep" cx="200" cy="556" r="7" />{[0, 45, 90, 135, 180, 225, 270, 315].map(a => <circle key={a} class="a-deep" cx="200" cy="543" r="2.600" transform={`rotate(${a} 200 556)`} />)}
      <g class="cue receiver"><path class="a-deep" d="M160 510Q160 486 178 484H222Q240 486 240 510H220V503Q214 498 200 498T180 503V510Z" /></g>
    </g>
    <Both><Box /></Both>
    <path class="a-top" d="M134 419H266V438H134Z" /><text class="word" x="200" y="434.500" textLength="112">Telephone</text>
    <g class="leaf"><Both><Glazed /></Both></g>
    <path class="cue rings a-cream" d="M108 480L86 468 89 462 111 474ZM106 503H80V497H106ZM111 526L89 538 86 532 108 520ZM292 480L314 468 311 462 289 474ZM294 503H320V497H294ZM289 526L311 538 314 532 292 520Z" />
    <Guest at={cat} />
  </Street>
);
