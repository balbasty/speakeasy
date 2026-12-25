import type { ComponentChildren } from 'preact';
import { Art, Bar, CONE, CatFront, Lamp, Wall, Window } from '../Scenes.tsx';

/**
 * What all entrances share: one street at night with one lamp, and behind each disguise the same bar. Each disguise is a file of
 * its own, so that only the one that is played is loaded. How things move is in styles.css, by class:
 *   .cue    the small joke before anything opens        .leaf  what swings, slides or lifts
 *   .guest  the cat, on its way in                      .spill the light that falls out
 */
export interface Way {
  /** Where the bar is drawn behind the opening: x, y and width in the street. We walk up to it until it has the size it has on the home page. */
  bar: Spot;
  /** Where the cat waits. */
  cat: [x: number, y: number];
  View: () => ComponentChildren;
}
export type Spot = [x: number, y: number, width: number];

export const Lit = ({ children }: { children: ComponentChildren }) => <g class="lit" clip-path="url(#cone)">{children}</g>;
/** By night, and again in the light of the lamp. */
export const Both = ({ children }: { children: ComponentChildren }) => <>{children}<Lit>{children}</Lit></>;

/** `front` is part of the wall itself. `near` are the dark walls beside us. */
export const Street = ({ front, near = true, arm = true, windows = true, children }: { front?: ComponentChildren; near?: boolean; arm?: boolean; windows?: boolean; children?: ComponentChildren }) => (
  <Art name="street" box="0 26 400 860">
    <clipPath id="cone"><path d={CONE} /></clipPath>
    <path class="a-sky" d="M-4000 -4000H4400V800H-4000Z" />
    <circle class="a-moon" cx="292" cy="236" r="46" />
    <path class="a-far" d="M-4000 262V210H-900V170H-700V230H-420V190H-180V226H30V214H64V188H78V214H118V236H190V222H244V262H318V230H336V206H350V230H420V180H640V214H900V160H1100V210H4400V900H-4000Z" />
    <path class="a-light" d="M136 246h7v9h-7ZM210 234h7v9h-7ZM224 234h7v9h-7Z" />
    <Wall />
    {windows && <><Window x={-150} lit /><Window x={550} /></>}
    <path class="a-coping" d="M-4000 256H4400V268H-4000Z" />
    {front}
    <Lit><Wall />{front}</Lit>
    {children}
    {arm && <><path class="a-arm" d="M246 334V312a23 23 0 0 0 -46 0v16" /><path class="a-lamp" d="M238 326h16v24h-16Z" /></>}<Lamp x={200} y={358} cord={arm ? 328 : 300} />
    {near && <>
      <g class="near left"><path class="a-deep" d="M-4000 -4000H21V775H-4000Z" /><path class="a-deep2" d="M20 -4000h12V767l-12 8Z" /></g>
      <g class="near right"><path class="a-deep" d="M381 316H4400V775H381Z" /><path class="a-deep2" d="M370 324l12 -8V775l-12 -8Z" /></g>
    </>}
  </Art>
);

/** The bar, seen through an opening of any shape. `children` stand between it and us. */
export const Opening = ({ shape, bar: [x, y, w], children }: { shape: string; bar: Spot; children?: ComponentChildren }) => <>
  <clipPath id="opening"><path d={shape} /></clipPath>
  <g clip-path="url(#opening)">
    <path class="a-floor" d="M0 200H400V900H0Z" />
    <svg class="inside" x={x} y={y} width={w} height={w * 0.95} viewBox="0 0 400 380"><Bar id="peek" only={1} /></svg>
    {children}
  </g>
</>;

/** The cat on its way in. It keeps the size it has in the street until it moves. `late`: until then it is drawn somewhere else, as a Nap. */
export const Guest = ({ at: [x, y], flip, late }: { at: Way['cat']; flip?: boolean; late?: boolean }) => <g transform={`translate(${x} ${y})`}><g class={`guest ${late ? 'late' : ''}`}><CatFront x={0} y={0} flip={flip} /></g></g>;
/** Where the cat is before anyone opens. */
export const Nap = ({ children }: { children: ComponentChildren }) => <g class="nap">{children}</g>;
