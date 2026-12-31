import { useEffect, useState } from 'preact/hooks';
import { EXAMINER_ANSWERS } from '../../config.ts';
import type { Exam, Phase } from '../lib/types.ts';
import { Icon } from '../ui/bits.tsx';
import { MOST_STOPS, possible, setAnswers, useAnswers } from './answers.ts';
import { canListen, device, saveWay, setDevice, useWay } from './choice.ts';
import { listensIn } from './mind.ts';

/** Who hears the end of a turn. Where a computer asks, that is the app and no examiner. */
type Hears = 'examiner' | 'app';
export const hearsIn = (exam: Pick<Exam, 'computer'>): Hears => (exam.computer ? 'app' : 'examiner');
/** On the page before a part: says that the microphone opens by itself, for whoever has chosen that, and whether the app listens to the words. */
export function Which({ exam, phase }: { exam: Exam; phase: Phase }) {
  const { way } = useWay(), who = hearsIn(exam), words = way === 'match' && possible() && listensIn(exam, phase);
  return way !== 'tap' && canListen() ? <p class="which"><Icon name="practise" size={20} /> <span>The {who} hears when you stop{words && ', and answers what you ask'}. The microphone opens by itself when it is your turn, and closes when you stop. {words && 'A model on your device listens to what you said, and it is sometimes wrong. '}<a href="#/settings">Change this</a></span></p> : null;
}
/** Offers the examiner who listens, once on this device. Whoever does not say yes is not asked again. */
export function Offer({ who = 'examiner' }: { who?: Hears }) {
  const { way } = useWay(), [ask, setAsk] = useState(() => way === 'tap' && canListen() && !device().asked), [yes, setYes] = useState(false);
  useEffect(() => { if (ask) setDevice({ asked: true }); }, []);
  if (!ask) return null;
  if (yes) return <section class="card offer"><p class="msg" role="status"><Icon name="tick" size={20} /> <span>The {who} now hears when you stop. You can change this in <a href="#/settings">Settings</a>.</span></p></section>;
  return <section class="card offer"><h2>Fewer taps?</h2><p>The app can hear when you stop speaking. Then the microphone opens by itself when it is your turn, and closes when you stop.</p>
    <p class="row"><button type="button" class="btn" onClick={() => { saveWay('listen'); setYes(true); }}>Try it</button><button type="button" class="btn quiet" onClick={() => setAsk(false)}>No, thanks</button></p></section>;
}
/** Says once that the app has gone back to “hears when you stop” by itself. */
export function SwitchedBack({ who = 'examiner' }: { who?: Hears }) {
  const { stops, told } = useAnswers();
  if (!EXAMINER_ANSWERS || told || stops < MOST_STOPS) return null;
  return <section class="card"><p class="msg" role="status"><Icon name="info" size={20} /> <span>Your browser closed the app twice while {who === 'app' ? 'it' : 'the examiner'} listened to your words. This device may not have enough memory for it. So the {who} now only hears when you stop. What you had done until then is in your progress. You can change this in <a href="#/settings">Settings</a>.</span></p>
    <p class="row"><button type="button" class="btn" onClick={() => setAnswers({ told: true })}>OK</button></p></section>;
}
