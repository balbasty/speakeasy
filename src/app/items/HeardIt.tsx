import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { HELP } from '../../safety/help.ts';
import { answers, possible } from '../examiner/answers.ts';
import { general } from '../general/content.ts';
import { inMB } from '../lib/download.ts';
import { Icon, Message } from '../ui/bits.tsx';
import type { Ear, Heard } from './ear.ts';
import { againstOf, answerIn, compared, soundsFor, type Against } from './heard.ts';
import type { Spoken } from './say.ts';

/** The label of the check of sounds, without its tables of words. */
const Rough = () => <span class="level">Experimental</span>;
type Model = typeof import('./ear-model.ts');
type Now = { is: 'idle' | 'start' | 'listen' | 'lost' } | Heard;
const OVER = {
  quiet: 'The app heard no words in this recording.', unsure: 'The app could not write down what it heard.', failed: 'The app could not listen to this recording. Try again, or go on.', busy: 'Another tab is using the model. Close that tab, then try again.',
  lost: 'This part of the app could not be loaded. Check your connection, and try again.',
  off: 'Your browser closed this page twice while the app listened. This device may not have enough memory for it. If you try again, close other apps first.',
} as const;
const WHAT = { text: ['Check the words', 'compares it with what you had to say'], answer: ['Check my answer', 'looks for one of the right answers'], free: ['Show my words', 'shows it to you'] } as const;

/** After a recording, for whoever asks: what a small model hears in it. The words are only on this page, and only as text. `against`: where the recording is only a part of the item. `children`: which part. */
export function HeardIt({ item, wav, against = againstOf(item), children }: { item: Spoken; wav: Blob; against?: Against; children?: ComponentChildren }) {
  const [now, setNow] = useState<Now>({ is: 'idle' }), [m, setModel] = useState<Model | null>(null), ear = useRef<Ear | null>(null), top = useRef<HTMLHeadingElement>(null), [ask, does] = WHAT[against.is], busy = now.is === 'start' || now.is === 'listen';
  useEffect(() => () => { ear.current?.end(); ear.current = null; }, []);
  useEffect(() => { if (now.is === 'done' || now.is === 'help' || now.is === 'gone') top.current?.focus({ preventScroll: true }); }, [now.is]);
  if (!possible()) return null;
  const start = async (again = false) => {
    setNow({ is: 'start' });
    try {
      const x = await import('./ear.ts'); if (again) x.forgive();
      const one = ear.current = new x.Ear(), out = await one.listen(wav, () => { if (ear.current === one) setNow({ is: 'listen' }); });
      if (ear.current !== one) return;
      ear.current = null; if (out.is === 'gone') setModel(await import('./ear-model.ts'));
      setNow(out.is === 'stopped' ? { is: 'idle' } : out);
    } catch { setNow({ is: 'lost' }); }
  };
  const stop = () => { ear.current?.end(); ear.current = null; setNow({ is: 'idle' }); };
  return <section class="card heard-it"><h2 ref={top} tabIndex={-1}>What did the app hear? <Rough /></h2>{children}
    {now.is === 'gone' && m ? <Files m={m} onHere={() => setNow({ is: 'idle' })} />
      : now.is === 'help' ? <div class="help" role="alert" data-help={now.why}>{HELP[now.why].map(l => <p key={l}>{l}</p>)}<p class="soft">The microphone is off. The app keeps no note of this.</p></div>
      : now.is === 'done' ? <Words against={against} heard={now.heard} />
      : <><p>A small model on your device writes down what it hears, and the app {does}. Nothing is sent or saved.</p>
        <p role="status">{now.is === 'start' ? 'Getting ready…' : now.is === 'listen' ? 'Listening to your recording…' : ''}</p>{now.is in OVER && <p class="msg" role="status"><Icon name="info" size={20} /> <span>{OVER[now.is as keyof typeof OVER]}</span></p>}
        <p class="row"><button type="button" class="btn" onClick={() => (busy ? stop() : void start(now.is === 'off'))}>{busy ? 'Stop' : now.is === 'idle' ? ask : 'Try again'}</button></p></>}
  </section>;
}

/** What came of it. It never says that something was wrong, because nobody knows whether the learner or the model was. */
function Words({ against, heard: all }: { against: Against; heard: string }) {
  const heard = all.replace(/[\s,]+$/, '');
  if (against.is === 'free') return <><p class="lines">{heard}</p><p class="soft">The app often mishears, also good English. This says nothing about your pronunciation.</p></>;
  if (against.is === 'answer') { const right = answerIn(against.accept, heard); return <><p>{right ? <>The app heard a right answer: <b>{right}</b>.</> : 'The app did not hear one of the right answers.'}</p><p>It understood: “{heard}”</p><p class="soft">The app often mishears, most of all a single word. Only you know if you had it.</p></>; }
  const { none, lost, more } = compared(against.text, heard), drills = none ? [] : soundsFor(lost, general.sounds).slice(0, 3);
  return <>
    {none ? <p>The app did not recognise what you had to say.</p> : lost.length ? <><p>Words that the app did not hear:</p><ul class="bullets">{lost.map((l, i) => <li key={i}><b>{l.text}</b>{l.heard ? <>. It heard “{l.heard}”.</> : '. It heard nothing there.'}</li>)}</ul></> : <p class="msg"><Icon name="tick" size={20} /> <span>The app heard all the important words.</span></p>}
    {!none && more.length > 0 && <p>It also heard: {more.map(w => `“${w}”`).join(', ')}.</p>}
    {(none || lost.length > 0) && <p>Listen to your recording again. Can you hear {none ? 'the words' : 'them'}?</p>}
    {drills.length > 0 && <p>If that is the sound of the word, you can work on it in the general practice: {drills.map(d => `“${d.word}” is in “${d.topic}”`).join(', and ')}.</p>}
    <details><summary>What the app understood</summary><p class="lines">{heard}</p></details>
    <p class="soft">The app often mishears, also good English, and it can miss a mistake. It never speaks of small words, such as “the” or “of”, or of -s and -ed at the end.</p>
  </>;
}

/** What it needs, before the first time. Nothing is downloaded without a tap. */
function Files({ m, onHere }: { m: Model; onHere: () => void }) {
  const [missing, setMissing] = useState<number | null>(null), [offered, setOffered] = useState<boolean | null | undefined>(undefined), [, tick] = useState({}), doing = m.progress();
  useEffect(() => {
    let here = true;
    const look = () => { tick({}); const p = m.progress(); if (!p || 'error' in p) void m.missing().then(n => { if (!here) return; if (n) setMissing(n); else onHere(); }); }, off = m.listen(look); look();
    void m.offered().then(o => { if (here) setOffered(o); });
    return () => { here = false; off(); };
  }, []);
  if (doing && 'bytes' in doing) return <><p>Downloading: {inMB(doing.bytes)} of {inMB(m.SIZE)}. You can go on, but keep the app open.</p><progress value={doing.bytes} max={m.SIZE} aria-label="Downloading the model" /><p class="row"><button type="button" class="btn" onClick={m.stopGetting}>Stop</button></p></>;
  if (offered === false) return <p>The files for this are not available at the moment. Please come back later.</p>;
  if (missing === null) return null;
  return <><p>For this, the app needs {inMB(missing)} on this device. Use Wi-Fi. An older phone may not have enough memory for it.{offered === null && ' You need a connection for the download.'}</p>
    <p class="row"><button type="button" class="btn" onClick={() => void m.get()}>Download ({inMB(missing)})</button></p><Message m={doing && 'error' in doing ? { bad: true, text: doing.error } : null} /></>;
}

/** In Settings, for whoever has the files: takes them away. With the examiner that answers, its own card does that, because they are its files too. */
export function HeardFiles() {
  const [m, setModel] = useState<Model | null>(null), [gone, setGone] = useState<{ bad?: boolean; text: string } | null>(null);
  useEffect(() => { let here = true; if (possible() && !answers().got) void import('./ear-model.ts').then(async x => { if (!await x.missing() && here) setModel(x); }, () => { /* without a connection, after an update */ }); return () => { here = false; }; }, []);
  if (!m) return null;
  return <section class="card"><h2>What did the app hear? <Rough /></h2><p>After you speak in an exercise of a PTE test, a model on this device can write down what it hears.</p>
    {!gone && <p class="row"><button type="button" class="btn" onClick={() => void m.remove().then(() => setGone({ text: 'The files have been removed.' }), () => setGone({ bad: true, text: 'The files could not be removed. Clear this site’s data in your browser settings.' }))}>Remove the files ({inMB(m.SIZE)})</button></p>}<Message m={gone} /></section>;
}
