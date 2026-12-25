import { CatAsleep } from '../Scenes.tsx';
import { Both, Guest, Nap, Opening, Street, type Way } from './kit.tsx';

export const bar: Way['bar'] = [138, 458, 124], cat: Way['cat'] = [312, 640];
type Colour = 'cool' | 'cream' | 'light' | 'hot' | 'sweet' | 'metal';
type Book = [width: number, height: number, colour: Colour];
/** Books in a row, from (x, y) to the right. A null leaves a gap. */
const Row = ({ x, y, books }: { x: number; y: number; books: (Book | number)[] }) => {
  let at = x;
  return <>{books.map((b, i) => { const from = at; if (typeof b === 'number') { at += b; return null; } const [w, h, c] = b; at += w; return <g key={i}><path class={`a-${c}`} d={`M${from} ${y - h}h${w - 1}v${h}h-${w - 1}Z`} /><path class="a-dim" d={`M${from} ${y - h + 6}h${w - 1}v4h-${w - 1}ZM${from + w - 4} ${y - h}h3v${h}h-3Z`} /></g>; })}</>;
};
/** Books lying down, from the bottom up. */
const Pile = ({ x, y, books }: { x: number; y: number; books: Book[] }) => { let at = y; return <>{books.map(([w, h, c], i) => { at -= h; return <g key={i}><path class={`a-${c}`} d={`M${x + (i % 2) * 4} ${at}h${w}v${h - 1}h-${w}Z`} /><path class="a-dim" d={`M${x + (i % 2) * 4 + 6} ${at}h4v${h - 1}h-4Z`} /></g>; })}</>; };
const ROWS: (Book | number)[][] = [
  [[13, 36, 'hot'], [10, 30, 'cream'], [15, 38, 'cool'], [11, 33, 'light'], [11, 33, 'light'], [14, 28, 'sweet'], [12, 37, 'cream'], [10, 31, 'hot'], [16, 35, 'cool'], [8, 29, 'cream']],
  [[11, 32, 'cool'], [11, 32, 'cool'], [15, 37, 'cream'], [12, 29, 'sweet'], [16, 0, 'hot'], [13, 34, 'light'], [10, 38, 'cream'], [14, 30, 'cool'], [18, 36, 'light']],
  [[16, 37, 'light'], [12, 31, 'hot'], [12, 31, 'hot'], [12, 31, 'hot'], [10, 36, 'cream'], [15, 28, 'cool'], [11, 35, 'sweet'], [13, 38, 'cream'], [19, 32, 'cool']],
  [[10, 30, 'cream'], [15, 36, 'cool'], [11, 38, 'light'], [14, 31, 'sweet'], [12, 34, 'cream'], [12, 34, 'cream'], [16, 38, 'hot'], [11, 29, 'light'], [19, 35, 'cool']],
  [[17, 34, 'sweet'], [13, 38, 'hot'], [10, 30, 'light'], [16, 36, 'cream'], [14, 31, 'cool'], [11, 37, 'hot'], [11, 37, 'hot'], [12, 28, 'cream'], [16, 35, 'light']],
];
const Shop = () => <>
  <path class="a-door" fill-rule="evenodd" d="M50 402H350V722H50ZM62 458H122V640H62ZM278 458H338V640H278ZM132 452H268V720H132Z" />
  <path class="a-door2" d="M50 402H350V442H50ZM62 656H122V708H62ZM278 656H338V708H278Z" />
  <path class="a-stone" d="M42 392H358V404H42Z" /><path class="a-stone2" d="M42 718H132V734H42ZM268 718H358V734H268ZM132 720H268V734H132Z" />
</>;
const Case = () => <><path class="a-wood" d="M132 452H268V720H132Z" /><path class="a-wood2" d="M138 458H262V500H138ZM138 508H262V552H138ZM138 560H262V604H138ZM138 612H262V656H138ZM138 664H262V712H138Z" /></>;
/** One book is not for reading: pull it, and the whole case turns. */
export const View = () => (
  <Street>
    <path class="a-light" d="M56 452H128V646H56ZM272 452H344V646H272Z" />
    <Row x={65} y={532} books={[[12, 40, 'hot'], [10, 34, 'cream'], [13, 44, 'cool'], [9, 32, 'sweet'], [12, 38, 'cream']]} /><path class="a-door2" d="M62 532H122V538H62Z" /><Pile x={68} y={640} books={[[46, 11, 'cool'], [42, 9, 'cream'], [44, 12, 'hot'], [36, 8, 'sweet']]} />
    <Row x={281} y={532} books={[[13, 36, 'cream'], [11, 42, 'cool'], [11, 42, 'cool'], [9, 30, 'hot'], [12, 38, 'sweet']]} /><path class="a-door2" d="M278 532H338V538H278Z" /><Pile x={280} y={640} books={[[52, 11, 'hot'], [50, 9, 'cream'], [54, 11, 'cool']]} />
    <Opening shape="M132 452H268V720H132Z" bar={bar}><path class="a-light" d="M182 594H218L268 720H132Z" /></Opening>
    <path class="spill a-light" d="M132 734H268L380 1010H20Z" />
    <Both><Shop /></Both><text class="word cream" x="200" y="431" textLength="86">Books</text>
    <g class="leaf"><Both><Case /></Both>{ROWS.map((books, i) => <Row key={i} x={139} y={500 + i * 52 + (i === 4 ? 4 : 0)} books={books} />)}
      <g class="cue tip"><path class="a-hot" d="M188 514H203V552H188Z" /><path class="a-light" d="M191 520H200V526H191ZM191 540H200V543H191Z" /></g></g>
    <Nap><g transform="translate(308 609) scale(.68)"><CatAsleep x={0} y={0} /></g></Nap><Guest at={cat} late />
  </Street>
);
