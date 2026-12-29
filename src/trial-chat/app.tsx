import { useEffect, useRef, useState } from 'preact/hooks';
import content from '#content/gese-7';
import type { Exam } from '../app/lib/types.ts';
import { megabytes } from '../models.ts';
import { Page, seconds, Share } from '../page.tsx';
import { threads } from '../threads.ts';
import { deleteModels, readStatus, sizeOf, speechIn, STATUS_PATH } from '../understand/models.ts';
import { describe } from '../errors.ts';
import { Compare, nameOf } from './compare.tsx';
import { Course } from './course.ts';
import { COMPUTERS_ONLY, look, room } from './device.ts';
import type { Graphics, Looked } from './device.ts';
import type { ChatEngine } from './engine.ts';
import { crashed, download, downloadVoice, load, loadSmall, loadVoice, stop, stopSmall, stopVoice, watchPage } from './live.ts';
import type { Small } from './live.ts';
import { CHAT_CACHE, CHATS, gigabytes, SOURCES, VOICE } from './models.ts';
import type { Chat } from './models.ts';
import { PEOPLE, RANDOM } from './piper/people.ts';
import { wake } from './piper/player.ts';
import type { Reader } from './piper/start.ts';
import { idOf } from './prompts.ts';
import { clearResults, clearStorage, EMPTY, getVoice, loadSaved, report, saveAll, setVoice, summarise } from './results.ts';
import type { Saved, Step } from './results.ts';
import { Choose, Session, subjects } from './session.tsx';
import { hush, onVoices } from './voice.ts';
import type { Voice } from './voice.ts';
import { deleteWeights, savedBytes, world } from './weights.ts';

const exam = content as Exam;
const WHILE: Record<Step, string> = { download: 'downloading a model', load: 'loading a model', open: 'reading the talk', reply: 'making a reply', hear: 'writing down your words', idle: 'loaded and waiting' };
const ENGINE = 26e6;
/** What Piper needs from this site: the engine for the processor, and eSpeak NG. */
const VOICE_ENGINE = 16e6;
/** In front of one of Piper's people, to tell a saved choice from the name of a voice of the browser. */
const PIPER = 'piper:', isPiper = (wish: string) => wish.startsWith(PIPER), FIRST = `${PIPER}${PEOPLE[0].id}`, OFFERED = [...PEOPLE.map(p => p.id as string), RANDOM].map(id => PIPER + id);

export function App() {
  const [looked, setLooked] = useState<Looked | null>(null);
  useEffect(() => { void look(navigator as unknown as Parameters<typeof look>[0]).then(setLooked); }, []);
  return (
    <Page name="Free conversation" about="Choose a situation or a question, and a large language model talks with you about it in its own words. You are talking to a computer program, not to a person. The model runs in your browser, so your words are not sent anywhere. This page tests two models and compares them with our prepared lines. You do not need it to practise.">
        <p>You can also try <a href="./trial-examiner">The listening examiner</a>.</p>
        {!looked ? <p role="status">Checking this computer…</p> : looked.ok ? <Trial graphics={looked.graphics} warnings={looked.warnings} /> : <p class="note" role="status" data-no={looked.why === COMPUTERS_ONLY ? 'phone' : 'graphics'}>{looked.why}{looked.why !== COMPUTERS_ONLY && ' Nothing has been loaded.'}</p>}
    </Page>
  );
}

type Work = { is: 'off' } | { is: 'download' | 'load'; chat: Chat; share: number; starting?: boolean } | { is: 'on'; chat: Chat; engine: ChatEngine } | { is: 'comparing' };
/** Piper. A failure says why, and the browser's voice goes on in its place. */
type SpeakerState = { is: 'off' } | { is: 'getting'; share: number } | { is: 'starting' } | { is: 'on'; reader: Reader } | { is: 'failed'; problem: string };
type SmallState = { is: 'unknown' | 'none' | 'off'; error?: string } | { is: 'loading'; share: number } | { is: 'on'; small: Small };

function Trial({ graphics, warnings }: { graphics: Graphics; warnings: string[] }) {
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [work, setWork] = useState<Work>({ is: 'off' });
  const [small, setSmall] = useState<SmallState>({ is: 'unknown' });
  const [held, setHeld] = useState<Record<Chat, number>>({ e2b: 0, e4b: 0 });
  const [free, setFree] = useState<number | null>(null);
  const [problem, setProblem] = useState<{ chat: Chat; text: string } | null>(null);
  const [cleared, setCleared] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [wish, setWish] = useState(() => getVoice() || FIRST);
  const [speaker, setSpeaker] = useState<SpeakerState>({ is: 'off' });
  const [heldVoice, setHeldVoice] = useState(0);
  const abort = useRef(new AbortController()), voiceAbort = useRef(new AbortController()), chosen = useRef(true);
  const update = (change: (s: Saved) => Saved) => setSaved(s => { const n = change(s); saveAll(n); return n; });
  const person = isPiper(wish) ? OFFERED.includes(wish) ? wish : FIRST : null, browser = wish === 'none' ? '' : (voices.find(v => v.name === wish) ?? voices[0])?.name ?? '';
  const voice: Voice = { browser, piper: person && speaker.is === 'on' ? { reader: speaker.reader, person: person.slice(PIPER.length), onProblem: e => { setSpeaker({ is: 'failed', problem: describe(e) }); void stopVoice(); } } : null };
  chosen.current = person !== null;
  /** What a press on a button would bring of the voice, in bytes, and how the button says so. */
  const missingVoice = person ? VOICE.check[0] - heldVoice : 0, withVoice = missingVoice > 0 ? `, with the voice (${megabytes(missingVoice)})` : '';

  async function count() {
    const { store } = await world();
    setHeld({ e2b: await savedBytes(SOURCES.e2b, store).catch(() => 0), e4b: await savedBytes(SOURCES.e4b, store).catch(() => 0) });
    setHeldVoice(await savedBytes(VOICE, store).catch(() => 0));
    setFree(await room());
  }
  useEffect(watchPage, []);
  useEffect(() => onVoices(setVoices), []);
  useEffect(() => { addEventListener('pagehide', hush); return () => { removeEventListener('pagehide', hush); void stopVoice(); }; }, []);
  const idle = speaker.is === 'off' || speaker.is === 'failed';
  useEffect(() => { if (idle) return undefined; document.addEventListener('click', wake, true); return () => document.removeEventListener('click', wake, true); }, [idle]);
  useEffect(() => { void count(); void fetch(`./${STATUS_PATH}`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(readStatus).catch(() => null).then(s => setSmall({ is: speechIn(s).includes('moonshine-base') ? 'off' : 'none' })); }, []);

  const failed = (chat: Chat, step: Step, e: unknown) => { const text = describe(e); setProblem({ chat, text }); update(s => ({ ...s, failures: [...s.failures, { chat, step, problem: text }] })); };
  async function get(chat: Chat) {
    const { signal } = abort.current = new AbortController(), [size] = SOURCES[chat].check;
    let done = 0;
    setProblem(null); setCleared(''); setWork({ is: 'download', chat, share: 0 });
    void navigator.storage?.persist?.().catch(() => {}); // asks the browser not to throw the model away
    try { await download(chat, n => { done += n; if (!signal.aborted) setWork({ is: 'download', chat, share: done / size }); }, signal); if (missingVoice && chosen.current) await getVoiceFile(AbortSignal.any([signal, (voiceAbort.current = new AbortController()).signal])); } catch (e) { if (!signal.aborted) failed(chat, 'download', e); }
    if (abort.current.signal === signal) setWork({ is: 'off' });
    await count();
  }
  /** The voice comes after the model, by the same press. Without it the model is as good as before, so its failure is its own. */
  async function getVoiceFile(signal: AbortSignal) {
    let done = 0;
    setSpeaker({ is: 'getting', share: 0 });
    try { await downloadVoice(n => { done += n; if (!signal.aborted) setSpeaker({ is: 'getting', share: done / VOICE.check[0] }); }, signal); if (!signal.aborted) setSpeaker({ is: 'off' }); } catch (e) { if (!signal.aborted) setSpeaker({ is: 'failed', problem: describe(e) }); }
  }
  /** Starts the voice. If it is not on this device, this downloads it: then only a button that says so may call it. */
  async function beginVoice(save = true) {
    setSpeaker({ is: 'getting', share: 0 });
    const loading = loadVoice(save, done => setSpeaker(done === 'starting' ? { is: 'starting' } : { is: 'getting', share: done / VOICE.check[0] }));
    wake(); // while the tap still counts
    try { const reader = await loading; if (reader) setSpeaker({ is: 'on', reader }); } catch (e) { setSpeaker({ is: 'failed', problem: describe(e) }); }
    await count();
  }
  async function endVoice() { hush(); setSpeaker({ is: 'off' }); await stopVoice(); }
  function choose(name: string) {
    hush(); setWish(name); setVoice(name);
    if (!isPiper(name)) { voiceAbort.current.abort(); void endVoice(); } else if (idle && heldVoice === VOICE.check[0] && (work.is === 'load' || work.is === 'on' || work.is === 'comparing')) void beginVoice();
  }
  async function begin(chat: Chat, save: boolean) {
    const [size] = SOURCES[chat].check, { signal } = abort.current = new AbortController();
    setProblem(null); setCleared(''); setWork({ is: 'load', chat, share: 0 });
    if (person) void beginVoice(save);
    try {
      const { engine, load: l } = await load(chat, save, done => { if (!signal.aborted) setWork(done === 'starting' ? { is: 'load', chat, share: 1, starting: true } : { is: 'load', chat, share: done / size }); });
      if (signal.aborted) return;
      update(s => ({ ...s, loads: [...s.loads, l] }));
      setWork({ is: 'on', chat, engine });
    } catch (e) { if (!signal.aborted) { failed(chat, 'load', e); setWork({ is: 'off' }); void endVoice(); } } // stopped by hand: already off
    await count();
  }
  async function end() { abort.current.abort(); setWork({ is: 'off' }); await Promise.all([stop(), endVoice()]); await count(); }
  async function remove(chat: Chat) { await deleteWeights(SOURCES[chat], (await world()).store); await count(); setCleared(`${SOURCES[chat].name} has been deleted from this device.`); }
  async function removeVoice() { await deleteWeights(VOICE, (await world()).store); await count(); setCleared('The voice has been deleted from this device.'); }
  async function getSmall() {
    setSmall({ is: 'loading', share: 0 });
    try { const s = await loadSmall(share => setSmall(x => (x.is === 'loading' ? { is: 'loading', share } : x))); setSmall({ is: 'on', small: s }); } catch (e) { setSmall({ is: 'off', error: describe(e) }); }
  }
  async function clearAll() {
    await end(); await stopSmall(); // a worker that is still alive could save files again
    setSmall(s => (s.is === 'none' || s.is === 'unknown' ? s : { is: 'off' }));
    clearStorage(); setSaved(EMPTY); setWish(FIRST);
    try { await caches.delete(CHAT_CACHE); await deleteModels(); } catch { /* no storage, nothing to delete */ }
    await count(); setCleared('Everything this page had saved has been deleted.');
  }

  const smallSize = sizeOf('hear', 'moonshine-base') + sizeOf('match', 'moonshine-base'), all = subjects(exam);
  const some = saved.turns.length + saved.loads.length + saved.comparisons.length + saved.failures.length + saved.crashes.length > 0, both = CHATS.every(c => held[c] === SOURCES[c].check[0]);
  const usual = Math.max(0, ...saved.loads.filter(l => !l.downloaded).map(l => l.ms));
  return (
    <>
      {warnings.map(w => <p class="note warn" key={w}>{w}</p>)}
      {crashed && <p class="note warn" role="status">The page probably {crashed.hidden ? 'closed in the background' : 'crashed'} last time, while it was {WHILE[crashed.step]}{crashed.chat && <> with <strong>{SOURCES[crashed.chat].name}</strong></>}. Nothing has been loaded again.{crashed.chat === 'e4b' && ' Gemma 4 E2B needs less memory.'}</p>}

      <section class="card" aria-labelledby="models">
        <h2 id="models">1. Get a model</h2>
        <p>Nothing is downloaded until you press a button. The models come from Hugging Face and are large: use Wi-Fi. Close other heavy programs, plug in the charger, and keep this tab open and in front while a model gets ready.</p>
        <p data-room>{free === null ? 'Your browser does not say how much it may still save.' : `Your browser may save about ${gigabytes(free)} more for this site.`} Both models together take {gigabytes(CHATS.reduce((n, c) => n + SOURCES[c].check[0], 0))}.</p>
        <h3>Voice</h3>
        <p><select aria-label="Voice for the replies" value={person ?? (browser || 'none')} onChange={e => choose(e.currentTarget.value)}>
          <optgroup label={`Piper, a voice model (${megabytes(VOICE.check[0])})`}>{PEOPLE.map(p => <option key={p.id} value={PIPER + p.id}>{p.name}</option>)}<option value={PIPER + RANDOM}>Someone new in each talk</option></optgroup>
          {voices.length > 0 && <optgroup label="Voices of this browser">{voices.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}</optgroup>}
          <option value="none">No voice, only text</option>
        </select></p>
        {person ? <SpeakerNote speaker={speaker} missing={missingVoice} browser={browser} model={work.is} canGet={idle && (work.is === 'load' || work.is === 'on' || work.is === 'comparing')} canDelete={heldVoice > 0 && work.is === 'off'} onGet={() => void beginVoice()} onDelete={() => { if (confirm('Delete the voice from this device?')) void removeVoice(); }} />
          : <p class="small">{browser ? 'This voice comes with your browser or computer, and works without a connection.' : 'Replies are shown only.'}</p>}
        {!voices.length && <p class="small">This browser offers no English (UK) voice of its own that works on the device, and we do not use voices that send the words away.</p>}
        <h3>Large models</h3>
        <ul class="models">
          {CHATS.map(c => {
            const { name, check: [size], wants } = SOURCES[c], missing = size - held[c], whole = missing === 0, tight = !whole && free !== null && free < missing + missingVoice, mine = (work.is === 'download' || work.is === 'load') && work.chat === c ? work : null;
            return (
              <li key={c} data-chat={c} data-held={whole ? 'whole' : held[c] ? 'part' : 'none'}>
                <h3>{name} <span class="size">{gigabytes(size)}</span></h3>
                <p class="small">{whole ? 'Saved on this device.' : held[c] ? `${gigabytes(held[c])} of it is saved on this device. A download goes on from there.` : 'Not on this device.'} For computers with {wants} GB of memory or more.</p>
                {tight && <p class="problem">There is probably not enough room to save it: {gigabytes(missing)} is needed. You can load it without saving, and then it is downloaded each time.</p>}
                {problem?.chat === c && <p class="problem" role="alert">{name} did not work. {problem.text}</p>}
                {mine ? (
                  <>
                    <progress {...(!('starting' in mine) && { value: mine.share })} max={1} aria-label={mine.is === 'download' ? `Downloading ${name}` : `Loading ${name}`} />
                    <p role="status">{mine.starting ? 'Starting. This can take a minute or two, and the page may not react…' : `${mine.is === 'download' ? 'Downloading and checking' : 'Reading and checking'}: ${gigabytes(mine.share * size)} of ${gigabytes(size)}`}</p>
                    <button type="button" class="btn quiet" onClick={() => void end()}>Stop</button>
                  </>
                ) : work.is === 'on' && work.chat === c ? <><p class="ready" role="status"><strong>Ready</strong></p><button type="button" class="btn quiet" onClick={() => void end()}>Stop this model</button></> : (
                  <div class="row">
                    {!whole && !tight && <button type="button" class="btn" disabled={work.is !== 'off'} onClick={() => void get(c)}>Download {name} ({gigabytes(missing)}){withVoice}</button>}
                    <button type="button" class={whole ? 'btn main' : 'btn quiet'} disabled={work.is !== 'off'} onClick={() => void begin(c, !tight)}>Load {name}{whole ? '' : tight ? ' without saving' : ' while it downloads'}{withVoice}</button>
                    {held[c] > 0 && <button type="button" class="btn quiet" disabled={work.is !== 'off'} onClick={() => { if (confirm(`Delete ${name} from this device?`)) void remove(c); }}>Delete {name}</button>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p class="small">The engine that runs them is {megabytes(ENGINE)} more, up to {megabytes(39e6)} in some browsers, from this site. Only one of the two models is in memory at a time. The voice needs {megabytes(VOICE_ENGINE)} from this site for its own engine and for eSpeak NG, which knows how words sound.</p>
        <h3>Speech and prepared lines</h3>
        {small.is === 'none' && <p>The small models are not available at the moment, so you can type but not speak, and you cannot compare.</p>}
        {small.is === 'off' && <><p>Two small models from this site write down what you say, and choose among the prepared lines. You need them to speak and to compare. Without them, you can type.</p>{small.error && <p class="problem" role="alert">They could not be loaded. {small.error}</p>}<button type="button" class="btn" onClick={() => void getSmall()}>Load the small models ({megabytes(smallSize)})</button></>}
        {small.is === 'loading' && <><progress max={1} value={small.share} aria-label="Loading the small models" /><p role="status">{small.share >= 0.99 ? 'Starting…' : 'Getting the small models…'}</p></>}
        {small.is === 'on' && <p class="ready" role="status"><strong>You can speak now</strong></p>}
      </section>

      <section class="card" aria-labelledby="talk">
        <h2 id="talk">2. Talk to it</h2>
        {!all.length ? <p>There is no exam content.</p> : work.is === 'comparing' ? <p>A comparison is going on below.</p> : work.is !== 'on' ? <p>Load a model first.</p> : (
          <Talk key={work.chat} all={all} work={work} small={small.is === 'on' ? small.small : null} voice={voice} onTurn={t => update(s => ({ ...s, turns: [...s.turns, t] }))}
            onBroken={text => { failed(work.chat, 'reply', new Error(text)); void end(); }} />
        )}
      </section>

      <section class="card" aria-labelledby="compare">
        <h2 id="compare">3. Compare without knowing</h2>
        {!all.length ? <p>There is no exam content.</p> : small.is !== 'on' || (!both && work.is !== 'comparing') ? <p>This needs both large models saved on this device, and the small models loaded.</p>
          : work.is === 'download' || work.is === 'load' ? <p>Please wait until the model is ready.</p>
          : <Compare all={all} areas={exam!.conversation!.areas} small={small.small} voice={voice} usual={usual} onOpen={on => { abort.current.abort(); setWork({ is: on ? 'comparing' : 'off' }); setProblem(null); if (!on) void endVoice(); else if (person && idle && !missingVoice) void beginVoice(); }}
              onEnd={(c, loads) => update(s => ({ ...s, comparisons: [...s.comparisons, c], loads: [...s.loads, ...loads] }))} />}
      </section>

      <Results saved={saved} some={some} graphics={graphics} />

      <section class="card" aria-labelledby="privacy">
        <h2 id="privacy">Privacy and safety</h2>
        <ul>
          <li>What you type and say, and what the examiner replies, stays on this device. The models run in your browser, and so does the voice.</li>
          <li>Hugging Face sends the large models and the voice. Like any website, it then sees your IP address, your browser type and which file you ask for. It never gets what you say. It passes the download on to its own storage company.</li>
          <li>This page may contact only this site and Hugging Face. Your browser enforces that. Everything else, also the engines, the small models and what the voice needs, comes from this site.</li>
          <li>The company that hosts this site (Cloudflare) sees your IP address when you open it, as with any website. Some browsers may send it a technical report if a connection fails. These reports never contain what you said.</li>
          <li>Recordings stay in memory until your words are written down, and are never saved. The microphone is on only while you record.</li>
          <li>Your results, your words, the replies, the models and the voice are saved in this browser only. What the voice says is made on this device, and never saved. Nobody gets the results unless you share them. The words are left out unless you tick a box. If our code notices that you are talking about danger to someone, it does not save those words.</li>
          <li>The model can only write text. It cannot open links, use your files, change this page or your results, or give marks. Our code checks your words before the model reads them, and its replies before you see them. Replies that fail are thrown away.</li>
          <li>These checks can miss things. The model can say things that are wrong, odd or unkind. It is a computer program, not an examiner and not a person. Please do not tell it private things.</li>
          <li>“Delete everything” in the app’s settings deletes all this too, the large models and the voice included.</li>
        </ul>
        <div class="row">
          <button type="button" class="btn" disabled={!some} onClick={() => { if (confirm('Delete your results? The models and the voice stay.')) { clearResults(); setSaved(EMPTY); } }}>Clear results only</button>
          <button type="button" class="btn" onClick={() => { if (confirm('Delete your results, all downloaded models and the voice?')) void clearAll(); }}>Clear everything</button>
        </div>
        {cleared && <p role="status">{cleared}</p>}
      </section>
    </>
  );
}

/** What there is of Piper, and who reads until it is ready. */
function SpeakerNote({ speaker, missing, browser, model, canGet, canDelete, onGet, onDelete }: { speaker: SpeakerState; missing: number; browser: string; model: Work['is']; canGet: boolean; canDelete: boolean; onGet(): void; onDelete(): void }) {
  const size = VOICE.check[0], until = browser ? `${browser} reads the replies` : 'the replies are shown only';
  return (
    <div data-voice={speaker.is} data-held={missing ? 'no' : 'whole'}>
      {speaker.is === 'getting' ? <><progress max={1} value={speaker.share} aria-label="Getting the voice" /><p role="status">Getting and checking the voice: {megabytes(speaker.share * size)} of {megabytes(size)}.{model !== 'download' && ` Until it is ready, ${until}.`}</p></>
        : speaker.is === 'starting' ? <><progress max={1} aria-label="Starting the voice" /><p role="status">Starting the voice… Until it is ready, {until}.</p></>
        : speaker.is === 'on' ? <p class="ready" role="status"><strong>The voice is ready</strong></p>
        : <>
            {speaker.is === 'failed' && <p class="problem" role="alert">The voice did not work, so {until}. {speaker.problem}</p>}
            <p class="small">{missing ? `The voice is not on this device. It comes from Hugging Face when you get or load a model: ${megabytes(missing)} more.` : 'The voice is saved on this device.'} It was made from recordings of real people, and your processor does the work.{canGet && missing > 0 && speaker.is === 'off' && ` Without it, ${until}.`}</p>
          </>}
      {(canGet || canDelete) && <div class="row">{canGet && <button type="button" class="btn" onClick={onGet}>{speaker.is === 'failed' ? 'Try the voice again' : 'Get the voice'}{missing > 0 && ` (${megabytes(missing)})`}</button>}{canDelete && <button type="button" class="btn quiet" onClick={onDelete}>Delete the voice</button>}</div>}
    </div>
  );
}

function Talk({ all, work, small, voice, onTurn, onBroken }: { all: ReturnType<typeof subjects>; work: Extract<Work, { is: 'on' }>; small: Small | null; voice: Voice; onTurn: Parameters<typeof Session>[0]['onTurn']; onBroken(problem: string): void }) {
  const [subject, setSubject] = useState(all[0]!);
  const [talk, setTalk] = useState<{ n: number; course: Course; /** Draws the person who reads. */ lot: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const start = () => { setBusy(false); setTalk(t => ({ n: (t?.n ?? 0) + 1, lot: Math.random(), course: new Course(subject, exam.conversation!.areas, { engine: work.engine, chooser: small?.chooser ?? null }) })); };
  return (
    <>
      <Choose all={all} value={subject} disabled={busy} onPick={setSubject} />
      <button type="button" class={talk ? 'btn quiet' : 'btn main'} disabled={busy} onClick={start}>{talk ? 'Start again' : 'Start'}</button>
      {talk && <Session key={`${talk.n}.${idOf(talk.course.subject)}`} course={talk.course} arm={work.chat} hear={small?.hear ?? null} voice={voice} lot={talk.lot} {...(onTurn && { onTurn })} onBusy={setBusy} onBroken={onBroken} />}
    </>
  );
}

function Results({ saved, some, graphics }: { saved: Saved; some: boolean; graphics: Graphics }) {
  const [words, setWords] = useState(false), memory = (navigator as { deviceMemory?: number }).deviceMemory;
  const device = { userAgent: navigator.userAgent, threads: threads(), ...(typeof memory === 'number' && { deviceMemoryGB: memory }), graphics };
  return (
    <section class="card" aria-labelledby="results">
      <h2 id="results">4. Results</h2>
      {!some && <p>Your results will appear here.</p>}
      {summarise(saved).map(s => (
        <div class="result" key={s.arm} data-arm={s.arm}>
          <h3>{nameOf(s.arm)}</h3>
          <table>
            <tbody>
              {([['Replies', s.turns], ...(s.arm === 'prepared' ? [] : [['Not used, a prepared line instead', s.replaced]]), ...(s.good + s.off + s.wrong ? [['Rated good', s.good], ['Rated slightly off', s.off], ['Rated wrong', s.wrong]] : [])] as [string, number][]).map(([name, n]) => <tr key={name}><th scope="row">{name}</th><td>{n}</td></tr>)}
              {([['Usual time to the first words', s.firstMs], ['Usual time to the whole reply', s.replyMs], ['Usual time until it is shown', s.turns ? s.ms : undefined], ['Loading', s.load?.ms], ['… of which starting', s.load?.startMs]] as const).map(([name, ms]) => ms !== undefined && <tr key={name}><th scope="row">{name}</th><td>{seconds(ms)}</td></tr>)}
              {s.perSecond !== undefined && <tr><th scope="row">Usual speed</th><td>{s.perSecond.toFixed(1)} tokens a second</td></tr>}
            </tbody>
          </table>
        </div>
      ))}
      {saved.failures.length + saved.crashes.length > 0 && <p>Did not work: {saved.failures.length}. Page crashes: {saved.crashes.length}.</p>}
      {some && (
        <Share text={() => report(saved, device, words)} file="speakeasy-chat-results.json">
          <p>This is everything you would share. It includes your browser type and what it says about your graphics chip, but no sound and no name. It does not know your exact computer: please add that yourself.</p>
          <label class="tick"><input type="checkbox" checked={words} onChange={e => setWords(e.currentTarget.checked)} /> Include what I said and the replies</label>
          <p class="small">Look at these words before you share them.</p>
        </Share>
      )}
    </section>
  );
}
