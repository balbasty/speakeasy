import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

const ICONS = {
  home: 'M4 11 12 4l8 7M6 9.500V20h12V9.500M10 20v-6h4v6',
  practise: 'M12 15a3.500 3.500 0 0 0 3.500-3.500v-5a3.500 3.500 0 1 0-7 0v5A3.500 3.500 0 0 0 12 15ZM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6',
  topic: 'M6 3.500h9l3.500 3.500v13.500H6V3.500ZM9 10h6.500M9 13.500h6.500M9 17h4',
  progress: 'M4 20h16M6.500 20v-6M12 20V9M17.500 20V4.500',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  barred: 'M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0ZM6 6l12 12', play: 'M8 5.500 18.500 12 8 18.500Z', pause: 'M8 5.500v13M16 5.500v13', clock: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16ZM12 8v4.500l3 2', close: 'M6 6l12 12M18 6 6 18', next: 'M9.500 5.500 16 12l-6.500 6.500', back: 'M19 12H5M11 5.500 4.500 12l6.500 6.500', tick: 'M5 12.500l4.500 4.500L19 7.500', plus: 'M12 5v14M5 12h14',
  headphones: 'M4 15v-2.500a8 8 0 0 1 16 0V15M4 14h3.500v6H5.500A1.500 1.500 0 0 1 4 18.500V14ZM20 14h-3.500v6h2a1.500 1.500 0 0 0 1.500-1.500V14Z', book: 'M12 7c-2-1.700-5-2-8.500-2v13c3.500 0 6.500.300 8.500 2 2-1.700 5-2 8.500-2V5C17 5 14 5.300 12 7ZM12 7v13', pen: 'M4 20l1-4.500L16.500 4 20 7.500 8.500 19 4 20ZM14 6.500l3.500 3.500',
  out: 'M10 6H5.500v12.500H18V14M13 4.500h6.500V11M19 5l-8.500 8.500',
  share: 'M8 10H5.500v10.500h13V10H16M12 15V3.500M8.200 7 12 3.200 15.800 7', more: 'M6.3 12a1.300 1.300 0 1 1-2.600 0 1.300 1.300 0 0 1 2.600 0ZM13.3 12a1.300 1.300 0 1 1-2.600 0 1.300 1.300 0 0 1 2.600 0ZM20.3 12a1.300 1.300 0 1 1-2.600 0 1.300 1.300 0 0 1 2.600 0Z', dots: 'M13.3 5a1.300 1.300 0 1 1-2.600 0 1.300 1.300 0 0 1 2.600 0ZM13.3 12a1.300 1.300 0 1 1-2.600 0 1.300 1.300 0 0 1 2.600 0ZM13.3 19a1.300 1.300 0 1 1-2.600 0 1.300 1.300 0 0 1 2.600 0Z', menu: 'M4 7h16M4 12h16M4 17h16', addto: 'M5.500 4h13A1.500 1.500 0 0 1 20 5.500v13a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500v-13A1.500 1.500 0 0 1 5.500 4ZM12 8.500v7M8.500 12h7',
  install: 'M12 3.500v9.500M8.200 9.500 12 13.300l3.800-3.800M4 15v5h16v-5', phone: 'M8 3h8a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3ZM10.500 18h3', laptop: 'M5.500 5h13v10.500h-13V5ZM3 19h18', star: 'm12 4 2.500 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8L12 4Z', compass: 'M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0ZM15.500 8.500l-2 5-5 2 2-5 5-2Z',
  info: 'M12 11v5.500M12 7.500v.1M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0Z',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 24 }: { name: IconName; size?: number }) => <svg class="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;
/** A title as a sentence: one that asks something keeps its own mark. */
export const asSentence = (title: string): string => (/[?!.]$/.test(title) ? title : `${title}.`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** With a capital, to begin a sentence. */
export const upper = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
export const date = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Page heading. Takes focus when the page opens, so keyboard and screen-reader users start in the right place. */
export function Title({ children, sub, art }: { children: ComponentChildren; sub?: ComponentChildren; art?: ComponentChildren }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return <header class={art ? 'title pictured' : 'title'}>{art}<div><h1 ref={ref} tabIndex={-1}>{children}</h1>{sub && <p>{sub}</p>}</div></header>;
}
/** A link to another site. It opens in a new tab, and that site is not told which page it came from. */
export const Out = ({ href, children }: { href: string; children: ComponentChildren }) => <a class="onward" href={href} target="_blank" rel="noopener noreferrer">{children}<span class="sr"> (opens in a new tab)</span><Icon name="out" size={16} /></a>;
/** A message that something went right or wrong. The element stays on the page, so that screen readers notice a change. */
export const Message = ({ m }: { m: { bad?: boolean; text: string } | null }) => <p class={`msg ${m?.bad ? 'bad' : ''}`} role="status">{m && <><Icon name={m.bad ? 'info' : 'tick'} size={20} /> <span>{m.text}</span></>}</p>;

/** For the `ref` of a place to type. Preact would write `autocorrect="off"` to the property, and there any word turns it on. */
export const plain = (e: HTMLElement | null) => e?.setAttribute('autocorrect', 'off');
/** The native dialog keeps the focus inside and closes with Escape. */
export function Dialog({ title, children, onClose }: { title: string; children: ComponentChildren; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-label={title} onClose={onClose}><div class="dialog-head"><h2>{title}</h2><button type="button" class="iconbtn" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="close" /></button></div>{children}</dialog>;
}
