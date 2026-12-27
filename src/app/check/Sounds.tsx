import { useEffect, useState } from 'preact/hooks';
import { forgetTries } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { Icon, Message, plural } from '../ui/bits.tsx';
import { choose, MOST_STOPS, possible, useChoice } from './choice.ts';

type Model = typeof import('./model.ts');
const inMB = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** Settings → Check my sounds. Nothing is downloaded before a tap, and what the browser has removed is not downloaded again by itself. */
export function CheckSounds({ synced }: { /** Whether the numbers also go to Google Drive. */ synced: boolean }) {
  const { on, got, stops, each } = useChoice(), { lists } = useStore().tries, [m, setModel] = useState<Model | null>(null), [missing, setMissing] = useState<number | null>(null), [offered, setOffered] = useState<boolean | null | undefined>(undefined), [, tick] = useState({}), [asked, ask] = useState<'remove' | 'forget' | null>(null), [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null);
  const can = possible();
  useEffect(() => {
    if (!can) return;
    let here = true, off = () => {};
    void import('./model.ts').then(x => {
      if (!here) return;
      const look = () => { tick({}); if (!x.progress() || 'error' in x.progress()!) void x.missing().then(n => { if (here) setMissing(n); }); };
      off = x.listen(look); setModel(x); look();
      void x.offered().then(o => { if (here) setOffered(o); });
    }, () => { /* without a connection, after an update: the card stays away */ });
    return () => { here = false; off(); };
  }, [got]);
  const noted = lists.reduce((n, l) => n + l.tries.length, 0), doing = m?.progress() ?? null, error = doing && 'error' in doing ? doing.error : '';
  const saved = noted > 0 && <div class="more"><h3>What the check has noted</h3>
    <p>Numbers about {plural(noted, 'word')} that you said, no recordings. After a few rounds, the app can say which sound it often misunderstands. The numbers are part of a saved copy{synced && ', and of the copy in your Google Drive'}.</p>
    {asked === 'forget' ? <><p>Delete these numbers? {synced && 'The next sync also removes them from Google Drive and your other devices, without a question. '}An older copy cannot bring them back.</p><p class="row"><button type="button" class="btn main" onClick={() => { store.update(s => forgetTries(s)); ask(null); setNote({ text: 'The numbers have been deleted.' }); }}>Delete them</button><button type="button" class="btn" onClick={() => ask(null)}>Keep them</button></p></>
      : <p class="row"><button type="button" class="btn" onClick={() => ask('forget')}>Forget my sounds</button></p>}</div>;
  const frame = (body: preact.ComponentChildren) => <section class="card sounds"><h2>Check my sounds</h2>{body}{saved}<Message m={note} /></section>;
  if (!can) return frame(<p>This browser cannot check your sounds. Try a newer one.</p>);
  if (!m || missing === null || offered === undefined) return noted ? frame(null) : null;
  const here = missing === 0, size = inMB(missing);
  if (!here && !got && offered === false) return noted ? frame(<p>The check is not available at the moment.</p>) : null; // this version of the site came without the model
  const about = <p>In “Say the words”, tap “Check it” after a recording. A model on this device then tells you which word it understood, and what to change. It misses some mistakes, and it is sometimes wrong. Where it is weak, it says “Experimental”. Trust your own ear too. It never gives a score.</p>;
  if (doing && 'bytes' in doing) return frame(<>{about}<p>Downloading: {inMB(doing.bytes)} of {inMB(m.SIZE)}. You can go on using the app, but keep it open.</p><progress value={doing.bytes} max={m.SIZE} aria-label="Downloading the model" /><p class="row"><button type="button" class="btn" onClick={m.stopGetting}>Stop</button></p></>);
  const get = () => { setNote(null); void m.get(); }, remove = () => { ask(null); void m.remove().then(() => setNote({ text: 'The files have been removed.' }), () => setNote({ bad: true, text: 'The files could not be removed. Clear this site’s data in your browser settings.' })); };
  return frame(<>
    {about}
    {here ? <>
      <div class="setting"><span id="l-check">Show “Check it”</span><div class="seg" role="group" aria-labelledby="l-check">{([true, false] as const).map(v => <button key={String(v)} type="button" aria-pressed={v === on} onClick={() => choose({ on: v, got: true, no: !v, stops: 0 })}>{v ? 'On' : 'Off'}</button>)}</div></div>
      {!on && stops >= MOST_STOPS && <p class="msg bad"><Icon name="info" size={20} /> <span>Your browser closed the app twice during a check, so we switched it off. This device may not have enough memory. If you switch it on again, close other apps first.</span></p>}
      {on && each && <p>Your browser closed the app during a check, so the model now starts again for every word. That takes longer, but needs less memory between the words.</p>}
      <p class="soft">Your recordings stay on this device. They are deleted when you go on to the next word.</p>
      {asked === 'remove' ? <><p>Remove the {inMB(m.SIZE)} from this device? The check then stops.</p><p class="row"><button type="button" class="btn main" onClick={remove}>Remove</button><button type="button" class="btn" onClick={() => ask(null)}>Keep</button></p></> : <p class="row"><button type="button" class="btn" onClick={() => ask('remove')}>Remove the files ({inMB(m.SIZE)})</button></p>}
    </> : <>
      {got ? <p class="msg bad"><Icon name="info" size={20} /> <span>Some files are missing. Your browser has removed them, or the app needs newer ones. Without them there is no check. Download them again ({size})?</span></p>
        : <p>It needs {inMB(m.SIZE)} on this device{missing < m.SIZE ? `, and ${size} of that are still missing` : ''}. Use Wi-Fi. An older phone may not have enough memory for it.</p>}
      {offered === false ? <p>The files are not available at the moment. Please come back later.</p> : offered === null && <p class="soft">You need a connection for the download.</p>}
      <p class="row"><button type="button" class="btn" disabled={offered === false} onClick={get}>{got || missing < m.SIZE ? 'Download the rest' : 'Download'} ({size})</button>{got && <button type="button" class="btn quiet" onClick={remove}>Do without</button>}</p>
      <Message m={error ? { bad: true, text: error } : null} />
    </>}
  </>);
}
