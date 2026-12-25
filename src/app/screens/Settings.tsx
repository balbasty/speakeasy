import { useState } from 'preact/hooks';
import { openFile, saveCopy } from '../lib/backup.ts';
import { inWords } from '../lib/clock.ts';
import { lookOf } from '../lib/look.ts';
import { spoken } from '../lib/next.ts';
import { download, downloadMore, useMore, useOffline, type Why } from '../lib/offline.ts';
import { MAX_FILE, StateError, changeSettings, combineWith, hasTopic, isBlank, replaceWith, type Settings, type State } from '../lib/state.ts';
import { deleteEverything, store, useStore } from '../lib/store.ts';
import { built, useUpdates } from '../lib/update.ts';
import { Dialog, Icon, Message, Title, date, plural } from '../ui/bits.tsx';
import { InstallSection } from '../ui/Install.tsx';
import { Sample } from '../ui/Scenes.tsx';
import { ExamDate } from './Home.tsx';

function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div class="setting"><span id={`l-${label}`}>{label}</span><div class="seg" role="group" aria-labelledby={`l-${label}`}>{options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}</div></div>;
}
type Look = Settings['palette'] | Settings['theme'];
/** A choice of colours, each with a small picture of the app in them. */
function Swatches<T extends Look>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; name: string; palette: 'a' | 'b'; looks: ('dark' | 'light')[] }[]; onChange: (v: T) => void }) {
  return <div class="looks"><span id={`l-${label}`}>{label}</span><div role="group" aria-labelledby={`l-${label}`}>{options.map(o => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}><Sample palette={o.palette} looks={o.looks} /><span>{o.name}</span></button>)}</div></div>;
}
export function SettingsPage() {
  const { palette, theme, text, opening } = useStore().settings, now = lookOf(theme, matchMedia('(prefers-color-scheme: light)').matches);
  return (
    <>
      <Title>Settings</Title>
      <section class="card"><h2>Look</h2>
        <Swatches label="Colours" value={palette} options={[{ value: 'a', name: 'Purple and amber', palette: 'a', looks: [now] }, { value: 'b', name: 'Blue-green and coral', palette: 'b', looks: [now] }]} onChange={v => store.update(s => changeSettings(s, { palette: v }))} />
        <Swatches label="Light or dark" value={theme} options={[{ value: 'system', name: 'Same as this device', palette, looks: ['dark', 'light'] }, { value: 'light', name: 'Light', palette, looks: ['light'] }, { value: 'dark', name: 'Dark', palette, looks: ['dark'] }]} onChange={v => store.update(s => changeSettings(s, { theme: v }))} />
        <Pick label="Text size" value={text} options={[['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]} onChange={v => store.update(s => changeSettings(s, { text: v }))} />
        <Pick label="Opening animation" value={opening} options={[['short', 'Short'], ['full', 'Full'], ['off', 'Off']]} onChange={v => store.update(s => changeSettings(s, { opening: v }))} />
        <p class="soft">This plays when you open the app. “Short” still plays in full the first time.</p></section>
      <section class="card"><h2>Exam date</h2><ExamDate /></section>
      <Data />
      <OfflineSection />
      <InstallSection />
      <Version />
      <section class="card"><h2>Speech model trial</h2><p>A separate page that tests how well speech models in the browser hear English words. You do not need it to practise. If you choose a model there, it is downloaded from another site, Hugging Face.</p><p><a class="onward" href="./trial">Speech model trial</a></p></section>
      <section class="card"><h2>About this app</h2><p>Speakeasy is free and unofficial. It is not made, checked or approved by Trinity College London or the UK government. All questions and answers here are our own. The examiner’s voice is made by a computer.</p>
        <p><a class="onward" href="#/privacy">Privacy</a></p><p><a class="onward" href="./third-party.txt">Software, font and voice credits</a></p></section>
    </>
  );
}

const WHY: Partial<Record<Why, string>> = {
  failed: 'The sounds could not be downloaded. Check your connection, then try again.', full: 'There is not enough room on this device. Free some space, then try again.', stale: 'The app was being updated. Reload the page, then try again.',
};
/** Whether everything is on this device, as counted by the service worker rather than remembered. */
function OfflineSection() {
  const s = useOffline(), more = useMore(), whyMore = more?.why && WHY[more.why], why = 'why' in s && s.why ? WHY[s.why] : undefined;
  return (
    <section class="card offline"><h2>Offline</h2>
      {s.state === 'none' ? <p>This browser does not let the app store itself, so it needs a connection.</p> : s.state === 'starting' ? <p>Getting ready to work without a connection…</p>
        : s.state === 'done' ? <p class="msg"><Icon name="tick" size={20} /> <span>Everything for the exam exercises is stored on this device. You can practise without a connection.</span></p>
        : s.state === 'busy' ? <><p>Storing the examiner’s voice: {s.have} of {s.total}</p><progress value={s.have} max={s.total} aria-label="Sounds stored" /></>
        : <><p>The app works without a connection. The examiner’s voice is not all stored yet: {s.have} of {s.total}. Without it, you read the words.</p><p class="row"><button type="button" class="btn" onClick={download}>Store all sounds</button></p></>}
      <Message m={why ? { bad: true, text: why } : null} />
      {more && s.state !== 'none' && <div class="more"><h3>General practice</h3>{more.state === 'done' ? <p class="msg"><Icon name="tick" size={20} /> <span>All its sounds are stored too.</span></p>
        : more.state === 'busy' ? <><p>Storing the sounds: {more.have} of {more.total}</p><progress value={more.have} max={more.total} aria-label="Sounds of the general practice stored" /></>
        : <><p>Each sound is stored when you first hear it: {more.have} of {more.total} so far. To practise without a connection, store them all.</p><p class="row"><button type="button" class="btn" onClick={downloadMore}>Store all sounds of the general practice</button></p></>}
        <Message m={whyMore ? { bad: true, text: whyMore } : null} /></div>}
    </section>
  );
}
/** Updating is automatic. This is for anyone who would like to be sure. */
function Version() {
  const u = useUpdates(), at = built(), { ready, check, asked, wanted } = u?.status ?? { ready: null, check: 'unknown', asked: false, wanted: false }, saved = store.status === 'ok' || store.status === 'newer';
  const says = ready && !saved ? 'New version ready. Your progress is not being saved here, so save a copy first.' : ready ? 'New version ready.' : check === 'loading' ? 'Getting a new version…' : check === 'checking' && asked ? 'Checking…' : check === 'failed' && asked ? 'Could not check. Try again when you are online.' : check === 'current' ? 'Up to date.' : '';
  return <section class="card version"><h2>App version</h2><p>{at ? date(at) : 'In development'}. <span role="status">{says}</span></p><p class="soft">Updates arrive by themselves. Your progress stays.</p>
    {u && <p class="row">{ready ? <button type="button" class="btn main" disabled={wanted || !saved} onClick={() => u.now()}>{wanted ? 'Updating…' : 'Update'}</button> : <button type="button" class="btn" disabled={asked && (check === 'checking' || check === 'loading')} onClick={() => void u.look(true)}>Check for updates</button>}</p>}</section>;
}

const holds = (s: State) => `${plural(s.practices.length, 'practice', 'practices')}, ${inWords(spoken(s.practices))} of speaking${s.general.length ? `, ${plural(s.general.length, 'thing')} of the general practice` : ''}${hasTopic(s.topic) ? ', and a topic' : ''}`;
function Data() {
  const s = useStore(), empty = isBlank(s), [msg, setMsg] = useState<{ bad?: boolean; text: string } | null>(null), [found, setFound] = useState<State | null>(null), [ask, setAsk] = useState(false);
  const fail = (e: unknown) => setMsg({ bad: true, text: e instanceof StateError ? e.message : 'That file could not be read.' });
  const choose = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = ''; setFound(null); setMsg(null);
    if (!file) return;
    try { if (file.size > MAX_FILE) throw new StateError('That file is too large to be a progress file.'); setFound(openFile(await file.text())); } catch (e) { fail(e); }
  };
  const load = (join: boolean) => {
    const f = found!;
    try { store.update(x => (join ? combineWith(x, f) : replaceWith(x, f))); } catch (e) { return fail(e); }
    setFound(null); setMsg({ text: join ? 'Both are now combined.' : 'Your progress has been loaded.' });
  };
  const wipe = async () => {
    setAsk(false); setFound(null);
    try { await deleteEverything(); setMsg(store.status === 'ok' ? { text: 'Everything has been deleted.' } : { bad: true, text: 'This browser did not let the app delete everything. Clear this site’s data in your browser settings.' }); }
    catch { setMsg({ bad: true, text: 'Your progress has been deleted, but the speech models could not be. Clear this site’s data in your browser settings.' }); }
  };
  return (
    <section class="card data"><h2>Your data</h2>
      <p>Your progress and your topic are only in this browser. If you clear the browser’s data, they are gone. Save a copy, or use one to move to another device.</p>
      <p class="soft">{s.backupAt ? `Last copy: ${date(s.backupAt)}.` : 'No copy saved yet.'}</p>
      <div class="row"><button type="button" class="btn" onClick={() => { saveCopy(); setMsg({ text: 'A copy is in your downloads. Anyone who has the file can read it.' }); }}>Save a copy</button>
        <label class="btn filebtn"><input type="file" accept=".json,application/json" onChange={e => void choose(e.currentTarget)} />Load a copy</label></div>
      {found && <div class="preview"><h3>In this file</h3><p>{holds(found)}. Last used on {date(found.updatedAt)}.</p>{!empty && <p>On this device: {holds(s)}. “Combine” keeps the practices from both and the newer topic. For the general practice, it keeps the last result of each thing. “Replace” deletes what is on this device.</p>}
        <div class="row">{empty ? <button type="button" class="btn main" onClick={() => load(false)}>Load it</button> : <><button type="button" class="btn main" onClick={() => load(true)}>Combine</button><button type="button" class="btn" onClick={() => load(false)}>Replace</button></>}<button type="button" class="btn quiet" onClick={() => setFound(null)}>Cancel</button></div></div>}
      <Message m={msg} />
      <p class="row"><button type="button" class="btn danger" onClick={() => setAsk(true)}>Delete everything</button></p>
      {ask && <Dialog title="Delete everything?" onClose={() => setAsk(false)}><p>This deletes your progress, your topic and your settings. It also deletes the results and the models of the trial pages. You cannot undo it.</p>
        <p class="soft">The app keeps the date of this deletion, and its own files, so that it still works offline. To remove those too, clear this site’s data in your browser.</p>
        <div class="row"><button type="button" class="btn main" onClick={() => setAsk(false)}>Keep it</button><button type="button" class="btn danger" onClick={() => void wipe()}>Delete everything</button></div></Dialog>}
    </section>
  );
}
