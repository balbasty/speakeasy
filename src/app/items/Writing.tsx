import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { elapsed, inWords, minutes, newClock, pause, run as goOn, type Clock } from '../lib/clock.ts';
import { TEXT_MAX, wordCount } from '../lib/paper.ts';
import { go, useGuard, useUnload } from '../lib/router.ts';
import { addPractice, prepOf } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { leastUsed } from '../lib/talk.ts';
import { asMinutes, type Exam } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { useListener } from '../screens/Listen.tsx';
import { LeaveQuestion } from '../screens/MockTalk.tsx';
import { Choice } from '../screens/Practice.tsx';
import { Checks } from '../screens/Review.tsx';
import { Mine, Pad, Paragraphs, WritingModel } from '../screens/Sheets.tsx';
import { asSentence, Icon, Title, plain, plural } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { formOf, often, placeOf, type Form } from './forms.ts';
import { KINDS } from './kinds.ts';
import { Bar, Getting, Replay, useOnce, useSeen, type Hearing } from './Round.tsx';
import { usesIn } from './run.ts';
import { fewestOf, isWritten, listOf, practiceOfText, secsOf, sentencesIn, taskOf, type Written } from './text.ts';
import type { ItemOf } from './types.ts';

/** One text at a time: a sentence or a few that sum something up, or an essay. Nobody marks it. What is written stays in the memory of this page, and only numbers are stored: see practiceOfText. */

const HOW: Record<Written['kind'], string[]> = {
  'sum-text': ['Read a text of about 250 words. What matters most in it?', 'Say it in one sentence of 5 to 75 words. In the test, two sentences get no points, and a sentence that is too short or too long gets none.', 'Then compare your sentence with the main points of the text, and with a model.'],
  essay: ['Read the question, and make a short plan.', 'Write 200 to 300 words. In the test, a text of less than 120 or more than 380 words gets no points.', 'Then check your essay with a list, and compare it with a model.'],
  'sum-heard': ['You hear a short talk, once. Take notes while you listen, here or on paper.', 'Then write 50 to 70 words about it. In the test, a text of less than 40 or more than 100 words gets no points.', 'Then compare your text with the main points of the talk, and with a model.'],
};
const DO: Record<'sum-text' | 'sum-heard', string> = { 'sum-text': 'Sum up the text in one sentence of 5 to 75 words.', 'sum-heard': 'Sum up the talk in 50 to 70 words, for somebody who did not hear it.' };
const unmarked = (k: Written['kind']) => `The app does not mark your text. It looks only at the length${k === 'sum-text' ? ', and if it seems to be one sentence' : ''}. Only you, or a person who reads it, can say how good it is.`;
/** What somebody has written, and how it came to its end. In memory only. */
export interface Handed { text: string; notes: string; hand: boolean; ms: number; over: boolean }
interface Done extends Handed { practice: boolean }

export function ItemWriting({ exam, of }: { exam: Exam; of: Written['kind'] }) {
  const s = useStore(), form = formOf(exam), info = { ...KINDS[of], ...placeOf(form, of) }, all = exam.bank!.filter((i): i is Written => isWritten(i) && i.kind === of), uses = usesIn(prepOf(s, exam.id).practices), time = asMinutes(secsOf(form, of) / 60);
  const [pick, setPick] = useState('any'), [timed, setTimed] = useState(true), [item, setItem] = useState<Written | null>(null), [stage, setStage] = useState<Done | 'setup' | 'sound' | 'desk'>('setup'), [leaving, setLeaving] = useState(false), hearing = useListener(exam), wrote = typeof stage === 'object' && !!(stage.text + stage.notes).trim(), risk = stage === 'desk' || wrote, way = useGuard(risk, 'practise'); useUnload(risk);
  const start = () => { const x = all.find(i => i.id === pick) ?? leastUsed(all, i => uses(i.id), 1)[0]!; setItem(x); hearing.player.stop(); if (x.kind === 'sum-heard') { hearing.player.open(); setStage('sound'); } else setStage('desk'); }, again = () => { hearing.player.stop(); setPick('any'); setStage('setup'); scrollTo(0, 0); }, exit = () => (risk ? way.exit() : go('practise'));
  const question = (leaving || way.asked) && <LeaveQuestion title="Leave this page?" way={{ ...way, stay: () => { setLeaving(false); way.stay(); } }}>{typeof stage === 'object' ? 'Your text is only on this page. If you leave it, the text is gone. You can copy it first.' : 'What you write is only on this page. If you leave it, it is gone, and this exercise is not counted.'}</LeaveQuestion>;
  const done = (d: Handed) => { const p = practiceOfText(item!, d.hand ? null : wordCount(d.text), d.ms); if (p) store.update(x => addPractice(x, exam.id, p)); setLeaving(false); setStage({ ...d, practice: !!p }); };
  if (stage === 'sound') return <Getting title={info.name} ids={item?.kind === 'sum-heard' ? [item.recording.id] : []} alone player={hearing.player} onReady={() => setStage('desk')} onExit={() => setStage('setup')} />;
  if (stage === 'desk') return <>{item!.kind === 'sum-heard' ? <Heard form={form} item={item!} timed={timed} hearing={hearing} onLeave={() => setLeaving(true)} onDone={done} /> : <Desk form={form} item={item!} timed={timed} onLeave={() => setLeaving(true)} onDone={done} />}{question}</>;
  if (typeof stage === 'object') return <><Afterwards item={item!} done={stage} hearing={hearing} onAgain={again} onExit={exit} />{question}</>;
  return <Frame page="practise">
    <Title art={<Spot part={of} />}>{info.name}</Title>
    <section class="card"><h2>How it works</h2><ol class="how">{HOW[of].map(x => <li key={x}>{x}</li>)}</ol><p><b>{unmarked(of)}</b></p><p class="soft">In the test this is “{info.official}”. It comes {often(info, 'or')}.</p></section>
    {all.length > 1 && <section class="card"><h2>What to write about</h2><Choice label="Practise with" value={pick} folded="Choose a subject" onChange={setPick} options={[{ value: 'any', name: 'Surprise me', more: 'As in the test' }, ...all.map(i => ({ value: i.id, name: i.title, more: uses(i.id) ? 'Practised before.' : '' }))]} /></section>}
    <section class="card start"><h2>Ready?</h2><div class="how-many"><p id="how-long">How much time?</p><div class="seg" role="group" aria-labelledby="how-long"><button type="button" aria-pressed={timed} onClick={() => setTimed(true)}>{time} minutes</button><button type="button" aria-pressed={!timed} onClick={() => setTimed(false)}>My own time</button></div><p class="soft">{timed ? `The test gives you ${time} minutes${of === 'sum-heard' ? ' after the talk' : ''}. When they are over, you cannot write any more, but your text stays.` : 'There is no clock. You finish when you like.'}</p></div>
      <p class="row"><button type="button" class="btn main" onClick={start}>Start</button></p>
      <p class="soft">{of === 'sum-heard' && 'You need sound: headphones are best. '}What you write is only on this page. If you leave it, it is gone. The app saves only the time and the number of words.</p></section>
  </Frame>;
}

/** How one sentence looks. The app does not understand it, so it never says more than that. */
function OneSentence({ text }: { text: string }) {
  const { count, closed } = sentencesIn(text); if (!count) return null;
  const fine = count === 1 && closed;
  return <p class="msg"><Icon name={fine ? 'tick' : 'info'} size={20} /> <span>{count > 1 ? `This looks like ${count === 2 ? 'two sentences' : 'more than two sentences'}. Check it.` : closed ? 'This looks like one sentence.' : 'There is no full stop at the end.'}</span></p>;
}

/** `title`: this is the test, and what the page says above it. Then the sound cannot be started by hand, and `onCut` hears of one that something has cut. */
interface ToWrite { form: Form; timed: boolean; title?: string; onCut?: () => void; onLeave: () => void; onDone: (d: Handed) => void }
/** The talk comes first. The clock begins when it is over. */
export function Heard({ item, hearing, ...rest }: ToWrite & { item: ItemOf<'sum-heard'>; hearing: Hearing }) {
  const once = useOnce(rest.form, item, hearing, rest.onCut); return <Desk item={item} sound={{ ...once, retry: () => { hearing.player.open(); once.again(); } }} {...rest} />;
}
type Sounding = ReturnType<typeof useOnce> & { retry: () => void };
/**
 * The place to write. With the clock of the test, the time is the real one and goes on when the page is hidden, because somebody may write on paper with the screen off, and at its end the text is
 * taken as it is. In one's own time, only the time with the page open is noted.
 */
export function Desk({ form, item, timed, title, sound, onLeave, onDone }: ToWrite & { item: Written; sound?: Sounding }) {
  const [work, setWork] = useState({ text: '', notes: '', hand: false }), [side, setSide] = useState<'text' | 'pad'>('text'), [now, setNow] = useState(Date.now), [sure, setSure] = useState(false), clock = useRef<Clock>(newClock()), latest = useRef(work), over = useRef(false), root = useRef<HTMLDivElement>(null), places = useRef({ text: 0, pad: 0 }); latest.current = work; useSeen();
  const o = sound?.o, writes = !o || o.is === 'over', limit = secsOf(form, item.kind) * 1000, left = limit - elapsed(clock.current, now), kind = item.kind;
  const finish = (late: boolean) => { if (over.current) return; over.current = true; onDone({ ...latest.current, ms: timed ? Math.min(limit, elapsed(clock.current, Date.now())) : elapsed(clock.current, Date.now()), over: late }); };
  useEffect(() => stayAwake(), []);
  useEffect(() => {
    if (!writes) return; const tick = () => { const t = Date.now(); if (!timed) clock.current = document.hidden ? pause(clock.current, t) : goOn(clock.current, t); setNow(t); if (timed && elapsed(clock.current, t) >= limit) finish(true); };
    clock.current = goOn(clock.current, Date.now()); const timer = setInterval(tick, 500); document.addEventListener('visibilitychange', tick); return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [writes]);
  const body = () => root.current?.closest('.session-body'), turn = (to: 'text' | 'pad') => { places.current[side] = body()?.scrollTop ?? 0; setSide(to); };
  useLayoutEffect(() => { if (kind === 'sum-text') body()?.scrollTo(0, places.current[side]); }, [side]);
  const change = (more: Partial<typeof work>) => { setSure(false); setWork(w => ({ ...w, ...more })); }, n = wordCount(work.text), few = !work.hand && n < fewestOf(kind), hand = () => (few && !sure ? setSure(true) : finish(false));
  const pad = <Pad task={taskOf(item)} computer clock={timed} text={work.text} hand={work.hand} more={kind === 'sum-text' && !title && <OneSentence text={work.text} />} onText={text => change({ text })} onHand={x => change({ hand: x })} />;
  const actions = writes ? <><p class="ask-first" role="status">{sure && `${n ? `You have written only ${plural(n, 'word')}, so it will not be counted.` : 'You have not written anything.'} ${title ? 'Go on' : 'Finish'} anyway?`}</p><button key="main" type="button" class="btn main" onClick={hand}>{sure ? (title ? 'Go on anyway' : 'Finish anyway') : title ? 'Next' : 'I have finished writing'}</button></>
    : o!.is === 'look' && !title ? <button key="main" type="button" class="btn main" onClick={sound!.play}>Play it now</button> : o!.is === 'cut' ? <button key="main" type="button" class="btn main" onClick={sound!.retry}>Start the talk again</button> : o!.is === 'blocked' || o!.is === 'missing' ? <><button key="main" type="button" class="btn main" onClick={sound!.play}>Play the sound</button>{title && o!.is === 'missing' && <button type="button" class="btn quiet" onClick={() => finish(false)}>Go on without it</button>}</> : <button key="main" type="button" class="btn main" aria-disabled>{title ? 'Next' : 'I have finished writing'}</button>;
  const minute = asMinutes(limit / 60_000);
  return <Session title={title ?? KINDS[kind].name} onLeave={onLeave} scrollKey="desk" actions={actions} aside={timed && writes && <p class={`timer ${left <= 60_000 ? 'low' : ''}`} role="timer" aria-label={`Time left: ${inWords(Math.max(0, Math.ceil(left / 60_000)) * 60)}`}><span>{minutes(left)}</span> left</p>}>
    <div ref={root} class={`desk penned ${kind === 'sum-text' ? 'both' : ''}`}>
      {sound && <Bar o={sound.o} left={sound.left} soon="The talk starts in" />}
      <Title sub={item.kind === 'essay' ? undefined : DO[item.kind]}>{item.title}</Title>
      {o && (o.is === 'blocked' ? <Says>Your browser wants a tap before it plays a sound.</Says> : o.is === 'missing' ? <Says>This sound is not here. Check your connection, and play it again.</Says> : o.is === 'cut' && <Says>The sound was interrupted. Start the talk again. Your notes stay.</Says>)}
      {item.kind === 'sum-text' ? <><div class="seg sides" role="group" aria-label="What to show"><button type="button" aria-pressed={side === 'text'} onClick={() => turn('text')}>Text</button><button type="button" aria-pressed={side === 'pad'} onClick={() => turn('pad')}>Write</button></div>
        <div class="panes"><div class={`pane ${side === 'text' ? '' : 'off'}`} role="region" aria-label="Text" tabIndex={0}><section class="card"><Paragraphs text={item.text} /></section></div><div class={`pane ${side === 'pad' ? '' : 'off'}`} role="region" aria-label="Write" tabIndex={0}>{pad}</div></div></>
        : item.kind === 'essay' ? <><section class="card"><p>{item.prompt}</p></section>{pad}</>
        : <><section class="card"><label class="field"><b>Your notes</b><textarea class="short" rows={4} maxLength={TEXT_MAX} value={work.notes} autocomplete="off" spellcheck={false} ref={plain} onInput={e => change({ notes: e.currentTarget.value })} /></label></section>{writes && pad}</>}
      <p class="sr" role="status">{writes ? (timed && left <= 60_000 ? 'One minute left.' : o ? `The recording is over. Now write your text.${timed ? ` You have ${minute} minutes.` : ''}` : '') : ''}</p>
    </div>
  </Session>;
}
const Says = ({ children }: { children: ComponentChildren }) => <p class="msg" role="alert"><Icon name="info" size={20} /> <span>{children}</span></p>;

/** The own text beside what it can be checked with. The model comes when somebody asks for it, so that nobody reads it first. */
function Afterwards({ item, done, hearing, onAgain, onExit }: { item: Written; done: Done; hearing: Hearing; onAgain: () => void; onExit: () => void }) {
  const [open, setOpen] = useState(false), model = useRef<HTMLHeadingElement>(null), n = wordCount(done.text);
  useEffect(() => { if (open) { model.current?.scrollIntoView({ block: 'start' }); model.current?.focus({ preventScroll: true }); } }, [open]);
  return <Session title={KINDS[item.kind].name} back="Practise" onLeave={onExit} scrollKey="after" actions={open ? <><button type="button" class="btn main" onClick={onAgain}>Write another</button><BackButton to="Practise" onClick={onExit} /></> : <button type="button" class="btn main" onClick={() => setOpen(true)}>Show the model text</button>}>
    <Title sub={<><b>{asSentence(item.title)}</b> It took {inWords(Math.max(1, Math.round(done.ms / 1000)))}.{!done.practice && ` ${n ? `Your text has only ${plural(n, 'word')}` : 'There was no text'}, so this is not counted.`}</>}>{done.over ? 'The time is over' : 'Look at your text'}</Title>
    {done.over && <p>In the test, your text would be handed in now. {done.text.trim() ? 'Here it is, as you left it.' : 'With “My own time” there is no clock.'}</p>}
    <Beside item={item} done={done} />
    {open && <section class="card"><h2 ref={model} tabIndex={-1}>Compare</h2><WritingModel task={taskOf(item)} /></section>}
    <Source item={item} hearing={hearing} />
  </Session>;
}
/** The own text, and what it can be checked with. */
function Beside({ item, done }: { item: Written; done: Handed }) {
  const [ticks, setTicks] = useState<string[]>([]), essay = item.kind === 'essay', what = item.kind === 'sum-heard' ? 'talk' : 'text';
  return <>{item.kind === 'essay' && <section class="card"><h2>The question</h2><p>{item.prompt}</p></section>}
    <div class="side-by-side penned">
      <section class="card"><h2>Your text</h2><Mine task={taskOf(item)} text={done.text} hand={done.hand} more={item.kind === 'sum-text' && <OneSentence text={done.text} />} />{done.notes.trim() && <details><summary>Your notes</summary><p class="lines">{done.notes}</p></details>}</section>
      <section class="card"><h2>{essay ? 'Check yourself' : `The main points of the ${what}`}</h2><p>{essay ? 'Tick what is true for your text.' : 'Tick each one that is in your text. Your words can be different.'}</p><Checks list={listOf(item)} ticks={ticks} disabled={false} onChange={setTicks} /><p class="soft">{unmarked(item.kind)}</p></section>
    </div></>;
}
const Source = ({ item, hearing }: { item: Written; hearing: Hearing }) => (item.kind === 'sum-text' ? <section class="card flat"><details><summary>Read the text again</summary><Paragraphs text={item.text} /></details></section> : item.kind === 'sum-heard' ? <Replay of={item.recording} hearing={hearing} /> : null);
/** A look back at a text of the test. The model is folded, so that nobody reads it first. */
export const WrittenBack = ({ item, done, hearing }: { item: Written; done: Handed; hearing: Hearing }) => <><Title sub={`It took ${inWords(Math.max(1, Math.round(done.ms / 1000)))}.${done.over ? ' Then the time was over.' : ''}`}>{item.title}</Title>
  <Beside item={item} done={done} /><section class="card flat"><details><summary>Show the model text</summary><WritingModel task={taskOf(item)} /></details></section><Source item={item} hearing={hearing} /></>;
