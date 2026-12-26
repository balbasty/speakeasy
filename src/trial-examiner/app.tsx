import { useEffect, useState } from 'preact/hooks';
import content from '#content/gese-7';
import type { Exam } from '../app/lib/types.ts';
import { Header, seconds, Share } from '../page.tsx';
import { megabytes, MODELS } from '../models.ts';
import { explain } from '../errors.ts';
import { threads } from '../threads.ts';
import type { SafeExaminer } from '../understand/examiner.ts';
import { deleteModels, readStatus, sizeOf, SPEECH, speechIn, STATUS_PATH } from '../understand/models.ts';
import type { Speech } from '../understand/models.ts';
import { crashed, load, onNews, onState, stop, watchPage } from './live.ts';
import { clearResults, clearStorage, EMPTY, getChoice, getOneThread, loadSaved, noted, report, save, setChoice, STEPS, summarise } from './results.ts';
import type { Choice, Marker, Saved } from './results.ts';
import { DOING, Talk } from './talk.tsx';

type Status = { is: 'off'; error?: string } | { is: 'loading'; share: number } | { is: 'on'; examiner: SafeExaminer };
const exam = content as Exam;
const ENGINE = 14e6; // the engine's own file
const nameOf = (s: Speech) => MODELS.find(m => m.id === s)!.name;
const kept = (c: Choice) => (c.together ? 'both kept loaded' : 'one at a time');
const total = (s: Speech) => sizeOf('hear', s) + sizeOf('match', s);
const WHILE: Record<Marker['step'], string> = { ...DOING, record: 'recording', idle: 'loaded and waiting' };

export function App() {
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [wish, setOwn] = useState(getChoice);
  const [offered, setOffered] = useState<Speech[] | null>(null); // null: not known yet
  const none = offered?.length === 0, choice = offered?.length && !offered.includes(wish.speech) ? { ...wish, speech: offered[0]! } : wish;
  const [status, setStatus] = useState<Status>({ is: 'off' });
  const [again, setAgain] = useState(false); // starting again after a failure
  const [cleared, setCleared] = useState(false);
  const update = (change: (s: Saved) => Saved) => setSaved(s => { const n = change(s); save(n); return n; });
  const choose = (more: Partial<Choice>) => { const c = { ...choice, ...more }; setOwn(c); setChoice(c); };
  useEffect(watchPage, []);
  useEffect(() => onState(s => setAgain(s.recovering)), []);
  useEffect(() => onNews((news, now, n) => {
    update(s => { const starts = noted(s.starts, news, now.speech, n); return starts === s.starts ? s : { ...s, starts: starts.slice(-200) }; });
    if (news.is === 'works') setOwn(c => { if (c.speech !== now.speech || c.together === now.together) return c; setChoice(now); return now; }); // it only worked one at a time
  }), []);
  useEffect(() => { void fetch(`./${STATUS_PATH}`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(readStatus).catch(() => null).then(s => setOffered(speechIn(s))); }, []);

  async function begin() {
    setCleared(false); setStatus({ is: 'loading', share: 0 });
    try {
      const { examiner, load: l } = await load(choice, share => setStatus(s => (s.is === 'loading' ? { is: 'loading', share } : s)));
      update(s => ({ ...s, loads: [...s.loads, l] }));
      setStatus({ is: 'on', examiner });
    } catch (e) { setStatus(s => (s.is === 'loading' ? { is: 'off', error: explain(e) } : s)); } // stopped by hand: already off
  }
  function end() { setStatus({ is: 'off' }); return stop(); }
  async function clearAll() {
    await end(); // a worker that is still alive could save files again
    clearStorage();
    setSaved(EMPTY); setOwn(getChoice());
    try { await deleteModels(); } catch { /* no storage, nothing to delete */ }
    setCleared(true);
  }

  const size = total(choice.speech), done = status.is === 'loading' ? status.share : 0;
  const some = saved.attempts.length > 0 || saved.loads.length > 0 || saved.crashes.length > 0 || saved.starts.length > 0;
  return (
    <>
      <Header sub="Examiner trial" />
      <main>
        <p class="lead">You speak, and small models in your browser choose what the examiner says next. This shows us how often they choose well, and how fast they run on your device.</p>
        <p><a href="./trial">Back to the speech model trial</a> <a href="./trial-chat">On a computer: try a large model that makes its own replies</a></p>
        {crashed && (
          <p class="note warn" role="status">
            The page probably {crashed.hidden ? 'closed in the background' : 'crashed'} last time, while it was {WHILE[crashed.step]}. It used <strong>{nameOf(crashed.speech)}</strong>, {kept(crashed)}. Nothing has been loaded again.
            {crashed.speech === 'moonshine-base' ? ' Moonshine tiny needs less memory.' : crashed.together ? ' You can try without keeping both models loaded.' : ''}
          </p>
        )}

        <section aria-labelledby="models">
          <h2 id="models">1. Load the models</h2>
          {!offered && <p role="status">Checking which models are available…</p>}
          {none && <p class="note" role="status">The models are not available at the moment, so you cannot try the examiner now. Please come back later.</p>}
          {!!offered?.length && <>
          <p>Nothing is downloaded until you press Load. Everything comes from this site. Use Wi-Fi if you can.</p>
          {offered.length < SPEECH.length && <p>{SPEECH.filter(s => !offered.includes(s)).map(nameOf).join(' and ')} is not available at the moment.</p>}
          <fieldset disabled={status.is !== 'off'}>
            <legend>Speech model: writes down your words</legend>
            {offered.map(s => <label key={s}><input type="radio" name="speech" checked={choice.speech === s} onChange={() => choose({ speech: s })} /> {nameOf(s)} ({megabytes(sizeOf('hear', s))})</label>)}
          </fieldset>
          <p>The second model, e5-small ({megabytes(sizeOf('match', choice.speech))}), compares your words with example questions.</p>
          <label class="tick"><input type="checkbox" disabled={status.is !== 'off'} checked={choice.together} onChange={e => choose({ together: e.currentTarget.checked })} /> Keep both models loaded</label>
          <p class="small">{choice.together ? 'Faster. If the page closes by itself, turn this off or use Moonshine tiny.' : 'The models take turns in memory. Each reply then takes much longer.'}</p>
          {status.is === 'off' && (
            <>
              {status.error && <p class="problem" role="alert">The models could not be loaded. {status.error}</p>}
              <button type="button" class="main" onClick={() => void begin()}>Load ({megabytes(size)})</button>
              <p class="small">The engine that runs them is {megabytes(ENGINE)} more. The next time, the models come from this device.</p>
            </>
          )}
          {status.is === 'loading' && (
            <>
              <progress max={1} value={done} aria-label="Loading the models" />
              <p role="status">{again ? 'Starting again in a simpler mode. This takes a moment.' : done >= 0.99 ? 'Starting…' : done ? `Getting files: ${megabytes(done * size)} of ${megabytes(size)}` : 'Waiting…'}</p>
              <button type="button" class="quiet" onClick={() => void end()}>Stop</button>
            </>
          )}
          {status.is === 'on' && <><p class="ready" role="status"><strong>Ready</strong></p><p>To change the models, stop these first.</p><button type="button" class="quiet" onClick={() => void end()}>Stop the models</button></>}
          </>}
        </section>

        <section aria-labelledby="talk">
          <h2 id="talk">2. Talk to the examiner</h2>
          {!exam ? <p>There is no exam content.</p> : status.is !== 'on' ? <p>{none ? 'This needs the models, which are not available at the moment.' : 'Load the models first.'}</p> : (
            <Talk exam={exam} examiner={status.examiner} choice={choice} onAttempt={a => update(s => ({ ...s, attempts: [...s.attempts, a] }))}
              onChange={(old, now) => update(s => ({ ...s, attempts: s.attempts.map(a => (a === old ? now : a)) }))} />
          )}
        </section>

        <Results saved={saved} some={some} />

        <section aria-labelledby="privacy">
          <h2 id="privacy">Privacy</h2>
          <ul>
            <li>Your recordings never leave this device. Each one is kept in memory until its words are written down, and is never saved.</li>
            <li>The microphone is on only while you record.</li>
            <li>This page contacts no other site: the models, the engine and the examiner’s voice all come from this one.</li>
            <li>The company that hosts this site (Cloudflare) sees your IP address when you open it, as with any website. Some browsers may send it a technical report if a connection fails. These reports never contain recordings or results.</li>
            <li>There are no cookies, no accounts and no tracking.</li>
            <li>Your results, the words the model wrote down, your choice of models, problems with starting the models, and the model files are saved in this browser only. Nobody gets the results unless you share them. The words are left out unless you tick a box.</li>
            <li>“Delete everything” in the app’s settings deletes all this too.</li>
          </ul>
          <div class="row">
            <button type="button" disabled={!some} onClick={() => { if (confirm('Delete your results? The models stay.')) { clearResults(); setSaved(EMPTY); } }}>Clear results only</button>
            <button type="button" onClick={() => { if (confirm('Delete your results and the downloaded models?')) void clearAll(); }}>Clear everything</button>
          </div>
          {cleared && <p role="status">Everything this page had saved has been deleted.</p>}
        </section>
      </main>
      <footer><a href="./third-party.txt">Software, model and font licences</a></footer>
    </>
  );
}

function Results({ saved, some }: { saved: Saved; some: boolean }) {
  const [words, setWords] = useState(false);
  const memory = (navigator as { deviceMemory?: number }).deviceMemory;
  const device = { userAgent: navigator.userAgent, threads: getOneThread() ? 1 : threads(), crossOriginIsolated, serviceWorker: !!navigator.serviceWorker?.controller, ...(typeof memory === 'number' && { deviceMemoryGB: memory }) };
  return (
    <section aria-labelledby="results">
      <h2 id="results">3. Results</h2>
      {!some && <p>Your results will appear here.</p>}
      {summarise(saved).map(s => (
        <div class="result" key={s.speech + s.together} data-choice={`${s.speech} ${s.together ? 'together' : 'apart'}`}>
          <h3>{nameOf(s.speech)} <span class="size">{kept(s)}</span></h3>
          <table>
            <tbody>
              {([['Turns', s.turns], ['Answered by itself: good', s.good], ['Answered by itself: not good', s.bad], ['Asked you to tap', s.asked], ['… and guessed the right one', s.guessed], ['Heard no words', s.nothing], ['Did not work', s.problems]] as const).map(([name, n]) => <tr key={name}><th scope="row">{name}</th><td>{n}</td></tr>)}
              <tr class="total"><th scope="row">Usual time to choose</th><td>{s.turns > s.problems ? seconds(s.ms) : '–'}</td></tr>
              {STEPS.map(x => s.times[x] !== undefined && <tr key={x}><th scope="row">of which {DOING[x]}</th><td>{seconds(s.times[x]!)}</td></tr>)}
              {s.load && <tr><th scope="row">Loading{s.load.downloaded ? ', with download' : ', from this device'}</th><td>{seconds(s.load.ms)}</td></tr>}
            </tbody>
          </table>
        </div>
      ))}
      {some && (
        <Share text={() => report(saved, device, words)} file="speakeasy-examiner-results.json">
          <p>This is everything you would share. It includes your browser type, but no sound and no name.</p>
          <label class="tick"><input type="checkbox" checked={words} onChange={e => setWords(e.currentTarget.checked)} /> Include the words the model wrote down</label>
          <p class="small">These are your own words, as the model heard them. Look at them before you share.</p>
        </Share>
      )}
    </section>
  );
}
