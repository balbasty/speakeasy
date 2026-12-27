import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../ui/bits.tsx';
import { canListen, device, saveWay, setDevice, useWay } from './choice.ts';

/** On the page before a part: says that the microphone opens by itself, for whoever has chosen that. */
export function Which() {
  const { way } = useWay();
  return way === 'listen' && canListen() ? <p class="which"><Icon name="practise" size={20} /> <span>The examiner hears when you stop. The microphone opens by itself when it is your turn, and closes when you stop. <a href="#/settings">Change this</a></span></p> : null;
}
/** Offers the examiner who listens, once on this device. Whoever does not say yes is not asked again. */
export function Offer() {
  const { way } = useWay(), [ask, setAsk] = useState(() => way === 'tap' && canListen() && !device().asked), [yes, setYes] = useState(false);
  useEffect(() => { if (ask) setDevice({ asked: true }); }, []);
  if (!ask) return null;
  if (yes) return <section class="card offer"><p class="msg" role="status"><Icon name="tick" size={20} /> <span>The examiner now hears when you stop. You can change this in <a href="#/settings">Settings</a>.</span></p></section>;
  return <section class="card offer"><h2>Fewer taps?</h2><p>The app can hear when you stop speaking. Then the microphone opens by itself when it is your turn, and closes when you stop.</p>
    <p class="row"><button type="button" class="btn" onClick={() => { saveWay('listen'); setYes(true); }}>Try it</button><button type="button" class="btn quiet" onClick={() => setAsk(false)}>No, thanks</button></p></section>;
}
