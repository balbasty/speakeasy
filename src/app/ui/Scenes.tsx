import type { ComponentChildren } from 'preact';

/**
 * Our own flat drawings of one small bar, in the manner of a poster: a few solid colours, no outlines, one darker tone for shade.
 * Every shape takes its colour from a class, so that the palettes and the light version recolour the same drawing (styles.css).
 * The rule of the light: what is inside a lamp's cone is the same drawing again in its lit colours, cut out along the cone.
 *
 * Each drawing goes on far beyond its box on both sides, so that it fills a screen of any width without being cut or stretched.
 */
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const Art = ({ name, box, fit = 'xMidYMax meet', children }: { name: string; box: string; fit?: string; children: ComponentChildren }) =>
  <svg class={`art ${name}`} viewBox={box} preserveAspectRatio={fit} aria-hidden="true">{children}</svg>;

/** A hanging lamp. Its mouth is 56 wide, at (x, y). */
const Lamp = ({ x, y, cord = -900 }: { x: number; y: number; cord?: number }) => <>
  <path class="a-cord" d={`M${x} ${cord}V${y - 30}`} />
  <path class="a-shade" d={`M${x - 5} ${y - 34}h10v10h-10Z`} />
  <path class="a-lamp" d={`M${x - 28} ${y}a28 26 0 0 1 56 0Z`} />
  <path class="a-dim" d={`M${x + 8} ${y - 24.900}a28 26 0 0 1 20 24.900h-13q1 -14 -7 -24.900Z`} />
  <path class="a-bulb" d={`M${x - 11} ${y}a11 9 0 0 0 22 0Z`} />
</>;

/* ---------- Bottles and glasses. The base is at (0, 0). ---------- */
type Kind = 'wine' | 'gin' | 'round' | 'tall' | 'bell' | 'jar';
const BOTTLE: Record<Kind, [body: string, dim: string, extra: string, tag: string]> = {
  wine: ['M-9 0V-27C-9 -35 -4 -36 -4 -43V-54H4V-43C4 -36 9 -35 9 -27V0Z', 'M4 0V-43C4 -36 9 -35 9 -27V0Z', 'M-5 -56h10v8h-10Z', 'M-9 -23h18v12h-18Z'],
  gin: ['M-12 0V-27Q-12 -32 -7 -32H-4V-41H4V-32H7Q12 -32 12 -27V0Z', 'M6 0V-32H7Q12 -32 12 -27V0Z', 'M-5 -46h10v7h-10Z', 'M-7 -22h11v13h-11Z'],
  round: ['M-8 0H8C19 -7 17 -28 4 -31V-46H-4V-31C-17 -28 -19 -7 -8 0Z', 'M4 0H8C19 -7 17 -28 4 -31Q12 -16 4 0Z', 'M-5 -50h10v7h-10Z', ''],
  tall: ['M-7 0V-39L-3 -46V-58H3V-46L7 -39V0Z', 'M3 0V-46L7 -39V0Z', 'M-4 -61h8v8h-8Z', 'M-7 -31h14v5h-14Z'],
  bell: ['M-15 0C-15 -17 -5 -19 -4 -33H4C5 -19 15 -17 15 0Z', 'M5 0Q8 -14 4 -33C5 -19 15 -17 15 0Z', 'M-6 -39a6 6 0 1 1 12 0 6 6 0 0 1 -12 0ZM-6 -34h12v3h-12Z', ''],
  jar: ['M-9 0V-19H9V0Z', 'M4 0V-19H9V0Z', 'M-10 -23h20v5h-20Z', ''],
};
type Hue = 'cool' | 'cream' | 'light' | 'hot' | 'deep' | 'sweet';
const Bottle = ({ x, y, k, c, top = 'deep', tag = 'cream' }: { x: number; y: number; k: Kind; c: Hue; top?: Hue; tag?: Hue }) => {
  const [body, dim, extra, label] = BOTTLE[k];
  return <g transform={`translate(${x} ${y})`}><path class={`a-${c}`} d={body} />{label && <path class={`a-${tag}`} d={label} />}<path class="a-dim" d={dim} /><path class={`a-${top}`} d={extra} /></g>;
};
/** A shallow glass on a stem, with something in it. */
const Coupe = ({ x, y, c = 'hot' }: { x: number; y: number; c?: Hue }) => <g transform={`translate(${x} ${y})`}><path class="a-glass" d="M-15 -30H15C14 -18 6 -14 1.500 -13V-3H9V0H-9V-3H-1.500V-13C-6 -14 -14 -18 -15 -30Z" /><path class={`a-${c}`} d="M-12.500 -26H12.500C11 -19 5 -16.500 0 -16.500S-11 -19 -12.500 -26Z" /></g>;
const Tumbler = ({ x, y, c = 'light' }: { x: number; y: number; c?: Hue }) => <g transform={`translate(${x} ${y})`}><path class="a-glass" d="M-10 -24H10L8 0H-8Z" /><path class={`a-${c}`} d="M-8.300 -13H8.300L7.300 -2.500H-7.300Z" /></g>;

/* ---------- The cat, who gets in everywhere ---------- */
const HEAD = 'M-14 -45C-15 -52 -13 -57 -12 -70L-4 -62Q0 -63 4 -62L12 -70C13 -57 15 -52 14 -45C12 -38 6 -36 0 -36S-12 -38 -14 -45Z';
const BODY = 'M-17 0C-21 -18 -12 -28 -9 -42H9C12 -28 21 -18 17 0Z';
/** Seated, seen from the front. When the door opens, it is the first one in: it jumps to the very stool where the bar draws it from behind. */
const CatFront = ({ x, y, flip }: { x: number; y: number; flip?: boolean }) => <g transform={`translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}`}>
  <path class="a-tail" d="M12 -4C30 -1 36 -12 29 -24" /><path class="a-cat" d={BODY} /><path class="a-hot" d="M-9.500 -39H9.500L10.300 -34.500H-10.300Z" /><path class="a-cat" d={HEAD} />
  <g class="eyes"><ellipse class="a-light" cx="-6" cy="-50" rx="3.200" ry="3.800" /><ellipse class="a-light" cx="6" cy="-50" rx="3.200" ry="3.800" /><path class="a-cat" d="M-6.800 -54h1.600v8h-1.600ZM5.200 -54h1.600v8h-1.600Z" /></g>
  <path class="shut" d="M-9 -49q3 2.600 6 0M3 -49q3 2.600 6 0" />
</g>;
/** On a stool, seen from behind: looking at the bottles. */
const CatBack = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}>
  <path class="a-tail hang" d="M10 -5C24 -4 25 8 23 22S28 42 36 38" /><path class="a-cat" d={BODY} /><path class="a-hot" d="M-9.500 -39H9.500L10.300 -34.500H-10.300Z" /><path class="a-cat" d={HEAD} />
</g>;
/** Asleep, curled up. */
const CatAsleep = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}>
  <path class="a-cat" d="M-32 0C-40 -16 -20 -31 4 -30C28 -29 40 -14 34 0Z" /><path class="a-cat" d="M-42 -4C-44 -12 -42 -16 -42 -26L-34 -20Q-29 -21 -24 -20L-17 -26C-17 -16 -14 -10 -18 -3C-24 2 -36 2 -42 -4Z" />
  <path class="shut" d="M-37 -10q2.500 2.500 5 0M-27 -10q2.500 2.500 5 0" /><path class="a-tail" d="M31 -4C20 3 2 0 -10 -1" />
</g>;

/* ---------- The bar: one bay every 210, a lamp between two bays ---------- */
const STEP = 210, COUNTER = 262, FLOOR = 372;
const ARCH = 'M-88 262V140A88 88 0 0 1 88 140V262Z';
const A = 128, B = 201;
const Niche = () => <>
  <path class="a-niche" d={ARCH} /><path class="a-niche2" d="M-88 262V140A88 88 0 0 1 20 54.300A88 88 0 0 0 -74 140V262Z" />
  <path class="a-shelf" d={`M-87.200 ${A}h174.400v6h-174.400ZM-88 ${B}h176v6h-176Z`} />
</>;
const Bottles = ({ other }: { other: boolean }) => other ? <>
  <Bottle x={-58} y={A} k="jar" c="cream" top="hot" /><Bottle x={-32} y={A} k="round" c="cool" /><Bottle x={-4} y={A} k="tall" c="light" /><Bottle x={18} y={A} k="tall" c="cream" top="hot" tag="cool" /><Bottle x={46} y={A} k="gin" c="cool" />
  <Bottle x={-66} y={B} k="wine" c="deep" top="hot" /><Bottle x={-44} y={B} k="wine" c="deep" top="hot" /><Bottle x={-14} y={B} k="bell" c="light" /><Bottle x={22} y={B} k="gin" c="cream" top="cool" tag="hot" /><Bottle x={56} y={B} k="round" c="sweet" />
</> : <>
  <Bottle x={-54} y={A} k="gin" c="cool" /><Bottle x={-28} y={A} k="wine" c="deep" top="light" /><Bottle x={-2} y={A} k="tall" c="cream" top="hot" tag="cool" /><Bottle x={25} y={A} k="bell" c="light" /><Bottle x={56} y={A} k="jar" c="sweet" />
  <Bottle x={-62} y={B} k="round" c="cream" top="cool" /><Bottle x={-33} y={B} k="tall" c="cool" /><Bottle x={-10} y={B} k="wine" c="light" top="deep" /><Bottle x={18} y={B} k="wine" c="cool" top="cream" /><Bottle x={53} y={B} k="gin" c="cream" top="hot" tag="deep" />
</>;
const Stool = ({ x }: { x: number }) => <g transform={`translate(${x} 0)`}>
  <path class="a-metal" d="M-3 312h6v76h-6ZM-19 350h38v5h-38ZM-22 392q0 -8 8 -8h28q8 0 8 8Z" />
  <path class="a-seat" d="M-27 306q0 -9 9 -9h36q9 0 9 9v3q0 6 -6 6h-42q-6 0 -6 -6Z" /><path class="a-dim" d="M-27 307h54v2q0 6 -6 6h-42q-6 0 -6 -6Z" />
</g>;

/** The bar. The floor has the colour of the page, so the page goes on where the drawing ends. `id` keeps two drawings on one page apart. */
export function Bar({ id = 'bar', bays = 5 }: { id?: string; bays?: number }) {
  const at = range(-bays, bays), odd = (i: number) => Math.abs(i % 2) === 1, x = (i: number) => 200 + i * STEP, lamp = (i: number) => x(i) + STEP / 2, W = 200 + (bays + 1) * STEP;
  const room = <>
    <path class="a-wall" d={`M${-W} -900H${W + 400}V${FLOOR}H${-W}Z`} />
    {at.map(i => <use key={i} href={`#${id}-niche`} x={x(i)} />)}
    <path class="a-counter" d={`M${-W} ${COUNTER}H${W + 400}V${FLOOR}H${-W}Z`} />
    {at.map(i => <path key={i} class="a-counter2" d={`M${x(i) - 88} 284h80v66h-80ZM${x(i) + 8} 284h80v66h-80Z`} />)}
    <path class="a-kick" d={`M${-W} 360H${W + 400}V${FLOOR}H${-W}Z`} />
    <path class="a-floor" d={`M${-W} ${FLOOR}H${W + 400}V900H${-W}Z`} />
  </>;
  return (
    <Art name="bar" box="0 20 400 380">
      <defs><g id={`${id}-niche`}><Niche /></g><g id={`${id}-a`}><Bottles other={false} /></g><g id={`${id}-b`}><Bottles other /></g></defs>
      <clipPath id={`${id}-light`}>{at.map(i => <path key={i} d={`M${lamp(i) - 26} 96h52L${lamp(i) + 92} ${FLOOR + 14}a92 10 0 0 1 -184 0Z`} />)}</clipPath>
      {room}
      <path class="a-ceil" d={`M${-W} -900H${W + 400}V34H${-W}Z`} />
      <g class="lit" clip-path={`url(#${id}-light)`}>{room}</g>
      {at.map(i => <use key={i} href={`#${id}-${odd(i) ? 'b' : 'a'}`} x={x(i)} />)}
      <path class="a-top" d={`M${-W} 256H${W + 400}V268H${-W}Z`} /><path class="a-dim" d={`M${-W} 268H${W + 400}V274H${-W}Z`} />
      {at.map(i => <Lamp key={i} x={lamp(i)} y={96} />)}
      {at.map(i => <g key={i}>{odd(i) ? <><Tumbler x={x(i) - 40} y={256} /><Tumbler x={x(i) - 14} y={256} /><Bottle x={x(i) + 46} y={256} k="bell" c="cream" top="light" /></> : <><path class="a-light" d={`M${x(i) + 34} 238a9 8 0 0 1 18 0a9 8 0 0 1 18 0Z`} /><path class="a-cool" d={`M${x(i) + 28} 237h48q-3 19 -18 19h-12q-15 0 -18 -19Z`} /></>}<Coupe x={lamp(i) - 6} y={256} /></g>)}
      {at.map(i => <g key={i}><Stool x={x(i)} /><Stool x={lamp(i)} /></g>)}
      <g class="sitter"><CatBack x={200} y={298} /></g>
    </Art>
  );
}

/* ---------- The table for two ---------- */
export type Turn = 'examiner' | 'you' | 'wait';
const Armchair = ({ flip }: { flip?: boolean }) => <g transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
  <path class="a-metal" d="M78 294h7l-3 22h-6ZM146 294h7l2 22h-6Z" />
  <path class="a-seat" d="M66 192q-1 -20 16 -20q16 0 18 18l6 60h40q12 0 12 12v26q0 10 -10 10h-66q-10 0 -11 -10Z" />
  <path class="a-dim" d="M100 250h46q12 0 12 12v26q0 10 -10 10h-50q-12 0 -12 -12v-22q0 -14 14 -14Z" />
</g>;
const Two = () => <>
  <path class="a-floor" d="M-900 296H1300V900H-900Z" />
  <Armchair /><Armchair flip />
</>;
/** Looks the same in and out of the light, so it is drawn once, in front. */
const Top = () => <>
  <path class="a-metal" d="M196 226h8v84h-8ZM172 318q0 -10 10 -10h36q10 0 10 10Z" />
  <path class="a-top" d="M142 218h116v9h-116Z" /><path class="a-dim" d="M150 227h100l-6 5h-88Z" />
  <Tumbler x={172} y={218} c="cool" /><Tumbler x={228} y={218} c="cool" />
</>;
/** The lamp swings towards the one who speaks. */
const BEAM: Record<Turn, string> = { examiner: 'M129 55L179 67L212 312a104 14 0 0 1 -208 0Z', you: 'M221 67L271 55L396 312a104 14 0 0 1 -208 0Z', wait: 'M174 66H226L304 312a104 14 0 0 1 -208 0Z' };
const SWING: Record<Turn, string | undefined> = { examiner: 'rotate(13 200 -140)', you: 'rotate(-13 200 -140)', wait: undefined };
const Bubble = ({ flip }: { flip?: boolean }) => <g class="bubble" transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
  <path class="a-cream" d="M22 88h76q8 0 8 8v38q0 8 -8 8h-18v16l-16 -16h-42q-8 0 -8 -8v-38q0 -8 8 -8Z" />
  {[12, 24, 16, 28, 14].map((h, i) => <path key={i} class="a-deep bar" d={`M${33.500 + i * 12} ${115 - h / 2}h5v${h}h-5Z`} />)}
</g>;
/** Two chairs under one lamp. The light falls on the one whose turn it is to speak. */
export function Table({ turn, talking }: { turn: Turn; talking: boolean }) {
  return (
    <Art name="table" box="0 -24 400 356">
      <clipPath id="beam"><path d={BEAM[turn]} /></clipPath>
      <path class="a-wall" d="M-900 -900H1300V296H-900Z" />
      <Two />
      <g class="lit" clip-path="url(#beam)"><path class="a-wall" d="M-900 -900H1300V900H-900Z" /><Two /></g>
      <Top />
      <g transform={SWING[turn]}><Lamp x={200} y={66} cord={-140} /></g>
      <CatFront x={370} y={308} flip />
      {talking && <Bubble flip={turn === 'you'} />}
    </Art>
  );
}

/* ---------- The corner seat ---------- */
const Bench = () => <>
  <path class="a-wall" d="M-1400 -900H1800V400H-1400Z" />
  <path class="a-floor" d="M-1400 262H1800V900H-1400Z" />
  {range(-14, 18).map(i => <g key={i}><path class="a-seat" d={`M${i * 54} 216V146Q${i * 54 + 27} 118 ${i * 54 + 54} 146V216Z`} /><path class="a-dim" d={`M${i * 54 + 48} 216V140.500l6 5.500V216Z`} /></g>)}
  <path class="a-seat" d="M-1400 200H1800V226H-1400Z" /><path class="a-seat2" d="M-1400 226H1800V262H-1400Z" />
</>;
export function Corner() {
  const beam = 'M196 74H248L330 266a104 12 0 0 1 -216 0Z';
  return (
    <Art name="corner" box="0 0 400 288">
      <clipPath id="corner-beam"><path d={beam} /></clipPath>
      <Bench />
      <g class="lit" clip-path="url(#corner-beam)"><Bench /></g>
      {/* a window on the street, and a picture of the sea */}
      <path class="a-top" d="M34 108V56a34 34 0 0 1 68 0v52Z" /><path class="a-sky" d="M39 102V56a29 29 0 0 1 58 0v46Z" /><circle class="a-moon" cx="80" cy="56" r="9" /><path class="a-far" d="M39 102V86h14v-9h12v14h16v-8h16v19Z" /><path class="a-light" d="M57 82h4v5h-4ZM86 88h4v5h-4Z" /><path class="a-top" d="M66 24h4v80h-4ZM28 104h80v7h-80Z" />
      <path class="a-cream" d="M296 36h74v60h-74Z" /><path class="a-cool" d="M302 42h62v48h-62Z" /><path class="a-light" d="M310 52a6 6 0 1 1 12 0 6 6 0 0 1 -12 0Z" /><path class="a-deep" d="M302 78h62v12h-62Z" /><path class="a-cream" d="M340 74V48l16 26ZM337 74V54l-11 20Z" /><path class="a-hot" d="M322 76h38q-3 7 -9 7h-20q-6 0 -9 -7Z" />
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

/* ---------- The street ---------- */
const BRICKS: [number, number][] = [[54, 300], [84, 300], [69, 314], [300, 288], [330, 288], [315, 302], [343, 302], [330, 316], [52, 452], [82, 452], [67, 466], [97, 466], [322, 436], [337, 450], [307, 450], [322, 464], [62, 600], [92, 600], [77, 614], [310, 566], [340, 566], [325, 580], [84, 388], [328, 640], [313, 654], [140, 330], [155, 344], [262, 338], [96, 536], [81, 550], [296, 516],
  [-40, 300], [-66, 300], [-53, 314], [-300, 420], [-274, 420], [-287, 434], [-60, 610], [-34, 610], [-47, 624], [-250, 690], [-224, 690], [-330, 560], [-304, 560], [-317, 574], [420, 420], [446, 420], [433, 434], [640, 330], [666, 330], [653, 344], [610, 640], [636, 640], [623, 654], [440, 690], [466, 690], [700, 520], [726, 520], [713, 534]]; // the second lot shows on wide screens only
/** The house front with its door shut or open. Drawn twice: by night, and in the light of the lamp. */
const Front = () => <>
  <path class="a-wall" d="M-1400 262H1800V740H-1400Z" />
  {BRICKS.map(([x, y]) => <path key={`${x} ${y}`} class="a-wall2" d={`M${x} ${y}h26v10h-26Z`} />)}
  <path class="a-ground" d="M-1400 734H1800V1500H-1400Z" />
  <path class="a-stone" d="M112 398H288V722H112Z" />
  <path class="a-ground2" d="M96 720H304V734H96Z" />
</>;
/** A dark window with a lintel and a sill, on either side of the door. On a phone they are out of sight. */
const Window = ({ x, lit }: { x: number; lit?: boolean }) => <g transform={`translate(${x} 0)`}><path class="a-stone" d="M-58 384H58V398H-58ZM-62 574H62V588H-62ZM-46 398H46V574H-46Z" /><path class="a-far" d="M-38 406H-4V482H-38ZM4 406H38V482H4ZM-38 490H-4V566H-38ZM4 490H38V566H4Z" />{lit && <path class="a-light" d="M4 490H38V566H4Z" />}</g>;
const Leaf = () => <>
  <path class="a-door" d="M128 414H272V720H128Z" /><path class="a-door2" d="M142 540h52v164h-52ZM206 540h52v164h-52ZM142 430h116v28h-116Z" />
  <path class="a-stone" d="M156 474h88v40h-88Z" />
  <circle class="a-light" cx="256" cy="528" r="5.500" />
</>;
const CONE = 'M168 358H232L392 744a192 24 0 0 1 -384 0Z';
export function Street() {
  return (
    <Art name="street" box="0 26 400 860">
      <clipPath id="cone"><path d={CONE} /></clipPath><clipPath id="slot"><path d="M166 483h68v22h-68Z" /></clipPath><clipPath id="doorway"><path d="M128 414H272V720H128Z" /></clipPath>
      <path class="a-sky" d="M-1400 -1400H1800V800H-1400Z" />
      <circle class="a-moon" cx="292" cy="236" r="46" />
      <path class="a-far" d="M-1400 262V210H-900V170H-700V230H-420V190H-180V226H30V214H64V188H78V214H118V236H190V222H244V262H318V230H336V206H350V230H420V180H640V214H900V160H1100V210H1800V900H-1400Z" />
      <path class="a-light" d="M136 246h7v9h-7ZM210 234h7v9h-7ZM224 234h7v9h-7Z" />
      <Front />
      <Window x={-150} lit /><Window x={550} />
      <path class="a-coping" d="M-1400 256H1800V268H-1400Z" />
      <g class="lit" clip-path="url(#cone)"><Front /></g>
      <g clip-path="url(#doorway)">
        <path class="a-floor" d="M128 414H272V734H128Z" />
        <svg class="inside" x="128" y="414" width="144" height="136.800" viewBox="0 0 400 380"><Bar id="peek" bays={1} /></svg>
        <path class="path a-light" d="M182 562H218L272 734H128Z" />
      </g>
      <path class="spill a-light" d="M128 734H272L392 1010H8Z" />
      <g class="leaf"><Leaf /><g class="lit" clip-path="url(#cone)"><Leaf /></g><path class="a-light" d="M166 483h68v22h-68Z" /><g clip-path="url(#slot)"><path class="shutter a-door2" d="M166 483h68v22h-68Z" /></g></g>
      <path class="a-arm" d="M246 334V312a23 23 0 0 0 -46 0v16" /><path class="a-lamp" d="M238 326h16v24h-16Z" /><Lamp x={200} y={358} cord={328} />
      {/* the nearest walls, in shadow */}
      <g class="near left"><path class="a-deep" d="M-1400 -1400H21V775H-1400Z" /><path class="a-deep2" d="M20 -1400h12V767l-12 8Z" /></g>
      <g class="near right"><path class="a-deep" d="M381 316H1800V775H381Z" /><path class="a-deep2" d="M370 324l12 -8V775l-12 -8Z" /></g>
      <g class="guest"><CatFront x={334} y={742} /></g>
    </Art>
  );
}
