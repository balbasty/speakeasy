import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './bits.tsx';

/** Fills the screen during a practice: one way out, the time, the content, and the actions in reach of a thumb. At the end, `back` names the page it leads to, and the way out says so. */
export function Session({ title, back, onLeave, aside, actions, scrollKey, children }: { title: string; back?: string; onLeave: () => void; aside?: ComponentChildren; actions: ComponentChildren; scrollKey: string; children: ComponentChildren }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [scrollKey]);
  return (
    <div class="session">
      {back ? <header class="session-top end"><button type="button" class="back" aria-label={`Back to ${back}`} onClick={onLeave}><Icon name="back" /><span>{back}</span></button></header>
        : <header class="session-top"><button type="button" class="iconbtn" aria-label="Leave" onClick={onLeave}><Icon name="close" size={28} /></button><p class="session-name">{title}</p>{aside}</header>}
      <div class="session-body" ref={body}><main id="main">{children}</main></div>
      <footer class="session-actions"><div>{actions}</div></footer>
    </div>
  );
}
/** The same way out among the actions. A long name is cut short, never broken over two lines. */
export const BackButton = ({ to, main, onClick }: { to: string; main?: boolean; onClick: () => void }) => <button type="button" class={main ? 'btn main' : 'btn'} onClick={onClick}><span class="short">Back to {to}</span></button>;
