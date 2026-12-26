import { useEffect, useState } from 'preact/hooks';
import { Icon, Message } from '../ui/bits.tsx';
import { Rough } from './Rough.tsx';
import { choice, choose, possible, useChoice } from './choice.ts';

type Model = typeof import('./model.ts');
const inMB = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** Before a round that the check could judge: finds out whether its files are still here. */
export function useFiles(): void { useEffect(() => { if (possible() && choice().on) void import('./model.ts').then(m => m.look(), () => {}); }, []); }

/** Offers the check once, where it would help. Whoever says no is not asked again, and nothing is downloaded before a tap. */
export function Offer({ rough = false }: { /** The sound is one that the model often gets wrong. */ rough?: boolean }) {
  const { on, no } = useChoice(), [was] = useState(on), [m, setModel] = useState<Model | null>(null), [missing, setMissing] = useState<number | null>(null), [, tick] = useState({});
  const ask = possible() && !on && !no;
  useEffect(() => {
    if (!ask) return;
    let here = true, off = () => {};
    void (async () => { const x = await import('./model.ts'), n = await x.missing(); if (n && !await x.offered()) return; if (here) { off = x.listen(() => tick({})); setMissing(n); setModel(x); } })().catch(() => {});
    return () => { here = false; off(); };
  }, [ask]);
  if (on && !was && m) return <section class="card offer"><p class="msg" role="status"><Icon name="tick" size={20} /> <span>The check is on. It starts with your next round.</span></p></section>;
  if (!ask || !m || missing === null) return null;
  const doing = m.progress(), bytes = doing && 'bytes' in doing ? doing.bytes : null;
  return <section class="card offer"><h2>Let the app check your words</h2>
    <p>You do not have to judge yourself. After a round, a model on this device can show you which words are worth another go.</p>
    {rough && <p><Rough /> The model often gets this sound wrong. It is much better at others, such as h, ch and the endings -ed and -s.</p>}
    {bytes !== null ? <><p>Downloading: {inMB(bytes)} of {inMB(m.SIZE)}. You can go on practising, but keep the app open.</p><progress value={bytes} max={m.SIZE} aria-label="Downloading the model" /><p class="row"><button type="button" class="btn" onClick={m.stopGetting}>Stop</button></p></>
      : <>{missing > 0 && <p class="soft">It needs {inMB(m.SIZE)} on this device. Use Wi-Fi.</p>}
        <p class="row"><button type="button" class="btn" onClick={() => (missing ? void m.get() : choose({ on: true, got: true, stops: 0 }))}>Turn on the check{missing > 0 && ` (${inMB(missing)})`}</button><button type="button" class="btn quiet" onClick={() => choose({ no: true })}>No, thanks</button></p>
        <Message m={doing && 'error' in doing ? { bad: true, text: doing.error } : null} /></>}
  </section>;
}
