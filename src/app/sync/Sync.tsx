import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { SOUND_CHECK } from '../../config.ts';
import { saveCopy } from '../lib/backup.ts';
import { EXAMS } from '../lib/exams.ts';
import type { State } from '../lib/state.ts';
import { useStore } from '../lib/store.ts';
import { Dialog, Icon, Message, Out, date } from '../ui/bits.tsx';
import { GetNew } from '../ui/GetNew.tsx';
import { PERMISSIONS, adds, available, bringBack, closeAsk, combineAccounts, eraseToo, keepProgress, lookEarlier, otherAccount, repair, signOut, signOutEverywhere, startAgain, syncNow, useSync, type Ask, type Status } from './index.ts';
import { dropTopic, takeBack, unreadTopics, useOlderTopics } from './topics.ts';
import type { Kept } from './engine.ts';
import type { Version } from './earlier.ts';
import { staysAfter } from './copy.ts';

/** Says in words what a state holds. Settings has it, because it also describes files. */
type Holds = (s: State) => string;
const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const when = (t: number) => (Date.now() - t < 90e3 ? 'just now' : new Date(t).toDateString() === new Date().toDateString() ? `today at ${clock(t)}` : `on ${date(t)} at ${clock(t)}`);
const synced = (s: Status) => (s.busy ? 'Syncing…' : s.lastAt ? `Last synced ${when(s.lastAt)}.` : 'Not synced yet.');

/** Google's mark in its own colours, on white, as its guidelines for sign-in buttons ask. Drawn here, so nothing is fetched. */
const GoogleMark = () => (
  <span class="gmark" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 48 48">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg></span>
);
const Box = ({ title, children }: { title: string; children: ComponentChildren }) => <div class="preview" role="alert"><h3>{title}</h3>{children}</div>;
/** The choice that loses nothing always comes first. */
const Choices = ({ keep, go, more }: { keep: [string, () => void]; go: [string, () => void]; more?: ComponentChildren }) => <div class="row"><button type="button" class="btn main" onClick={keep[1]}>{keep[0]}</button><button type="button" class="btn danger" onClick={go[1]}>{go[0]}</button>{more}</div>;

function Question({ ask, holds }: { ask: Ask; holds: Holds }) {
  const s = useStore();
  if (ask.kind === 'erase') return ask.here
    ? <Box title="Your progress was deleted on another device"><p>This device still has yours: <b>{holds(s)}</b>. Do you want to delete it here too? {staysAfter(s, ask.mark) && 'Your exam date stays, because you set it after that. '}Nothing has been changed yet.</p>
      <Choices keep={['Keep my progress', () => void keepProgress()]} go={['Delete it here too', () => void eraseToo()]} more={<button type="button" class="btn quiet" onClick={saveCopy}>Save a copy first</button>} />
      <p class="soft">If you keep it, it also goes back to Google Drive and to your other devices.</p></Box>
    : <Box title="Google Drive still has your progress"><p>Your progress was deleted or replaced, on this device or on another one. But Google Drive still holds: <b>{holds(ask.gone)}</b>. Nothing has been changed there yet.</p>
      <Choices keep={['Keep that progress', () => void keepProgress()]} go={['Delete it there too', () => void eraseToo()]} />
      <p class="soft">If you keep it, it comes back to this device. If you delete it, each of your other devices asks you before it deletes anything.</p></Box>;
  if (ask.kind === 'account') return <Box title="Is this the right account?"><p>{ask.was && ask.now && ask.was.toLowerCase() !== ask.now.toLowerCase() ? <>This device used <b>{ask.was}</b> for sync. Now you are signed in as <b>{ask.now}</b>.</> : <>{ask.now ? <b>{ask.now}</b> : 'This Google account'} does not have the copy that this device used for sync.</>} Nothing has been changed.</p>
    <div class="row"><button type="button" class="btn main" onClick={otherAccount}>Choose another account</button><button type="button" class="btn" onClick={combineAccounts}>It is mine, combine them</button><button type="button" class="btn quiet" onClick={signOut}>Sign out</button></div>
    <p class="soft">“Combine” adds the progress on this device to that account, and the progress in that account to this device. You cannot undo it. If the account belongs to somebody else, sign out.</p></Box>;
  return <Box title="Not everything in Google Drive is on this device">
    <p>{ask.gone && <>The copy in Google Drive has progress that this device does not have. The copy holds: <b>{holds(ask.gone)}</b>. </>}{ask.shut > 0 && `${ask.shut === 1 ? 'One file there could not be opened. It is' : `${ask.shut} files there could not be opened. They are`} damaged, or from a newer version of the app. `}Nothing has been deleted yet.</p>
    <Choices keep={['Leave it in Google Drive', closeAsk]} go={['Delete it anyway', () => void signOutEverywhere(ask.files)]} />
    {ask.gone && <p class="soft">To bring that progress to this device first, leave it there and tap “Sync now”.</p>}</Box>;
}

const Stray = () => <Box title="This window did not ask to sign in"><p>So nothing was synced. On an iPhone or iPad, the app on the Home Screen and the browser are separate. Go back to the one where you started, and sign in there.</p></Box>;

function Earlier({ s, holds }: { s: Status; holds: Holds }) {
  const now = useStore(), { search } = s, [msg, setMsg] = useState<{ bad?: boolean; text: string } | null>(null);
  const bring = async (v: Version) => setMsg(await bringBack(v) ? { text: 'It is combined with what is on this device. An older topic is on the page “My topic”.' } : { bad: true, text: 'That did not work, so your progress was not changed. This device may have no room for another older topic. You can delete some on the page “My topic”.' });
  return <div class="more"><h3>Earlier versions</h3><p>Google Drive keeps older versions of the copy for about 30 days. If something is missing, look for it there. Looking changes nothing.</p>
    {s.signedIn ? <p class="row"><button type="button" class="btn" disabled={s.busy} onClick={() => { setMsg(null); void lookEarlier(); }}>Look for earlier versions</button></p> : <p class="soft">Sync first, so that you are signed in.</p>}
    {search && <div role="status"><p>{search.versions.length ? 'Newest first:' : 'There are no earlier versions with progress.'}{search.skipped > 0 && ` ${search.skipped} could not be read.`}</p></div>}
    {!!search?.versions.length && <ul class="log">{search.versions.map(v => <li key={v.at}><b>{date(v.at)}, {clock(v.at)}</b><small>{holds(v.state)}</small>{adds(v, now) ? <button type="button" class="btn" disabled={s.busy} aria-label={`Bring back the version of ${date(v.at)}, ${clock(v.at)}`} onClick={() => void bring(v)}>Bring it back</button> : <small>Already here</small>}</li>)}</ul>}
    <Message m={msg} /></div>;
}

export function Sync({ holds }: { holds: Holds }) {
  const s = useSync(), noted = useStore().tries.lists.length > 0, [open, setOpen] = useState<'out' | 'again' | null>(null), close = () => setOpen(null), { ask, problem } = s;
  if (!available) return null;
  const outcome = <>
    <Message m={problem ? { bad: true, text: problem.text } : s.note ? { text: s.note } : s.came && !s.came.nothing ? { text: 'Your progress is now on this device.' } : null} />
    {s.came?.nothing && <div class="preview" role="status"><p><b>There is no saved progress in {s.came.email ?? 'this Google account'}.</b> It may be in another account, or on a device that has not synced yet.</p><div class="row"><button type="button" class="btn" onClick={otherAccount}>Try another account</button></div></div>}
    {problem?.newer && <GetNew sync />}{s.stray && <Stray />}
  </>;
  if (!s.connected) return (
    <section class="card sync"><h2>Sync between devices</h2>
      <p>You do not need this to practise. It keeps a copy of your progress in your own Google Drive, so that your phone, tablet and computer have the same progress.</p>
      <ul class="bullets"><li>The copy holds what you practised and how it went, your topic and notes, and your exam date. {SOUND_CHECK ? 'If you use “Check my sounds”, it also holds the numbers of the check: words, dates and how near each one was. “Forget my sounds” removes them there and on your other devices, without a question. ' : noted && 'It also holds what an earlier check of your sounds noted: words, dates and how near each one was. '}The copy never holds recordings.</li><li>The app can open only its own hidden folder in your Google Drive. It cannot see your other files.</li><li>The app sees the name and email address of the account, and shows them to you. They stay in this browser.</li><li>The copy goes straight from this browser to Google. We never see it. Google can read it, like your other files in Google Drive.</li></ul>
      {outcome}
      <p class="row"><button type="button" class="btn" disabled={s.busy} onClick={syncNow}><GoogleMark /> Sign in with Google</button></p>
      <p class="soft">This opens Google’s own page, then brings you back here. On an iPhone or iPad, the app on the Home Screen and the browser have separate progress until you sync both.</p>
      <p class="legal"><a class="onward" href="./privacy">Privacy notice</a> <a class="onward" href="./terms">Terms</a></p>
    </section>
  );
  return (
    <section class="card sync" aria-busy={s.busy}><h2>Sync between devices</h2>
      {s.account && <p class="person"><b>{s.account.name}</b>{s.account.name !== s.account.email && <span>{s.account.email}</span>}</p>}
      <p role="status"><b>{synced(s)}</b></p>
      {s.erasing && !s.busy && !ask && <p><b>You deleted everything on this device, but your progress is still in Google Drive.</b> Tap “Sync now” to delete it there too.</p>}
      {outcome}
      {ask ? <Question ask={ask} holds={holds} /> : <>
        <div class="row">{!problem?.newer && <button type="button" class="btn main" disabled={s.busy} onClick={syncNow}>Sync now</button>}
          {problem?.repair && <button type="button" class="btn" disabled={s.busy} onClick={() => void repair()}>Correct the dates</button>}
          {problem?.startAgain && <button type="button" class="btn" disabled={s.busy} onClick={() => setOpen('again')}>Make a new copy</button>}
          <button type="button" class="btn quiet" disabled={s.busy} onClick={() => setOpen('out')}>Sign out</button></div>
        <p class="soft">{s.signedIn ? 'You are signed in for about an hour. Until then, the app also syncs by itself when you leave an exercise.' : 'Tap “Sync now” when you start and when you stop on a device. Google may ask you to sign in again.'} The choice of light or dark, text size, downloads and recordings are not part of the copy.</p>
        <Earlier s={s} holds={holds} /></>}
      {open === 'out' && <Dialog title="Sign out" onClose={close}>
        <h3>On this device</h3><p>Your progress stays here, and the copy stays in Google Drive for your other devices. The app forgets your name and email address.</p>
        <div class="row"><button type="button" class="btn main" onClick={() => { close(); signOut(); }}>Sign out here</button></div>
        <h3>Everywhere</h3><p>This also deletes the copy in Google Drive with its earlier versions, and ends the app’s access to your Google account. Sync stops on all your devices. Each device keeps its own progress.</p>
        <div class="row"><button type="button" class="btn danger" onClick={() => { close(); void signOutEverywhere(); }}>Delete the copy and sign out everywhere</button></div>
        <p><Out href={PERMISSIONS}>See which apps can use your Google account</Out></p></Dialog>}
      {open === 'again' && <Dialog title="Make a new copy?" onClose={close}><p>This puts a new copy of the progress on this device in Google Drive. The one that cannot be read is not deleted: it stays in the same hidden folder under another name. Your other devices keep their progress and add it when they sync.</p>
        <div class="row"><button type="button" class="btn main" onClick={close}>Cancel</button><button type="button" class="btn" onClick={() => { close(); void startAgain(); }}>Make a new copy</button></div></Dialog>}
    </section>
  );
}

/** Above other pages: one quiet line on Home and Progress for those who sync, and on any page what came of a tap. */
export { resume } from './index.ts';
export function SyncNotice({ page }: { page: string }) {
  const s = useSync(), own = page === 'home' || page === 'progress', stuck = !s.busy && (s.ask || s.problem || s.erasing);
  if (page === 'settings' || !available) return null;
  if (s.stray) return <Stray />;
  if (stuck && (own || s.asked) && (s.connected || s.asked)) return <div class="strip" role="status"><Icon name="info" size={20} /><p>{s.ask ? 'Sync has a question for you.' : s.problem ? s.problem.text : 'Your progress is still in Google Drive.'}</p><a class="btn" href="#/settings">Open Settings</a></div>;
  return s.connected && own ? <p class="syncline" role="status"><span>{synced(s)}</span><button type="button" class="btn" disabled={s.busy} onClick={syncNow}>Sync</button></p> : null;
}

/** On “My topic”: what a sync replaced with a newer topic from another device, for every exam, also when the page has none to show. All of them share the room there is, so all can be deleted here. `exam`: the one of that page. */
export function OlderTopics({ exam }: { exam: string | null }) {
  const older = useOlderTopics(), unread = unreadTopics(), mine = older.filter(t => t.exam === exam), [bad, setBad] = useState(false);
  if (!older.length && !unread) return null;
  const one = (t: Kept) => <div key={`${t.exam}:${t.topic.at}:${t.topic.title}`}><h3>{t.topic.title || 'Without a title'}</h3>{t.exam !== exam && <p class="soft">For {EXAMS.find(e => e.id === t.exam)?.name ?? 'an exam that this version of the app does not have'}</p>}<ul class="bullets">{t.topic.points.filter(p => p.trim()).map((p, i) => <li key={i}>{p}</li>)}</ul>
    <div class="row">{t.exam === exam && <button type="button" class="btn" onClick={() => setBad(!takeBack(t))}>Use this one</button>}<button type="button" class="btn quiet" onClick={() => setBad(!dropTopic(t))}>Delete it</button></div></div>;
  return <section class="card older"><h2>Topics you replaced</h2><p>You changed your topic on two devices. The newer one is {mine.length ? 'above' : 'in use'}. The older one stays on this device until you delete it.</p><Message m={bad ? { bad, text: 'That did not work. This device may be full. Your topics were not changed.' } : null} />
    {[...mine, ...older.filter(t => t.exam !== exam)].map(one)}
    {unread > 0 && <p class="soft">{unread === 1 ? 'One older topic cannot be shown. It may be' : `${unread} older topics cannot be shown. They may be`} from a newer version of the app, so nothing was deleted.</p>}</section>;
}
