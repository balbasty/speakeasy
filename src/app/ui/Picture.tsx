import { PICTURES } from './pictures.ts';

export const Picture = ({ name }: { name: string }) => <svg class="picture" viewBox="0 0 64 48" aria-hidden="true">{(PICTURES[name] ?? []).map(([c, d], i) => <path key={i} class={`a-${c}`} d={d} fill-rule="evenodd" />)}</svg>;
