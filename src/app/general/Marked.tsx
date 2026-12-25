import { groupsOf, plain } from './types.ts';

/** A sentence with its strong syllables underlined, and a thicker line under the strongest. A screen reader gets the plain sentence. */
export const Marked = ({ text }: { text: string }) => <><span class="sr">{plain(text)}</span><span class="marked" aria-hidden="true">{groupsOf(text)?.map((g, i) => <span key={i}>{i > 0 && <i class="pause"> | </i>}{g.map((p, j) => { const t = p.text.replaceAll('_', '‿'); return p.stress ? <b key={j} class={p.stress}>{t}</b> : t; })}</span>)}</span></>;
export const Key = () => <p class="soft key"><b class="strong">Line</b>: a strong syllable. <b class="main">Thick line</b>: the strongest.</p>;
/** The sounds of a word as dictionaries write them. */
export const Sounds = ({ of }: { of: string }) => <small class="sounds" aria-hidden="true">/{of.replaceAll(' ', '')}/</small>;
