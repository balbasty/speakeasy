import { useEffect, useRef, useState } from 'preact/hooks';
import { inWords, minutes } from '../lib/clock.ts';
import { offered } from '../lib/exams.ts';
import { courseOf, cueOf, inSet, isOver, left, partsHeard, pickSet, placeOf, soundsIn, timeIn, type Course, type Hearing } from '../lib/listen.ts';
import { uses } from '../lib/next.ts';
import { heardScore, practiceHeard, type Answers } from '../lib/paper.ts';
import { WHOLE, inLetters, mockName, nameOf, shortOf, takesOf } from '../lib/phases.ts';
import type { Player, Sound } from '../lib/player.ts';
import { useGuard, useUnload } from '../lib/router.ts';
import { addPractice } from '../lib/state.ts';
import { PREFIX, store } from '../lib/store.ts';
import { asked, heardHere, inStretches, isOnce, type Exam, type HeardPhase, type ToHear } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import type { Leg } from '../lib/whole.ts';
import { Dialog, Icon, Title, plural } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { GoOn, Onward } from '../ui/Onward.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { ABOUT, scoresOf, unknown } from './abouts.tsx';
import { Each, Honest, OneThing, Questions, TASK, THING, aboutIt, isTried, useHearing, useListener, type Ears } from './Listen.tsx';
import { LeaveQuestion, type Way } from './MockTalk.tsx';

/** The listening in one sitting. The recording is the clock: nothing can be paused or heard a third time. All its parts stay open until the end. What the learner answers stays in the memory of this page. */

/** The sets that were begun in this tab, so that a reload does not give a fresh hearing. Gone with the tab, and never in the state. */
const BEGUN = `${PREFIX}heard-begun`;
const begun = (): string[] => { try { const x: unknown = JSON.parse(sessionStorage.getItem(BEGUN) ?? '[]'); return Array.isArray(x) ? x.filter(y => typeof y === 'string') : []; } catch { return []; } };
const noteBegun = (set: string) => { try { sessionStorage.setItem(BEGUN, JSON.stringify([...new Set([...begun(), set])])); } catch { /* then a reload can give the same set again */ } };
const KNOWN = 'You have already heard part of this set, so the result says less.';
const partsOf = (exam: Exam): HeardPhase[] => exam.heard!.parts.map(x => x.phase);
const partName = (exam: Exam, p: HeardPhase) => `Part ${partsOf(exam).indexOf(p) + 1}: ${nameOf(exam, p)}`;
/** Whether its things have a heading of their own. A short recording has one question, whose number is the same. */
const numbered = (p: HeardPhase, of: number) => !['notes', 'debate', 'clips', 'account', ...(of > 1 ? [] : ['exchange'])].includes(p);

/** Where the recording is, in words. */
const whereOf = (m: Hearing): string => { const p = placeOf(m); return p ? `Part ${[...new Set(m.course.things.map(t => t.phase))].indexOf(p.part) + 1}${p.n && p.of > 1 ? `, ${THING[p.part].toLowerCase()} ${p.n} of ${p.of}` : ''}` : ''; };
/** What happens now. */
function doesOf(m: Hearing): string {
  const c = cueOf(m), p = placeOf(m); if (!c || !p) return '';
  if (c.is === 'wait') return c.why === 'read' ? 'time to read' : c.why === 'between' ? 'second time in' : c.why === 'check' ? 'time to check' : '';
  return c.is === 'hear' ? (m.course.plays < 2 ? 'playing' : c.time === 1 ? 'first time' : 'second time') : '';
}
/** For a screen reader, and only while nothing is to be heard. */
function saysOf(m: Hearing, was: string): string {
  const c = cueOf(m); if (!c) return ''; if (m.held) return 'The sound was interrupted. Choose Go on.';
  return c.is !== 'wait' || c.ms < 5000 ? was : `${whereOf(m)}. ${c.why === 'read' ? `Time to read: ${inWords(c.ms / 1000)}.` : c.why === 'between' ? `The second time comes in ${inWords(c.ms / 1000)}.` : `Time to check: ${inWords(c.ms / 1000)}.`}`;
}

interface Heard { m: Hearing; answers: Answers; early: boolean }
function Sitting({ exam, course, player, on, way, onDone }: { exam: Exam; course: Course; player: Player; on: Ears; way: Way; onDone: (h: Heard) => void }) {
  const { m, now, goOn } = useHearing(player, on, course), [answers, setAnswers] = useState<Answers>({}), [part, setPart] = useState<HeardPhase>(course.things[0]!.phase), [ending, setEnding] = useState(false), says = useRef(''), page = useRef<HTMLDivElement>(null);
  const c = cueOf(m), plays = placeOf(m)?.part ?? part, time = left(m, now), does = doesOf(m), asks = ending || way.asked, open = course.things.filter(t => t.phase === part), finished = partsHeard(m), done = (p: HeardPhase) => course.things.some(t => t.phase === p && isTried(t.item, answers));
  says.current = saysOf(m, says.current);
  useEffect(() => stayAwake(), []);
  // The page goes along with the sound, but not away from somebody who is typing.
  useEffect(() => { if (!page.current?.querySelector('input[type=text]:focus')) setPart(plays); }, [plays]);
  useEffect(() => { if (isOver(m)) onDone({ m, answers, early: false }); }, [m.at]);
  const stay = () => { setEnding(false); way.stay(); }, end = () => { player.stop(); onDone({ m, answers, early: true }); };
  /** To the questions of what is heard now. */
  const follow = () => { setPart(plays); const id = c && c.of >= 0 ? `thing-${c.of}` : null; setTimeout(() => (id ? document.getElementById(id) : null)?.scrollIntoView({ block: 'start' })); };
  if (!c) return null;
  return (
    <Session title={mockName(exam, 'heard')} onLeave={() => setEnding(true)} scrollKey={part}
      actions={<>{m.held ? <button type="button" class="btn main even" onClick={() => void goOn()}>Go on</button> : <button type="button" class={part === plays ? 'btn even' : 'btn main even'} onClick={follow}>What plays now</button>}<button type="button" class="btn quiet even" onClick={() => setEnding(true)}>End the exam</button></>}>
      <div ref={page} class="sitting">
        <div class="soundbar"><Icon name={m.held ? 'info' : c.is === 'wait' ? 'clock' : 'play'} size={22} /><p><b>{m.held ? 'Interrupted' : `${whereOf(m)}${does && ','}`}</b>{!m.held && does && <> <span class="count">{does}{time !== null && ` ${minutes(time)}`}</span></>}</p></div>
        <nav class="seg parts-nav" aria-label="Parts">{partsOf(exam).map((p, i) => <button key={p} type="button" aria-pressed={p === part} aria-label={`${partName(exam, p)}${p === plays ? ', playing now' : ''}${done(p) ? ', begun' : ''}`} onClick={() => setPart(p)}>{i + 1}{p === plays ? <Icon name="play" size={18} /> : done(p) && <Icon name="tick" size={18} />}</button>)}</nav>
        <Title sub={TASK[part] || aboutIt(open[0]!.item)}>{nameOf(exam, part)}</Title>
        {m.held && <p class="msg"><Icon name="info" size={20} /> <span>The sound was interrupted. It goes on from where it stopped. Choose “Go on” when you are ready.</span></p>}
        {open.map((t, i) => { const at = course.things.indexOf(t), current = c.of === at; return <section key={t.item.id} id={`thing-${at}`} class={`thing ${current ? 'now' : ''}`} aria-label={open.length > 1 ? `${THING[part]} ${i + 1}` : nameOf(exam, part)}>
          {numbered(part, open.length) && <h2>{THING[part]} {i + 1}{current && <span class="tag">Now</span>}</h2>}{t.item.context && !inStretches(exam.heard!) && <p>{t.item.context.text}</p>}
          <Questions of={t.item} answers={answers} onAnswer={(id, v) => setAnswers(a => ({ ...a, [id]: v }))} /></section>; })}
        <p class="sr" role="status">{says.current}</p>
      </div>
      {asks && <Dialog title="End the exam?" onClose={stay}><p>{finished.length ? `Heard to the end: ${finished.map(p => nameOf(exam, p)).join(', ')}. ` : 'No part has been heard to its end yet, so nothing is counted. '}If you end the exam, {finished.length > 0 && 'only these are counted, and '}you can look back at your answers.{way.asked && ' If you leave the page, nothing is counted, and your answers are gone.'} The sound goes on while you decide.</p>
        <p class="row"><button type="button" class="btn main" onClick={stay}>Go on</button><button type="button" class="btn" onClick={end}>End the exam</button>{way.asked && <button type="button" class="btn" onClick={way.leave}>Leave the page</button>}</p></Dialog>}
    </Session>
  );
}

/** What was interrupted, and what was heard before: both make the result say less. */
function Notes({ m, before, known }: { m: Hearing; before: number; known: boolean }) {
  const all = m.course.things.length, notes = [
    m.cuts > 0 && `The exam was interrupted ${m.cuts === 1 ? 'once' : `${m.cuts} times`}.${m.restarts ? ` ${m.restarts === 1 ? 'One recording' : `${m.restarts} recordings`} started again, so you heard part of ${m.restarts === 1 ? 'it' : 'them'} ${m.course.plays > 1 ? 'three times' : 'twice'}.` : ''}`,
    m.silent.length > 0 && `${plural(m.silent.length, 'recording')} had no sound and ${m.silent.length === 1 ? 'is' : 'are'} not counted.`,
    before > 0 && `${before} of these ${all} recordings you had heard before in this app.`, known && KNOWN].filter(x => typeof x === 'string');
  return notes.length ? <section class="card"><h2>What to know about this result</h2><ul class="bullets">{notes.map(x => <li key={x}>{x}</li>)}</ul></section> : null;
}

interface Plan { set: string; course: Course; /** How many of its recordings were heard before. */ before: number; /** It was begun in this tab already. */ known: boolean }
/** `leg`: it is one skill of a whole exam, so it begins with the check of the sound, and something comes after it. */
export function ListenMock({ exam, leg }: { exam: Exam; leg?: Leg }) {
  const name = mockName(exam, 'heard'), { minutes: real, parts } = exam.heard!, once = isOnce(exam.heard!), free = inStretches(exam.heard!) && !once, all = heardHere(exam), { player, on, sound } = useListener(exam), often = (id: string) => uses(store.state, exam, id);
  const draw = (): Plan => { const known = begun(), set = pickSet(exam, leg?.often ?? often, known, Math.random); return { set, course: courseOf(exam, set), before: inSet(exam, set).filter(t => often(t.item.id)).length, known: known.includes(set) }; };
  const [plan, setPlan] = useState<Plan | null>(() => (leg ? draw() : null)), [stage, setStage] = useState<Heard | 'before' | 'check' | 'exam'>(leg ? 'check' : 'before'), [saved, setSaved] = useState<HeardPhase[]>([]), [look, setLook] = useState<number | null>(null);
  const back = typeof stage === 'object' ? stage : null, risk = stage === 'exam' || (!!back && Object.values(back.answers).some(x => x.trim())), way = useGuard(risk, 'practise');
  useUnload(risk);
  const to = (s: 'before' | 'check' | 'exam') => { setStage(s); scrollTo(0, 0); };
  const choose = () => { setPlan(draw()); to('check'); };
  useEffect(() => { if (plan) leg?.drawn(plan.course.things.map(t => t.item.id)); }, []);
  /** All of it is saved at the end, because answers can change until then: a practice for each part that was heard to its end. */
  const finish = (h: Heard) => {
    on.current = null; player.stop(); const now = Date.now(), over = partsHeard(h.m), kept: HeardPhase[] = [];
    over.forEach((p, i) => {
      const items = h.m.course.things.flatMap(t => (t.phase === p && !h.m.silent.includes(t.item.id) ? [t.item] : []));
      const x = items.some(y => isTried(y, h.answers)) ? practiceHeard(p, items, h.answers, timeIn(h.m, p, now), null, now - over.length + 1 + i) : null; // a moment for each part, so that a list by time keeps the order of the exam
      if (x) { store.update(s => addPractice(s, exam.id, x)); kept.push(p); }
    });
    setSaved(kept); setStage(h); leg?.over();
  };
  if (stage === 'check' && plan) return <Check exam={exam} plan={plan} player={player} sound={sound} back={leg ? WHOLE : name} onBack={() => { player.stop(); if (leg) leg.back(); else to('before'); }} onStart={() => { player.stop(); noteBegun(plan.set); to('exam'); }} />;
  if (stage === 'exam' && plan) return <Sitting exam={exam} course={plan.course} player={player} on={on} way={way} onDone={finish} />;
  const question = way.asked && <LeaveQuestion title="Leave your exam?" way={way}>Your answers are only on this page. If you leave it, they are gone. What was counted stays in your progress.</LeaveQuestion>;
  if (back && plan) {
    const { m, answers } = back, { things } = m.course, over = partsHeard(m), YOURS = 'Your exam', ended = (p: HeardPhase) => over.includes(p), note = (x: ToHear) => (m.silent.includes(x.id) ? 'There was no sound, so this is not counted.' : null);
    if (look !== null) return <><OneThing of={things[look]!} answers={answers} note={note(things[look]!.item)} player={player} sound={sound} scrollKey={`look ${look}`} onBack={() => setLook(null)} />{question}</>;
    const scoreOf = (ps: readonly HeardPhase[]) => things.filter(t => ps.includes(t.phase) && !m.silent.includes(t.item.id)).map(t => heardScore(t.item, answers)).reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]), [right, of] = scoreOf(over);
    return <Session title={YOURS} {...!leg && { back: 'Practise' }} onLeave={way.exit} scrollKey="all" actions={leg ? <GoOn leg={leg} /> : <BackButton to="Practise" main onClick={way.exit} />}>
      <Title sub={back.early ? `You ended the exam early. ${over.length ? `Only ${over.length === 1 ? 'the part' : `the ${inLetters(over.length)} parts`} that you heard to the end ${over.length === 1 ? 'counts' : 'count'}.` : 'No part was heard to its end, so nothing is counted.'}` : 'You did all of the listening. Take your time to look back.'} art={<Spot part="mock" />}>{of ? `${right} of ${of} right` : YOURS}</Title>
      {leg && <Onward leg={leg} />}
      <section class="card"><h2>What this says</h2><Honest exam={exam} /></section>
      <Notes m={m} before={plan.before} known={plan.known} />
      {partsOf(exam).map((p, i) => { const own = things.filter(t => t.phase === p), [a, b] = scoreOf([p]); return <section key={p} class="card"><h2>{i + 1}. {nameOf(exam, p)}</h2>
        <p>{ended(p) ? <><b>{a} of {b} right.</b>{!saved.includes(p) && ' You gave no answer here, so this part is not in your progress.'}</> : 'You did not hear this part to the end, so it is not counted.'}</p><Each of={own} from={things.indexOf(own[0]!)} answers={answers} note={note} onOpen={j => { player.stop(); setLook(j); }} /></section>; })}
      <section class="card"><h2>How the real test is marked</h2><p>{m.course.plays > 1 ? ABOUT[exam.id]?.marks : 'Each of the 40 answers gives one mark. From these comes a score from 0 to 9, in steps of a half.'}</p></section>
      <p class="soft">Your answers are only on this page. When you leave it, they are gone.</p>{question}</Session>;
  }
  return (
    <Frame page="practise">
      <Title sub={`All of the listening in one go. It takes about ${all} minutes.${all === real ? '' : ` The real one takes about ${real}.`}`} art={<Spot part="mock" />}>{name}</Title>
      <section class="card"><h2>What will happen</h2><ol class="how">{parts.map(({ phase: p }) => <li key={p}><b>{nameOf(exam, p)}, {takesOf(exam, p)} minutes.</b> {shortOf(exam, p)}</li>)}</ol>
        <p>You hear everything {once ? 'once' : 'two times'}. The recording leads: it tells you when to read, and it does not wait. {once ? 'You cannot stop it or take more time.' : 'So you cannot stop it, take more time, or hear anything a third time.'}</p>
        <p>All {inLetters(parts.length)} parts stay open until the end, so you can go back and change an answer.{!once && ' On the computer, the real test may close a part when its sound ends. We could not find out.'}</p></section>
      {once && <section class="card"><h2>What is different in the real test</h2><ul class="bullets"><li>The pauses here are those of the official practice recording. The real ones may differ.</li><li>The official practice test shows no clock. Here the pauses are counted down.</li><li>You drag some answers to their place. Here you tap a letter.</li></ul></section>}
      {free && <section class="card"><h2>What is different in the real test</h2><p>{offered(exam.id).provider} gives only the time to read, and the time to check the last part. The other pauses here are our own choice.{asked(exam, 'account', 'match') && ' There you drag a word to its gap. Here you tap its letter.'}</p></section>}
      <section class="card"><h2>Afterwards</h2><p>The app shows what was right, and why, with the words of every recording. {once ? 'It gives no score.' : <>{scoresOf(exam)} So the app cannot tell you {unknown(exam)}.</>}</p></section>
      <section class="card"><h2>What you need</h2><ul class="bullets"><li>About {all} minutes without a break. If the page is hidden, the screen is locked or a call comes, the sound stops. You can then go on from there.</li><li>Headphones, or a quiet place. Set the volume with the buttons on your phone.</li><li>You need to hear for this. The words of the recordings come only afterwards.</li><li>Nothing else. The microphone is never used.</li></ul></section>
      <section class="card start"><h2>Next</h2><p>First we get the sounds ready. Your answers are only on this page. The app saves how many were right, which recordings you heard, and how long it took.</p><p class="row"><button type="button" class="btn main" onClick={choose}>Check the sound</button></p></section>
    </Frame>
  );
}

/** Before the start every sound is loaded. Without all of them the exam cannot begin, because it could not go on by itself. */
function Check({ exam, plan, player, sound, back, onBack, onStart }: { back: string; exam: Exam; plan: Plan; player: Player; sound: Sound; onBack: () => void; onStart: () => void }) {
  const sounds = soundsIn(plan.course), [tried, setTried] = useState(0), [lost, setLost] = useState<number | null>(null), [played, setPlayed] = useState(false), name = mockName(exam, 'heard'), here = useRef(true);
  const load = () => { setLost(null); setTried(0); void player.load(sounds, n => { if (here.current) setTried(n); }).then(n => { if (here.current) setLost(n); }); };
  useEffect(() => { load(); return () => { here.current = false; }; }, []);
  return (
    <Session title={name} back={back} onLeave={onBack} scrollKey="check" actions={<button type="button" class="btn main" disabled={lost !== 0} onClick={onStart}>Start the exam</button>}>
      <Title sub="Do this in the place where you will sit.">Check the sound</Title>
      <div class="ready-list">
        <section class="card"><h2>1. The recordings{lost === 0 && <Icon name="tick" />}</h2>
          <p role="status">{lost === null ? 'Getting the recordings ready.' : lost === 0 ? 'All recordings are ready. The exam now works without a connection too.' : ''}</p>
          {lost === null && <progress max={sounds.length} value={tried} aria-label="The recordings" />}
          {!!lost && <div role="alert"><p class="msg bad"><Icon name="info" size={20} /> <span>{plural(lost, 'recording')} of {sounds.length} {lost === 1 ? 'is' : 'are'} not here, so the exam cannot start. {navigator.onLine ? 'Check your connection, then try again.' : 'There is no connection. Connect, then try again.'}</span></p><p class="row"><button type="button" class="btn" onClick={load}>Try again</button></p></div>}</section>
        <section class="card"><h2>2. Your sound</h2><p>Play a sentence, and set the volume with the buttons on your phone. The exam is as loud as this.</p>
          <p class="row"><button type="button" class="btn" disabled={lost === null} onClick={() => { setPlayed(true); void player.play(inStretches(exam.heard!) ? exam.heard.lines.opening[0]!.id : exam.heard!.lines.rules[0]![0]!.id); }}><Icon name="play" size={20} /> Play a sentence</button></p>
          {played && sound === 'idle' && <p class="soft">Too quiet? Turn up the sound of your device, or use headphones.</p>}{sound === 'blocked' && <p role="alert">Your browser did not start the sound. Tap again.</p>}</section>
        <section class="card"><h2>3. Ready?</h2><ul class="bullets">{plan.known && <li><b>{KNOWN}</b></li>}{plan.before > 0 && <li>You have heard {plan.before} of these {plan.course.things.length} recordings before in this app.</li>}<li>You have about {heardHere(exam)} minutes, and calls are switched off.</li><li>Keep this page open. If you close it, the exam is gone, and nothing is counted.</li></ul></section>
      </div>
    </Session>
  );
}
