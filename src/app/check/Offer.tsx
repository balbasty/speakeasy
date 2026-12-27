import { useEffect, useState } from 'preact/hooks';
import { SOUND_CHECK } from '../../config.ts';
import { Icon, Message } from '../ui/bits.tsx';
import { trustedIn } from '../../check/sounds.ts';
import { Rough, RoughNote, roughOf } from './Rough.tsx';
import { choice, choose, MOST_STOPS, possible, useChoice } from './choice.ts';

type Model = typeof import('./model.ts');
const inMB = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** Before a round that the check could judge: finds out whether its files are still here. */
export function useFiles(): void { useEffect(() => { if (possible() && choice().on) void import('./model.ts').then(m => m.look(), () => {}); }, []); }

/** Whether the check is off here, but can be offered: this site has it, or its files are here already, and the learner has not said no. */
export function useOffered(): boolean {
  const { on, no } = useChoice(), ask = possible() && !on && !no, [can, set] = useState(false);
  useEffect(() => {
    if (!ask) return set(false);
    let here = true;
    void import('./model.ts').then(async m => { const yes = !await m.missing() || !!await m.offered(); if (here) set(yes); }).catch(() => {});
    return () => { here = false; };
  }, [ask]);
  return ask && can;
}

/** Says once that the app has switched the check off by itself, on the first page of the general practice that is opened after that. */
export function SwitchedOff() {
  const { on, stops, told } = useChoice();
  if (!SOUND_CHECK || on || told || stops < MOST_STOPS) return null;
  return <section class="card"><p class="msg" role="status"><Icon name="info" size={20} /> <span>Your browser closed the app twice while it was checking your words, so we have switched the check off. This device may not have enough memory for it. You can switch it on again in <a href="#/settings">Settings</a>.</span></p>
    <p class="row"><button type="button" class="btn" onClick={() => choose({ told: true })}>OK</button></p></section>;
}

/** Offers the check once, where it would help. Whoever says no is not asked again, and nothing is downloaded before a tap. */
export function Offer({ words }: { /** What was or will be said here, to name the experimental sounds. */ words: readonly string[] }) {
  const { on, no } = useChoice(), [was] = useState(on), [m, setModel] = useState<Model | null>(null), [missing, setMissing] = useState<number | null>(null), [, tick] = useState({});
  const ask = possible() && !on && !no;
  useEffect(() => {
    if (!ask) return;
    let here = true, off = () => {};
    void (async () => { const x = await import('./model.ts'), n = await x.missing(); if (n && !await x.offered()) return; if (here) { off = x.listen(() => tick({})); setMissing(n); setModel(x); } })().catch(() => {});
    return () => { here = false; off(); };
  }, [ask]);
  if (on && !was && m) return <section class="card offer"><p class="msg" role="status"><Icon name="tick" size={20} /> <span>The check is ready. After a recording, tap “Check it”.</span></p></section>;
  if (!ask || !m || missing === null) return null;
  const doing = m.progress(), bytes = doing && 'bytes' in doing ? doing.bytes : null;
  return <section class="card offer"><h2>Let the app check your words</h2>
    <p>After a recording, tap “Check it”. A model on this device then tells you which word it understood, and what to change.</p>
    {roughOf(words).length > 0 && <p><Rough /> <RoughNote words={words} mixed={words.some(w => trustedIn(w))} /></p>}
    {bytes !== null ? <><p>Downloading: {inMB(bytes)} of {inMB(m.SIZE)}. You can go on practising, but keep the app open.</p><progress value={bytes} max={m.SIZE} aria-label="Downloading the model" /><p class="row"><button type="button" class="btn" onClick={m.stopGetting}>Stop</button></p></>
      : <>{missing > 0 && <p class="soft">It needs {inMB(m.SIZE)} on this device. Use Wi-Fi.</p>}
        <p class="row"><button type="button" class="btn" onClick={() => (missing ? void m.get() : choose({ on: true, got: true, stops: 0 }))}>Turn on the check{missing > 0 && ` (${inMB(missing)})`}</button><button type="button" class="btn quiet" onClick={() => choose({ no: true })}>No, thanks</button></p>
        <Message m={doing && 'error' in doing ? { bad: true, text: doing.error } : null} /></>}
  </section>;
}
