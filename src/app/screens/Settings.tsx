import { useState } from 'preact/hooks';
import { openFile, saveCopy } from '../lib/backup.ts';
import { inWords } from '../lib/clock.ts';
import { spoken } from '../lib/next.ts';
import { EXAMINER_ANSWERS, SOUND_CHECK } from '../../config.ts';
import { Rough } from '../check/Rough.tsx';
import { CheckSounds } from '../check/Sounds.tsx';
import { ExaminerCard } from '../examiner/Card.tsx';
import { VoiceCard } from '../examiner/Voices.tsx';
import { OFFERS } from '../examiner/voice.ts';
import { Download } from '../general/Download.tsx';
import { HeardFiles } from '../items/HeardIt.tsx';
import { WHY, download, useOffline } from '../lib/offline.ts';
import { MAX_FILE, StateError, allPractices, changeSettings, combineWith, hasTopic, isBlank, preparing, replaceWith, type Settings, type State } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { built, useUpdates } from '../lib/update.ts';
import { eraseEverywhere, eraseHere, loaded, useSync } from '../sync/index.ts';
import { Sync } from '../sync/Sync.tsx';
import { Dialog, Icon, Message, Title, date, plural } from '../ui/bits.tsx';
import { isBanked } from '../items/names.ts';
import { offered } from '../lib/exams.ts';
import type { ExamId } from '../lib/types.ts';
import { InstallSection } from '../ui/Install.tsx';
import { Sample } from '../ui/Scenes.tsx';
import { Facts, WHICH, unlisted } from './Choose.tsx';
import { ExamDate } from './Home.tsx';

function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div class="setting"><span id={`l-${label}`}>{label}</span><div class="seg" role="group" aria-labelledby={`l-${label}`}>{options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}</div></div>;
}
/** Light or dark, each with a small picture of the app in them. */
function Swatches({ label, value, options, onChange }: { label: string; value: Settings['theme']; options: { value: Settings['theme']; name: string; looks: ('dark' | 'light')[] }[]; onChange: (v: Settings['theme']) => void }) {
  return <div class="looks"><span id={`l-${label}`}>{label}</span><div role="group" aria-labelledby={`l-${label}`}>{options.map(o => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}><Sample looks={o.looks} /><span>{o.name}</span></button>)}</div></div>;
}
export function SettingsPage({ id }: { id: ExamId | null }) {
  const { connected } = useSync(), { theme, text, opening } = useStore().settings;
  return (
    <>
      <Title>Settings</Title>
      <section class="card"><h2>Look</h2>
        <Swatches label="Light or dark" value={theme} options={[{ value: 'system', name: 'Same as this device', looks: ['dark', 'light'] }, { value: 'light', name: 'Light', looks: ['light'] }, { value: 'dark', name: 'Dark', looks: ['dark'] }]} onChange={v => store.update(s => changeSettings(s, { theme: v }))} />
        <Pick label="Text size" value={text} options={[['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]} onChange={v => store.update(s => changeSettings(s, { text: v }))} />
        <Pick label="Opening animation" value={opening} options={[['short', 'Short'], ['full', 'Full'], ['off', 'Off']]} onChange={v => store.update(s => changeSettings(s, { opening: v }))} />
        <p class="soft">This plays when you open the app. “Short” still plays in full the first time.</p></section>
      <YourExam id={id} />
      <ExaminerCard computer={!!id && !!offered(id).computer} />
      {id && <VoiceCard exam={id} />}
      {SOUND_CHECK && <CheckSounds synced={connected} />}
      <HeardFiles />
      <Data />
      <Sync holds={holds} />
      <OfflineSection exam={id} />
      <InstallSection />
      <Version />
      <section class="card"><h2>Try something new</h2><p>Two separate pages to test new ideas, with subjects from GESE Grade 7. You do not need them to practise.</p>
        <h3><a class="onward" href="./trial-examiner">The listening examiner</a> <Rough /></h3><p>You speak, and the app listens to your answer and chooses one of the examiner’s prepared replies. It works on phones, tablets and computers. It downloads 80 to 120 MB, only when you ask for it.</p>
        <h3><a class="onward" href="./trial-chat">Free conversation</a> <Rough /></h3><p>You choose a subject or a role play, and a large model talks with you in its own words. It is a computer program, not a person, and it can say wrong or odd things. It works only on computers with a graphics chip. It downloads 2 or 3 GB from another site, Hugging Face, and a voice (77 MB), only when you ask for it.</p></section>
      <section class="card"><h2>About this app</h2><p>Speakeasy is free and unofficial. It is not made, checked or approved by Trinity College London, LanguageCert, IELTS{id && ['Pearson', 'PSI'].includes(offered(id).provider) && `, ${offered(id).provider}`} or the UK government. All questions and answers here are our own. {id && offered(id).computer ? 'The voice' : 'The examiner’s voice'} is made by a computer.</p>
        <p><a class="onward" href="#/privacy">Privacy</a></p><p><a class="onward" href="#/credits">Software, font and voice credits</a></p></section>
    </>
  );
}

function YourExam({ id }: { id: ExamId | null }) {
  const s = useStore(), of = id && offered(id);
  return <section class="card"><h2>Your exam</h2>
    {of ? <><p><b>{of.provider} {of.name}</b><Facts of={of} /></p>{unlisted(of) && <p>{unlisted(of)}</p>}<p class="soft">What you did for each exam is kept when you change.</p></> : <p>{preparing(s) === null ? WHICH : 'You chose an exam that this version of the app does not have.'}</p>}
    <p class="row"><a class={of ? 'btn' : 'btn main'} href="#/choose">{of ? 'Change exam' : 'Choose your exam'}</a></p>{id && <ExamDate exam={id} />}</section>;
}
/** Whether everything is on this device, as counted by the service worker rather than remembered. */
function OfflineSection({ exam }: { exam: ExamId | null }) {
  const s = useOffline(), why = 'why' in s && s.why ? WHY[s.why] : undefined, own = (!!exam && isBanked(exam)) || (!!exam && !!offered(exam).computer); // these have no examiner
  return (
    <section class="card offline"><h2>Offline</h2>
      {s.state === 'none' ? <p>This browser does not let the app store itself, so it needs a connection.</p> : exam === null ? <p>The app works without a connection.</p> : s.state === 'starting' ? <p>Getting ready to work without a connection…</p>
        : s.state === 'done' ? <p class="msg"><Icon name="tick" size={20} /> <span>Everything for the exam exercises is stored on this device. You can practise without a connection.</span></p>
        : s.state === 'busy' ? <><p>{own ? 'Storing the sounds' : 'Storing the examiner’s voice'}: {s.have} of {s.total}</p><progress value={s.have} max={s.total} aria-label="Sounds stored" /></>
        : <><p>The app works without a connection. {own ? <>Not all sounds are stored yet: {s.have} of {s.total}.</> : <>The examiner’s voice is not all stored yet: {s.have} of {s.total}. Without it, you read the words.</>}</p><p class="row"><button type="button" class="btn" onClick={download}>Store all sounds</button></p></>}
      <Message m={why ? { bad: true, text: why } : null} />
      {s.state !== 'none' && <div class="more"><h3>General practice</h3><Download /></div>}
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

/** All of it, whatever the exam. */
function holds(s: State): string {
  const done = allPractices(s), topics = Object.values(s.exams).filter(e => hasTopic(e.topic)).length;
  return `${plural(done.length, 'practice', 'practices')}, ${inWords(spoken(done))} of speaking${s.general.length ? `, ${plural(s.general.length, 'thing')} of the general practice` : ''}${s.tries.lists.length ? ', what the check of your sounds noted' : ''}${topics ? `, and ${topics === 1 ? 'a topic' : `${topics} topics`}` : ''}`;
}
function Data() {
  const s = useStore(), empty = isBlank(s), [msg, setMsg] = useState<{ bad?: boolean; text: string } | null>(null), [found, setFound] = useState<State | null>(null), [ask, setAsk] = useState(false), sync = useSync(), [all, setAll] = useState(false);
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
    if (join || empty) loaded();
    setFound(null); setMsg({ text: join ? 'Both are now combined.' : 'Your progress has been loaded.' });
  };
  const wipe = async () => {
    setAsk(false); setFound(null);
    try { await (all ? eraseEverywhere() : eraseHere()); setMsg(store.status === 'ok' ? { text: all ? 'Everything on this device has been deleted.' : 'Everything has been deleted.' } : { bad: true, text: 'This browser did not let the app delete everything. Clear this site’s data in your browser settings.' }); }
    catch { setMsg({ bad: true, text: 'Your progress has been deleted, but the speech models or voices could not be. Clear this site’s data in your browser settings.' }); }
  };
  return (
    <section class="card data"><h2>Your data</h2>
      <p>{sync.connected ? 'Your progress and your topic are in this browser and in your Google Drive. You can also save a copy as a file.' : 'Your progress and your topic are only in this browser. If you clear the browser’s data, they are gone. Save a copy, or use one to move to another device.'}</p>
      <p class="soft">{s.backupAt ? `Last copy: ${date(s.backupAt)}.` : 'No copy saved yet.'}</p>
      <div class="row"><button type="button" class="btn" onClick={() => { saveCopy(); setMsg({ text: 'A copy is in your downloads. Anyone who has the file can read it.' }); }}>Save a copy</button>
        <label class="btn filebtn"><input type="file" accept=".json,application/json" onChange={e => void choose(e.currentTarget)} />Load a copy</label></div>
      {found && <div class="preview"><h3>In this file</h3><p>{holds(found)}. Last used on {date(found.updatedAt)}.</p>{!empty && <p>On this device: {holds(s)}. “Combine” keeps the practices from both and the newer topic. For the general practice, it keeps the last result of each thing. “Replace” deletes what is on this device.{sync.connected && ' It does not change the copy in Google Drive. If that copy has other progress, the next sync asks whether to delete it there, or to bring it back here.'}</p>}
        <div class="row">{empty ? <button type="button" class="btn main" onClick={() => load(false)}>Load it</button> : <><button type="button" class="btn main" onClick={() => load(true)}>Combine</button><button type="button" class="btn" onClick={() => load(false)}>Replace</button></>}<button type="button" class="btn quiet" onClick={() => setFound(null)}>Cancel</button></div></div>}
      <Message m={msg} />
      <p class="row"><button type="button" class="btn danger" onClick={() => { setAll(false); setAsk(true); }}>Delete everything</button></p>
      {ask && <Dialog title="Delete everything?" onClose={() => setAsk(false)}><p>This deletes your progress, {SOUND_CHECK ? 'your topic and your settings, and the model of “Check my sounds”' : 'your topic and your settings'}. It also deletes the results and the models of “The listening examiner”{EXAMINER_ANSWERS && ', of “The examiner answers what you ask”, of “What did the app hear?”'} and {EXAMINER_ANSWERS && 'of '}“Free conversation”.{Object.keys(OFFERS).length > 0 && ' If you have stored the voice of somebody else as the examiner, that goes too.'} You cannot undo it.</p>
        {sync.lastAt && <fieldset class="choice"><legend>Where?</legend>{([[false, 'Only on this device', 'You are signed out here. The copy in Google Drive stays. If you sign in again, your progress comes back.'], [true, 'Here, in Google Drive and on my other devices', 'Each of your other devices asks you before it deletes anything.']] as const).map(([v, name, more]) => <label key={name}><input type="radio" name="where" checked={all === v} onChange={() => setAll(v)} /> <span>{name}<small>{more}</small></span></label>)}</fieldset>}
        <p class="soft">The app keeps the date of this deletion, and its own files, so that it still works offline. To remove those too, clear this site’s data in your browser.</p>
        <div class="row"><button type="button" class="btn main" onClick={() => setAsk(false)}>Keep it</button><button type="button" class="btn danger" onClick={() => void wipe()}>Delete everything</button></div></Dialog>}
    </section>
  );
}
