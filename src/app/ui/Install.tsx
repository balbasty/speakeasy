import { Fragment, type ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { saveCopy } from '../lib/backup.ts';
import { DEVICES, askBrowser, here, installed, putAway, useInstall, type Device } from '../lib/install.ts';
import { isBlank } from '../lib/state.ts';
import { useStore } from '../lib/store.ts';
import { Dialog, Icon, Message, type IconName } from './bits.tsx';

type Step = [IconName, ComponentChildren];
const B = ({ children }: { children: string }) => <b>{children}</b>;
const share: Step = ['share', <>Tap <B>Share</B>, a box with an arrow pointing up. If you can’t see it, tap the three dots first.</>];
const add: Step = ['addto', <>Scroll down and tap <B>Add to Home Screen</B>. You may need to tap <B>More</B> to find it.</>];
const open: Step = ['phone', <>Open the new icon once while you are online, so that it can store everything.</>];
const STEPS: Record<Device, { lead?: string; steps: Step[]; after?: string }> = {
  iphone: { steps: [share, add, ['tick', <>Tap <B>Add</B>. If there is a switch for <B>Open as Web App</B>, leave it on.</>], open] },
  ipad: { steps: [['share', <>Tap <B>Share</B>, a box with an arrow pointing up, near the address at the top. If you can’t see it, tap the three dots first.</>], add, ['tick', <>Tap <B>Add</B>. If there is a switch for <B>Open as Web App</B>, leave it on.</>], open] },
  'ios-other': { steps: [['share', <>Tap <B>Share</B>, a box with an arrow pointing up, by the address or in the menu.</>], add, ['tick', <>Tap <B>Add</B>.</>], open], after: 'If Add to Home Screen is not there, open this page in Safari and try again.' },
  android: { steps: [['dots', <>Open the browser’s menu, usually three dots.</>], ['addto', <>Tap <B>Add to Home screen</B> or <B>Install app</B>.</>], ['tick', <>Tap <B>Install</B>.</>]], after: 'If you have installed it before, look for it among your apps.' },
  samsung: { steps: [['menu', <>Tap the menu, three lines at the bottom.</>], ['addto', <>Tap <B>Add page to</B> or <B>Add to</B>, then <B>Home screen</B>.</>], ['tick', <>Tap <B>Add</B>.</>]] },
  'android-firefox': { steps: [['dots', <>Tap the menu, three dots beside the address.</>], ['addto', <>Tap <B>Add app to Home screen</B>, <B>Add to Home screen</B> or <B>Install</B>. It may be under <B>More</B>.</>], ['tick', <>Tap <B>Add</B>.</>]] },
  mac: { steps: [['share', <>In the menu bar, open <B>File</B>. Or click <B>Share</B>, a box with an arrow pointing up.</>], ['addto', <>Choose <B>Add to Dock</B>.</>], ['tick', <>Click <B>Add</B>.</>]], after: 'This needs macOS Sonoma or later.' },
  computer: { steps: [['install', <>Look for an install button at the end of the address bar and click it.</>], ['dots', <>No button? Open the browser’s menu and look for <B>Install</B>, sometimes under <B>Apps</B> or <B>Cast, save and share</B>.</>], ['tick', <>Click <B>Install</B>.</>]], after: 'If you have installed it before, look for it among your apps.' },
  'computer-firefox': { lead: 'Firefox can’t install this app on most computers. You could:', steps: [['laptop', <>Open this page in Chrome, Edge or Safari and install it from there.</>], ['star', <>Or bookmark it here. It works without a connection either way.</>]] },
  inside: { lead: 'You are looking at this page inside another app, which can’t add it to your home screen.', steps: [['more', <>Open the menu, often three dots, or tap <B>Share</B>.</>], ['compass', <>Choose <B>Open in browser</B>, <B>Open in Safari</B> or <B>Open in Chrome</B>.</>], ['addto', <>Then come back to <B>Settings</B> there for the next steps.</>]] },
};
const IOS: Device[] = ['iphone', 'ipad', 'ios-other', 'inside'];

const REMOVAL = 'If you remove the app from your home screen, the progress kept in it is deleted. Save a copy in Settings first.';
/** On an iPhone, an iPad and in Safari on a Mac, the installed app cannot see what the browser has stored. */
function TakeAlong() {
  const [said, setSaid] = useState<{ text: string } | null>(null);
  return (
    <div class="takealong"><h3>First, take your progress with you</h3>
      <p>The installed app starts empty. Save your progress to a file here, then load it in the new app’s Settings.</p>
      <p class="row"><button type="button" class="btn" onClick={() => { saveCopy(); setSaid({ text: 'Saved to your downloads.' }); }}>Save a copy</button></p><Message m={said} /></div>
  );
}

function InstallPanel({ onClose }: { onClose: () => void }) {
  const [me] = useState(here), [device, setDevice] = useState<Device>(me.device), s = useStore(), { lead, steps, after } = STEPS[device];
  return (
    <Dialog title="Add to your home screen" onClose={onClose}>
      {(me.ios ? IOS.includes(device) : me.device === 'mac' && device === 'mac') && !isBlank(s) && <TakeAlong />}
      {lead ? <p>{lead}</p> : <p class="look-for"><img src="./icon.svg" width="56" height="56" alt="" /><span>Afterwards, look for this picture.</span></p>}
      <ol class="steps">{steps.map(([icon, text], i) => <li key={`${device}${i}`}><Icon name={icon} size={28} /><span>{text}</span></li>)}</ol>
      {after && <p class="soft">{after}</p>}
      <label class="field"><span>Different device?</span><select value={device} onChange={e => setDevice(e.currentTarget.value as Device)}>{Object.entries(DEVICES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    </Dialog>
  );
}

/** One tap opens the browser's own prompt where there is one, and the steps for this device where there is not. */
function useAdd() {
  const { ready, settled } = useInstall(), [panel, setPanel] = useState(false);
  const act = () => { void askBrowser().then(shown => { if (!shown) setPanel(true); }); };
  return { settled, label: ready ? 'Add it' : 'Show me how', act, panel: panel && <InstallPanel onClose={() => setPanel(false)} /> };
}
export function InstallSection() {
  const { label, act, panel } = useAdd();
  if (installed()) return here().ios ? <section class="card install"><h2>On your home screen</h2><p>{REMOVAL}</p></section> : null;
  return <section class="card install"><h2>Add to your home screen</h2><p>It then opens like any other app, with or without a connection.</p><p class="row"><button type="button" class="btn" onClick={act}>{label}</button></p>{panel}</section>;
}
/** Offered on the home page after a first practice, until it is put away. Not where the browser could not do it anyway. */
export function InstallCard() {
  const { settled, label, act, panel } = useAdd(), { device } = here();
  const what = device === 'mac' || device === 'computer' ? 'Add this app to your computer' : 'Add this app to your home screen';
  return <Fragment>{!settled && !installed() && device !== 'computer-firefox' && <section class="card install" aria-label={what}><h2>{what}</h2><p>It opens like any other app, with or without a connection.</p><p class="row"><button type="button" class="btn" onClick={act}>{label}</button><button type="button" class="btn quiet" onClick={() => putAway('dismissed')}>Not now</button></p></section>}{panel}</Fragment>;
}
