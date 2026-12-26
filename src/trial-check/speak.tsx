import { useEffect, useRef, useState } from 'preact/hooks';
import { trim, wav } from '../audio.ts';
import { MIC, MicError, record } from '../recorder.ts';
import type { Recording } from '../recorder.ts';
import { phraseOf, TEN } from './phrases.ts';
import type { Phrase } from './phrases.ts';
import { LONGEST } from '../check/protocol.ts';
import type { Item } from './run.ts';

type Step = { is: 'phrase'; problem?: string } | { is: 'opening' } | { is: 'recording' } | { is: 'judge'; audio: Float32Array };

/** Records ten phrases, one after the other. The recordings are in this component only: when it goes, or the page is hidden, they are gone. */
export function Speak({ phrases, onDone, onCancel }: { phrases: Phrase[]; onDone(items: Item[]): void; onCancel(why?: string): void }) {
  const [step, setStep] = useState<Step>({ is: 'phrase' });
  const [items, setItems] = useState<Item[]>([]);
  const [level, setLevel] = useState(0);
  const [url, setUrl] = useState<string>();
  const recording = useRef<Recording | undefined>(undefined), turn = useRef(0), title = useRef<HTMLHeadingElement>(null);
  const { word } = phrases[items.length]!;

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { title.current?.focus(); }, [items.length]); // the next phrase is read aloud by a screen reader
  useEffect(() => {
    const leave = () => { turn.current++; recording.current?.cancel(); };
    const hide = () => { if (document.hidden) { leave(); onCancel('You left the page, so your recordings are gone. Start again when you are ready.'); } };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); leave(); };
  }, []);

  async function start() {
    const mine = ++turn.current;
    setUrl(undefined); setLevel(0); setStep({ is: 'opening' });
    try {
      let begun = false;
      const r = await record(l => { if (mine !== turn.current) return; if (!begun) { begun = true; setStep({ is: 'recording' }); } setLevel(l); }, LONGEST);
      if (mine !== turn.current) return r.cancel();
      recording.current = r;
      const raw = await r.done;
      if (mine !== turn.current || !raw) return;
      const audio = trim(raw);
      if (!audio) return setStep({ is: 'phrase', problem: 'We could not hear anything. Move closer to the microphone and try again.' });
      setUrl(URL.createObjectURL(new Blob([wav(audio)], { type: 'audio/wav' })));
      setStep({ is: 'judge', audio });
    } catch (e) { if (mine === turn.current) setStep({ is: 'phrase', problem: e instanceof MicError ? MIC[e.problem] : 'Recording did not work in this browser.' }); }
  }
  function judge(audio: Float32Array, sure: boolean) {
    const all = [...items, { word, audio, sure }];
    setUrl(undefined);
    if (all.length === phrases.length) return onDone(all);
    setItems(all); setStep({ is: 'phrase' });
  }

  return (
    <div class="speak">
      <p class="ask">Phrase {items.length + 1} of {TEN}. Say:</p>
      <h3 class="phrase" tabIndex={-1} ref={title} data-word={word}>{phraseOf(word)}</h3>
      {step.is === 'phrase' && <>{step.problem && <p class="problem" role="alert">{step.problem}</p>}<div class="row"><button type="button" class="main" onClick={start}>Record</button></div></>}
      {step.is === 'opening' && <p role="status">Starting the microphone. Please wait…</p>}
      {step.is === 'recording' && (
        <>
          <p role="status"><strong>Speak now.</strong> Then press Stop.</p>
          <meter min={0} max={0.5} value={level} aria-label="Sound level" />
          <button type="button" class="main stop" onClick={() => recording.current?.stop()}>Stop</button>
        </>
      )}
      {step.is === 'judge' && (
        <>
          {url && <audio controls src={url} aria-label="Your recording" />}
          <p>Listen to yourself. Did you say “{word}” right?</p>
          <div class="row">
            <button type="button" class="main" onClick={() => judge(step.audio, true)}>I said it right</button>
            <button type="button" onClick={() => judge(step.audio, false)}>Not sure</button>
            <button type="button" class="quiet" onClick={start}>Record again</button>
          </div>
        </>
      )}
      <button type="button" class="quiet" onClick={() => onCancel()}>Stop and delete these recordings</button>
    </div>
  );
}
