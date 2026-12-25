import { Frame, Leaf } from '../Scenes.tsx';
import { Guest, Lit, Opening, Street, type Way } from './kit.tsx';

/** A door without a sign: someone looks through the slot first. */
export const bar: Way['bar'] = [134, 420, 132], cat: Way['cat'] = [334, 742];
export const View = () => (
  <Street front={<Frame />}>
    <clipPath id="slot"><path d="M166 483h68v22h-68Z" /></clipPath>
    <Opening shape="M128 414H272V720H128Z" bar={bar}><path class="a-light" d="M182 562H218L272 734H128Z" /></Opening>
    <path class="spill a-light" d="M128 734H272L392 1010H8Z" />
    <g class="leaf"><Leaf /><Lit><Leaf /></Lit><path class="a-light" d="M166 483h68v22h-68Z" /><g clip-path="url(#slot)"><path class="cue slot a-door2" d="M166 483h68v22h-68Z" /></g></g>
    <Guest at={cat} />
  </Street>
);
