import { useEffect, useRef, useState } from 'preact/hooks';
import { MicError } from '../../recorder.ts';
import { leastOf, practiceOf, tappedOf } from '../lib/count.ts';
import { soundsOf } from '../lib/exams.ts';
import { didIn, linesIn, planOf, tappedIn, type Mock, type Plan } from '../lib/mock.ts';
import { uses } from '../lib/next.ts';
import { WHOLE, hereOf, inLetters, inList, mockName, mockTime, nameOf, partCalled, shortOf, skillOf, wholeOf } from '../lib/phases.ts';
import { Player, type Sound } from '../lib/player.ts';
import { recordTurn, type Recording, type Take } from '../lib/recorder.ts';
import { Offer, SwitchedBack, hearsIn } from '../examiner/Offer.tsx';
import { VoiceFold } from '../examiner/Voices.tsx';
import { useCast } from '../examiner/voice.ts';
import { useAnswers } from '../examiner/answers.ts';
import { canListen, useWay } from '../examiner/choice.ts';
import { listensIn } from '../examiner/mind.ts';
import { useGuard, useUnload } from '../lib/router.ts';
import { reached } from '../lib/script.ts';
import { addPractice } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { aboutOf } from '../lib/talk.ts';
import { asMinutes, asksIn, bySkill, isLed, isTapped, sittingsOf, numberOf, pointsOf, type Exam } from '../lib/types.ts';
import type { Leg } from '../lib/whole.ts';
import { Icon, Title, upper } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { Session } from '../ui/Session.tsx';
import { MockReview } from './MockReview.tsx';
import { MockTalk, useExam } from './MockTalk.tsx';
import { ASKED, useTopicPick } from './Practice.tsx';
import { CUT, MIC, Problem, SILENT } from './Talk.tsx';

type Stage = 'before' | 'check' | 'exam' | 'review';

/** The whole exam in one go: what will happen, a check of the sound, the exam itself, and a look back. Its logic is in lib/mock.ts. `leg`: it is one skill of a whole exam, so it begins with the check, and something comes after it. */
export function MockExam({ exam, leg }: { exam: Exam; leg?: Leg }) {
  const [stage, setStage] = useState<Stage>(leg ? 'check' : 'before'), topic = useTopicPick(exam), [words, setWords] = useState(false);
  const [sound, setSound] = useState<Sound>('idle'), [saved, setSaved] = useState<Record<number, string>>({}), ref = useRef<Player | null>(null), on = useRef<{ sound: (s: Sound, at: number) => void; cut: () => void } | null>(null);
  const player = ref.current ??= new Player(soundsOf(exam), (s, at) => { setSound(s); on.current?.sound(s, at); }, () => on.current?.cut()), cast = useCast(exam.id, player);
  /** What the exam holds, and who speaks in it. */
  const draw = (): Plan => { cast.begin(); return planOf(exam, leg?.often ?? (id => uses(store.state, exam, id)), Math.random, topic.chosen.points); }, [plan, setPlan] = useState<Plan | null>(() => (leg ? draw() : null));
  useEffect(() => { if (plan) leg?.drawn(plan.parts.flatMap(p => p.script?.ids ?? [])); }, []);
  useEffect(() => () => { ref.current?.close(); ref.current = null; }, []);
  /** A part that is finished is saved at once, as a practice of that part. */
  const keep = (m: Mock, at: number) => {
    const { phase, script } = m.plan.parts[at - 1]!, about = phase === 'interactive' ? (m.plan.task ? [m.plan.task.id] : []) : phase === 'conversation' ? aboutOf(m.course.areas, m.course.asked) : script ? reached(script, m.runs[at]!.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : []))) : [];
    const practice = isTapped(phase) ? tappedOf(phase, about, tappedIn(m.runs[at]!).map(t => t.right), m.runs[at]!.used / 1000) : practiceOf(phase, about, m.runs[at]!.turns.flatMap(t => (t.who === 'you' ? [t.secs] : [])), undefined, leastOf(exam));
    if (practice) { store.update(s => addPractice(s, exam.id, practice)); setSaved(x => ({ ...x, [at]: practice.id })); }
  };
  const run = useExam(exam, player, keep);
  on.current = run;
  // The recordings are nowhere else. So Back asks first, and a computer asks before it closes the page.
  const risk = stage === 'exam' || (stage === 'review' && !!run.mock?.runs.some(r => r.turns.some(t => t.who === 'you' && t.take))), way = useGuard(risk, 'practise');
  useUnload(risk);
  const to = (s: Stage) => { setStage(s); scrollTo(0, 0); };

  const who = asksIn(exam), { way: chosen } = useWay(), listens = chosen !== 'tap' && canListen(), { tried } = useAnswers(), match = listens && chosen === 'match' && !!exam.conversation, hears = match && tried;
  if (stage === 'check' && plan) return <Check name={mockName(exam)} back={leg ? WHOLE : mockName(exam)} player={player} sound={sound} plan={plan} minutes={hereOf(exam) ? exam.mock.minutes + 3 : exam.mock.minutes} listens={listens} who={who} onBack={() => { player.stop(); if (leg) return leg.back(); cast.again(); to('before'); }} onStart={record => { run.begin(plan, record); to('exam'); }} />;
  if (stage === 'exam' && run.mock) return <MockTalk exam={exam} run={run} mock={run.mock} sound={sound} words={words} way={way} form={exam.topic ? topic.chosen : null} onDone={m => { leg?.over(); if (m.runs.some(didIn)) to('review'); else if (leg) leg.onward.go(); else way.exit(); }} />;
  if (stage === 'review' && run.mock) return <MockReview exam={exam} mock={run.mock} saved={saved} words={words} recorded={run.recorded} way={way} {...leg && { leg }} />;

  const { mock } = exam, others = [...(exam.heard ? ['the listening'] : []), ...sittingsOf(exam).map(s => `the ${skillOf(s)}`)], led = isLed(exam), card = exam.talk?.topics.some(t => t.card), sometimes = exam.interactive ? 'what you asked about' : exam.decide ? 'what you talked about' : exam.topic || (exam.conversation && !exam.conversation.neutral) ? 'that you asked something' : null; // null: every part goes on by itself
  return (
    <Frame page="practise">
      <Title sub={<>{wholeOf(exam)} in one go. It takes {mockTime(exam)} minutes.{bySkill(exam) ? ` This is only the ${hereOf(exam)}. ${upper(inList(others))} ${others.length > 1 ? 'have mock exams of their own' : 'has a mock exam of its own'}.${exam.partly ? ` ${upper(inList(exam.partly.missing))} ${exam.partly.missing.length > 1 ? 'are' : 'is'} not here yet.` : ''}` : exam.partly && ` This is only the ${hereOf(exam)}: ${inList(exam.partly.missing)} are not here yet.`}</>} art={<Spot part="mock" />}>{mockName(exam)}</Title>
      {mock.one ? <One exam={exam} listens={listens} /> : <section class="card"><h2>What will happen</h2>
        {mock.start.length ? <ol class="how"><li><b>Greeting.</b> The examiner says hello and asks how you are.</li>{mock.parts.map(p => <li key={p.phase}><b>{nameOf(exam, p.phase)}, up to {asMinutes(p.minutes)} minutes.</b> {shortOf(exam, p.phase)}</li>)}<li><b>Goodbye.</b> The examiner ends the exam.</li></ol>
          : <ul class="bullets">{mock.parts.map((p, i) => <li key={p.phase}><b>{partCalled(numberOf(exam, i))}: {nameOf(exam, p.phase)}, up to {asMinutes(p.minutes)} minutes.</b> {shortOf(exam, p.phase)}</li>)}</ul>}
        <p>Each part starts by itself when the one before is over. {exam.computer && 'You hear each question once, and then a beep. '}There is no pause button, and there are no hints{exam.listening ? '. Only the questions of the listening part are written' : exam.aloud ? '. Only the text that you read aloud is written' : card ? '. Only the card for your talk is written' : ' and no written questions'}.</p>
        <p>The app picks {exam.interactive ? `the situation${exam.report ? ', the recording' : ''} and the subjects` : exam.aloud ? 'the questions, the situations, the text and the subject' : exam.roleplay ? 'the questions, the situations and the subjects' : card ? 'the subjects and the card' : 'the subjects'}, and does not show them before. It starts with what you have practised least.</p>
        <p class="soft">{hears ? `The app hears when you stop. In ${exam.interactive && listensIn(exam, 'interactive') ? `the parts “${nameOf(exam, 'interactive')}” and “${nameOf(exam, 'conversation')}”` : `the part “${nameOf(exam, 'conversation')}”`} it also listens to your words, on your device, and is sometimes wrong. ${sometimes ? `If it is not sure, you tap to say ${sometimes}. ` : ''}` : listens ? `The app hears when you stop, but it cannot understand you. ${sometimes ? `So you sometimes tap to say ${sometimes}. ` : ''}` : `The app cannot understand you. So you tap when you start and stop speaking${sometimes ? `, and sometimes to say ${sometimes}` : ''}. `}{!led && !!exam.topic?.answers && <>When you have asked the examiner a question about your topic, tap “{ASKED}”. </>}{led && <>You must ask the examiner a question in each part. When you have asked one, tap “{ASKED}”. </>}{exam.computer ? 'The real test needs no taps, and its clock may run on when you have finished.' : 'The real examiner needs no taps.'}{card && !exam.computer && ' A real examiner reacts to what you say, and may interrupt you. This one asks prepared questions.'}</p>{match && !tried && <p class="msg"><Icon name="info" size={20} /> <span>You have chosen “The examiner answers what you ask”. First finish one practice of {listensIn(exam, 'interactive') ? `“${nameOf(exam, 'interactive')}” or ` : ''}“{nameOf(exam, 'conversation')}” with it on this device, to see that it works here. Until then, the mock exam only hears when you stop.</span></p>}</section>}
      {exam.topic && <section class="card"><h2>Your topic</h2>
        {topic.mine ? <p>You will talk about your own topic: <b>{topic.chosen.title}</b>.</p>
          : <>{!topic.own && <p>You have not written a topic yet. In the real exam you bring your own. For today you can use an idea.</p>}<p>You will talk about: <b>{topic.chosen.title}</b>.</p></>}
        {topic.few}
        <p><a class="onward" href="#/my-topic">{topic.own ? 'Change my topic' : 'Write my own topic'}</a></p>
        <details><summary>{topic.own ? 'Choose another topic for today' : 'Choose another idea'}</summary>{topic.choice}</details></section>}
      <section class="card"><h2>What you need</h2><ul class="bullets">
        <li>A quiet place, and {hereOf(exam) ? mock.minutes + 3 : mock.minutes} minutes without a break. A phone call stops the exam.</li>
        {!mock.one && <li>{!exam.topic ? 'Pen and paper for notes, if you like. The screen has a place for notes too.' + (exam.computer ? ' In the real test you may make notes too.' : hereOf(exam) && !card ? '' : ' In the real exam you get paper.') : led ? `Your form with ${inLetters(pointsOf(exam))} points. It is on the screen during the first part. You need one in the real exam too, and the examiner sees it.` : 'Your notes for the topic. They are on the screen during the first part. In the real exam you may use notes too, and the examiner sees them.'}</li>}
        {exam.report && <li>Pen and paper for the listening, if you like. The screen has a place for notes too, from the second time on. In the real exam you get paper.</li>}
        <li>{mock.one ? 'You do not need pen and paper.' : 'Nothing else. Put lists of phrases away.'}</li></ul></section>
      <section class="card"><h2>If you need the words</h2><p>In the real exam you only listen. If you do not hear well, the app can show what the {who} says.</p>
        <ul class="checks"><li><label><input type="checkbox" checked={words} onChange={e => setWords(e.currentTarget.checked)} /> <span>Show the {who}’s words during the exam</span></label></li></ul></section>
      <VoiceFold exam={exam.id} />
      <SwitchedBack who={hearsIn(exam)} />
      <Offer who={hearsIn(exam)} />
      <section class="card start"><h2>Next</h2><p>First we check the sound and the microphone.</p>
        <p class="row"><button type="button" class="btn main" disabled={topic.none} onClick={() => { setPlan(draw()); setSaved({}); to('check'); }}>Check sound and microphone</button></p></section>
    </Frame>
  );
}

/** What will happen in an exam that is one conversation, in easy words. */
const One = ({ exam, listens }: { exam: Exam; listens: boolean }) => <section class="card"><h2>What will happen</h2>
  <ol class="how"><li><b>Hello.</b> The examiner says hello and asks how you are.</li>{exam.mock.parts.map(p => <li key={p.phase}><b>{nameOf(exam, p.phase)}.</b> {shortOf(exam, p.phase)}</li>)}<li><b>Goodbye.</b> The examiner says goodbye. You say goodbye too.</li></ol>
  <p>In the real exam, this is one conversation. It can have another order. The order and the number of questions here are our choice.</p>
  <p>There is one clock. You cannot stop it. You do not see the questions, but you can ask to hear them again. In the real exam, do not ask too often.</p>
  <p>The app chooses the questions. It starts with what you did not practise yet.</p>
  <p class="soft">The app cannot understand you. {listens ? 'It only hears when you stop.' : 'You tap when you start and when you stop.'} After your own question, you tap what you asked about. In the real exam you do not tap. You show things to the examiner.</p></section>;
const TRY = 5; // seconds
/** Before the start: is the examiner's voice here, can it be heard, and does the microphone work? The recording is only for this check. */
function Check({ name, back, player, sound, plan, minutes, listens, who, onBack, onStart }: { who: 'examiner' | 'computer'; name: string; back: string; player: Player; sound: Sound; plan: Plan; minutes: number; listens: boolean; onBack: () => void; onStart: (record: boolean) => void }) {
  const lines = [...new Set(linesIn(plan))], [tried, setTried] = useState(0), [lost, setLost] = useState<number | null>(null), [played, setPlayed] = useState(false);
  const [step, setStep] = useState<'idle' | 'opening' | 'speaking'>('idle'), [take, setTake] = useState<Take | null>(null), [problem, setProblem] = useState(''), [noMic, setNoMic] = useState(false);
  const recording = useRef<Recording | null>(null), stop = useRef<AbortController | null>(null), meter = useRef<HTMLMeterElement>(null);
  const load = () => { setLost(null); setTried(0); void player.load(lines, setTried).then(setLost); };
  useEffect(() => { load(); return () => stop.current?.abort(); }, []);
  // Whoever leaves the page, even for a moment, leaves no recording behind.
  useEffect(() => { const hide = () => { if (document.hidden) { player.stop(); setTake(null); } }; document.addEventListener('visibilitychange', hide); return () => document.removeEventListener('visibilitychange', hide); }, []);
  async function record() {
    player.stop(); setProblem(''); setTake(null); setStep('opening');
    const mine = stop.current = new AbortController();
    try {
      const r = await recordTurn(TRY, mine.signal, l => { if (meter.current) meter.current.value = l; });
      if (mine.signal.aborted) return;
      if (!r) { setProblem(CUT.hidden!); return setStep('idle'); }
      recording.current = r; setNoMic(false); setStep('speaking');
      const t = await r.done;
      recording.current = null;
      if (mine.signal.aborted) return;
      setStep('idle');
      if (!t || t.silent || t.cut === 'hidden' || t.cut === 'mic') return setProblem((t?.cut && CUT[t.cut]) || (t?.silent ? SILENT : CUT.hidden!));
      setTake(t); void player.play(t.blob);
    } catch (e) {
      if (mine.signal.aborted) return;
      setStep('idle'); setNoMic(true); setProblem(`${MIC[e instanceof MicError ? e.problem : 'busy']} You can also do the exam without recording: you speak aloud, but you cannot listen to yourself afterwards.`);
    }
  }
  const start = (rec: boolean) => { stop.current?.abort(); setTake(null); onStart(rec); }, busy = lost === null || step !== 'idle';
  return (
    <Session title={name} back={back} onLeave={onBack} scrollKey="check" actions={<>{!noMic && <button type="button" class="btn main" disabled={busy} onClick={() => start(true)}>Start and record</button>}<button type="button" class={noMic ? 'btn main' : 'btn'} disabled={busy} onClick={() => start(false)}>Start without recording</button></>}>
      <Title sub="Do this in the place where you will sit.">Sound and microphone</Title>
      <div class="ready-list">
        <section class="card"><h2>1. The {who}{lost === 0 && <Icon name="tick" />}</h2>
          <p role="status">{lost === null ? <>Getting the {who}’s voice ready.</> : lost === 0 ? `The ${who}’s voice is ready. The exam also works without a connection now.` : ''}</p>
          {lost === null && <progress max={lines.length} value={tried} aria-label={`The ${who}’s voice`} />}
          {!!lost && <div role="alert"><p class="msg bad"><Icon name="info" size={20} /> <span>{lost === lines.length ? `The ${who}’s voice is not here.` : `Some of the ${who}’s voice is not here: ${lost} of ${lines.length} sounds.`} {navigator.onLine ? 'Check your connection, then try again.' : 'There is no connection. Connect, then try again.'}</span></p>
            <p>If you start now, you read the words where a sound is missing. The review will say so.</p><p class="row"><button type="button" class="btn" onClick={load}>Try again</button></p></div>}
          {lost !== null && lost < lines.length && <><p class="row"><button type="button" class="btn" disabled={step !== 'idle'} onClick={() => { setPlayed(true); void player.play((plan.start[0] ?? plan.parts[0]!.opening[0]!).id); }}><Icon name="play" size={20} />Play the {who}</button></p>
            {played && sound === 'idle' && <p class="soft">Too quiet? Turn up the sound of your device, or use headphones.</p>}
            {sound === 'blocked' && <p role="alert">Your browser did not start the sound. Tap again.</p>}</>}
        </section>
        <section class="card"><h2>2. Your microphone{take && <Icon name="tick" />}</h2>
          <p>Say one or two sentences. We record {TRY} seconds, then you hear yourself.</p>
          <Problem text={problem} />
          {step === 'speaking' && <><p role="status"><b>Speak now. We are recording.</b></p><meter ref={meter} min={0} max={0.6} value={0} aria-label="Sound level" /></>}
          {step === 'opening' && <p role="status">Starting the microphone. Your browser may ask to use it.</p>}
          <p class="row">{step === 'speaking' ? <button type="button" class="btn" onClick={() => recording.current?.stop()}>Stop</button> : <button type="button" class="btn" disabled={step === 'opening'} onClick={() => void record()}>{take || problem ? 'Record again' : 'Try the microphone'}</button>}
            {take && <button type="button" class="btn" onClick={() => void player.play(take.blob)}><Icon name="play" size={20} />Listen to yourself</button>}</p>
          {take && <p class="soft" role="status">Could you hear yourself well? If not, move closer to the microphone and try again.</p>}
        </section>
        <section class="card"><h2>3. Ready?</h2><ul class="bullets">{listens && <li>The {who === 'computer' ? 'app' : who} hears when you stop. The microphone opens by itself when it is your turn.</li>}<li>You have {minutes} quiet minutes, and calls are switched off.</li><li>Keep this page open. If it is hidden or the screen is locked, the exam stops.</li><li>Your recordings stay on this page. If you close it, they are deleted.</li></ul></section>
      </div>
    </Session>
  );
}
