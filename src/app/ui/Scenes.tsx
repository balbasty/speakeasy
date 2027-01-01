import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Phase } from '../lib/types.ts';
import { Art, Bar, Books, Bottle, Bottles, CatAsleep, CatFront, CONE, Coupe, Lamp, Niche, Pane, Picture, Plant, Radio, Tumbler, Wall, Window, range } from './Bar.tsx';

/** The other pictures. The bar itself, which the first page needs, is in Bar.tsx, so that it is there sooner. */
export { Bar };

/* ---------- The table for two ---------- */
export type Turn = 'examiner' | 'you' | 'wait';
const Armchair = ({ flip }: { flip?: boolean }) => <g transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
  <path class="a-metal" d="M78 294h7l-3 22h-6ZM146 294h7l2 22h-6Z" />
  <path class="a-seat" d="M66 192q-1 -20 16 -20q16 0 18 18l6 60h40q12 0 12 12v26q0 10 -10 10h-66q-10 0 -11 -10Z" />
  <path class="a-dim" d="M100 250h46q12 0 12 12v26q0 10 -10 10h-50q-12 0 -12 -12v-22q0 -14 14 -14Z" />
</g>;
const Two = () => <>
  <path class="a-floor" d="M-2000 296H2400V900H-2000Z" />
  <Armchair /><Armchair flip />
</>;
/** Looks the same in and out of the light, so it is drawn once, in front. */
const Top = () => <>
  <path class="a-metal" d="M196 226h8v84h-8ZM172 318q0 -10 10 -10h36q10 0 10 10Z" />
  <path class="a-top" d="M142 218h116v9h-116Z" /><path class="a-dim" d="M150 227h100l-6 5h-88Z" />
  <Tumbler x={172} y={218} c="cool" /><Tumbler x={228} y={218} c="cool" />
</>;
/** The lamp hangs from the ceiling at (200, CEIL) and leans towards the one who speaks: -1 is the examiner, 1 is you. */
const CEIL = -150, LEAN = 12.500, SIDE: Record<Turn, number> = { examiner: -1, wait: 0, you: 1 };
export function beam(side: number): string {
  const a = -side * LEAN * Math.PI / 180, at = (x: number, y: number) => `${(200 + x * Math.cos(a) - y * Math.sin(a)).toFixed(1)} ${(CEIL + x * Math.sin(a) + y * Math.cos(a)).toFixed(1)}`, x = 200 + side * 93;
  return `M${at(-26, 66 - CEIL)}L${at(26, 66 - CEIL)}L${(x + 104).toFixed(1)} 312a104 14 0 0 1 -208 0Z`;
}
/** How far a swing has come, from 0 to 1. It goes a little too far and comes back, as a hanging lamp does. */
export const swing = (t: number) => (t >= 1 ? 1 : 1 - Math.exp(-5.500 * t) * Math.cos(5.200 * t) * (1 - t * t));
const SWING_MS = 900;
/** Moves the lamp and its light to whoever's turn it is. Drawn frame by frame, because browsers do not agree on moving a cut-out. */
function useSwing(turn: Turn) {
  const light = useRef<SVGPathElement>(null), lamp = useRef<SVGGElement>(null), at = useRef(SIDE[turn]), first = useRef(true);
  useLayoutEffect(() => {
    const from = at.current, to = SIDE[turn], start = performance.now(); let frame = 0;
    const put = (s: number) => { at.current = s; light.current?.setAttribute('d', beam(s)); lamp.current?.setAttribute('transform', `rotate(${(-s * LEAN).toFixed(2)} 200 ${CEIL})`); };
    if (first.current || matchMedia('(prefers-reduced-motion: reduce)').matches) { first.current = false; put(to); return; }
    const step = (now: number) => { const t = Math.max(0, now - start) / SWING_MS; put(from + (to - from) * swing(t)); if (t < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [turn]);
  return { light, lamp };
}
const Bubble = ({ flip }: { flip?: boolean }) => <g class="bubble" transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
  <path class="a-cream" d="M22 88h76q8 0 8 8v38q0 8 -8 8h-18v16l-16 -16h-42q-8 0 -8 -8v-38q0 -8 8 -8Z" />
  {[12, 24, 16, 28, 14].map((h, i) => <path key={i} class="a-deep bar" d={`M${33.500 + i * 12} ${115 - h / 2}h5v${h}h-5Z`} />)}
</g>;
/** Two chairs under one lamp. The light falls on the one whose turn it is to speak. */
export function Table({ turn, talking }: { turn: Turn; talking: boolean }) {
  const { light, lamp } = useSwing(turn);
  return (
    <Art name="table" box="0 -24 400 356">
      <clipPath id="beam"><path ref={light} /></clipPath>
      <path class="a-wall" d="M-2000 -900H2400V296H-2000Z" /><path class="a-ceil" d={`M-2000 -900H2400V${CEIL}H-2000Z`} />
      {/* round the table: above it on a tall screen, beside it on a wide one */}
      <g class="high"><g transform="translate(56 -62)"><Picture /></g><g transform="translate(344 -66)"><Pane /></g></g>
      {[-1, 1].map(d => <g key={d}>{[0, 1].map(i => <g key={i} transform={`translate(${200 + d * (390 + i * 420)} 34)`}><Niche /><Bottles n={d < 0 ? i + 1 : 4 - i} /></g>)}<g transform={`translate(${200 + d * 600} 130) scale(1.4)`}>{d < 0 ? <Pane /> : <Picture />}</g></g>)}
      <Two />
      <g class="lit" clip-path="url(#beam)"><path class="a-wall" d="M-900 -900H1300V900H-900Z" /><Two /></g>
      <Top />
      <g ref={lamp}><Lamp x={200} y={66} cord={CEIL} /></g>
      <CatFront x={370} y={308} flip />
      {talking && <Bubble key={turn} flip={turn === 'you'} />}
    </Art>
  );
}

/* ---------- The corner seat ---------- */
const Bench = () => <>
  <path class="a-wall" d="M-4000 -900H4400V400H-4000Z" />
  <path class="a-floor" d="M-4000 262H4400V900H-4000Z" />
  {range(-40, 44).map(i => <g key={i}><path class="a-seat" d={`M${i * 54} 216V146Q${i * 54 + 27} 118 ${i * 54 + 54} 146V216Z`} /><path class="a-dim" d={`M${i * 54 + 48} 216V140.500l6 5.500V216Z`} /></g>)}
  <path class="a-seat" d="M-4000 200H4400V226H-4000Z" /><path class="a-seat2" d="M-4000 226H4400V262H-4000Z" />
</>;
export function Corner() {
  const beam = 'M196 74H248L330 266a104 12 0 0 1 -216 0Z';
  return (
    <Art name="corner" box="0 0 400 288">
      <clipPath id="corner-beam"><path d={beam} /></clipPath>
      <Bench />
      <g class="lit" clip-path="url(#corner-beam)"><Bench /></g>
      {/* a window on the street, and a picture of the sea */}
      <g transform="translate(68 82)"><Pane /></g><g transform="translate(333 66)"><Picture /></g>
      <g transform="translate(-170 74)"><Picture /></g><g transform="translate(560 82)"><Pane /></g><g transform="translate(-440 82)"><Pane /></g><g transform="translate(860 70)"><Picture /></g>
      <CatAsleep x={354} y={202} />
      <Lamp x={222} y={74} />
      <path class="a-metal" d="M218 198h8v76h-8ZM192 280q0 -10 10 -10h40q10 0 10 10Z" />
      <path class="a-top" d="M146 190h152v9h-152Z" /><path class="a-dim" d="M156 199h132l-6 5h-120Z" />
      <path class="a-cool" d="M168 178h62v12h-62Z" /><path class="a-cream" d="M172 180.500h58v7h-58Z" /><path class="a-deep" d="M174 168h50v10h-50Z" /><path class="a-cream" d="M174 170h47v6h-47Z" />
      <path class="a-light" d="M184 163l40 -5 .5 4 -40 5ZM184 163l-6 2.800 6.500 1.200Z" />
      <Coupe x={264} y={190} />
    </Art>
  );
}

/* ---------- The street. The entrances are in ui/entrances. ---------- */
/** The frame and the step of the plain door. */
const Frame = () => <>
  <path class="a-stone" d="M112 398H288V722H112Z" />
  <path class="a-ground2" d="M96 720H304V734H96Z" />
</>;
const Front = () => <><Wall /><Frame /></>;
const Leaf = () => <>
  <path class="a-door" d="M128 414H272V720H128Z" /><path class="a-door2" d="M142 540h52v164h-52ZM206 540h52v164h-52ZM142 430h116v28h-116Z" />
  <path class="a-stone" d="M156 474h88v40h-88Z" />
  <circle class="a-light" cx="256" cy="528" r="5.500" />
</>;
/* ---------- Low pictures for the quieter pages ---------- */
const Ledge = () => <>
  <path class="a-wall" d="M-2000 -900H2400V400H-2000Z" /><path class="a-counter" d="M-2000 126H2400V400H-2000Z" /><path class="a-kick" d="M-2000 146H2400V400H-2000Z" />
</>;
/** Progress: a long shelf, with the cat asleep in the warm place. */
export function Shelf() {
  return (
    <Art name="shelf" box="0 0 400 150">
      <clipPath id="shelf-light"><path d="M174 46H226L272 150H128Z" /></clipPath>
      <Ledge /><g class="lit" clip-path="url(#shelf-light)"><Ledge /></g>
      <path class="a-top" d="M-2000 120H2400V128H-2000Z" />
      <Lamp x={200} y={46} /><CatAsleep x={204} y={120} />
      <Books x={30} y={120} /><Bottle x={96} y={120} k="round" c="hot" top="cream" /><Plant x={330} y={120} /><Bottle x={372} y={120} k="gin" c="cream" top="cool" tag="hot" />
      {/* further along, on wide screens */}
      <g transform="translate(-130 0)"><Radio x={-34} y={120} /><g transform="translate(0 40) scale(.8)"><Picture /></g><Bottle x={70} y={120} k="tall" c="light" /><Bottle x={92} y={120} k="tall" c="sweet" /><Bottle x={-76} y={120} k="bell" c="cool" top="light" /></g>
      <g transform="translate(530 0)"><Bottle x={-66} y={120} k="jar" c="cream" top="hot" /><Bottle x={-40} y={120} k="jar" c="light" top="cream" /><g transform="translate(20 54) scale(.8)"><Pane /></g><Books x={78} y={120} /><Tumbler x={128} y={120} c="cool" /></g>
      <g transform="translate(-430 0)"><Plant x={-50} y={120} /><Bottle x={20} y={120} k="wine" c="hot" top="light" /><Bottle x={44} y={120} k="gin" c="cool" /><Bottle x={150} y={120} k="round" c="cream" top="hot" /></g>
      <g transform="translate(830 0)"><Coupe x={-60} y={120} /><Coupe x={-24} y={120} c="light" /><Plant x={60} y={120} /><Bottle x={-140} y={120} k="bell" c="sweet" top="hot" /></g>
    </Art>
  );
}
/** Privacy, and a page that does not exist: the door is shut, and so is the slot in it. */
export function Doorstep() {
  return (
    <Art name="doorstep" box="0 316 400 434">
      <clipPath id="step-light"><path d={CONE} /></clipPath>
      <Front />{range(0, 9).map(i => <g key={i}><Window x={-150 - i * 280} lit={i % 3 === 0} /><Window x={550 + i * 280} lit={i % 4 === 1} /></g>)}
      <g class="lit" clip-path="url(#step-light)"><Front /></g>
      <Leaf /><g class="lit" clip-path="url(#step-light)"><Leaf /></g><path class="a-door2" d="M166 483h68v22h-68Z" />
      <Lamp x={200} y={358} cord={328} />
      <CatFront x={334} y={742} />
    </Art>
  );
}

/* ---------- One small picture for each kind of exercise. Its colour stands for that part everywhere. ---------- */
type Pictured = Phase | 'gap-list' | 'gap-bank' | 'order' | 'all-right' | 'one-right' | 'hear-gaps' | 'hear-end' | 'spot' | 'dictation' | 'hear-all' | 'hear-one' | 'hear-summary' | 'sum-text' | 'essay' | 'sum-heard' | 'intro' | 'read-aloud' | 'repeat' | 'figure' | 'picture' | 'retell' | 'hear-answer' | 'short-answer' | 'discussion' | 'situation' | 'mock' | 'quiet' | 'sounds' | 'sentences' | 'phrases' | 'review' | 'mix';
const HEARD = <>{[[20, 10], [29, 20], [38, 30], [47, 16], [56, 26], [65, 34], [74, 18], [83, 28], [92, 12]].map(([x, h]) => <path key={x} class={h! > 24 ? 'a-hot' : 'a-deep'} d={`M${x} ${24 - h! / 2}h5v${h}h-5Z`} />)}</>;
const SPOT: Record<Pictured, ComponentChildren> = {
  topic: <><path class="a-hot" d="M70 26l38 6 -9 60 -38 -6Z" /><path class="a-cream" d="M22 18H74V92H22Z" /><path class="a-deep" d="M30 30H60V35H30Z" />{[46, 58, 70].map(y => <path key={y} class="a-deep" d={`M30 ${y}h6v5h-6ZM41 ${y + 1}h${y === 58 ? 19 : 25}v3h-${y === 58 ? 19 : 25}Z`} />)}<path class="a-cool" d="M84 88L104 42l7 3 -20 46 -8 6Z" /><path class="a-deep" d="M84 88l7 3 -8 6Z" /></>,
  interactive: <><path class="a-cream" d="M16 20H72Q78 20 78 26V54Q78 60 72 60H40L28 72V60H16Q10 60 10 54V26Q10 20 16 20Z" />{[[22, 12], [32, 24], [42, 16], [52, 26], [62, 12]].map(([x, h]) => <path key={x} class="a-deep" d={`M${x} ${40 - h! / 2}h5v${h}h-5Z`} />)}<path class="a-deep" d="M62 52H104Q110 52 110 58V84Q110 90 104 90H98V101L87 90H62Q56 90 56 84V58Q56 52 62 52Z" /><path class="s-ask" d="M77 66q0 -6 6.500 -6t6.500 6q0 4 -6.500 6v4" /><path class="a-light" d="M81 80h5v5h-5Z" /></>,
  conversation: <><path class="a-lamp" d="M58 0h4v14h-4ZM40 32a20 18 0 0 1 40 0Z" /><path class="a-bulb" d="M53 32a7 6 0 0 0 14 0Z" /><path class="a-top" d="M12 84H108V91H12Z" /><path class="a-deep" d="M57 91h6v16h-6Z" /><g transform="translate(-6 -6) scale(1.1)"><Coupe x={36} y={82} c="hot" /><Coupe x={84} y={82} c="light" /></g></>,
  // A name on a card, letter by letter
  personal: <><path class="a-cream" d="M12 24H108V84H12Z" /><circle class="a-hot" cx="36" cy="46" r="10" /><path class="a-hot" d="M18 76a18 17 0 0 1 36 0Z" />{[62, 73, 84, 95].map(x => <path key={x} class="a-deep" d={`M${x} 62h8v4h-8Z`} />)}<path class="a-cool" d="M63 58l3 -12h2l3 12h-2.500l-.6 -3h-1.800l-.6 3ZM74 46h3.500q3 0 3 3t-2 3q2.500 0 2.500 3t-3 3H74ZM91 49l-1.500 1.500q-3 -2 -3 1.500t3 1.500L91 55q-1.500 3 -4 3 -3.500 0 -3.500 -6t3.500 -6q2.500 0 4 3Z" /><path class="a-deep" d="M62 34h36v4H62Z" /></>,
  // Two masks
  roleplay: <><path class="a-cool" d="M58 40Q80 48 104 38Q108 78 82 94Q60 82 58 40Z" /><path class="a-deep" d="M67 57q6 -5 12 0q-6 4 -12 0ZM86 56q6 -5 12 -1q-5 5 -12 1ZM72 80q9 -10 20 -1q-10 -4 -20 1Z" /><path class="a-cream" d="M14 18Q38 28 62 16Q68 58 42 76Q18 64 14 18Z" /><path class="a-deep" d="M22 36q7 -6 13 0q-6 5 -13 0ZM42 35q7 -6 13 -1q-6 6 -13 1ZM26 50q14 9 26 -1q-2 16 -13 16T26 50Z" /></>,
  // Six cards, and one is chosen
  decide: <>{[[14, 20], [48, 20], [82, 20], [14, 58], [48, 58]].map(([x, y]) => <path key={`${x} ${y}`} class="a-cream" d={`M${x} ${y}h26v30h-26Z`} />)}<path class="a-deep" d="M78 52h34v40h-34Z" /><path class="a-light" d="M82 56h26v32h-26Z" /><path class="a-deep" d="M87 72l4 -4 4 4 8 -9 4 3.500 -12 13Z" /><circle class="a-hot" cx="27" cy="35" r="7" /><path class="a-cool" d="M54 42l7 -14 7 14ZM22 66h10v14h-10Z" /><path class="a-hot" d="M88 28h14v14h-14ZM54 80q7 -18 14 0Z" /></>,
  // Headphones
  listening: <><path class="a-deep" d="M18 66V56a42 40 0 0 1 84 0V66H92V56a32 30 0 0 0 -64 0V66Z" /><path class="a-hot" d="M14 58h20v34H22q-8 0 -8 -8ZM86 58h20v26q0 8 -8 8H86Z" />{[[44, 14], [52, 30], [60, 20], [68, 34], [76, 12]].map(([x, h]) => <path key={x} class="a-cream" d={`M${x! - 2} ${74 - h! / 2}h5v${h}h-5Z`} />)}</>,
  // A few notes, and a clock
  talk: <><path class="a-cream" d="M14 16H72V94H14Z" /><path class="a-hot" d="M14 16H72V27H14Z" />{[[40, 34], [54, 24], [68, 38]].map(([y, w]) => <path key={y} class="a-deep" d={`M22 ${y}h${w}v5h-${w}Z`} />)}<circle class="a-deep" cx="84" cy="68" r="25" /><circle class="a-light" cx="84" cy="68" r="19" /><path class="a-deep" d="M82 54h4v13l9 6 -2.500 3.500 -10.500 -7Z" /></>,
  // Headphones on a page of notes
  report: <><path class="a-cream" d="M30 44H90V100H30Z" />{[[66, 44], [77, 36], [88, 40]].map(([y, w]) => <path key={y} class="a-deep" d={`M38 ${y}h${w}v4h-${w}Z`} />)}<path class="a-deep" d="M24 48V42a36 34 0 0 1 72 0V48H87V42a27 25 0 0 0 -54 0V48Z" /><path class="a-hot" d="M20 42h17v26H27q-7 0 -7 -7ZM83 42h17v19q0 7 -7 7H83Z" /></>,
  // One who talks, and a question
  ask: <><path class="a-cream" d="M14 16H70Q76 16 76 22V50Q76 56 70 56H38L26 68V56H14Q8 56 8 50V22Q8 16 14 16Z" />{[[26, 50], [36, 38]].map(([y, w]) => <path key={y} class="a-deep" d={`M17 ${y}h${w}v5h-${w}Z`} />)}<path class="a-hot" d="M52 48H106Q112 48 112 54V84Q112 90 106 90H100V102L88 90H52Q46 90 46 84V54Q46 48 52 48Z" /><path class="a-cream" d="M70 63q1 -8 9.500 -8t9.500 8q0 5 -7 8v3h-6v-6q7 -2 7 -5t-3.500 -3 -3.500 3ZM76 77h6v6h-6Z" /></>,
  // Two recordings, one after the other
  recordings: <>{[[34, 'a-hot'], [80, 'a-cool']].map(([y, c]) => <g key={y}><path class="a-cream" d={`M12 ${Number(y) - 20}h96v36h-96Z`} /><circle class={String(c)} cx="32" cy={Number(y) - 2} r="11" /><path class="a-cream" d={`M28 ${Number(y) - 8}l10 6 -10 6Z`} />{[8, 16, 24, 12, 20, 10].map((h, i) => <path key={i} class="a-deep" d={`M${52 + i * 9} ${Number(y) - 2 - h / 2}h4v${h}h-4Z`} />)}</g>)}</>,
  // Two who talk
  discuss: <><circle class="a-hot" cx="26" cy="62" r="11" /><path class="a-hot" d="M8 98a18 20 0 0 1 36 0Z" /><circle class="a-cool" cx="94" cy="62" r="11" /><path class="a-cool" d="M76 98a18 20 0 0 1 36 0Z" /><path class="a-cream" d="M12 12H54V36H34L26 46V36H12Z" /><path class="a-light" d="M66 20H108V44H94V54L86 44H66Z" /></>,
  // A page, and the voice that reads it
  aloud: <><path class="a-cream" d="M12 14H70V94H12Z" />{[[28, 42], [40, 34], [52, 42], [64, 38], [76, 24]].map(([y, w]) => <path key={y} class="a-deep" d={`M20 ${y}h${w}v5h-${w}Z`} />)}<path class="a-hot" d="M58 44H82L98 30V80L82 66H58Z" />{[[102, 16], [109, 30]].map(([x, h]) => <path key={x} class="a-cool" d={`M${x} ${55 - h! / 2}h4v${h}h-4Z`} />)}</>,
  // A picture with letters, and a finger on one of them
  show: <><path class="a-cream" d="M12 14H96V78H12Z" /><path class="a-deep" d="M18 20H90V72H18Z" />{[[34, 36, 'a-light'], [72, 34, 'a-cream'], [56, 56, 'a-hot']].map(([x, y, c]) => <circle key={x} class={String(c)} cx={x} cy={y} r="9" />)}<path class="a-cool" d="M58 56q5 -4 9 1l10 13 14 3q8 3 7 12l-2 17H72L56 86q-2 -6 5 -6l6 3Z" /></>,
  // A picture on the wall, and a question mark
  look: <><path class="a-metal" d="M10 14H76V72H10Z" /><path class="a-cream" d="M16 20H70V66H16Z" /><path class="a-cool" d="M16 66L36 40L50 54L58 46L70 66Z" /><circle class="a-hot" cx="58" cy="32" r="6" /><path class="a-deep" d="M62 54H106Q112 54 112 60V86Q112 92 106 92H100V103L88 92H62Q56 92 56 86V60Q56 54 62 54Z" /><path class="s-ask" d="M78 68q0 -6 6.500 -6t6.500 6q0 4 -6.500 6v4" /><path class="a-light" d="M82 82h5v5h-5Z" /></>,
  // Your question comes first, and then the answer
  question: <><path class="a-hot" d="M14 12H74Q80 12 80 18V54Q80 60 74 60H34L22 72V60H14Q8 60 8 54V18Q8 12 14 12Z" /><path class="a-cream" d="M34 28q1 -9 10 -9t10 8q0 6 -7 9v3h-6v-7q7 -2 7 -5t-4 -3 -4 4ZM41 43h6v6h-6Z" /><path class="a-cream" d="M58 68H106Q112 68 112 74V90Q112 96 106 96H100V105L90 96H58Q52 96 52 90V74Q52 68 58 68Z" />{[[75, 42], [84, 28]].map(([y, w]) => <path key={y} class="a-deep" d={`M60 ${y}h${w}v5h-${w}Z`} />)}</>,
  // A talk without its end
  finish: <><path class="a-cream" d="M14 12H78Q84 12 84 18V36Q84 42 78 42H34L22 54V42H14Q8 42 8 36V18Q8 12 14 12Z" /><path class="a-deep" d="M18 22h52v5h-52ZM18 31h34v5h-34Z" /><path class="a-hot" d="M42 58H106Q112 58 112 64V84Q112 90 106 90H98V102L86 90H42Q36 90 36 84V64Q36 58 42 58Z" /><path class="a-cream" d="M52 70h9v9h-9ZM69 70h9v9h-9ZM86 70h9v9h-9Z" /></>,
  // Two bubbles, and what was asked about them
  dialogues: <><path class="a-hot" d="M12 10H56V34H32L22 44V34H12Z" /><path class="a-cool" d="M64 20H108V44H98V54L88 44H64Z" />{[62, 82].map((y, i) => <g key={y}><path class="a-cream" d={`M20 ${y}H100V${y + 14}H20Z`} /><circle class={i ? 'a-deep' : 'a-hot'} cx="29" cy={y + 7} r="4" /><path class="a-deep" d={`M39 ${y + 5}h${i ? 40 : 52}v4h-${i ? 40 : 52}Z`} /></g>)}</>,
  // A notepad with gaps
  notes: <><path class="a-cream" d="M24 14H96V100H24Z" /><path class="a-deep" d="M24 14H96V28H24Z" />{[36, 52, 68, 84].map(x => <path key={x} class="a-light" d={`M${x - 2} 6h4v16h-4Z`} />)}{[40, 54, 68, 82].map((y, i) => <g key={y}><path class="a-deep" d={`M32 ${y}h${[20, 14, 24, 16][i]}v4h-${[20, 14, 24, 16][i]}Z`} /><path class={i % 2 ? 'a-cool' : 'a-hot'} d={`M62 ${y - 3}h26v9h-26Z`} /></g>)}</>,
  // Two at a table with a microphone
  debate: <><circle class="a-hot" cx="26" cy="40" r="12" /><path class="a-hot" d="M6 80a20 22 0 0 1 40 0Z" /><circle class="a-cool" cx="94" cy="40" r="12" /><path class="a-cool" d="M74 80a20 22 0 0 1 40 0Z" /><path class="a-deep" d="M54 34q0 -7 6 -7t6 7v14q0 7 -6 7t-6 -7ZM58 58h4v22h-4Z" /><path class="a-top" d="M4 80H116V89H4Z" /><path class="a-cream" d="M22 12h16v5h-16ZM84 12h16v5h-16Z" /></>,
  // A question and its answer, at a desk with a bell
  enquiry: <><path class="a-cream" d="M10 10H62V40H36L24 52V40H10Z" /><path class="a-deep" d="M17 18h38v5h-38ZM17 28h26v5h-26Z" /><path class="a-cool" d="M72 26H110V52H98V62L88 52H72Z" /><path class="a-hot" d="M42 80a18 16 0 0 1 36 0ZM57 58h6v8h-6Z" /><path class="a-top" d="M10 82H110V91H10Z" /></>,
  // One who talks to a group
  briefing: <><circle class="a-hot" cx="28" cy="30" r="12" /><path class="a-hot" d="M8 72a20 24 0 0 1 40 0Z" /><path class="a-cream" d="M58 14H108V44H72L60 54V44H58Z" /><path class="a-deep" d="M65 22h36v5h-36ZM65 32h24v5h-24Z" />{[62, 82, 102].map(x => <g key={x}><circle class="a-cool" cx={x} cy="70" r="7" /><path class="a-cool" d={`M${x - 10} 92a10 12 0 0 1 20 0Z`} /></g>)}</>,
  // Two with a book between them
  tutorial: <><circle class="a-hot" cx="26" cy="34" r="12" /><path class="a-hot" d="M6 76a20 24 0 0 1 40 0Z" /><circle class="a-cool" cx="94" cy="34" r="12" /><path class="a-cool" d="M74 76a20 24 0 0 1 40 0Z" /><path class="a-cream" d="M34 62L60 68L86 62V84L60 90L34 84Z" /><path class="a-deep" d="M58 68h4v22h-4ZM40 70l14 3v4l-14 -3ZM80 70l-14 3v4l14 -3Z" /></>,
  // One at a desk with a picture on the wall
  lecture: <><path class="a-cream" d="M44 10H110V58H44Z" /><path class="a-cool" d="M52 50V38h10v12ZM68 50V26h10v24ZM84 50V18h10v32Z" /><circle class="a-hot" cx="24" cy="38" r="11" /><path class="a-hot" d="M6 78a18 24 0 0 1 36 0Z" /><path class="a-top" d="M6 72H54V96H6Z" /></>,
  // Several short sounds, one below the other
  clips: <>{[10, 41, 72].map((y, k) => <g key={y}><path class="a-cream" d={`M8 ${y}H112V${y + 25}H8Z`} /><circle class={['a-hot', 'a-cool', 'a-light'][k]!} cx="23" cy={y + 12.5} r="8.500" /><path class="a-deep" d={`M20.500 ${y + 8}l7 4.500 -7 4.500Z`} />{[8, 14, 6, 16, 10, 15, 7, 12].map((h, i) => <path key={i} class="a-deep" d={`M${40 + 8 * i} ${y + 12.5 - h / 2}h4v${h}h-4Z`} />)}</g>)}</>,
  // Two who talk, and the two sections of it
  exchange: <><circle class="a-hot" cx="24" cy="28" r="11" /><path class="a-hot" d="M6 62a18 20 0 0 1 36 0Z" /><circle class="a-cool" cx="96" cy="28" r="11" /><path class="a-cool" d="M78 62a18 20 0 0 1 36 0Z" /><path class="a-cream" d="M42 12H78V34H64L60 41L56 34H42Z" /><path class="a-deep" d="M48 18h24v4h-24ZM48 26h16v4h-16Z" /><path class="a-cream" d="M8 72H40V96H8ZM46 72H112V96H46Z" /><path class="a-light" d="M14 81h20v6h-20Z" /><path class="a-deep" d="M53 81h52v6h-52Z" /></>,
  // One who talks, and a page with gaps
  account: <><circle class="a-hot" cx="26" cy="36" r="12" /><path class="a-hot" d="M6 80a20 26 0 0 1 40 0Z" /><path class="a-cream" d="M54 10H112V98H54Z" />{[22, 38, 54, 70].map((y, i) => <g key={y}><path class="a-deep" d={`M61 ${y}h${[14, 22, 12, 18][i]}v5h-${[14, 22, 12, 18][i]}Z`} /><path class={i % 2 ? 'a-cool' : 'a-light'} d={`M${[80, 87, 77, 83][i]} ${y - 3}h20v10h-20Z`} /></g>)}<path class="a-deep" d="M61 85h40v5h-40Z" /></>,
  // A word that takes the place of another, and a sentence that goes into a text
  words: <><path class="a-cream" d="M10 34H110V74H10Z" /><path class="a-deep" d="M18 52h20v5h-20ZM82 52h20v5h-20Z" /><path class="a-cool" d="M44 44H76V64H44Z" /><path class="a-hot" d="M44 10H76V28H44Z" /><path class="a-light" d="M44 82H76V100H44Z" /></>,
  missing: <><path class="a-cream" d="M14 8H78V100H14Z" />{[18, 28, 38, 68, 78, 88].map(y => <path key={y} class="a-deep" d={`M22 ${y}h48v4h-48Z`} />)}<path class="a-light" d="M22 48H70V62H22Z" /><path class="a-hot" d="M62 44l46 8 -3 15 -46 -8Z" /></>,
  // One long page
  reading: <><path class="a-cream" d="M28 8H92V100H28Z" /><path class="a-hot" d="M36 17H70V24H36Z" />{[32, 40, 48, 60, 68, 76, 88].map((y, i) => <path key={y} class="a-deep" d={`M36 ${y}h${i === 2 || i === 5 ? 30 : 48}v4h-${i === 2 || i === 5 ? 30 : 48}Z`} />)}</>,
  // Four short texts, one of them with bars
  texts: <><path class="a-cream" d="M12 10H56V50H12ZM64 10H108V50H64ZM12 58H56V98H12Z" /><path class="a-light" d="M64 58H108V98H64Z" />{[[18, 18, 24], [18, 28, 32], [18, 37, 28], [70, 18, 30], [70, 28, 24], [70, 37, 32], [18, 66, 32], [18, 76, 22], [18, 85, 30]].map(([x, y, w]) => <path key={`${x} ${y}`} class="a-deep" d={`M${x} ${y}h${w}v4h-${w}Z`} />)}<path class="a-hot" d="M71 80h8v12h-8ZM82 66h8v26h-8ZM93 74h8v18h-8Z" /></>,
  // Three notices on a board
  everyday: <><path class="a-top" d="M6 8H114V100H6Z" /><path class="a-cream" d="M14 18H54V56H14ZM62 46H106V92H62Z" /><path class="a-light" d="M64 16H102V38H64ZM18 64H50V90H18Z" />{[[20, 28, 28], [20, 37, 22], [70, 25, 26], [24, 74, 20], [70, 58, 28], [70, 68, 22], [70, 78, 28]].map(([x, y, w]) => <path key={`${x} ${y}`} class="a-deep" d={`M${x} ${y}h${w}v4h-${w}Z`} />)}{[[34, 18], [83, 16], [34, 64], [84, 46]].map(([x, y]) => <circle key={`${x} ${y}`} class="a-hot" cx={x} cy={y} r="4" />)}</>,
  // A page, and a case for the way to work
  workplace: <><path class="a-cream" d="M14 6H76V74H14Z" />{[[16, 34], [27, 46], [38, 40]].map(([y, w]) => <path key={y} class="a-deep" d={`M22 ${y}h${w}v5h-${w}Z`} />)}<path class="a-deep" d="M64 42H94V56H88V48H70V56H64Z" /><path class="a-hot" d="M44 54H114V100H44Z" /><path class="a-deep" d="M44 74H114V78H44Z" /><path class="a-cream" d="M74 70h10v12h-10Z" /></>,
  // A newspaper with a picture
  article: <><path class="a-cream" d="M10 12H110V98H10Z" /><path class="a-deep" d="M18 20H102V29H18Z" /><path class="a-cool" d="M18 37H56V64H18Z" /><path class="a-hot" d="M24 64l11 -16 8 9 5 -5 8 12Z" />{[37, 46, 55].map(y => <path key={y} class="a-deep" d={`M64 ${y}h38v4h-38Z`} />)}{[70, 79, 88].map((y, i) => <path key={y} class="a-deep" d={`M18 ${y}h38v4h-38ZM64 ${y}h${i === 2 ? 22 : 38}v4h-${i === 2 ? 22 : 38}Z`} />)}</>,
  // A page and a magnifying glass
  factual: <><path class="a-cream" d="M14 8H78V100H14Z" />{[[18, 40], [30, 48], [42, 44], [54, 30], [66, 26], [78, 32]].map(([y, w]) => <path key={y} class="a-deep" d={`M22 ${y}h${w}v4h-${w}Z`} />)}<circle class="a-deep" cx="78" cy="58" r="23" /><circle class="a-light" cx="78" cy="58" r="16" /><path class="a-hot" d="M91 77l8 -6 13 20 -8 6Z" /></>,
  // A page and a glass from a laboratory
  research: <><path class="a-cream" d="M10 8H72V100H10Z" />{[[18, 38], [30, 46], [42, 36], [54, 28], [66, 24], [78, 24]].map(([y, w]) => <path key={y} class="a-deep" d={`M18 ${y}h${w}v4h-${w}Z`} />)}<path class="a-deep" d="M70 24h26v6h-4v22l20 40q2 8 -6 8H60q-8 0 -6 -8L74 52V30h-4Z" /><path class="a-cool" d="M69 72H97L107 92H59Z" /><circle class="a-light" cx="78" cy="82" r="4" /><circle class="a-light" cx="90" cy="86" r="3" /></>,
  // A page that speaks up
  argued: <><path class="a-cream" d="M12 8H70V100H12Z" />{[[18, 36], [30, 42], [66, 42], [78, 34], [88, 40]].map(([y, w]) => <path key={y} class="a-deep" d={`M20 ${y}h${w}v4h-${w}Z`} />)}<path class="a-light" d="M44 28H106Q112 28 112 34V60Q112 66 106 66H78L64 80V66H44Q38 66 38 60V34Q38 28 44 28Z" /><path class="a-deep" d="M71 33h8l-1.500 16h-5ZM71 53h8v7h-8Z" /></>,
  // Five short texts
  several: <><path class="a-cream" d="M8 8H52V50H8ZM68 8H112V50H68ZM8 58H52V100H8Z" /><path class="a-light" d="M38 30H82V74H38Z" /><path class="a-cream" d="M68 78H112V100H68Z" />{[[15, 16, 28], [15, 25, 16], [75, 16, 28], [89, 25, 16], [45, 39, 30], [45, 48, 24], [45, 57, 28], [15, 80, 28], [15, 89, 20], [75, 86, 28]].map(([x, y, w]) => <path key={`${x} ${y}`} class="a-deep" d={`M${x} ${y}h${w}v4h-${w}Z`} />)}<circle class="a-hot" cx="60" cy="30" r="4" /></>,
  // A leaflet that is folded, with a list
  inform: <><path class="a-cream" d="M10 14L44 8V94L10 100Z" /><path class="a-light" d="M44 8L78 14V100L44 94Z" /><path class="a-cream" d="M78 14L112 8V94L78 100Z" /><path class="a-deep" d="M18 25l18 -3v5l-18 3ZM18 37l18 -3v4l-18 3ZM18 47l12 -2v4l-12 2ZM86 27l18 -3v4l-18 3ZM86 37l18 -3v4l-18 3ZM86 47l12 -2v4l-12 2Z" />{[30, 48, 66].map((y, i) => <g key={y}><circle class={i === 1 ? 'a-hot' : 'a-cool'} cx="53" cy={y} r="4" /><path class="a-deep" d={`M61 ${y - 1}l11 2v4l-11 -2Z`} /></g>)}</>,
  // A long page that is open, with a mark for the reader
  extended: <><path class="a-cream" d="M8 18Q34 8 60 20Q86 8 112 18V94Q86 84 60 96Q34 84 8 94Z" /><path class="a-deep" d="M58 20H62V96H58Z" />{[30, 42, 54, 66].map((y, i) => <path key={y} class="a-deep" d={`M17 ${y}q17 -5 34 1v4q-17 -6 -34 -1ZM69 ${y + 1}q17 -6 ${i === 3 ? 20 : 34} -1v4q-17 -5 -${i === 3 ? 20 : 34} 1Z`} />)}<path class="a-hot" d="M92 8H102V40L97 34 92 40Z" /></>,
  // A page with lines that go up, and bars
  chart: <><path class="a-cream" d="M12 10H108V98H12Z" /><path class="a-deep" d="M22 20h3v66h73v3H22Z" /><path class="a-cool" d="M34 62h11v24H34Z" /><path class="a-light" d="M52 48h11v38H52Z" /><path class="a-hot" d="M70 34h11v52H70Z" /><path class="a-deep" d="M34 50 58 34 76 22 96 18 97 22 78 26 60 38 36 54Z" /></>,
  // From several pages into one
  sources: <><path class="a-light" d="M10 14H44V46H10Z" /><path class="a-hot" d="M10 60H44V92H10Z" /><path class="a-deep" d="M16 22h20v4H16ZM16 32h14v4H16ZM16 68h20v4H16ZM16 78h14v4H16ZM48 28l12 14 -5 1 0 0 3 6 -5 2 -3 -6 -4 3ZM48 80l12 -14 -5 -1 3 -6 -5 -2 -3 6 -4 -3Z" /><path class="a-cream" d="M66 12H110V96H66Z" />{[[24, 30], [34, 32], [44, 24], [58, 32], [68, 28]].map(([y, w]) => <path key={y} class="a-deep" d={`M72 ${y}h${w}v4h-${w}Z`} />)}</>,
  // A page and a pen
  writing: <><path class="a-cream" d="M16 12H80V98H16Z" />{[[24, 34], [36, 46], [48, 40], [60, 26]].map(([y, w]) => <path key={y} class="a-deep" d={`M25 ${y}h${w}v4h-${w}Z`} />)}<path class="a-cool" d="M56 72L96 18l10 7 -40 54 -12 6Z" /><path class="a-deep" d="M56 72l10 7 -12 6Z" /></>,
  // A page with a gap and its list, and a page with words beside it
  'gap-list': <><path class="a-cream" d="M12 10H108V66H12Z" /><path class="a-deep" d="M22 20h76v5h-76ZM22 34h22v5h-22ZM84 34h14v5h-14ZM22 50h60v5h-60Z" /><path class="a-light" d="M48 28h32v16h-32Z" /><path class="a-cool" d="M38 44h54v54h-54Z" /><path class="a-cream" d="M46 53h30v5h-30ZM46 68h38v5h-38ZM46 83h24v5h-24Z" /></>,
  'gap-bank': <><path class="a-cream" d="M12 10H108V60H12Z" /><path class="a-deep" d="M22 20h30v5h-30ZM86 20h12v5h-12ZM22 44h14v5h-14ZM72 44h26v5h-26Z" /><path class="a-deep" opacity=".35" d="M56 14h26v16h-26ZM40 38h28v16h-28Z" /><path class="a-light" d="M12 70h28v14h-28Z" /><path class="a-hot" d="M46 70h34v14h-34Z" /><path class="a-cool" d="M86 70h22v14h-22ZM24 90h30v12h-30Z" /><path class="a-light" d="M60 90h36v12h-36Z" /></>,
  // Boxes of a text that change places
  order: <>{[[12, 34], [44, 46], [76, 28]].map(([y, w], i) => <g key={y}><path class={i === 1 ? 'a-light' : 'a-cream'} d={`M${i === 1 ? 34 : 12} ${y}h66v24h-66Z`} /><path class="a-deep" d={`M${i === 1 ? 42 : 20} ${y! + 6}h${w}v4h-${w}ZM${i === 1 ? 42 : 20} ${y! + 14}h${w! - 10}v4h-${w! - 10}Z`} /></g>)}<path class="a-cool" d="M96 12L108 26H101V36H91V26H84ZM96 100L108 86H101V76H91V86H84Z" /></>,
  // A page and a list, with several ticks or with one
  'all-right': <><path class="a-cream" d="M12 10H108V98H12Z" />{[20, 46, 72].map((y, i) => <g key={y}><path class={i === 1 ? 'a-light' : 'a-cool'} d={`M22 ${y}h18v18h-18Z`} />{i !== 1 && <path class="a-cream" d={`M25 ${y + 9}l3 -3 3 3 6 -7 3 3 -9 10Z`} />}<path class="a-deep" d={`M50 ${y + 3}h${[46, 36, 42][i]}v4h-${[46, 36, 42][i]}ZM50 ${y + 11}h${[30, 24, 34][i]}v4h-${[30, 24, 34][i]}Z`} /></g>)}</>,
  'one-right': <><path class="a-cream" d="M12 10H108V98H12Z" />{[29, 54, 79].map((y, i) => <g key={y}><circle class={i === 1 ? 'a-hot' : 'a-metal'} cx="31" cy={y} r="9" />{i === 1 && <circle class="a-cream" cx="31" cy={y} r="4" />}<path class="a-deep" d={`M50 ${y - 6}h${[42, 46, 36][i]}v4h-${[42, 46, 36][i]}ZM50 ${y + 2}h${[26, 34, 30][i]}v4h-${[26, 34, 30][i]}Z`} /></g>)}</>,
  // A sound, and below it a text with gaps, one without an end, one with a word that differs, and a line that is being written
  'hear-gaps': <>{HEARD}<path class="a-cream" d="M12 46H108V98H12Z" /><path class="a-deep" d="M22 56h28v5h-28ZM86 56h12v5h-12ZM22 72h14v5h-14ZM74 72h24v5h-24ZM22 87h50v5h-50Z" /><path class="a-light" d="M54 51h28v14h-28Z" /><path class="a-hot" d="M41 67h28v14h-28Z" /></>,
  'hear-end': <>{HEARD}<path class="a-cream" d="M12 46H108V98H12Z" /><path class="a-deep" d="M22 58h76v5h-76ZM22 70h60v5h-60ZM22 82h26v5h-26Z" /><path class="a-hot" d="M54 77h44v15h-44Z" /><path class="a-cream" d="M62 82h6v5h-6ZM73 82h6v5h-6ZM84 82h6v5h-6Z" /></>,
  spot: <>{HEARD}<path class="a-cream" d="M12 46H108V98H12Z" /><path class="a-deep" d="M22 56h20v5h-20ZM48 56h50v5h-50ZM22 70h34v5h-34ZM88 70h10v5h-10ZM22 84h52v5h-52Z" /><path class="a-light" d="M60 65h24v15h-24Z" /><path class="a-deep" d="M64 70h16v5h-16Z" /><path class="a-hot" d="M58 80h28v4h-28Z" /></>,
  dictation: <>{HEARD}<path class="a-cream" d="M12 46H108V98H12Z" /><path class="a-deep" d="M22 58h66v4h-66ZM22 84h76v3h-76Z" /><path class="a-deep" opacity=".35" d="M22 71h76v3h-76Z" /><path class="a-cool" d="M58 78L92 50l8 9 -34 28 -11 3Z" /><path class="a-deep" d="M58 78l8 9 -11 3Z" /></>,
  // A sound, and below it several ticks, one of three, or one of two texts
  'hear-all': <>{HEARD}<path class="a-cream" d="M12 46H108V98H12Z" />{[52, 67, 82].map((y, i) => <g key={y}><path class={i === 1 ? 'a-light' : 'a-cool'} d={`M22 ${y}h11v11h-11Z`} />{i !== 1 && <path class="a-cream" d={`M24 ${y + 5}l2 -2 2 2 4 -4 2 2 -6 6Z`} />}<path class="a-deep" d={`M42 ${y + 3}h${[52, 38, 46][i]}v5h-${[52, 38, 46][i]}Z`} /></g>)}</>,
  'hear-one': <>{HEARD}<path class="a-cream" d="M12 46H108V98H12Z" />{[58, 72, 86].map((y, i) => <g key={y}><circle class={i === 2 ? 'a-hot' : 'a-metal'} cx="28" cy={y} r="5.500" /><path class="a-deep" d={`M42 ${y - 2.5}h${[44, 52, 36][i]}v5h-${[44, 52, 36][i]}Z`} /></g>)}</>,
  'hear-summary': <>{HEARD}<path class="a-cream" d="M12 46H56V98H12Z" /><path class="a-hot" d="M60 42H112V102H60Z" /><path class="a-cream" d="M64 46H108V98H64Z" /><path class="a-deep" d="M20 56h28v4h-28ZM20 66h22v4h-22ZM20 76h28v4h-28ZM72 56h28v4h-28ZM72 66h28v4h-28ZM72 76h18v4h-18Z" /><path class="a-cool" d="M82 90l4 -4 4 4 9 -10 4 4 -13 14Z" /></>,
  // A text that becomes one line, a page with a pen, and a sound that becomes a text
  'sum-text': <><path class="a-cream" d="M12 8H108V60H12Z" /><path class="a-deep" d="M22 17h76v4h-76ZM22 27h70v4h-70ZM22 37h76v4h-76ZM22 47h44v4h-44Z" /><path class="a-hot" d="M52 62h16v7h8L60 80 44 69h8Z" /><path class="a-light" d="M12 82H108V102H12Z" /><path class="a-deep" d="M22 90h70v5h-70Z" /></>,
  essay: <><path class="a-cream" d="M18 8H92V100H18Z" /><path class="a-deep" d="M28 18h40v6h-40ZM28 33h54v4h-54ZM28 43h50v4h-50ZM28 53h54v4h-54ZM28 69h38v4h-38ZM28 79h26v4h-26Z" /><path class="a-cool" d="M62 82L100 46l9 9 -37 37 -13 4Z" /><path class="a-deep" d="M62 82l10 10 -13 4Z" /></>,
  'sum-heard': <>{HEARD}<path class="a-light" d="M12 46H50V98H12Z" /><path class="a-deep" d="M19 56h16v3h-16ZM19 66h22v3h-22ZM19 76h12v3h-12Z" /><path class="a-cream" d="M56 46H108V98H56Z" /><path class="a-deep" d="M64 56h36v4h-36ZM64 66h32v4h-32ZM64 76h20v4h-20Z" /><path class="a-cool" d="M82 88L104 66l7 7 -22 22 -9 2Z" /></>,
  // A microphone beside what somebody speaks about: a face, a text, the same words twice, a chart, a picture, a talk, three questions, a question, three people, two people
  intro: <><circle class="a-cream" cx="40" cy="38" r="18" /><path class="a-cream" d="M10 98V86q0 -22 22 -22h16q22 0 22 22V98Z" /><path class="a-deep" d="M33 34h4v5h-4ZM44 34h4v5h-4ZM33 45h15q-2 6 -7.500 6T33 45Z" /><rect class="a-hot" x="82" y="34" width="18" height="30" rx="9" /><path class="a-deep" d="M76 52h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V76h9v5h-23v-5h9V66.8A15 15 0 0 1 76 52Z" /></>,
  'read-aloud': <><path class="a-cream" d="M10 12H70V98H10Z" /><path class="a-deep" d="M19 24h42v5h-42ZM19 37h36v5h-36ZM19 50h42v5h-42ZM19 63h30v5h-30ZM19 76h38v5h-38Z" /><rect class="a-hot" x="83" y="30" width="18" height="30" rx="9" /><path class="a-deep" d="M77 48h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V72h9v5h-23v-5h9V62.8A15 15 0 0 1 77 48Z" /></>,
  repeat: <><path class="a-cream" d="M10 12H74V38H32L22 48V38H10Z" /><path class="a-deep" d="M19 22h46v6h-46Z" /><path class="a-light" d="M10 60H74V98H10Z" /><path class="a-deep" d="M19 72h46v6h-46Z" /><rect class="a-metal" x="86" y="30" width="18" height="30" rx="9" /><path class="a-deep" d="M80 48h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V72h9v5h-23v-5h9V62.8A15 15 0 0 1 80 48Z" /></>,
  figure: <><path class="a-cream" d="M10 12H76V98H10Z" /><path class="a-cool" d="M20 60h11v28h-11Z" /><path class="a-light" d="M37 42h11v46h-11Z" /><path class="a-hot" d="M54 26h11v62h-11Z" /><rect class="a-metal" x="88" y="34" width="18" height="30" rx="9" /><path class="a-deep" d="M82 52h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V76h9v5h-23v-5h9V66.8A15 15 0 0 1 82 52Z" /></>,
  picture: <><path class="a-cream" d="M10 16H76V94H10Z" /><path class="a-cool" d="M17 23H69V87H17Z" /><path class="a-light" d="M17 70Q32 54 45 66T69 62V87H17Z" /><circle class="a-hot" cx="56" cy="37" r="8" /><circle class="a-deep" cx="36" cy="50" r="7" /><path class="a-deep" d="M25 87V72q0 -12 11 -12t11 12V87Z" /><rect class="a-metal" x="88" y="34" width="18" height="30" rx="9" /><path class="a-deep" d="M82 52h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V76h9v5h-23v-5h9V66.8A15 15 0 0 1 82 52Z" /></>,
  retell: <>{HEARD}<path class="a-cream" d="M12 48H70V98H12Z" /><path class="a-deep" d="M21 58h40v5h-40ZM21 71h32v5h-32ZM21 84h36v5h-36Z" /><rect class="a-hot" x="83" y="50" width="18" height="30" rx="9" /><path class="a-deep" d="M77 68h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V92h9v5h-23v-5h9V82.8A15 15 0 0 1 77 68Z" /></>,
  'hear-answer': <>{HEARD}<path class="a-light" d="M10 46H44V72H10Z" /><path class="a-cool" d="M18 54H56V82H18Z" /><path class="a-cream" d="M26 62H70V94H44L34 104V94H26Z" /><path class="a-deep" d="M39 72q0 -7 8 -7t8 7q0 4 -5 6v3h-5v-6q5 -2 5 -4 0 -2 -3 -2t-3 3ZM45 84h5v5h-5Z" /><rect class="a-hot" x="83" y="50" width="18" height="30" rx="9" /><path class="a-deep" d="M77 68h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V92h9v5h-23v-5h9V82.8A15 15 0 0 1 77 68Z" /></>,
  'short-answer': <><path class="a-cream" d="M12 10H76V70H42L28 84V70H12Z" /><path class="a-deep" d="M33 32q0 -13 12 -13t12 12q0 8 -9 12v6h-7v-10q9 -4 9 -8 0 -5 -5 -5t-5 6ZM41 54h7v7h-7Z" /><rect class="a-hot" x="86" y="46" width="18" height="30" rx="9" /><path class="a-deep" d="M80 64h5a10 10 0 0 0 20 0h5a15 15 0 0 1 -12.500 14.800V88h9v5h-23v-5h9V78.8A15 15 0 0 1 80 64Z" /></>,
  discussion: <>{[[24, 'a-cool'], [60, 'a-light'], [96, 'a-cream']].map(([x, c]) => <g key={x}><circle class={c as string} cx={x as number} cy="50" r="12" /><path class={c as string} d={`M${Number(x) - 17} 98V84q0 -16 17 -16t17 16V98Z`} /></g>)}<path class="a-cream" d="M10 8H44V24H30L24 31V24H10Z" /><path class="a-hot" d="M52 6H108V24H72L62 32V24H52Z" /></>,
  situation: <>{[[30, 'a-cream'], [90, 'a-cool']].map(([x, c]) => <g key={x}><circle class={c as string} cx={x as number} cy="56" r="13" /><path class={c as string} d={`M${Number(x) - 20} 100V92q0 -18 20 -18t20 18V100Z`} /></g>)}<path class="a-light" d="M14 8H86V32H46L36 42V32H14Z" /><path class="a-deep" d="M24 17h52v5h-52Z" /></>,
  // A clock with a slice for each part
  mock: <><circle class="a-deep" cx="60" cy="54" r="42" /><path class="a-light" d="M60 54V20A34 34 0 0 1 86.600 75.200Z" /><path class="a-hot" d="M60 54L86.600 75.200A34 34 0 0 1 33.400 75.200Z" /><path class="a-cool" d="M60 54L33.400 75.200A34 34 0 0 1 60 20Z" /><circle class="a-cream" cx="60" cy="54" r="15" /><path class="a-deep" d="M58 34h4v18l9 6 -2.500 3.500 -10.500 -6.500Z" /></>,
  // Two bottles that are almost the same
  sounds: <><path class="a-top" d="M10 88H110V95H10Z" /><path class="a-deep" d="M24 88V50q0 -6 7 -10V20h12v20q7 4 7 10V88Z" /><path class="a-cool" d="M70 88V50q0 -6 7 -10V28h12v12q7 4 7 10V88Z" /><path class="a-hot" d="M30 14h14v7h-14ZM76 22h14v7h-14Z" /><path class="a-cream" d="M24 58H50V76H24ZM70 58H96V76H70Z" /><path class="a-deep" d="M30 65h14v4h-14ZM76 65h14v4h-14Z" /></>,
  // A record player: the beat of a sentence
  sentences: <><path class="a-deep" d="M10 22H110V92H10Z" /><circle class="a-hot" cx="50" cy="57" r="29" /><circle class="a-deep" cx="50" cy="57" r="22" /><circle class="a-hot" cx="50" cy="57" r="18" /><circle class="a-cream" cx="50" cy="57" r="9" /><circle class="a-deep" cx="50" cy="57" r="2.500" /><path class="a-cream" d="M91 30h7v30l-22 16 -4 -6 19 -14Z" /><circle class="a-light" cx="94.500" cy="31" r="7" /><path class="a-light" d="M88 78h13v5h-13Z" /></>,
  // Speech bubbles ready on a tray
  phrases: <><path class="a-deep" d="M8 80H112L104 91H16Z" /><path class="a-cream" d="M18 26H62Q67 26 67 31V56Q67 61 62 61H40L30 72V61H18Q13 61 13 56V31Q13 26 18 26Z" /><path class="a-deep" d="M22 36H58V40H22ZM22 47H48V51H22Z" /><path class="a-light" d="M76 38H102Q107 38 107 43V61Q107 66 102 66H96V75L87 66H76Q71 66 71 61V43Q71 38 76 38Z" /><path class="a-deep" d="M79 50h5v5h-5ZM87 50h5v5h-5ZM95 50h5v5h-5Z" /></>,
  // Headphones over an open book
  quiet: <><path class="a-deep" d="M12 84Q36 76 60 86Q84 76 108 84V96Q84 88 60 98Q36 88 12 96Z" /><path class="a-cream" d="M18 78Q38 70 59 80V92Q38 82 18 90ZM102 78Q82 70 61 80V92Q82 82 102 90Z" /><path class="a-deep" d="M26 56V46a34 34 0 0 1 68 0v10h-8V46a26 26 0 0 0 -52 0v10Z" /><path class="a-hot" d="M22 46h16v24H28Q22 70 22 64ZM98 46H82v24h10q6 0 6 -6Z" /></>,
  // A shaker and a glass: everything goes in together
  mix: <><path class="a-deep" d="M38 14h16v10H38Z" /><path class="a-cream" d="M30 24h32l6 18H24Z" /><path class="a-metal" d="M24 42h44v6H24Z" /><path class="a-cream" d="M26 48h40l-5 44H31Z" /><path class="a-cool" d="M28 62h36l-2 14H30Z" /><path class="a-deep" d="M72 46h32L91 66v22h8v5H77v-5h8V66Z" /><path class="a-light" d="M78 50h20l-10 14Z" /></>,
  // A clock whose hand goes round again
  review: <><circle class="a-deep" cx="60" cy="54" r="40" /><circle class="a-cream" cx="60" cy="54" r="32" /><path class="a-deep" d="M57 30h6v22l15 9 -3 5 -18 -10Z" /><path class="a-hot" d="M57 22h6v7h-6ZM57 79h6v7h-6ZM28 51h7v6h-7ZM85 51h7v6h-7Z" /></>,
};
export const Spot = ({ part }: { part: Pictured }) => <svg class={`spot part-${part}`} viewBox="0 0 120 108" aria-hidden="true">{SPOT[part]}</svg>;

/* ---------- The app in small, to show light and dark in Settings ---------- */
const Page = ({ look }: { look: 'dark' | 'light' }) => <g data-theme={look}>
  <path class="a-floor" d="M0 0H120V84H0Z" /><path class="a-wall" d="M0 0H120V48H0Z" /><path class="a-niche" d="M8 38V24a15 15 0 0 1 30 0V38Z" /><path class="a-cool" d="M15 38V26h2v-5h3v5h2v12Z" /><path class="a-cream" d="M26 38V29h7v9Z" />
  <path class="s-cone" d="M73 14H87L104 48H56Z" /><path class="a-counter" d="M0 38H120V48H0Z" /><path class="s-counter" d="M61 38H99L104 48H56Z" /><path class="a-top" d="M0 36H120V39H0Z" />
  <path class="a-cat" d="M74 36c-2 -5 0 -8 1 -11v-5l3 2h4l3 -2v5c1 3 3 6 1 11Z" /><path class="a-lamp" d="M70 14a10 9 0 0 1 20 0Z" /><path class="a-lamp" d="M79 0h2v6h-2Z" />
  <path class="s-ink" d="M8 56H52V60H8Z" /><path class="s-soft" d="M8 64H70V67H8Z" /><path class="s-main" d="M8 72H42V79H8Z" />
</g>;
/** With two looks, one half of the picture shows each. */
export const Sample = ({ looks }: { looks: ('dark' | 'light')[] }) => <svg class="sample" viewBox="0 0 120 84" aria-hidden="true">
  <Page look={looks[0]!} />{looks[1] && <><clipPath id="half"><path d="M72 0H120V84H48Z" /></clipPath><g clip-path="url(#half)"><Page look={looks[1]} /></g></>}
</svg>;
