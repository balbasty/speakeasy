import { useEffect, useRef, useState } from 'preact/hooks';
import { WHY, downloadExtra, packOf, removeExtra, saving, useExtras, useOffline } from '../lib/offline.ts';
import { usualOf, type Person } from '../lib/people.ts';
import { Player, type Sound } from '../lib/player.ts';
import type { ExamId } from '../lib/types.ts';
import { Icon, Message, upper } from '../ui/bits.tsx';
import { ANY, OFFERS, choiceFor, folderOf, peopleFor, saveVoice, useVoice } from './voice.ts';

const inMB = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;
const TITLE = 'The examiner’s voice', SURPRISE = 'Surprise me';
const names = (all: readonly Person[]) => all.map(p => p.label).join(', ').replace(/, (?=[^,]+$)/, ' and ');

/** Settings → The examiner's voice. Not there for an exam that has only one. */
export function VoiceCard({ exam }: { exam: ExamId }) {
  return peopleFor(exam).length ? <section class="card voices"><h2>{TITLE}</h2><Voices exam={exam} /></section> : null;
}
/** The same on the page before a part or a mock exam: who it is now, and the list for whoever opens it. */
export function VoiceFold({ exam }: { exam: ExamId }) {
  const choice = choiceFor(exam, useVoice()), [open, setOpen] = useState(false), people = peopleFor(exam), now = people.find(p => p.id === choice);
  if (!people.length) return null;
  return <section class="card voices"><h2>{TITLE}</h2><p><b>{now ? now.label : SURPRISE}</b>: {now ? now.accent : 'somebody new each time'}.</p>
    <details onToggle={e => setOpen(e.currentTarget.open)}><summary>Choose another voice</summary>{open && <Voices exam={exam} />}</details></section>;
}

function Voices({ exam }: { exam: ExamId }) {
  const people = peopleFor(exam), usual = usualOf(exam), others = people.slice(1), offer = OFFERS[exam]!, choice = choiceFor(exam, useVoice()), sets = useExtras(others.map(p => packOf(exam, p.id))), none = useOffline().state === 'none';
  const [lost, setLost] = useState(false), [heard, setHeard] = useState<{ id: string; sound: Sound }>({ id: '', sound: 'idle' }), who = useRef(''), ref = useRef<Player | null>(null);
  const player = ref.current ??= new Player([], sound => setHeard({ id: who.current, sound }));
  useEffect(() => () => { ref.current?.close(); ref.current = null; }, []);
  const choose = (id: string) => setLost(!saveVoice(id, exam)), busy = heard.sound === 'loading' || heard.sound === 'playing';
  /** From that person's sounds only: nobody else may speak in their place here. */
  const listen = (id: string) => { player.stop(); if (busy && heard.id === id) return; who.current = id; player.use([{ folder: folderOf(exam, id) }]); void player.play(offer.sample); };
  const size = (p: Person) => offer.people[p.id]?.size ?? 0, stateOf = (p: Person) => sets[others.indexOf(p)] ?? null;
  const about = (p: Person) => `${upper(p.accent)}.${p === usual ? ' The usual voice.' : stateOf(p)?.state === 'done' ? ' On this device.' : ` ${inMB(size(p))}.`}`;
  const of = people.find(p => p.id === heard.id), trouble = heard.sound === 'missing' ? `${of?.label ?? 'This voice'} could not be loaded. Check your connection, then try again.` : heard.sound === 'blocked' ? 'Your browser did not start the sound. Tap again.' : '';
  return <>
    <p>You can hear somebody else ask the questions. The words stay the same. All of them are computer voices, and the names are invented.</p>
    <fieldset class="choice people"><legend class="sr">{TITLE}</legend>
      {people.map(p => { const on = busy && heard.id === p.id; return <div key={p.id}><label><input type="radio" name="voice" checked={choice === p.id} onChange={() => choose(p.id)} /> <span>{p.label}<small>{about(p)}</small></span></label>
        <button type="button" class="btn quiet" aria-label={`${on ? 'Stop' : 'Listen to'} ${p.label}`} onClick={() => listen(p.id)}><Icon name={on ? 'close' : 'play'} size={20} />{on ? 'Stop' : 'Listen'}</button></div>; })}
      <div><label><input type="radio" name="voice" checked={choice === ANY} onChange={() => choose(ANY)} /> <span>{SURPRISE}<small>Somebody new each time you start a practice or a mock exam. The same person stays until the end.</small></span></label></div></fieldset>
    <Message m={trouble ? { bad: true, text: trouble } : lost ? { bad: true, text: 'This browser did not let the app save your choice.' } : null} />
    <OnDevice exam={exam} choice={choice} others={others} sets={sets} none={none} sizeOf={size} />
    <p class="soft">This is for this device only.</p></>;
}

/** What of the voices is on this device. A chosen voice comes by itself. */
function OnDevice({ exam, choice, others, sets, none, sizeOf }: { exam: ExamId; choice: string; others: readonly Person[]; sets: ReturnType<typeof useExtras>; none: boolean; sizeOf: (p: Person) => number }) {
  const usual = usualOf(exam), [ask, setAsk] = useState(false), wanted = others.filter((p, i) => sets[i]?.wanted || (sets[i]?.state === 'busy' && p.id !== choice)), here = others.filter((_, i) => sets[i]?.state === 'done');
  const chosen = choice === ANY ? others : others.filter(p => p.id === choice), its = chosen.map(p => sets[others.indexOf(p)] ?? null), left = chosen.filter((_, i) => its[i]?.state !== 'done'), busy = its.some(s => s?.state === 'busy'), one = choice === ANY ? null : chosen[0];
  const sum = (f: (s: { have: number; total: number }) => number) => its.reduce((n, s) => n + (s ? f(s) : 0), 0), why = its.map(s => s?.why && WHY[s.why]).find(Boolean), most = left.reduce((n, p) => n + sizeOf(p), 0);
  const remove = () => { setAsk(false); saveVoice(usual.id, exam); for (const p of wanted) removeExtra(packOf(exam, p.id)); }, store = <p class="row"><button type="button" class="btn" onClick={() => downloadExtra(...left.map(p => packOf(exam, p.id)))}>{one ? `Store ${one.label}’s voice` : 'Store all the voices'} ({inMB(most)})</button></p>;
  if (none) return chosen.length ? <p>This browser does not let the app store itself, so {one ? 'this voice needs' : 'the voices need'} a connection.</p> : null;
  return <div class="stored">
    {!chosen.length ? null : its.some(s => !s) ? <p>Checking what is on this device…</p>
      : busy ? <><p>Storing {one ? `${one.label}’s voice` : 'the voices'}: {sum(s => s.have)} of {sum(s => s.total)}. You can start to practise now.</p><progress value={sum(s => s.have)} max={sum(s => s.total)} aria-label="Sounds stored" /></>
      : !left.length ? <p class="msg"><Icon name="tick" size={20} /> <span>{one ? `${one.label}’s voice is` : 'All the voices are'} on this device. You can practise without a connection.</span></p>
      : one ? <><p>{one.label}’s voice is not all on this device yet{saving() && ', because your device is set to use less data'}. Where a sound is missing, you hear {usual.label}.</p>{store}</>
      : <><p>The sounds come while you practise. Without a connection, only {here.length ? `${names([usual, ...here])} can come, because their voices are on this device` : `${usual.label} can come, because no other voice is on this device`}.</p>{store}</>}
    <Message m={why ? { bad: true, text: why } : null} />
    {wanted.length > 0 && (ask ? <><p>Remove {names(wanted)} from this device? Then {usual.label} is the examiner again.</p><p class="row"><button type="button" class="btn main" onClick={remove}>Remove</button><button type="button" class="btn" onClick={() => setAsk(false)}>Keep</button></p></>
      : <p class="row"><button type="button" class="btn quiet" onClick={() => setAsk(true)}>Remove the extra {wanted.length > 1 ? 'voices' : 'voice'} ({inMB(wanted.reduce((n, p) => n + sizeOf(p), 0))})</button></p>)}
  </div>;
}
