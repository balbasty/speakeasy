import { useEffect, useState } from 'preact/hooks';
import { addTried } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { stayAwake } from '../lib/wake.ts';
import { Icon } from '../ui/bits.tsx';
import type { Held } from './run.ts';
import { remarkOn } from './say.ts';

type Now = { is: 'busy'; done: number } | { is: 'over'; text: string; bad?: boolean } | { is: 'silent' };
const FAILED = 'We could not check your sounds this time. Your own answers are saved.';
const OVER = { gone: null, stopped: null, failed: FAILED, off: 'Your browser closed this page twice during the check, so we have switched the check off. This device may not have enough memory for it. You can switch it on again in Settings.' } as const;

/** After a round, for whoever has switched the check on. It runs once, with the microphone and the player off, and the recordings go with it. */
export function After({ held, onOver }: { held: readonly Held[]; /** The check has ended, so sounds may play again. */ onOver: () => void }) {
  const [now, setNow] = useState<Now>({ is: 'busy', done: 0 }), [skip] = useState(() => new AbortController());
  useEffect(() => {
    const awake = stayAwake(), left = () => { if (document.hidden && !skip.signal.aborted) { skip.abort(); setNow({ is: 'over', text: 'You left the page, so the check stopped. Your recordings are deleted.' }); } };
    document.addEventListener('visibilitychange', left);
    void (async () => {
      const { checkRound } = await import('./run.ts');
      const o = await checkRound(held, skip.signal, done => setNow(n => (n.is === 'busy' ? { is: 'busy', done } : n)));
      if (skip.signal.aborted) return;
      if (o.is !== 'done') { const text = OVER[o.is]; return setNow(text ? { is: 'over', text, bad: true } : { is: 'silent' }); }
      if (o.tried.length) store.update(s => addTried(s, o.tried));
      setNow({ is: 'over', text: remarkOn(store.state.tries, o.tried)?.text ?? 'The check is done. It has nothing to tell you this time.' });
    })().catch(() => { if (!skip.signal.aborted) setNow({ is: 'over', text: FAILED, bad: true }); }).finally(() => { awake(); onOver(); });
    return () => { document.removeEventListener('visibilitychange', left); skip.abort(); awake(); };
  }, []);
  if (now.is === 'silent') return null;
  return (
    <section class="card after"><h2>Your sounds</h2>
      <p class="msg" role="status">{now.is === 'busy' ? 'We are checking your recordings on this device. This takes about 20 seconds.' : <><Icon name="info" size={20} /> <span>{now.text}</span></>}</p>
      {now.is === 'busy' ? <><progress value={now.done} max={held.length} aria-label="Words checked" /><p class="row"><button type="button" class="btn" onClick={() => { skip.abort(); setNow({ is: 'silent' }); }}>Skip the check</button></p></>
        : <p class="soft">This check is often wrong. Your own ear comes first.</p>}
    </section>
  );
}
