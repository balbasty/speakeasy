import { useMemo, useRef, useState } from 'preact/hooks';
import { useOffline } from '../lib/offline.ts';
import { useModule } from '../lib/module.ts';
import { uses } from '../lib/next.ts';
import { WHOLE, legsOf, type Stop } from '../lib/phases.ts';
import { useGuard } from '../lib/router.ts';
import { prepOf } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { differs, type Exam } from '../lib/types.ts';
import { asModule, avoiding, dropNote, inHours, moduleOf, readNote, summaryOf, wholeTime, writeNote, type Leg, type Note } from '../lib/whole.ts';
import { Title, upper } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { ModuleChoice } from '../ui/ModuleChoice.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { ABOUT } from './abouts.tsx';
import { ListenMock } from './ListenMock.tsx';
import { MockExam } from './Mock.tsx';
import { PaperMock } from './Paper.tsx';

/**
 * All four skills, one after the other: the mock exams of the skills, with a way from one to the next. Their result pages are the breaks. What this page knows is in the note
 * of lib/whole.ts, so that a reload costs only the skill that was going on.
 */
const minutes = (s: Stop) => `${s.minutes} minutes`;
const cutIn = (n: Note) => n.ended === 0; // the note says that a skill is going on, but this page has just been opened

export function WholeExam({ exam: given }: { exam: Exam }) {
  const module = useModule(), here = useMemo(() => asModule(given, module), [given, module]);
  /** While it goes on it stays as it began, whatever is chosen in another tab. */
  const [exam, setExam] = useState(here), [note, setNote] = useState(() => readNote(here.id, moduleOf(here), Date.now())), now = useRef(note);
  const [stage, setStage] = useState<'before' | 'next' | 'end' | number>(() => (!note ? 'before' : note.at < legsOf(here).length ? 'next' : 'end'));
  const stops = legsOf(exam), put = (n: Note) => { now.current = n; setNote(n); writeNote(n); }, to = (s: typeof stage) => { setStage(s); scrollTo(0, 0); if (s === 'end') dropNote(); };
  const open = (at: number) => (at < stops.length ? to(at) : to('end'));
  /** Begins the skill `at`, after a break, or after somebody was interrupted. */
  const begin = (at: number) => { const n = now.current!, t = Date.now(); if (at < stops.length) put({ ...n, at, ended: 0, rest: n.rest + (cutIn(n) ? 0 : t - n.ended) }); open(at); };
  const start = () => { const t = Date.now(); setExam(here); put({ exam: here.id, module: moduleOf(here), since: t, at: 0, taken: [], ended: t, rest: 0, cuts: 0 }); begin(0); };

  if (stage === 'before') return <Before exam={here} onStart={start} />;
  if (!note) return null;
  if (stage === 'end') return <End exam={exam} stops={stops} note={note} />;
  if (stage === 'next') {
    const cut = cutIn(note), past = (n: Note): Note => (cut ? { ...n, cuts: n.cuts + 1, ended: Date.now() } : n);
    return <Next stop={stops[note.at]!} cut={cut} onStart={() => { put(past(note)); begin(note.at); }} onSkip={() => { put({ ...past(note), at: note.at + 1 }); if (note.at + 1 === stops.length) to('end'); }} onEnd={() => { put(past(note)); to('end'); }} />;
  }
  const stop = stops[stage]!, after = stops[stage + 1], leg: Leg = {
    often: avoiding(exam, id => uses(store.state, exam, id), now.current!.taken),
    drawn: ids => put({ ...now.current!, taken: [...new Set([...now.current!.taken, ...ids])] }),
    over: () => put({ ...now.current!, at: stage + 1, ended: Date.now() }),
    back: () => { put({ ...now.current!, ended: Date.now() }); to('next'); },
    onward: after ? { name: `Go on: ${upper(after.skill)}`, text: `Next: ${upper(after.skill)}`, soon: `You can take a break now. When you go on, ${after.sitting ? `the clock starts at once: ${minutes(after)}` : after.skill === 'speaking' ? 'we first check the sound and the microphone' : 'we first get the sounds ready'}.`, go: () => begin(stage + 1) }
      : { name: 'See the whole exam', text: 'That was the last skill', soon: 'Next you see the results of all four skills on one page.', go: () => begin(stage + 1) },
  };
  return stop.skill === 'listening' ? <ListenMock key={stage} exam={exam} leg={leg} /> : stop.sitting ? <PaperMock key={stage} exam={exam} sitting={stop.sitting} leg={leg} /> : <MockExam key={stage} exam={exam} leg={leg} />;
}

function Before({ exam, onStart }: { exam: Exam; onStart: () => void }) {
  const stops = legsOf(exam), first = stops[0]!.skill, stored = useOffline().state;
  return (
    <Frame page="practise">
      <Title sub={`It takes about ${wholeTime(stops)}.`} art={<Spot part="mock" />}>{WHOLE}</Title>
      {differs(exam).length > 0 && <section class="card"><h2>Your module</h2><ModuleChoice skill="reading and writing" /></section>}
      <section class="card"><h2>What will happen</h2><ol class="how">{stops.map(s => <li key={s.skill}><b>{upper(s.skill)}, {minutes(s)}.</b></li>)}</ol>
        <p>After each skill you see your results. You can look at them, take a break, or go on at once. When you go on, your answers, texts and recordings are deleted. The numbers stay.</p></section>
      <section class="card"><h2>In the real test</h2><p>{ABOUT[exam.id]?.breaks}</p></section>
      <section class="card"><h2>What you need</h2><ul class="bullets"><li>A quiet place, and headphones if you have them.</li><li>A microphone for the speaking. You can also do it without recording.</li><li>A full battery, or a charger.</li>
        {stored !== 'done' && stored !== 'none' && <li>A connection until the {stops.findLast(s => !s.sitting)!.skill} begins. Or <a href="#/settings">store the sounds in Settings</a> first.</li>}
        <li>Keep this page open. If you close it, you begin again from the start.</li></ul></section>
      <section class="card start"><h2>Ready?</h2><p>{first === 'speaking' ? 'First we check the sound and the microphone.' : 'First we get the sounds for the listening ready.'}</p><p class="row"><button type="button" class="btn main" onClick={onStart}>Start with the {first}</button></p></section>
    </Frame>
  );
}

/** Between two skills, for whoever did not come straight from one to the next. */
function Next({ stop: { skill, ...stop }, cut, onStart, onSkip, onEnd }: { stop: Stop; cut: boolean; onStart: () => void; onSkip: () => void; onEnd: () => void }) {
  const way = useGuard(false, 'practise');
  return (
    <Session title={WHOLE} onLeave={way.exit} scrollKey={skill} actions={<><button type="button" class="btn main" onClick={onStart}>{cut ? `Start the ${skill} again` : `Start the ${skill}`}</button><button type="button" class="btn" onClick={onSkip}>Skip the {skill}</button></>}>
      <Title sub={cut ? `Your exam was interrupted in the ${skill}. What you had not finished is gone.` : undefined} art={<Spot part="mock" />}>Next: {upper(skill)}</Title>
      <section class="card"><p>{stop.sitting ? `The clock starts at once: ${minutes({ skill, ...stop })}.` : `${upper(minutes({ skill, ...stop }))}. First we check the sound${skill === 'speaking' ? ' and the microphone' : ''}.`}{cut && ' You get other exercises, if there are any.'}</p>
        <p class="row"><button type="button" class="btn quiet" onClick={onEnd}>End the exam here</button></p></section>
    </Session>
  );
}

/** One line for each skill. Nothing is added up over the skills. */
function End({ exam, stops, note }: { exam: Exam; stops: Stop[]; note: Note }) {
  const way = useGuard(false, 'practise'), rows = summaryOf(prepOf(store.state, exam.id).practices, stops, note), rest = Math.floor(note.rest / 60e3), all = Math.max(1, Math.round(((note.ended || Date.now()) - note.since) / 60e3));
  return (
    <Session title={WHOLE} back="Practise" onLeave={way.exit} scrollKey="end" actions={<BackButton to="Practise" main onClick={way.exit} />}>
      <Title sub={`It took ${inHours(all)}${rest ? `, with ${inHours(rest)} of breaks` : ''}.${note.cuts ? ` It was interrupted ${note.cuts === 1 ? 'once' : `${note.cuts} times`}.` : ''}`} art={<Spot part="mock" />}>Your whole exam</Title>
      <section class="card"><h2>All four skills</h2><ul class="log">{rows.map(({ skill, text }) => <li key={skill}><b>{upper(skill)}</b><span>{text ?? 'Nothing was counted'}</span></li>)}</ul>{rows.some(({ text }) => !text || / of \d+ (?:parts|texts)/.test(text)) && <p class="soft">What you did not finish, or left without an answer, is not counted.</p>}</section>
      <section class="card"><h2>What this says</h2><p>This app cannot tell you your score or your level.</p><p><a class="onward" href="#/progress">See your progress</a></p></section>
    </Session>
  );
}
