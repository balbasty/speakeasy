import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SOUND_CHECK } from '../../config.ts';
import { MicError } from '../../recorder.ts';
import type { Player, Sound } from '../lib/player.ts';
import { recordTurn, type Recording, type Take } from '../lib/recorder.ts';
import { stayAwake } from '../lib/wake.ts';
import { CUT, MIC } from '../screens/Talk.tsx';
import { Icon } from '../ui/bits.tsx';
import { Answer, type Now } from '../check/CheckIt.tsx';
import { Offer } from '../check/Offer.tsx';
import { mistakeIn } from '../check/say.ts';
import { trustedIn } from '../../check/sounds.ts';
import type { PhraseItem, SayItem, SentenceItem } from './choose.ts';
import { Marked, Sounds } from './Marked.tsx';
import { general } from './content.ts';
import { clip } from './types.ts';

/** What every kind of exercise gets from the round around it. `sound` and `at` say what is playing now: `at` counts from 0 in a row of sounds. */
export interface Playing { player: Player; sound: Sound; at: number }
export type Frame = (body: ComponentChildren, actions: ComponentChildren, step: string) => ComponentChildren;
type Step = 'ready' | 'opening' | 'speaking' | 'compare';
const MOST = { say: 6, sentence: 15, phrase: 40 } as const; // seconds

export const Unheard = ({ sound }: { sound: Sound }) => (sound === 'missing' ? <p class="msg bad" role="alert"><Icon name="info" size={20} /> <span>This sound is not here. Check your connection, then tap Listen.</span></p> : sound === 'blocked' ? <p class="soft" role="status">Your browser did not start the sound. Tap Listen.</p> : null);
export const Listen = ({ player, id, name = 'Listen', label, disabled }: { player: Player; id: string; name?: string; label?: string; disabled?: boolean }) => <button type="button" class="btn" aria-label={label} disabled={disabled} onClick={() => void player.play(id)}><Icon name="play" size={20} />{name}</button>;

/** A word, a sentence or an answer to a cue: listen, say it aloud, and hear both. Without the check in the app, the learner says how it went. With it, nobody has to judge: whoever wants a thing back tomorrow can say so.
 *  `check`: whether “Check it” is there (yes), would be after a download (offer), cannot help with this word (no), or is off. `now`: what it says. The recording goes with this component. */
export function Speak({ item, check = 'off', now: says = null, playing: { player, sound, at }, frame, onCheck, onDone }: { item: SayItem | SentenceItem | PhraseItem; check?: 'yes' | 'offer' | 'no' | 'off'; now?: Now | null; playing: Playing; frame: Frame; /** Null: there will be a new recording, so what was said about the last one goes. */ onCheck?: (take: Take | null) => void; onDone: (good: boolean) => void }) {
  const [step, setStep] = useState<Step>('ready'), [take, setTake] = useState<Take | null>(null), [mic, setMic] = useState(true), [problem, setProblem] = useState(''), [gone, setGone] = useState(false), [offer, setOffer] = useState(false);
  const recording = useRef<Recording | null>(null), stop = useRef<AbortController | null>(null), meter = useRef<HTMLMeterElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const free = item.kind === 'phrase', id = item.kind === 'say' ? (item.again ? clip.again : clip.word)(item.voice, item.word) : item.kind === 'sentence' ? clip.sentence(item.sentence.id) : clip.cue(item.cue.id), again = item.kind === 'say' && item.again;
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step === 'compare']);
  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => (step === 'speaking' ? stayAwake() : undefined), [step]);
  // Whoever leaves the page, even for a moment, leaves no recording behind.
  useEffect(() => {
    if (!take) return;
    const hide = () => { if (document.hidden) { player.stop(); setTake(null); setGone(true); } };
    hide(); // it may already be hidden
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [take]);

  /** The example first, then the learner, so that the difference is easy to hear. An answer of one's own has no single example. */
  const both = (mine: Take | null) => { if (!free) void player.play(id, ...(mine ? [mine.blob] : [])); else if (mine) void player.play(mine.blob); };
  function compare(mine: Take | null) { setTake(mine); setStep('compare'); both(mine); }
  async function start(record: boolean) {
    player.stop(); setProblem(''); setTake(null); setGone(false); setMic(record); onCheck?.(null);
    if (!record) return setStep('speaking');
    setStep('opening');
    const mine = stop.current = new AbortController();
    try {
      const r = await recordTurn(MOST[item.kind], mine.signal, l => { if (meter.current) meter.current.value = l; });
      if (mine.signal.aborted) return;
      if (!r) { setProblem(CUT.hidden!); return setStep('ready'); }
      recording.current = r; setStep('speaking');
      const t = await r.done;
      recording.current = null;
      if (mine.signal.aborted) return;
      if (!t || t.silent || t.cut === 'hidden' || t.cut === 'mic') { setProblem((t?.cut && CUT[t.cut]) || (t?.silent ? 'We could not hear anything. Check that your microphone is on.' : CUT.hidden!)); return setStep('ready'); }
      compare(t);
    } catch (e) {
      if (mine.signal.aborted) return;
      setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} You can still practise: say it without recording.`); setStep('ready');
    }
  }
  const finish = () => { if (recording.current) recording.current.stop(); else compare(null); };

  const word = item.kind === 'say' ? item.word : '', slip = says?.is === 'done' && says.verdict === 'again' ? mistakeIn(word, says.way) : null, back = !!slip && !!trustedIn(word);
  const now = step === 'compare' && (sound === 'playing' || sound === 'loading') ? (free ? null : at === 0 ? 'example' : 'you') : null;
  const what = again ? <h1 class="word again" ref={heading} tabIndex={-1}><span>“Say <b>{item.word}</b> again.”</span><Sounds of={general.words[item.word]!.sounds} /></h1>
    : item.kind === 'say' ? <h1 class="word" ref={heading} tabIndex={-1}>{item.word}<Sounds of={general.words[item.word]!.sounds} /></h1>
    : item.kind === 'sentence' ? <h1 class="sentence" ref={heading} tabIndex={-1}><Marked text={item.sentence.marked} /></h1>
    : <h1 ref={heading} tabIndex={-1}>{step === 'compare' ? 'Some good ways' : item.cue.task}</h1>;
  const body = <section class="turn drill" data-step={step}>
    {free && <><p class="who">{step === 'compare' ? item.cue.task : 'The examiner says'}</p>{step !== 'compare' && <blockquote>{item.cue.cue}</blockquote>}</>}
    {free && step !== 'compare' && <p class="who">Your turn</p>}
    {what}
    {problem && <p class="msg bad" role="alert"><Icon name="info" size={20} /> <span>{problem}</span></p>}
    <Unheard sound={sound} />
    {step === 'ready' && <><div class="row"><Listen player={player} id={id} name={free ? 'Listen again' : 'Listen'} />{item.kind === 'sentence' && <Listen player={player} id={clip.sentence(item.sentence.id, true)} name="Slower" />}</div>
      <p class="soft">{free ? 'Answer aloud with a phrase you know. Then see some good ways.' : again ? 'Listen, then say all three words, without a stop between them.' : item.kind === 'say' ? 'Listen, then say the word.' : 'Listen, then say the sentence in the same rhythm.'}</p></>}
    {step === 'opening' && <p role="status">Starting the microphone. Your browser may ask to use it.</p>}
    {step === 'speaking' && <><p class="now" role="status">{mic ? 'Speak now. We are recording.' : 'Say it aloud now.'}</p>{mic && <meter ref={meter} min={0} max={0.6} value={0} aria-label="Sound level" />}</>}
    {step === 'compare' && <>
      {free ? <ul class="ways">{item.cue.ways.map((w, i) => <li key={w.text}><p>{w.text} <span class="level">{w.level}</span></p><Listen player={player} id={clip.way(item.cue.id, i)} label={`Listen to: ${w.text}`} /></li>)}</ul> : null}
      {says && <Answer now={says} tomorrow={back} />}
      <div class="row">
        {!free && <button type="button" class="btn" data-now={now === 'example'} onClick={() => void player.play(id)}><Icon name="play" size={20} />Example</button>}
        {item.kind === 'sentence' && <Listen player={player} id={clip.sentence(item.sentence.id, true)} name="Slower" />}
        {slip?.hear && <Listen player={player} id={slip.hear.clip} name={`“${slip.hear.word}”`} label={`Listen to ${slip.hear.word}`} />}
        {take && <button type="button" class="btn" data-now={now === 'you'} onClick={() => void player.play(take.blob)}><Icon name="play" size={20} />{free ? 'Your answer' : 'You'}</button>}
        {take && !free && <button type="button" class="btn" onClick={() => both(take)}><Icon name="play" size={20} />Both</button>}
        <button type="button" class="btn quiet" onClick={() => void start(mic)}>{take ? 'Record again' : 'Say it again'}</button>
      </div>
      {gone && <p class="soft" role="status">You left the page, so your recording was deleted.</p>}
      {take && !says && (check === 'yes' || check === 'offer') && !offer && <><p class="row"><button type="button" class="btn check" onClick={() => (check === 'yes' ? onCheck?.(take) : setOffer(true))}><Icon name="tick" size={20} />Check it</button></p><p class="soft">See which word the app understands.</p></>}
      {take && !says && offer && <><Offer words={[word]} />{check === 'yes' && <p class="row"><button type="button" class="btn check" onClick={() => onCheck?.(take)}><Icon name="tick" size={20} />Check it</button></p>}</>}
      {!SOUND_CHECK ? <><p class="ask">{free ? 'Did you have a good phrase ready?' : again ? `Did “${item.word}” sound like the example?` : item.kind === 'say' ? 'Did your word sound like the example?' : 'Did your sentence sound like the example?'}</p><p class="soft">You decide. “Not yet” brings it back tomorrow.</p></>
        : !says && !(take && (check === 'yes' || check === 'offer')) && <p class="soft">{check === 'no' ? 'The app cannot check this one. ' : check === 'yes' ? 'Without a recording, the app cannot check this word. ' : ''}You can go on, or see it again tomorrow.</p>}
    </>}
    <p class="sr" role="status">{now === 'example' ? 'The example' : now === 'you' ? 'You' : ''}</p>
  </section>;
  const actions = step === 'compare' && !SOUND_CHECK ? <><button type="button" class="btn even" onClick={() => onDone(false)}>Not yet</button><button type="button" class="btn even" onClick={() => onDone(true)}>{free ? 'Yes' : 'Close enough'}</button></>
    : step === 'compare' ? <><button type="button" class="btn main" onClick={() => onDone(true)}>Next</button>{!back && <button type="button" class="btn" onClick={() => onDone(false)}>Bring it back tomorrow</button>}</>
    : step === 'opening' ? <button type="button" class="btn main" disabled>Starting…</button>
    : step === 'speaking' ? <button type="button" class="btn main" onClick={finish}>{mic ? 'Stop' : 'I have said it'}</button>
    : <><button type="button" class="btn main" onClick={() => void start(true)}>Record</button><button type="button" class="btn quiet" onClick={() => void start(false)}>Without recording</button></>;
  return frame(body, actions, step);
}
