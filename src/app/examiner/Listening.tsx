import type { RefObject } from 'preact';
import { HELP } from '../../safety/help.ts';
import type { Ear } from '../lib/ends.ts';
import { Icon, upper } from '../ui/bits.tsx';

export const TAPS = 'This part goes on with taps.';
export const ASKS = 'The microphone opens slowly. Your browser may ask you each time. So this part goes on with taps.';
export const NOBODY = 'We did not hear you, so the microphone is off. Tap when you are ready to speak.';
export const FINISHED = 'I have finished';

export const OPENING = 'The microphone opens in a moment. Your browser may ask to use it.';
export const ON = 'Your turn. The microphone is on.';
/** Nobody has spoken yet, so the examiner can still say it again. */
export const isWaiting = (ear: Ear | null): boolean => ear === 'waiting' || ear === 'still';

/** What the learner sees while the microphone is on and the app listens for the end of the turn. `task`: what to do, as in “Your turn: answer”. */
export const Listening = ({ ear, task, meter }: { ear: Ear | null; task: string; meter: RefObject<HTMLMeterElement | null> }) => <>
  <p class="task">{upper(task.replace(/^Your turn: /, ''))}</p>
  <meter ref={meter} min={0} max={0.6} value={0} aria-label="Sound level" />
  <p class="ear" data-ear={ear}>{ear === 'soon' ? <><svg class="ring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="9" pathLength={1} /></svg><span>Your turn ends in a moment. Keep talking to go on.</span></>
    : ear === 'noisy' ? <><Icon name="info" size={20} /><span>We cannot hear when you stop. Tap when you have finished.</span></>
    : ear === 'still' ? <span>It is your turn. We cannot hear you yet.</span>
    : ear === 'waiting' ? <span>Speak when you are ready.</span> : <span>When you stop, your turn ends by itself.</span>}</p></>;
/** Why the learner taps now, although the app listens to the words. */
export const UNSURE = 'The app is not sure what you asked. Tap what fits best. The examiner then answers.';
export const WHY_NOT = { busy: 'The app cannot listen to your words now, because another tab or “Check it” uses a model.', gone: 'The app cannot listen to your words now, because its files are not all on this device. You can get them in Settings.' } as const;
export const THINKS = 'The examiner is thinking';
export const NotThat = ({ onClick }: { onClick: () => void }) => <button type="button" class="btn quiet" onClick={onClick}>That is not what I asked</button>;
/** Something that was said sounded serious. The words are ours, and nothing about it is kept. */
export const Help = ({ why }: { why: keyof typeof HELP }) => <div class="help" style={{ maxWidth: '34rem', marginInline: 'auto', textAlign: 'left' }} role="alert" data-help={why}>{HELP[why].map(l => <p key={l}>{l}</p>)}<p class="soft">The microphone is off, and the clock stands still. The app keeps no note of this.</p></div>;
/** For a few seconds after the app has ended a turn. */
export const NotFinished = ({ onClick, main = true }: { onClick: () => void; main?: boolean }) => <button type="button" class={main ? 'btn main' : 'btn'} onClick={onClick}>I had not finished</button>;
export const TapInstead = ({ onClick }: { onClick: () => void }) => <button type="button" class="btn quiet" onClick={onClick}>Tap instead</button>;
