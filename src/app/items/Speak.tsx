import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MicError } from '../../recorder.ts';
import { inWords, minutes } from '../lib/clock.ts';
import { OPENS, type Hands } from '../lib/hands.ts';
import { recordTurn, type Recording as Taking, type Take } from '../lib/recorder.ts';
import { stayAwake } from '../lib/wake.ts';
import { Paragraphs } from '../screens/Sheets.tsx';
import { CUT, MIC, SILENT } from '../screens/Talk.tsx';
import { Icon, type IconName } from '../ui/bits.tsx';
import { Figures } from '../ui/Figures.tsx';
import { Session } from '../ui/Session.tsx';
import { drawingOf } from './drawn.ts';
import { easyDo } from './easy.ts';
import { placeOf, type Form } from './forms.ts';
import { nounOf } from './story.ts';
import { Bar, useOnce, type Hearing } from './Round.tsx';
import * as say from './say.ts';
import { ownMost, timesOf, type Speech, type Spoken, type SpokenTo } from './say.ts';
import type { ItemOf } from './types.ts';

/** One thing to hear, and the time to speak after it. What comes before and afterwards is in Speaking.tsx, in Story.tsx and in Test.tsx. */

const DO: Record<Spoken['kind'], string> = {
  intro: 'Say a few words about yourself.', 'read-aloud': 'Read the text aloud.', repeat: 'Listen, and say the same sentence.', figure: 'Say what the figure shows. Begin with the most important thing.', picture: 'Say what you can see: the place, the people, and what they are doing.',
  retell: 'Listen, and say in your own words what it was about.', 'hear-answer': 'Listen to the story. Three questions come after it.', 'short-answer': 'Listen, and answer in a word or two.', discussion: 'Listen, and say who thinks what, and how it ends.', situation: 'Read and listen. Then say what you would say to this person.',
};
/** What came of the time to speak. `take`: null without a recording. In memory only, and only until the next exercise. */
export interface Said { take: Take | null; secs: number; cut?: string }

export interface Place { title: string; aside: ComponentChildren; onLeave: () => void }
/** `head`: what stands at the top, where it is not the title of the item. `onCut`: this is the test. Nothing begins sooner, nothing waits, and nothing is heard again. It hears of a sound that something has cut. */
interface Speaking extends Place { form: Form; item: Spoken; timed: boolean; head?: string; mic: { current: boolean }; hands: Hands | null; onCut?: () => void; onDone: (x: Said) => void }
/** The sound comes first, once, and then the time to get ready. `onHeard`: nobody speaks after this one. `onAnew`: it belongs to something longer, which begins again as a whole when a sound was cut. */
export function Heard({ item, hearing, onPass, onHeard, onAnew, ...rest }: Omit<Speaking, 'item'> & { item: SpokenTo; hearing: Hearing; onPass: () => void; onHeard?: () => void; onAnew?: () => void }) {
  const { o, left, play, again } = useOnce(rest.form, item, hearing, rest.onCut), over = o.is === 'over', { head } = rest;
  useLayoutEffect(() => { if (over) onHeard?.(); }, [over]); if (over && !onHeard) return <Speak item={item} heard {...rest} />;
  const main = o.is === 'look' && !rest.onCut && !head ? <button key="main" type="button" class="btn main" onClick={play}>Play it now</button> : o.is === 'cut' ? <button key="main" type="button" class="btn main" onClick={() => { if (onAnew) return onAnew(); hearing.player.open(); rest.hands?.wake(); again(); }}>Start this exercise again</button> : o.is === 'blocked' || o.is === 'missing' ? <button key="main" type="button" class="btn main" onClick={play}>Play the sound</button> : <button key="main" type="button" class="btn main" aria-disabled>{rest.onCut ? 'Next' : 'Listen'}</button>;
  return <Session title={rest.title} onLeave={rest.onLeave} aside={rest.aside} scrollKey="do" actions={<>{main}{o.is === 'missing' && <button type="button" class="btn quiet" onClick={onPass}>Go on without it</button>}</>}>
    <Bar o={o} left={left} soon={head ? 'The question comes in' : 'The sound starts in'} /><Head form={rest.form} item={item} head={head} />
    {o.is === 'blocked' ? <Says>Your browser wants a tap before it plays a sound.</Says> : o.is === 'missing' ? <Says>This sound is not here. Check your connection. If you go on without it, this exercise is not counted.</Says> : o.is === 'cut' && <Says>The sound was interrupted. Start this exercise again{head && ` with the ${item.kind === 'hear-answer' ? nounOf(item) : 'story'}`}: it still counts once.</Says>}
    <Matter item={item} /><p class="sr" role="status">{o.is === 'look' && !head && `The sound starts in ${item.look ?? placeOf(rest.form, item.kind).look} seconds.`}</p>
  </Session>;
}
export const Says = ({ children }: { children: ComponentChildren }) => <p class="msg" role="alert"><Icon name="info" size={20} /> <span>{children}</span></p>;
function Head({ form, item, head, focus = true }: { form: Form; item: Spoken; head?: string | undefined; focus?: boolean }) { const top = useRef<HTMLHeadingElement>(null); useLayoutEffect(() => { if (focus) top.current?.focus({ preventScroll: true }); }, []); return <header class="item-head"><h1 ref={top} tabIndex={-1}>{head ?? item.title}</h1><p>{head ? 'Listen, and answer in a few words.' : (form.easy && easyDo(item.kind)) || DO[item.kind]}</p></header>; }
/** What stays on the page while somebody gets ready and speaks. */
export const Matter = ({ item }: { item: Spoken }) => (item.kind === 'intro' ? <section class="card"><p>{item.prompt}</p></section> : item.kind === 'read-aloud' ? <section class="card reading"><Paragraphs text={item.text} /></section> : item.kind === 'situation' ? <section class="card"><Paragraphs text={item.text} /></section> : item.kind === 'figure' ? <Figures of={[item.figure]} /> : item.kind === 'picture' ? <Scene item={item} /> : null);
/** Whoever cannot see it learns only where it is, because more would be the answer. After the exercise, all that it shows is there in words. */
const Scene = ({ item: { scene, place } }: { item: ItemOf<'picture'> }) => <div class="drawn"><svg viewBox="0 0 400 300" role="img" aria-label={`A picture of ${place}. To describe it, you must see it.`}>{drawingOf(scene)}</svg></div>;

const NOW: Record<Speech['is'], [IconName, string]> = { prepare: ['clock', 'Get ready'], wait: ['info', 'Your turn'], opening: ['clock', 'Starting the microphone'], speaking: ['practise', 'Speak now'], over: ['tick', 'Finished'] };
/** The time to get ready, and the time to speak. The words change each time, so nobody needs a tone or a colour. */
export function Speak({ form, item, head, heard = false, timed, mic, hands, title, aside, onCut, onLeave, onDone }: Speaking & { heard?: boolean }) {
  const { prepare, speak } = timesOf(form, item.kind), secs = timed ? speak : null;
  const [s, set] = useState(() => { const x = say.ready(timed ? prepare : null, Date.now()); return timed || !heard ? x : say.holdOn(x); }), ref = useRef(s), [now, setNow] = useState(Date.now), [problem, setProblem] = useState(''), taking = useRef<Taking | null>(null), stop = useRef<AbortController | null>(null), meter = useRef<HTMLMeterElement>(null), finished = useRef(false);
  const act = (f: (s: Speech, now: number) => Speech): boolean => { const t = Date.now(), was = ref.current, is = ref.current = f(was, t); set(is); setNow(t); return is !== was; };
  const done = (x: Said) => { if (finished.current) return; finished.current = true; onDone(x); };
  /** Without a recording. The seconds are those between the two taps, or until the time is over, while the page could be seen. */
  const aloud = () => { const was = say.spokenFor(ref.current, secs ?? ownMost(item.kind), Date.now()); if (act(say.over)) done({ take: null, secs: was }); };
  /** `alone`: nobody has tapped, so there is a moment between the sound and the microphone. */
  async function start(alone: boolean) {
    if (alone && mic.current && !hands?.on) { act(say.holdOn); return; } // here the microphone needs a tap
    if (!act(say.open)) return; const { turn } = ref.current; setProblem('');
    if (!mic.current) { act((x, t) => say.speaks(x, turn, secs, t)); if (document.hidden) act(say.unseen); return; }
    const renewed = !alone && !!hands?.renews(); // after a lock or a call. The tap opens the microphone as it always did, and then the next one can come by itself again
    const mine = stop.current = new AbortController(), level = (l: number) => { if (meter.current) meter.current.value = l; }, most = secs ?? ownMost(item.kind);
    try {
      if (alone && heard) await new Promise(r => setTimeout(r, OPENS)); if (mine.signal.aborted) return;
      const r = hands?.on ? await hands.turn({ kind: 'answer', begun: true, most }, mine.signal, level, () => {}) : await recordTurn(most, mine.signal, level); if (mine.signal.aborted) return;
      if (!r) { act(say.holdOn); setProblem(CUT.hidden!); return; } if (renewed) hands!.back(); else if (alone) hands?.opened();
      taking.current = r; act((x, t) => say.speaks(x, turn, secs, t)); const take = await r.done; taking.current = null; if (mine.signal.aborted) return;
      if (hands?.asks) hands.on = false; // the browser asks each time, so the rest goes on with taps
      act(say.over); done(take && take.secs > 0 && !take.silent ? { take, secs: take.secs, ...(take.cut && CUT[take.cut] && { cut: CUT[take.cut]! }) } : { take: null, secs: 0, cut: (take?.cut && CUT[take.cut]) || SILENT });
    } catch (e) {
      if (mine.signal.aborted) return; const what = e instanceof MicError ? e.problem : 'busy'; act(say.holdOn);
      if (what === 'busy') { if (hands?.on) hands.fail(); setProblem(`${MIC.busy} Tap to try again.`); } else { mic.current = false; setProblem(`${MIC[what]} You can speak without recording.`); }
    }
  }
  const latest = useRef(start); latest.current = start;
  useLayoutEffect(() => {
    const awake = stayAwake(), timer = setInterval(() => { const t = Date.now(); if (say.isDue(ref.current, t)) { if (ref.current.is === 'prepare' && onCut && document.hidden) { if (act(say.lapse)) done({ take: null, secs: 0, cut: CUT.hidden! }); } else if (ref.current.is === 'prepare') void latest.current(true); else if (!taking.current) aloud(); /* a recording ends by itself */ } setNow(t); }, 200);
    const seen = () => { if (onCut) return void act(document.hidden ? say.unseen : say.seen); if (!document.hidden) return void act(say.back); act(say.away); if (ref.current.is === 'speaking' && !taking.current) aloud(); };
    if (timed && !prepare) void start(true); if (document.hidden) seen(); document.addEventListener('visibilitychange', seen);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', seen); stop.current?.abort(); awake(); };
  }, []);
  const left = say.leftOf(s, now), rec = mic.current, picture = item.kind === 'picture' /* above its title, so that a small phone shows all of it */, [icon, what] = NOW[s.is];
  const main = s.is === 'speaking' ? <button key="main" type="button" class="btn main" onClick={() => (taking.current ? taking.current.stop() : aloud())}>{onCut ? 'Next' : rec ? 'Stop' : 'I have finished'}</button> : s.is === 'opening' || s.is === 'over' || (onCut && s.is === 'prepare') ? <button key="main" type="button" class="btn main" aria-disabled>{onCut ? 'Next' : rec ? 'Starting…' : 'Speak'}</button> : <button key="main" type="button" class="btn main" onClick={() => void start(false)}>{rec ? 'Record' : 'Speak'}{s.is === 'prepare' && timed && ' now'}</button>;
  return <Session title={title} onLeave={onLeave} aside={aside} scrollKey="do" actions={<>{main}{s.is === 'wait' && rec && !!problem && <button type="button" class="btn quiet" onClick={() => { mic.current = false; void start(false); }}>Without recording</button>}</>}>
    <div class={`soundbar once saying ${s.is}`}><Icon name={icon} size={22} /><p><b>{s.is === 'opening' && !rec ? NOW.speaking[1] : what}</b>{left !== null && <span class="count"> {minutes(left)}</span>}{s.is === 'speaking' && rec && <meter ref={meter} min={0} max={0.6} value={0} aria-label="Sound level" />}</p></div>
    {picture && <Matter item={item} />}<Head form={form} item={item} head={head} focus={!heard} />{problem && <Says>{problem}</Says>}{!picture && <Matter item={item} />}
    <p class="sr" role="status">{s.is === 'prepare' && left !== null ? `Get ready. You have ${inWords(prepare)}.` : s.is === 'speaking' ? `Speak now.${rec ? ' We are recording.' : ''}` : ''}</p>
  </Session>;
}
