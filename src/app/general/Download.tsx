import { useState } from 'preact/hooks';
import { MORE, WHY, downloadExtra, removeExtra, useMore, useOffline } from '../lib/offline.ts';
import { Icon, Message } from '../ui/bits.tsx';

const inMB = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;
/** Everything of the general practice on this device: what is there now, one tap to get it, and one to let it go. */
export function Download() {
  const more = useMore(), none = useOffline().state === 'none', [asked, ask] = useState(false), why = more?.why && WHY[more.why];
  if (none) return <p>This browser does not let the app store itself, so it needs a connection.</p>;
  if (!more) return <p>Checking what is on this device…</p>;
  const size = more.size ? inMB(more.size) : '';
  return <div class="download">
    {more.state === 'done' ? <><p class="msg"><Icon name="tick" size={20} /> <span>Downloaded{size && ` (${size})`}. All of the general practice works without a connection.</span></p>
        {!asked ? <p class="row"><button type="button" class="btn" onClick={() => ask(true)}>Remove the download</button></p>
          : <><p>Remove the sounds from this device? Your progress stays.</p><p class="row"><button type="button" class="btn main" onClick={() => { removeExtra(MORE); ask(false); }}>Remove</button><button type="button" class="btn" onClick={() => ask(false)}>Keep</button></p></>}</>
      : more.state === 'busy' ? <><p>Downloading the sounds: {more.have} of {more.total}. You can go on using the app.</p><progress value={more.have} max={more.total} aria-label="Sounds of the general practice downloaded" /><p class="row"><button type="button" class="btn" onClick={() => removeExtra(MORE)}>Stop and remove</button></p></>
      : <><p>{more.wanted ? 'Not all downloaded.' : 'Not downloaded.'} {more.have ? `${more.have} of ${more.total} sounds are here. ` : ''}The exercises that you read already work without a connection. The others need their sounds.</p>
        <p class="row"><button type="button" class="btn" onClick={() => downloadExtra(MORE)}>Download for offline{size && ` (${size})`}</button></p></>}
    <Message m={why ? { bad: true, text: why } : null} />
  </div>;
}
