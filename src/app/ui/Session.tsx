import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './bits.tsx';

/** Fills the screen during a practice: one way out, the time, the content, and the actions in reach of a thumb. */
export function Session({ title, onLeave, aside, actions, scrollKey, children }: { title: string; onLeave: () => void; aside?: ComponentChildren; actions: ComponentChildren; scrollKey: string; children: ComponentChildren }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [scrollKey]);
  return (
    <div class="session">
      <header class="session-top"><button type="button" class="iconbtn" aria-label="Leave" onClick={onLeave}><Icon name="close" /></button><p class="session-name">{title}</p>{aside}</header>
      <div class="session-body" ref={body}><main id="main">{children}</main></div>
      <footer class="session-actions"><div>{actions}</div></footer>
    </div>
  );
}
