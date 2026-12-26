import { useEffect, useRef, useState } from 'preact/hooks';
import { stayAwake } from '../app/lib/wake.ts';
import { alone } from '../check/alone.ts';
import { describe } from '../errors.ts';
import { megabytes } from '../models.ts';
import { Header, seconds, Share } from '../page.tsx';
import { decode, getClips } from './clips.ts';
import { BITS, download, ENGINE, isKept, removeFiles, sizeOf } from './files.ts';
import { MOST_ROUNDS, phrasesFor, sides, TEN } from './phrases.ts';
import { LONGEST } from '../check/protocol.ts';
import { clearStorage, getSettings, loadRounds, report, saveRounds, setMark, setSettings, usual, WHILE } from './results.ts';
import type { Mark, Round, Said, Settings, Stage } from './results.ts';
import { leftover, runRound } from './run.ts';
import type { Item, Why } from './run.ts';
import { Speak } from './speak.tsx';
import { Checker, passed } from '../check/start.ts';
import type { Test } from '../check/start.ts';

type Model = { is: 'looking' | 'none' | 'ready'; error?: string } | { is: 'getting'; bytes: number };
interface Now { part: 1 | 2; round: number; of: number; stage: Stage | 'clips' | 'rest'; done: number }
const REST = 3000; // the browser needs a moment to give the memory back
const wait = (ms: number, signal: AbortSignal) => new Promise<void>(r => { const t = setTimeout(r, ms); signal.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true }); });
const DOING: Record<Now['stage'], string> = { clips: 'Getting our recordings', open: 'Opening the worker and testing it', files: 'Checking the model files', start: 'Starting the model', words: 'Listening to the phrases', rest: 'Giving the memory back' };
const ENDED: Record<Round['end'], string> = { done: 'finished', stopped: 'stopped by you', hidden: 'stopped, because you left the page', failed: 'failed', closed: 'the page closed' };
const nameOf = (s: Settings) => `${s.bits}-bit, ${s.pieces ? 'piece by piece' : 'in one go'}`;

export function App() {
  const [test, setTest] = useState<Test | { problem: string } | null>(null);
  const [crash, setCrash] = useState<Mark>();
  const [rounds, setRounds] = useState<Round[]>(loadRounds);
  const [settings, setOwn] = useState(getSettings);
  const [model, setModel] = useState<Model>({ is: 'looking' });
  const [now, setNow] = useState<Now | null>(null);
  const [wanted, setWanted] = useState(MOST_ROUNDS);
  const [speaking, setSpeaking] = useState(false);
  const [note, setNote] = useState<{ part: 1 | 2; text: string }>();
  const [cleared, setCleared] = useState('');
  const work = useRef<AbortController | null>(null), getting = useRef<AbortController | null>(null);
  const add = (r: Round) => setRounds(all => { const next = [...all, r]; saveRounds(next); return next; });
  const choose = (more: Partial<Settings>) => { const s = { ...settings, ...more }; setOwn(s); setSettings(s); };

  async function check() {
    setTest(null);
    try { const { checker, test: t } = await Checker.open(); checker?.end(); setTest(t); } catch (e) { setTest({ problem: describe(e) }); }
  }
  useEffect(() => {
    void leftover().then(m => { if (m) { setCrash(m); add({ bits: m.bits, pieces: m.pieces, part: m.part, round: m.round, end: 'closed', stage: m.stage, done: m.done, words: [] }); } });
    void check();
    // Hidden or left: the worker ends at once. That is not a crash, so the mark goes too.
    const end = () => { if (work.current) { work.current.abort('hidden' satisfies Why); setMark(null); } }, hide = () => { if (document.hidden) end(); };
    document.addEventListener('visibilitychange', hide); addEventListener('pagehide', end);
    return () => { document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', end); };
  }, []);
  useEffect(() => { let on = true; setModel({ is: 'looking' }); void isKept(settings.bits).then(k => { if (on) setModel({ is: k ? 'ready' : 'none' }); }); return () => { on = false; }; }, [settings.bits]);

  async function get() {
    const stop = getting.current = new AbortController(), sleep = stayAwake(); let shown = 0;
    setCleared(''); setModel({ is: 'getting', bytes: 0 });
    try {
      await download(settings.bits, bytes => { if (bytes - shown > 1e6) { shown = bytes; setModel({ is: 'getting', bytes }); } }, stop.signal);
      if (!await isKept(settings.bits)) throw new Error('This browser did not keep the model. Private windows often do not.');
      setModel({ is: 'ready' });
    } catch (e) { setModel({ is: 'none', ...(!stop.signal.aborted && { error: describe(e) }) }); } finally { sleep(); getting.current = null; }
  }
  async function remove() {
    try { await removeFiles(); setCleared('The model has been removed.'); } catch { setCleared('The model could not be removed. Try “Delete everything” in the app’s settings.'); }
    setModel({ is: 'none' });
  }

  /** Runs `body` alone in all tabs, with the screen on, until it ends, somebody presses Stop, or the page is hidden. */
  async function busy(part: 1 | 2, body: (signal: AbortSignal) => Promise<void>) {
    if (work.current) return;
    const { signal } = work.current = new AbortController(), sleep = stayAwake();
    setNote(undefined); setCrash(undefined); setCleared('');
    try { await alone(() => body(signal)); } catch (e) { if (!signal.aborted) setNote({ part, text: describe(e) }); }
    finally {
      sleep(); work.current = null; setNow(null);
      if (signal.reason === 'hidden') setNote({ part, text: 'You left the page, so the test stopped. Keep this page open while it runs.' });
      void isKept(settings.bits).then(k => setModel({ is: k ? 'ready' : 'none' }));
    }
  }
  /** False when there is no point in another round. */
  async function one(part: 1 | 2, round: number, of: number, items: Item[], signal: AbortSignal) {
    const r = await runRound(part, round, settings, items, signal, (stage, done) => setNow({ part, round, of, stage, done }), setTest);
    add(r);
    if (r.end === 'failed') setNote({ part, text: `Round ${round} failed while it was ${WHILE[r.stage!]}: ${r.message}` });
    return r.end === 'done';
  }
  const listen = () => busy(1, async signal => {
    setNow({ part: 1, round: 1, of: wanted, stage: 'clips', done: 0 });
    const clips = await getClips(wanted, signal);
    for (let i = 0; i < wanted && !signal.aborted; i++) {
      if (!await one(1, i + 1, wanted, await decode(clips[i]!), signal)) break;
      if (i + 1 < wanted) { setNow({ part: 1, round: i + 1, of: wanted, stage: 'rest', done: TEN }); await wait(REST, signal); }
    }
  });
  const go = rounds.filter(r => r.part === 2 && r.end === 'done').length;
  const hear = (items: Item[]) => { setSpeaking(false); void busy(2, async signal => { await one(2, 1, 1, items, signal); }); };

  const safe = !!test && 'page' in test && passed(test), ready = safe && model.is === 'ready' && !now && !speaking, size = megabytes(sizeOf(settings.bits) + ENGINE);
  const why = !safe ? 'This needs the safety test to pass first.' : model.is !== 'ready' ? 'Download the model first.' : '', last = rounds.findLast(r => r.part === 2 && r.words.length > 0), fixed = !!now || speaking || model.is === 'getting';
  const running = (part: 1 | 2) => now?.part === part && (
    <>
      <p role="status">{now.of > 1 && `Round ${now.round} of ${now.of}. `}{DOING[now.stage]}…</p>
      <progress max={now.of * TEN} value={(now.round - 1) * TEN + now.done} aria-label="Phrases heard" />
      <p class="small">Keep this page open. The screen should stay on by itself.</p>
      <button type="button" class="quiet" onClick={() => work.current?.abort('stopped' satisfies Why)}>Stop</button>
    </>
  );
  const said = (part: 1 | 2) => note?.part === part && <p class="problem" role="alert">{note.text}</p>;
  return (
    <>
      <Header sub="Check trial" />
      <main>
        <p class="lead">Can your phone or computer run a large model that hears sounds? This page finds out. It is a test for us, not an exercise for you.</p>
        {crash && (
          <div class="note warn" role="status" data-crash={crash.stage}>
            <p><strong>The last round did not finish.</strong> The page closed or crashed in Part {crash.part}, round {crash.round}, while it was {WHILE[crash.stage]}{crash.stage === 'words' && ` (${crash.done} of ${TEN} done)`}. It used the model {nameOf(crash)}. This is useful to know, so we wrote it down in the results.</p>
            <p>Nothing has been started again. {crash.part === 1 ? 'You can try again:' : 'Your recordings are gone. You can try again in Part 2.'}</p>
            {crash.part === 1 && <button type="button" disabled={!ready} onClick={() => void listen()}>Try again</button>}{crash.part === 1 && why && <p class="small">{why}</p>}
          </div>
        )}

        <section aria-labelledby="safety">
          <h2 id="safety">Safety test</h2>
          <p>The model runs in a closed box in your browser. First we test that the box is really closed.</p>
          {!test && <p role="status">Testing…</p>}
          {test && 'problem' in test && <p class="problem" role="alert">The test could not run. {test.problem}</p>}
          {test && 'page' in test && (
            <>
              <ul class="tests">
                {([['The box cannot contact any site', test.network], ['The box cannot run text as a program', test.text], ['The box cannot reach what is saved in your browser', !test.left.length], ['This page cannot run the model outside the box', test.page]] as const).map(([name, ok]) => <li key={name}>{name}: <strong class={ok ? 'right' : 'other'}>{ok ? 'OK' : 'failed'}</strong></li>)}
              </ul>
              {safe ? <p class="ready" role="status"><strong>Passed.</strong> The test runs again before every round.</p> : <p class="problem" role="alert">The test failed, so you cannot download, listen or record here. Reload the page. If it fails again, please tell us.</p>}
            </>
          )}
          {test && !safe && <button type="button" onClick={() => void check()}>Test again</button>}
        </section>

        <section aria-labelledby="model">
          <h2 id="model">The model</h2>
          {model.is === 'ready'
            ? <p class="ready" role="status"><strong>The model is on this device.</strong></p>
            : <p>You need to download {size} once. Use Wi-Fi. Nothing is downloaded until you tap.</p>}
          {model.is === 'none' && <>{model.error && <p class="problem" role="alert">{model.error}</p>}<button type="button" class="main" disabled={!safe || !!now} onClick={() => void get()}>Download ({size})</button><p class="small">If it stops, tap again: it goes on from where it was.</p></>}
          {model.is === 'getting' && (
            <>
              <progress max={sizeOf(settings.bits)} value={model.bytes} aria-label="Downloading the model" />
              <p class="count">{megabytes(model.bytes)} of {megabytes(sizeOf(settings.bits))}. Keep this page open.</p>
              <button type="button" class="quiet" onClick={() => getting.current?.abort()}>Stop</button>
            </>
          )}
          {(model.is === 'ready' || model.is === 'none') && <div class="row"><button type="button" class="quiet" disabled={fixed} onClick={() => void remove()}>Remove the model</button></div>}
          {cleared && <p role="status">{cleared}</p>}
          <fieldset disabled={fixed}>
            <legend>For our tests: leave these as they are, unless we ask you</legend>
            {BITS.map(b => <label key={b}><input type="radio" name="bits" checked={settings.bits === b} onChange={() => choose({ bits: b })} /> {b === '8' ? 'Usual model, 8-bit' : 'Smaller but slower, 4-bit'} ({megabytes(sizeOf(b))})</label>)}
            <label><input type="checkbox" checked={settings.pieces} onChange={e => choose({ pieces: e.currentTarget.checked })} /> Read the model piece by piece (needs less memory)</label>
          </fieldset>
        </section>

        <section aria-labelledby="part1">
          <h2 id="part1">Part 1: no voice needed</h2>
          <p>The model listens to our own recordings. You hear nothing and say nothing. Each round loads the model, plays it ten phrases and closes it again.</p>
          <p>If the page closes by itself, open it again. It will tell you what happened.</p>
          {said(1)}
          {running(1) || (
            <>
              <label for="rounds">How many rounds?</label>
              <select id="rounds" value={wanted} disabled={!!now} onChange={e => setWanted(Number(e.currentTarget.value))}>{[1, 3, 5, MOST_ROUNDS].map(n => <option key={n} value={n}>{n === 1 ? '1 round' : `${n} rounds`}</option>)}</select>
              <div class="row"><button type="button" class="main" disabled={!ready} onClick={() => void listen()}>Start Part 1</button></div>
              {why && <p class="small">{why}</p>}
              <p class="small">You need a connection to start, not after that.</p>
            </>
          )}
          <Rounds rounds={rounds.filter(r => r.part === 1)} />
        </section>

        <section aria-labelledby="part2">
          <h2 id="part2">Part 2: with your voice</h2>
          {said(2)}
          {running(2) || (speaking ? <Speak phrases={phrasesFor(go)} onDone={hear} onCancel={text => { setSpeaking(false); if (text) setNote({ part: 2, text }); }} /> : (
            <>
              <p>You say ten short phrases, such as “Say fish again.” Then the model listens to all ten.</p>
              <p class="small">Your browser will ask to use the microphone. Each recording stops after {LONGEST} seconds. It stays in memory, is never saved, and is gone when you leave the page.</p>
              <div class="row"><button type="button" class="main" disabled={!ready} onClick={() => { setNote(undefined); setCrash(undefined); setSpeaking(true); }}>Start Part 2</button></div>
              {why && <p class="small">{why}</p>}
            </>
          ))}
          {last && !speaking && now?.part !== 2 && <Heard round={last} />}
          <Rounds rounds={rounds.filter(r => r.part === 2)} />
        </section>

        <section aria-labelledby="results">
          <h2 id="results">Results</h2>
          {!rounds.length ? <p>Your results will appear here.</p> : (
            <>
              <p>Rounds: {rounds.length}. Finished: {rounds.filter(r => r.end === 'done').length}. The page closed: {rounds.filter(r => r.end === 'closed').length}.</p>
              <Share text={() => report(rounds, device(), test)} file="speakeasy-check-results.json">
                <p>This is everything you would share: your browser type, times, problems, and numbers for each phrase. There is no sound and no name in it.</p>
              </Share>
            </>
          )}
        </section>

        <section aria-labelledby="privacy">
          <h2 id="privacy">Privacy</h2>
          <ul>
            <li>Your recordings never leave this device. They are never saved or shared.</li>
            <li>The microphone is on only while you record.</li>
            <li>The model comes from Hugging Face, a site that shares models. Like any website, it sees your IP address and browser type, and which site asked. It gets nothing else from this page.</li>
            <li>The company that hosts this site (Cloudflare) also sees your IP address, as with any website. Some browsers may send it a technical report if a connection fails. These reports never contain recordings or results.</li>
            <li>There are no cookies, no accounts and no tracking.</li>
            <li>Your results and the model are saved in this browser only. Nobody gets the results unless you share them.</li>
            <li>“Delete everything” in the app’s settings deletes all this too.</li>
          </ul>
          <div class="row"><button type="button" disabled={!rounds.length || !!now} onClick={() => { if (confirm('Delete your results? The model stays.')) { clearStorage(); setRounds([]); setOwn(getSettings()); setCrash(undefined); } }}>Delete my results</button></div>
        </section>
      </main>
      <footer><a href="./third-party.txt">Software, model and font licences</a></footer>
    </>
  );
}

const device = () => {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory;
  return { userAgent: navigator.userAgent, threads: 1, crossOriginIsolated, serviceWorker: !!navigator.serviceWorker?.controller, ...(typeof memory === 'number' && { deviceMemoryGB: memory }) };
};
const time = (ms: number | undefined) => (ms === undefined ? '–' : seconds(ms));
const SHOWN = 12;

function Rounds({ rounds }: { rounds: Round[] }) {
  if (!rounds.length) return null;
  const failed = (r: Round) => r.end !== 'done';
  return (
    <>
      <h3>{rounds.length > SHOWN ? `The last ${SHOWN} rounds` : 'Rounds so far'}</h3>
      <table class="rounds">
        <thead><tr><th scope="col">Round</th><th scope="col">Loading</th><th scope="col">One phrase</th><th scope="col">Whole round</th></tr></thead>
        {rounds.slice(-SHOWN).map((r, i) => (
          <tbody key={i} data-end={r.end}>
            <tr><th scope="row">{r.round}</th><td>{r.startMs === undefined ? '–' : seconds((r.openMs ?? 0) + (r.filesMs ?? 0) + r.startMs)}</td><td>{time(usual(r))}</td><td>{time(r.ms)}</td></tr>
            <tr class="more"><td colSpan={4}>{failed(r) ? <strong class="other">{ENDED[r.end]}{r.stage && `, while ${WHILE[r.stage]}`}{r.stage === 'words' && ` (${r.done} of ${TEN} done)`}. </strong> : r.part === 1 ? `Heard as said: ${r.words.filter(w => w.heard === 'right').length} of ${r.words.length}. ` : ''}{nameOf(r)}</td></tr>
          </tbody>
        ))}
      </table>
    </>
  );
}

const closer = (w: Said) => { const s = sides(w.word); return w.refused ? 'an answer that makes no sense' : w.heard === 'right' ? s.right : w.heard === 'mistake' ? s.mistake : 'neither, not clear'; };
/** Numbers for us. They look like a judgement, so the page says first that they are not. */
function Heard({ round }: { round: Round }) {
  return (
    <>
      <h3>What the model heard</h3>
      <p class="note"><strong>These are test numbers, not a judgement of your English.</strong> The model is often wrong, and we do not yet know how it hears French speakers.</p>
      <ul class="heard">
        {round.words.map(w => (
          <li key={w.word} data-said={w.word}>
            <span><strong>{w.word}</strong></span>
            <span>Closer to: {closer(w)}<br />Margin: {w.margin === undefined ? '–' : `${w.margin > 0 ? '+' : w.margin < 0 ? '−' : ''}${Math.abs(w.margin).toFixed(1)}`}<br />You: {w.sure ? 'I said it right' : 'not sure'}</span>
          </li>
        ))}
      </ul>
      <p class="small">A margin above 0 is closer to the word as we expect it, below 0 closer to a common mistake. Near 0, the model cannot tell.</p>
    </>
  );
}
