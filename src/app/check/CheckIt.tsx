import type { Tried } from '../lib/tries.ts';
import { Icon } from '../ui/bits.tsx';
import { askedOf, slipOf } from './asked.ts';
import type { Checked, Outcome } from './session.ts';
import type { Level } from '../../sounds/single.ts';
import { countsFor, levelOf, mistakeIn, verdictOf, type Verdict } from './say.ts';
import { Rough } from './Rough.tsx';

/** What was understood of one recording. */
export interface Understood { is: 'done'; word: string; verdict: Verdict; level: Level; /** Its number is kept. */ counts: boolean; way?: string; dull?: boolean; tried: Tried }
/** What the exercise shows about the check: at work (`ready`: the model listens already), what was understood, or why there is nothing. */
export type Now = { is: 'busy'; ready: boolean } | Understood | { is: 'over'; text: string };
const OVER = {
  failed: 'We could not check this word. Try again, or go on.', busy: 'Another tab is using the model. Close that tab, then try again.', gone: 'Some files for the check are no longer on this device. You can download them again.',
  off: 'Your browser closed this page twice during a check, so we have switched the check off. This device may not have enough memory for it. You can switch it on again in Settings.',
} as const;
export const nowOf = (word: string, o: Outcome): Now | null => (o.is === 'done' ? understood(word, o) : o.is === 'stopped' ? null : { is: 'over', text: OVER[o.is] });
// A saved margin is about the main sound of a word in “Say … again.” Where another one fitted better, the try says nothing about it.
const understood = (word: string, { tried, way, dull }: Checked): Understood => ({ is: 'done', word, verdict: verdictOf(tried, way), level: levelOf(tried, way), counts: countsFor(tried, way), way, dull, tried: way !== undefined && slipOf(word, way) !== askedOf(word)?.slips[0] ? { ...tried, clear: false } : tried });

const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** The word that was understood: another one, or the word itself with what was different. */
export function Heard({ of: { word, verdict, way } }: { of: Understood }) {
  if (verdict === 'unclear') return <>We are not sure what you said</>;
  if (verdict === 'fine') return <>We understood: <b>{word}</b></>;
  const m = mistakeIn(word, way);
  return <>We understood: {m.name ? <b>{m.name}</b> : <><b>{word}</b>, but {m.as}</>}</>;
}

/** The answer to “Check it”, right under the word. */
export function Answer({ now, tomorrow }: { now: Now; /** The word comes back tomorrow because of this answer. */ tomorrow: boolean }) {
  if (now.is === 'busy') return <p class="now" role="status">{now.ready ? 'Checking…' : 'Getting ready… The first word takes a little longer.'}</p>;
  if (now.is === 'over') return <p class="msg" role="status"><Icon name="info" size={20} /> <span>{now.text}</span></p>;
  const m = now.verdict === 'again' ? mistakeIn(now.word, now.way) : null;
  return <div class="answer" role="status">
    <p class="understood"><Heard of={now} />{m?.name && <span>Your word: <b>{now.word}</b></span>}</p>
    {m && <><p>{m.what} {upper(m.right)}</p><p><b>Try this:</b> {m.tip}</p></>}
    {now.verdict === 'unclear' && <p>{now.dull ? 'Your microphone cuts off high sounds, such as s and th. If you use a headset, try without it.' : 'Say it again, a little louder and closer to the microphone, in a quieter room.'}</p>}
    <p class="soft">{now.level === 'reliable' ? 'The app can be wrong. Trust your ear too.' : <><Rough /> {now.level === 'weak' ? 'The app is often wrong about this word. Trust your ear.' : 'The app sometimes gets this sound wrong. Trust your ear more.'}</>}{tomorrow && ' This word comes back tomorrow.'}</p>
  </div>;
}
