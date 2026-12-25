import { useEffect, useRef, useState } from 'preact/hooks';
import { trim, wav } from './audio.ts';
import { MODEL_CACHE } from './config.ts';
import { Running } from './engine.ts';
import { megabytes, MODELS, modelSize } from './models.ts';
import type { Engine, Model, ModelId } from './models.ts';
import { GROUPS, TARGETS } from './pairs.ts';
import type { Group, Target } from './pairs.ts';
import { canHoldSeveral, isPhoneOrTablet, ModelPool, Stopped } from './pool.ts';
import { MAX_SECONDS, MicError, record } from './recorder.ts';
import type { MicProblem, Recording } from './recorder.ts';
import { clearResults, clearStorage, getMarker, getSeveral, loadSaved, nextTarget, report, save, setMarker, setSeveral, summarise } from './results.ts';
import type { Counts, Device, Marker, ModelResult, Outcome, Saved } from './results.ts';
import { threads } from './threads.ts';

type Status = { is: 'off'; error?: string; note?: string } | { is: 'loading'; engine: Engine; done: number | 'starting' } | { is: 'on'; engine: Engine; note?: string };
type Step = { is: 'word'; problem?: string } | { is: 'opening' } | { is: 'recording' } | { is: 'mark'; sure?: boolean };
type Heard = { model: ModelId } & ({ is: 'waiting' } | { is: 'done'; result: ModelResult } | { is: 'failed'; message: string });

const ENGINES: Record<Engine, string> = { wasm: 'standard', webgpu: 'graphics chip' };
const nameOf = (id: ModelId) => MODELS.find(m => m.id === id)!.name;
const seconds = (ms: number) => `${(ms / 1000).toFixed(ms < 10000 ? 2 : 0)} s`;
const MIC: Record<MicProblem, string> = {
  denied: 'The microphone is blocked. Allow it for this page in your browser settings, then try again.',
  unsupported: 'This browser cannot record sound on this page. Try a recent version of Safari, Chrome, Edge or Firefox.',
  missing: 'No microphone was found. Connect one, then try again.',
  busy: 'The microphone could not start. Close other apps that use it, then try again.',
};
const EMPTY: Saved = { attempts: [], loads: [], crashes: [] };

// The crash marker names the model that is working or, between words, the last one loaded.
let busy: Marker | null = null;
let leaving = false;
const waiting = new Map<ModelId, Engine>();
function writeMarker() {
  if (leaving) return;
  const last = [...waiting].at(-1);
  // A phone may close a page in the background at any time, so that only counts while a model works.
  setMarker(busy ?? (last && !document.hidden ? { model: last[0], engine: last[1], step: 'idle', hidden: false, loaded: waiting.size } : null));
}
const mark = (m: Marker) => { busy = m; writeMarker(); return m; };
/** Hiding the page replaces the marker, so compare what it is about. */
const unmark = (m: Marker) => { if (busy?.model === m.model && busy.step === m.step) { busy = null; writeMarker(); } };
const forget = (id: ModelId) => { waiting.delete(id); writeMarker(); };

const crashed = getMarker(); // left over from last time
if (crashed) { // saved before anything else, in case the page closes again
  const s = loadSaved();
  s.crashes.push(crashed);
  save(s);
  if ((crashed.loaded ?? 1) > 1) setSeveral(false);
}
setMarker(null);
const mobile = isPhoneOrTablet(navigator);
const DOING: Record<Marker['step'], string> = { loading: 'loading', running: 'listening', idle: 'loaded and waiting' };

/** Set by the page below: how many models may be loaded, and what to do when one makes room for another. */
const policy = { several: getSeveral() ?? canHoldSeveral(navigator), replaced: (_: ModelId) => {} };
const pool = new ModelPool<ModelId, Running>(() => (policy.several ? MODELS.length : 1), id => policy.replaced(id));
const AWAY = 60_000;

export function App() {
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [status, setStatus] = useState<Partial<Record<ModelId, Status>>>({});
  const [gpu, setGpu] = useState(false);
  const [engine, setEngine] = useState<Engine>('wasm');
  const [cleared, setCleared] = useState(false);
  const [several, setSeveralNow] = useState(policy.several);
  const setOne = (id: ModelId, s: Status) => setStatus(all => ({ ...all, [id]: s }));
  policy.replaced = id => { forget(id); setOne(id, { is: 'off', note: 'Stopped to make room for another model. Your results are kept.' }); };
  const update = (change: (s: Saved) => Saved) => setSaved(s => { const n = change(s); save(n); return n; });

  useEffect(() => {
    (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu?.requestAdapter().then(a => setGpu(!!a), () => {});
    // Closing the page is not a crash. A crash gives no warning, so the marker stays.
    const leave = () => { leaving = true; setMarker(null); };
    const back = () => { leaving = false; writeMarker(); };
    const hide = () => { if (busy) busy = { ...busy, hidden: document.hidden }; writeMarker(); };
    addEventListener('pagehide', leave); addEventListener('pageshow', back); document.addEventListener('visibilitychange', hide);
    return () => { removeEventListener('pagehide', leave); removeEventListener('pageshow', back); document.removeEventListener('visibilitychange', hide); };
  }, []);

  // Away for a minute: give the memory back, or the phone may close the page. A model that is still loading is left to finish.
  const ready = MODELS.filter(m => status[m.id]?.is === 'on').map(m => m.id);
  useEffect(() => {
    if (several || !ready.length) return;
    let timer = 0;
    const watch = () => {
      clearTimeout(timer);
      if (document.hidden) timer = window.setTimeout(() => {
        if (!document.hidden) return;
        for (const id of ready) { forget(id); void pool.stop(id); setOne(id, { is: 'off', note: 'Stopped because the page was in the background for a minute. This frees memory. Loading again uses the saved copy.' }); }
      }, AWAY);
    };
    watch();
    document.addEventListener('visibilitychange', watch);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', watch); };
  }, [several, ready.join()]);

  async function load(model: Model, wanted: Engine) {
    const start = (on: Engine) => () => {
      const r = new Running(model.id, on, done => setOne(model.id, { is: 'loading', engine: on, done }));
      const now = mark({ model: model.id, engine: on, step: 'loading', hidden: document.hidden, loaded: pool.size + 1 });
      r.ready.then(() => { waiting.delete(model.id); waiting.set(model.id, on); }).finally(() => unmark(now)).catch(() => {});
      return r;
    };
    setOne(model.id, { is: 'loading', engine: wanted, done: 0 });
    try {
      const { engine: on, ready } = await pool.request(model.id, wanted === 'webgpu' ? [start('webgpu'), start('wasm')] : [start('wasm')]);
      const { loadMs, startMs, downloaded } = await ready;
      update(s => ({ ...s, loads: [...s.loads, { model: model.id, engine: on, loadMs, startMs, downloaded: downloaded > 0 }] }));
      setOne(model.id, { is: 'on', engine: on, ...(on !== wanted && { note: 'The graphics chip did not work for this model, so it uses the standard way.' }) });
    } catch (e) { if (!(e instanceof Stopped)) setOne(model.id, { is: 'off', error: (e as Error).message }); } // whoever stopped it has already said so
  }
  function unload(id: ModelId) { forget(id); setOne(id, { is: 'off' }); return pool.stop(id); }
  function chooseSeveral(on: boolean) { policy.several = on; setSeveral(on); setSeveralNow(on); pool.shrink(); }

  async function clearAll() {
    await Promise.all(MODELS.map(m => unload(m.id))); // a worker that is still alive could save files again
    policy.several = canHoldSeveral(navigator);
    setSeveralNow(policy.several);
    clearStorage();
    setSaved(EMPTY);
    try { await caches.delete(MODEL_CACHE); } catch { /* no storage, nothing to delete */ }
    setCleared(true);
  }

  const device: Device = {
    userAgent: navigator.userAgent, webgpu: gpu, threads: threads(),
    ...(typeof (navigator as { deviceMemory?: number }).deviceMemory === 'number' && { deviceMemoryGB: (navigator as { deviceMemory?: number }).deviceMemory! }),
  };
  const on = MODELS.filter(m => status[m.id]?.is === 'on');
  const instead = !several && MODELS.some(m => status[m.id] && status[m.id]!.is !== 'off'); // loading one stops another

  return (
    <>
      <header>
        <svg class="fan" viewBox="0 0 120 62" aria-hidden="true"><path d="M60 60V4M60 60 32 11M60 60 88 11M60 60 12 32M60 60l48-28M4 60a56 56 0 0 1 112 0M24 60a36 36 0 0 1 72 0M44 60a16 16 0 0 1 32 0" /></svg>
        <h1>Speakeasy</h1>
        <p>Speech model trial</p>
      </header>
      <main>
        <p class="lead">You read English words aloud. Speech models in your browser try to hear which word you said. This shows us how good they are, and how fast they run on your device.</p>
        {crashed && (
          <p class="note warn" role="status">
            {crashed.hidden
              ? <>Last time, the page closed in the background while <strong>{nameOf(crashed.model)}</strong> was {DOING[crashed.step]}. The model may have used too much memory.</>
              : <><strong>{nameOf(crashed.model)}</strong> ({ENGINES[crashed.engine]}) probably crashed the page last time, while it was {DOING[crashed.step]}.</>}
            {' '}It has not been loaded again.{crashed.engine === 'webgpu' && ' The page has gone back to the processor.'}{(crashed.loaded ?? 1) > 1 && ` ${crashed.loaded} models were loaded, so the page now keeps only one at a time.`}
          </p>
        )}

        <section aria-labelledby="models">
          <h2 id="models">1. Choose models</h2>
          <p>Nothing is downloaded until you press Load. Each model comes from Hugging Face. The engine that runs it comes from this site ({engine === 'wasm' ? 14 : 27} MB more). Use Wi-Fi if you can.</p>
          {mobile ? <p class="small">On phones and tablets, models run on the processor only: the graphics chip can crash the page.</p> : gpu && (
            <fieldset>
              <legend>Run new models on</legend>
              {(['wasm', 'webgpu'] as const).map(e => (
                <label key={e}><input type="radio" name="engine" checked={engine === e} onChange={() => setEngine(e)} /> {e === 'wasm' ? 'Standard (processor)' : 'Graphics chip (WebGPU)'}</label>
              ))}
            </fieldset>
          )}
          <label class="tick"><input type="checkbox" checked={several} onChange={e => chooseSeveral(e.currentTarget.checked)} /> Keep several models loaded (needs a lot of memory)</label>
          <p class="small">{several ? 'If the page closes by itself, turn this off.' : 'One model is loaded at a time. To compare models, use one, then another: the results of each are kept.'}{' '}On phones and tablets, several models will probably crash the page.</p>
          <ul class="models">
            {MODELS.map(m => <ModelCard key={m.id} model={m} engine={engine} instead={instead} status={status[m.id] ?? { is: 'off' }} crashed={crashed?.model === m.id} load={() => { setCleared(false); void load(m, engine); }} unload={() => void unload(m.id)} />)}
          </ul>
        </section>

        <section aria-labelledby="speak">
          <h2 id="speak">2. Read the word</h2>
          {on.length ? <Speak models={on.map(m => m.id)} saved={saved} engineOf={id => { const s = status[id]; return s?.is === 'on' ? s.engine : 'wasm'; }}
            onAttempt={(target, sure, results) => update(s => ({ ...s, attempts: [...s.attempts, { pair: target.pair.id, index: target.index, sure, results }] }))} />
            : <p>Load at least one model first.</p>}
        </section>

        <Results saved={saved} device={device} />

        <section aria-labelledby="privacy">
          <h2 id="privacy">Privacy</h2>
          <ul>
            <li>Your recordings never leave this device. They are kept in memory for the current word only, and are never saved.</li>
            <li>The microphone is on only while you record.</li>
            <li>When you load a model, its files come from Hugging Face, a site that shares models. Like any website, it then sees your IP address and browser type, and which site asked. It gets nothing else from this page.</li>
            <li>The company that hosts this site (Cloudflare) also sees your IP address when you open it, as with any website. Some browsers may send it a technical report if a connection fails. These reports never contain recordings or results.</li>
            <li>There are no cookies, no accounts and no tracking.</li>
            <li>Your results and the model files are saved in this browser only. Nobody gets the results unless you share them.</li>
          </ul>
          <div class="row">
            <button type="button" disabled={!saved.attempts.length && !saved.loads.length && !saved.crashes.length} onClick={() => { if (confirm('Delete your results? The models stay.')) { clearResults(); setSaved(EMPTY); } }}>Clear results only</button>
            <button type="button" onClick={() => { if (confirm('Delete your results and the downloaded models?')) void clearAll(); }}>Clear everything</button>
          </div>
          {cleared && <p role="status">Everything this page had saved has been deleted.</p>}
        </section>
      </main>
      <footer><a href="./third-party.txt">Software and font licences</a></footer>
    </>
  );
}

function ModelCard({ model, engine, instead, status, crashed, load, unload }: { model: Model; engine: Engine; instead: boolean; status: Status; crashed: boolean; load(): void; unload(): void }) {
  const size = modelSize(model, status.is === 'off' ? engine : status.engine);
  return (
    <li>
      <h3>{model.name} <span class="size">{megabytes(size)}</span></h3>
      <p>{model.about}</p>
      {crashed && status.is === 'off' && <p class="problem">This model probably crashed the page last time.</p>}
      {status.is === 'off' && (
        <>
          {status.error && <p class="problem" role="alert">It could not be loaded. {status.error}</p>}
          {status.note && <p role="status">{status.note}</p>}
          <button type="button" onClick={load} aria-label={`${instead ? 'Use' : 'Load'} ${model.name}, ${megabytes(size)}`}>{instead ? 'Use this model' : crashed || status.error ? 'Try again' : status.note ? 'Load again' : 'Load'}</button>
        </>
      )}
      {status.is === 'loading' && (
        <>
          <progress max={size} value={status.done === 'starting' ? size : status.done} aria-label={`Loading ${model.name}`} />
          <p role="status">{status.done === 'starting' ? 'Files checked. Starting…' : status.done ? `Getting files: ${megabytes(status.done)} of ${megabytes(size)}` : 'Waiting…'}</p>
        </>
      )}
      {status.is === 'on' && (
        <>
          <p class="ready"><strong>Ready</strong> ({ENGINES[status.engine]})</p>
          {status.note && <p>{status.note}</p>}
          <button type="button" class="quiet" onClick={unload} aria-label={`Stop ${model.name}`}>Stop</button>
        </>
      )}
      <p class="small">From huggingface.co/{model.repo}, licence {model.licence}</p>
    </li>
  );
}

function Speak({ models, saved, engineOf, onAttempt }: { models: ModelId[]; saved: Saved; engineOf(id: ModelId): Engine; onAttempt(t: Target, sure: boolean, results: ModelResult[]): void }) {
  const tried = () => saved.attempts.filter(a => a.results.some(r => models.includes(r.model))); // each model gets all the words
  const [target, setTarget] = useState<Target>(() => nextTarget(TARGETS, tried()));
  const [step, setStep] = useState<Step>({ is: 'word' });
  const [level, setLevel] = useState(0);
  const [url, setUrl] = useState<string>();
  const [heard, setHeard] = useState<Heard[]>([]);
  const recording = useRef<Recording | undefined>(undefined);
  const turn = useRef(0);
  const word = target.pair.words[target.index];
  const checked = heard.length > 0 && heard.every(h => h.is !== 'waiting');

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => {
    const drop = () => { if (document.hidden) { turn.current++; recording.current?.cancel(); recording.current = undefined; setStep(s => (s.is === 'recording' || s.is === 'opening' ? { is: 'word', problem: 'Recording stopped because you left the page.' } : s)); } };
    document.addEventListener('visibilitychange', drop); addEventListener('pagehide', drop);
    return () => { document.removeEventListener('visibilitychange', drop); removeEventListener('pagehide', drop); turn.current++; recording.current?.cancel(); };
  }, []);
  // Saved once, when the models have finished and the reader has said how it went.
  const sure = step.is === 'mark' ? step.sure : undefined;
  useEffect(() => {
    if (sure === undefined || !checked) return;
    const results = heard.flatMap(h => (h.is === 'done' ? [h.result] : []));
    if (results.length) onAttempt(target, sure, results);
  }, [sure, checked]);

  async function start() {
    const mine = ++turn.current;
    setUrl(undefined); setHeard([]); setLevel(0); setStep({ is: 'opening' });
    try {
      let begun = false;
      const r = await record(l => { if (mine !== turn.current) return; if (!begun) { begun = true; setStep({ is: 'recording' }); } setLevel(l); });
      if (mine !== turn.current) { r.cancel(); return; } // the page was hidden while the microphone was starting
      recording.current = r;
      const raw = await r.done;
      if (mine !== turn.current || !raw) return;
      recording.current = undefined;
      const audio = trim(raw);
      if (!audio) { setStep({ is: 'word', problem: 'We could not hear anything. Move closer to the microphone and try again.' }); return; }
      setUrl(URL.createObjectURL(new Blob([wav(audio)], { type: 'audio/wav' })));
      setHeard(models.map(model => ({ model, is: 'waiting' })));
      setStep({ is: 'mark' });
      for (const model of models) void listen(model, audio, mine);
    } catch (e) {
      if (mine === turn.current) setStep({ is: 'word', problem: e instanceof MicError ? MIC[e.problem] : 'Recording did not work in this browser.' });
    }
  }

  async function listen(model: ModelId, audio: Float32Array, mine: number) {
    const set = (h: Heard) => { if (mine === turn.current) setHeard(all => all.map(x => (x.model === model ? h : x))); };
    const engine = engineOf(model);
    try {
      await pool.use(model, async r => {
        if (mine !== turn.current) return;
        const now = mark({ model, engine, step: 'running', hidden: document.hidden, loaded: pool.size });
        try {
          const { ms, answer } = await r.run(audio, target.pair.words);
          const outcome: Outcome = answer.heard === null ? 'neither' : answer.heard === target.index ? 'right' : 'other';
          set({ model, is: 'done', result: { model, engine, outcome, text: answer.text.slice(0, 60), ms, ...(answer.margin !== undefined && { margin: answer.margin, fit: answer.fit! }) } });
        } finally { unmark(now); }
      });
    } catch (e) { set({ model, is: 'failed', message: (e as Error).message }); }
  }
  function next() { turn.current++; setUrl(undefined); setHeard([]); setStep({ is: 'word' }); setTarget(t => nextTarget(TARGETS, tried(), t)); }

  return (
    <div class="speak">
      <p class="ask">Say this word once:</p>
      <p class="word" data-word={word.text} data-pair={target.pair.id}>{word.text}</p>
      {step.is === 'word' && (
        <>
          {step.problem && <p class="problem" role="alert">{step.problem}</p>}
          <div class="row"><button type="button" class="main" onClick={start}>Record</button><button type="button" class="quiet" onClick={next}>Skip</button></div>
          <p class="small">Your browser will ask to use the microphone. Recording stops after {MAX_SECONDS} seconds.</p>
        </>
      )}
      {step.is === 'opening' && <p role="status">Starting the microphone. Please wait…</p>}
      {step.is === 'recording' && (
        <>
          <p role="status"><strong>Speak now.</strong> Then press Stop.</p>
          <meter min={0} max={0.5} value={level} aria-label="Sound level" />
          <button type="button" class="main stop" onClick={() => recording.current?.stop()}>Stop</button>
        </>
      )}
      {step.is === 'mark' && (
        <>
          {url && <audio controls src={url} aria-label="Your recording" />}
          {step.sure === undefined ? (
            <>
              <p>Listen to yourself. Did you say “{word.text}” correctly?</p>
              <div class="row">
                <button type="button" class="main" onClick={() => setStep({ is: 'mark', sure: true })}>I said it right</button>
                <button type="button" onClick={() => setStep({ is: 'mark', sure: false })}>Not sure</button>
                <button type="button" class="quiet" onClick={start}>Record again</button>
              </div>
            </>
          ) : (
            <>
              <ul class="heard" aria-live="polite">
                {heard.map(h => <li key={h.model}><span>{nameOf(h.model)}</span> <HeardText heard={h} target={target} /></li>)}
              </ul>
              <button type="button" class="main" disabled={!checked} onClick={next}>Next word</button>
            </>
          )}
        </>
      )}
      <p class="small">Words done: {saved.attempts.length}. You can stop at any time.</p>
    </div>
  );
}

function HeardText({ heard: h, target }: { heard: Heard; target: Target }) {
  if (h.is === 'waiting') return <span>Listening…</span>;
  if (h.is === 'failed') return <span class="problem">Failed: {h.message}</span>;
  const { outcome, text, model, ms } = h.result;
  const said = outcome === 'neither' ? null : target.pair.words[outcome === 'right' ? target.index : target.index ? 0 : 1].text;
  return (
    <span data-outcome={outcome}>
      <strong class={outcome}>{said ? `Heard: ${said}` : 'Heard: neither word'}</strong>
      <span class="small">{text ? (model === 'ipa' ? `Sounds: ${text}` : `Text: ${text}`) : 'It heard nothing'} · {seconds(ms)}</span>
    </span>
  );
}

function Results({ saved, device }: { saved: Saved; device: Device }) {
  const [sureOnly, setSureOnly] = useState(true);
  const [showing, setShowing] = useState(false);
  const [copied, setCopied] = useState('');
  const lines = summarise(saved, sureOnly);
  const text = showing ? report(saved, device) : '';
  useEffect(() => setCopied(''), [saved]);

  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied('Copied.'); } catch { setCopied('Copying did not work. Select the text above and copy it, or download the file.'); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'speakeasy-trial-results.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  const cells = (c: Counts | undefined) => (c ? <><td>{c.right}</td><td>{c.other}</td><td>{c.neither}</td></> : <><td>–</td><td>–</td><td>–</td></>);

  return (
    <section aria-labelledby="results">
      <h2 id="results">3. Results</h2>
      {!lines.length && !saved.attempts.length ? <p>Your results will appear here.</p> : (
        <>
          <label class="tick"><input type="checkbox" checked={sureOnly} onChange={e => setSureOnly(e.currentTarget.checked)} /> Count only the words I said right</label>
          {lines.map(l => (
            <div class="result" key={l.model + l.engine} data-model={l.model}>
              <h3>{nameOf(l.model)} <span class="size">{ENGINES[l.engine]}</span></h3>
              <p>Time for one recording: {l.right + l.other + l.neither ? seconds(l.medianMs) : '–'}.{l.load && ` Loading: ${seconds(l.load.loadMs)}${l.load.downloaded ? ' with download' : ''}, of which starting: ${seconds(l.load.startMs)}.`}</p>
              <table>
                <thead><tr><th scope="col">Sounds</th><th scope="col">Right</th><th scope="col">Other word</th><th scope="col">Neither</th></tr></thead>
                <tbody>
                  <tr class="total"><th scope="row">All</th>{cells(l)}</tr>
                  {(Object.keys(l.groups) as Group[]).map(g => <tr key={g}><th scope="row">{GROUPS[g]}</th>{cells(l.groups[g])}</tr>)}
                </tbody>
              </table>
            </div>
          ))}
          <p class="small">“Right” means the model heard the word on the screen. “Other word” means it heard the other word of the pair.</p>
        </>
      )}
      {(saved.attempts.length > 0 || saved.loads.length > 0 || saved.crashes.length > 0) && (
        <>
          <button type="button" aria-expanded={showing} onClick={() => setShowing(!showing)}>{showing ? 'Hide results to share' : 'Share results'}</button>
          {showing && (
            <>
              <p>This is everything you would share. It includes your browser type, but no sound and no name.</p>
              <pre tabIndex={0} aria-label="Results to share">{text}</pre>
              <div class="row"><button type="button" class="main" onClick={copy}>Copy results</button><button type="button" onClick={download}>Download as JSON</button></div>
              <p role="status">{copied}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
