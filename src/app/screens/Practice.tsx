import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { practiceOf } from '../lib/count.ts';
import { soundsOf } from '../lib/exams.ts';
import { uses } from '../lib/next.ts';
import { NO_QUESTION, YOURS, answerTo, invites, ledNotes, newLead, nextLead, pointNow, type Lead } from '../lib/lead.ts';
import { Offer, SwitchedBack, Which, hearsIn } from '../examiner/Offer.tsx';
import { VoiceFold } from '../examiner/Voices.tsx';
import { useCast } from '../examiner/voice.ts';
import { inPractice } from '../examiner/answers.ts';
import { canListen, device, opensAlone, useWay } from '../examiner/choice.ts';
import { inOrder } from '../examiner/decide.ts';
import { Mind, listensIn, type Thought } from '../examiner/mind.ts';
import { Hands } from '../lib/hands.ts';
import { inLetters, nameOf, shortOf } from '../lib/phases.ts';
import { Player, type Sound } from '../lib/player.ts';
import { go } from '../lib/router.ts';
import { addPractice, hasTopic, prepOf } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { aboutOf, askBack, freshLine, leastUsed, newCourse, nextAsk, reply, subjectOf, themesOf, type Course } from '../lib/talk.ts';
import { asMinutes, isLed, isTapped, minutesOf, pointsOf, type Area, type Exam, type Line, type Phase, type Task } from '../lib/types.ts';
import { Icon, Title } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { TalkModel, TaskModel, TopicModel, Words } from './Models.tsx';
import { Review } from './Review.tsx';
import { Talk, type Answered, type Hand, type Turn } from './Talk.tsx';

type Stage = { is: 'setup' } | { is: 'talk'; record: boolean; hands: Hands | null; mind: Mind | null } | { is: 'review'; turns: Turn[]; practice: string | null };

/** Setting up, talking and looking back, which work the same way for every part of the exam. */
function useStages(exam: Exam, phase: Phase, about: () => string[]) {
  const [stage, setStage] = useState<Stage>({ is: 'setup' }), [sound, setSound] = useState<Sound>('idle'), ref = useRef<Player | null>(null), mind = useRef<Mind | null>(null);
  const player = ref.current ??= new Player(soundsOf(exam), setSound), cast = useCast(exam.id, player);
  useEffect(() => () => { mind.current?.end(); ref.current?.close(); ref.current = null; }, []);
  const secs = (turns: Turn[]) => turns.flatMap(t => (t.who === 'you' ? [t.secs] : []));
  const exit = () => go('practise');
  return {
    stage, sound, player, exit, again: () => { cast.again(); setStage({ is: 'setup' }); scrollTo(0, 0); },
    /** From a tap, so that the browser lets the examiner speak. */
    start(record: boolean, first: readonly Line[], task?: Task) { cast.begin(); mind.current?.end(); mind.current = record && inPractice() && listensIn(exam, phase) ? new Mind(exam, phase, player, task) : null; const hands = record && opensAlone() ? new Hands(device().more) : null; if (first.length) void player.play(...first.map(l => l.id)); setStage({ is: 'talk', record, hands, mind: mind.current }); },
    /** What is counted if the browser closes the page. */
    note(turns: Turn[]) { mind.current?.note(about(), secs(turns)); },
    done(turns: Turn[]) {
      mind.current?.end(true); mind.current = null; // first, because the recordings need the memory
      const practice = practiceOf(phase, about(), secs(turns));
      if (practice) store.update(s => addPractice(s, exam.id, practice));
      setStage({ is: 'review', turns, practice: practice?.id ?? null });
    },
  };
}

export function Setup({ exam, phase, onStart, blocked, steps, alone, children }: { exam: Exam; phase: Phase; onStart: (record: boolean) => void; blocked?: boolean; steps: string[]; /** The same where the examiner hears the end of a turn, if that differs. */ alone?: string[]; children: ComponentChildren }) {
  const name = nameOf(exam, phase), listens = useWay().way !== 'tap' && canListen();
  return (
    <Frame page="practise">
      <Title sub={<>{shortOf(exam, phase)} {exam.mock.one ? 'There is no clock here.' : `Up to ${asMinutes(minutesOf(exam, phase))} minutes.`}</>} art={<Spot part={phase} />}>{name}</Title>
      <section class="card"><h2>How it works</h2><ol class="how">{((listens && alone) || steps).map(s => <li key={s}>{s}</li>)}</ol></section>
      {children}
      <VoiceFold exam={exam.id} />
      {!isTapped(phase) && <><SwitchedBack who={hearsIn(exam)} /><Offer who={hearsIn(exam)} /></>}
      {isTapped(phase) ? <section class="card start"><h2>Ready?</h2><p>You need sound. You do not need a microphone.</p><p class="row"><button type="button" class="btn main" disabled={blocked} onClick={() => onStart(false)}>Start</button></p></section> : <section class="card start"><h2>Ready?</h2>
        <div class="row"><button type="button" class="btn main" disabled={blocked} onClick={() => onStart(true)}>Start and record</button><button type="button" class="btn" disabled={blocked} onClick={() => onStart(false)}>Start without recording</button></div>
        <Which exam={exam} phase={phase} />
        <p class="soft">Your browser may ask to use the microphone. {listens ? 'Without recording, you tap.' : 'It is on only while you speak.'} Recordings stay on this page and are deleted when you leave it.</p></section>}
    </Frame>
  );
}
/** `folded`: all but the first are in a list that opens, under this name. */
export function Choice<T extends string>({ label, value, options, folded, onChange }: { label: string; value: T; options: { value: T; name: string; more?: string }[]; folded?: string | undefined; onChange: (v: T) => void }) {
  const some = (os: typeof options) => os.map(o => <label key={o.value}><input type="radio" name={label} checked={o.value === value} onChange={() => onChange(o.value)} /> <span>{o.name}{o.more && <small>{o.more}</small>}</span></label>);
  return <fieldset class="choice"><legend>{label}</legend>{folded ? <>{some(options.slice(0, 1))}<details><summary>{folded}</summary>{some(options.slice(1))}</details></> : some(options)}</fieldset>;
}
const Finish = ({ onClick }: { onClick: () => void }) => <button type="button" class="btn quiet" onClick={onClick}>Finish</button>;

const TAP = 'The app cannot understand you, so tap what fits best. The examiner then answers.';
/** What a screen needs to know of a turn that the app has listened to. */
const came = ({ does, heard, why }: Thought, go: Answered['go'], doubt: boolean): Answered => ({ heard, why, go, doubt: doubt && !(does.is === 'say' && does.more) && !!go, ...(does.is === 'help' && { help: does.why }) });
/** What a turn may have been about. */
export const Abouts = ({ task, said, onTell }: { task: Task; said: string[]; onTell: (about: string | null) => void }) => <div class="tiles">{task.replies.map(r => <button key={r.about} type="button" class="btn" onClick={() => onTell(r.about)}>{r.about}{said.includes(r.line.id) && <><Icon name="tick" size={18} /><span class="sr"> (already asked)</span></>}</button>)}<button type="button" class="btn" onClick={() => onTell(null)}>Something else</button></div>;

/** What the learner's question to the examiner was about, where the examiner leads the topic. */
export const Questions = ({ exam, onTell }: { exam: { topic?: Exam['topic'] | null }; onTell: (about: string) => void }) => <><p>The app cannot understand you, so tap what fits best. The examiner then answers{exam.topic?.openers && ', and goes on'}.</p><div class="tiles">{(exam.topic?.answers ?? []).map(a => <button key={a.about} type="button" class="btn" onClick={() => onTell(a.about)}>{a.about}</button>)}</div></>;
export const NOTHING = 'I did not ask anything', ASKED = 'I asked a question';

/** The learner's own topic, or one of the ideas. Where the exam needs a certain number of points, `few` says so when the topic has fewer, and `none` is set when it has no point at all. */
export function useTopicPick(exam: Exam) {
  const { topic } = prepOf(useStore(), exam.id), all = pointsOf(exam), points = topic.points.filter(p => p.trim()), own = hasTopic(topic), ideas = exam.topic?.ideas ?? [], [pick, setPick] = useState(own && (!all || points.length > 0) ? 'own' : '0'), idea = ideas[Number(pick)];
  const mine = pick === 'own', chosen = mine ? { title: topic.title.trim() || 'My topic', points: all ? points.slice(0, all) : points } : { title: idea?.title ?? '', points: idea?.points ?? [] }, few = mine && points.length < all;
  return {
    own, mine, chosen, none: few && !points.length,
    few: few && <p class="msg"><Icon name="info" size={20} /> <span>{points.length ? <>Your form has {inLetters(points.length)} of the {inLetters(all)} points that the exam needs. You can practise with what you have, or <a href="#/my-topic">add {inLetters(all - points.length)} more</a> first.</> : <>Your topic has no points yet, and the examiner asks about them. <a href="#/my-topic">Write {inLetters(all)} short points</a>, or choose one of the ideas.</>}</span></p>,
    choice: <Choice label="Talk about" value={pick} onChange={setPick} options={[...(own ? [{ value: 'own', name: topic.title.trim() || 'My topic', more: 'Your own topic' }] : []), ...ideas.map((x, i) => ({ value: String(i), name: x.title, more: 'An idea to try' }))]} />,
  };
}
export const Notes = ({ of }: { of: { title: string; points: string[] } }) => <section class="card notes"><h2>{of.title}</h2><ul class="bullets">{of.points.map((p, i) => <li key={i}>{p}</li>)}</ul></section>;
/** The form for a topic that the examiner leads. `now` is the place of the point that is talked about. */
export const Form = ({ of, now = null }: { of: { title: string; points: readonly string[] }; now?: number | null }) => <section class="card notes form"><p class="who">Your form</p><h2>{of.title}</h2><ol>{of.points.map((p, i) => <li key={i} aria-current={i === now ? 'true' : undefined}><b>{i + 1}</b><span>{p}</span></li>)}</ol></section>;
/** The examiner's finger on the form. The examiner cannot say the learner's words, so the screen does. */
export const Point = ({ lead }: { lead: Lead | null }) => { const now = lead && pointNow(lead); return lead && now !== null && <p class="point">The examiner points to number {now + 1}: <b>{lead.points[now]}</b></p>; };

/** What to know before the topic, where the exam has that. */
export const Advice = ({ exam }: { exam: Exam }) => (exam.topic?.advice?.length ? <section class="card"><h2>Good to know</h2><ul class="bullets">{exam.topic.advice.map(x => <li key={x}>{x}</li>)}</ul></section> : null);
export const TopicPractice = ({ exam }: { exam: Exam }) => (isLed(exam) ? <LedTopic exam={exam} /> : <OwnTopic exam={exam} />);
/** The learner talks, and stops now and then for a question. */
function OwnTopic({ exam }: { exam: Exam }) {
  const { own, chosen, choice } = useTopicPick(exam), topic = exam.topic!, { interruptions, answers } = topic, st = useStages(exam, 'topic', () => []), [asked, setAsked] = useState(false); // `asked`: the last turn had a question for the examiner
  useEffect(() => { st.player.prepare([...interruptions, ...(answers ?? []).map(a => a.line)].map(l => l.id)); }, []);
  const notes = <Notes of={chosen} />;
  if (st.stage.is === 'talk') return <Talk title="Topic" limit={minutesOf(exam, 'topic') * 60_000} player={st.player} sound={st.sound} first={[]} record={st.stage.record} hands={st.stage.hands} notes={notes} ready="Talk about your topic" kind="topic" onDone={st.done} onExit={st.exit}
    speaking={{ label: 'Stop for a question', then: h => { const l = freshLine(interruptions, h.said()); if (l) h.say({ line: l }); else h.finish(); }, ...(answers && { other: { label: ASKED, then: () => setAsked(true) } }) }}
    choose={asked ? { title: 'What did you ask?', body: h => <Questions exam={exam} onTell={about => { const l = answerTo(topic, about, h.said()); setAsked(false); if (l) h.say({ line: l, about: YOURS }); }} />, actions: h => <><button type="button" class="btn" onClick={() => setAsked(false)}>{NOTHING}</button><Finish onClick={h.finish} /></> }
      : { title: 'What next?', actions: h => <><button type="button" class="btn main" onClick={() => { const l = freshLine(interruptions, h.said()); if (l) h.say({ line: l }); }}>Hear a question</button><button type="button" class="btn" onClick={h.carryOn}>Carry on talking</button><Finish onClick={h.finish} /></> }} />;
  if (st.stage.is === 'review') return <Review exam={exam} phase="topic" title="Topic" turns={st.stage.turns} practice={st.stage.practice} onAgain={st.again} onExit={st.exit} model={<TopicModel exam={exam} />} />;
  return (
    <Setup exam={exam} phase="topic" onStart={r => { setAsked(false); st.start(r, []); }} steps={['Talk about your topic. Your notes stay on the screen.', 'When you pause, tap “Stop for a question”. The examiner asks something.', 'Answer, then go on with your topic.', ...(answers ? [`You can ask the examiner something too. Then tap “${ASKED}”.`] : [])]}
      alone={['Talk about your topic. Your notes stay on the screen.', 'When you have talked for a while and then stop, the examiner asks something.', 'Answer, then go on with your topic.', ...(answers ? [`You can ask the examiner something too. Then tap “${ASKED}”.`] : [])]}>
      <section class="card"><h2>Your topic</h2>
        {choice}
        <p><a class="onward" href="#/my-topic">{own ? 'Change my topic' : 'Write my own topic'}</a></p></section>
      {notes}
      <Advice exam={exam} />
    </Setup>
  );
}
/** The examiner leads: picks a point of the form, asks more about it, then picks another. See lib/lead.ts. */
function LedTopic({ exam }: { exam: Exam }) {
  const pick = useTopicPick(exam), topic = exam.topic!, st = useStages(exam, 'topic', () => []), [lead, setLead] = useState<Lead | null>(null), [asking, setAsking] = useState(false);
  const first = exam.mock.parts.find(p => p.phase === 'topic')!.opening.slice(-1).flatMap(id => [...exam.greeting, ...exam.closing].filter(l => l.id === id));
  useEffect(() => { st.player.prepare([...first, ...topic.openers!, ...topic.interruptions, ...topic.answers!.map(a => a.line)].map(l => l.id)); }, []);
  if (st.stage.is === 'talk' && lead) {
    const go = (h: Hand, about?: string) => {
      const own = about === undefined ? null : answerTo(topic, about, h.said()), n = nextLead(topic, { ...lead, asked: lead.asked || !!own }, h.share(), h.said());
      setLead(n.lead); setAsking(invites(topic, n.line)); h.say(...(own ? [{ line: own, about: YOURS }] : []), { line: n.line, about: n.about });
    };
    return <Talk title="Topic" limit={minutesOf(exam, 'topic') * 60_000} player={st.player} sound={st.sound} first={first} record={st.stage.record} hands={st.stage.hands} notes={<Form of={pick.chosen} now={pointNow(lead)} />} point={<Point lead={lead} />} keep={() => () => { setLead(lead); setAsking(asking); }} onDone={st.done} onExit={st.exit}
      ready={lead.at < 0 ? 'Your turn: say what your topic is' : asking ? 'Your turn: ask the examiner something' : 'Your turn: answer'}
      speaking={asking ? undefined : { label: 'I have finished speaking', then: go, other: { label: ASKED, then: () => setAsking(true) } }}
      choose={asking ? { title: 'What did you ask?', body: h => <Questions exam={exam} onTell={about => go(h, about)} />, actions: h => <><button type="button" class="btn" onClick={() => go(h)}>{NOTHING}</button><Finish onClick={h.finish} /></> }
        : { title: 'What next?', actions: h => <><button type="button" class="btn main" onClick={() => go(h)}>Next question</button><button type="button" class="btn" onClick={() => setAsking(true)}>{ASKED}</button><Finish onClick={h.finish} /></> }} />;
  }
  if (st.stage.is === 'review') return <Review exam={exam} phase="topic" title="Topic" turns={st.stage.turns} practice={st.stage.practice} notes={lead ? ledNotes(topic, { ...lead, unsure: asking }) : []} onAgain={st.again} onExit={st.exit} model={<TopicModel exam={exam} />} />;
  return (
    <Setup exam={exam} phase="topic" blocked={pick.none} onStart={r => { setAsking(false); setLead(newLead(topic, pick.chosen.points)); st.start(r, first); }} steps={['The examiner asks what your topic is. Say it in one or two sentences.', `Then the examiner picks points from your form, in any order, and asks about them. In the exam it is at least ${inLetters(topic.least ?? 1)}. The screen shows which point it is.`, `You must ask the examiner at least one question. When you have asked one, tap “${ASKED}”.`]}>
      <section class="card"><h2>Your topic</h2>
        {pick.choice}
        {pick.few}
        <p><a class="onward" href="#/my-topic">{pick.own ? 'Change my topic' : 'Write my own topic'}</a></p></section>
      {pick.chosen.points.length > 0 && <Form of={pick.chosen} />}
      <Advice exam={exam} />
    </Setup>
  );
}

/** Only for an exam with this part: app.tsx looks first. */
export function InteractivePractice({ exam }: { exam: Exam }) {
  const s = useStore(), { tasks } = exam.interactive!, draw = () => leastUsed(tasks, t => uses(s, exam, t.id), 1)[0]!;
  const [pick, setPick] = useState('any'), [any, setAny] = useState(draw), task: Task = tasks.find(t => t.id === pick) ?? any;
  const st = useStages(exam, 'interactive', () => [task.id]), mind = st.stage.is === 'talk' ? st.stage.mind : null;
  useEffect(() => { st.player.prepare([task.prompt, ...task.replies.map(r => r.line), ...task.other].map(l => l.id)); }, [task.id]);
  if (st.stage.is === 'talk') return <Talk title={nameOf(exam, 'interactive')} limit={minutesOf(exam, 'interactive') * 60_000} player={st.player} sound={st.sound} first={[task.prompt]} record={st.stage.record} hands={st.stage.hands} ready="Your turn: ask or comment" mind={mind} onTurns={st.note} onDone={st.done} onExit={st.exit}
    think={mind ? async (wavs, h) => { const t = await mind.turn(task, wavs, h.said()), d = t.does; return came(t, d.is === 'say' ? x => x.say({ line: d.line, about: d.about }) : null, true); } : undefined}
    choose={{
      title: 'What did you ask about?', carries: true,
      body: h => { const tell = (about: string | null) => { const l = reply(task, about, h.said()); if (l) h.say({ line: l, about: about ?? undefined }); }; return (
        <><p>{h.unsure() || TAP}</p><Abouts task={task} said={h.said()} onTell={tell} /></>); },
      actions: h => <><button type="button" class="btn" onClick={h.carryOn}>{h.guessed() ? 'I had not finished' : 'Carry on talking'}</button><Finish onClick={h.finish} /></>,
    }} />;
  if (st.stage.is === 'review') return <Review exam={exam} phase="interactive" title={nameOf(exam, 'interactive')} turns={st.stage.turns} practice={st.stage.practice} onAgain={() => { setAny(draw()); st.again(); }} onExit={st.exit} model={<TaskModel task={task} />} />;
  return (
    <Setup exam={exam} phase="interactive" onStart={r => st.start(r, [task.prompt], task)} alone={inPractice() && listensIn(exam, 'interactive') ? ['The examiner describes a situation. Listen first, without the words.', 'Ask questions and give your opinion. You must keep the talk going: the examiner will not help.', 'When you stop, the examiner answers what you asked. If the app is not sure, you tap it. If the answer does not fit, tap “That is not what I asked”.'] : undefined} steps={['The examiner describes a situation. Listen first, without the words.', 'Ask questions and give your opinion. You must keep the talk going: the examiner will not help.', 'After each turn, tap what you asked about. The examiner answers.']}>
      <section class="card"><h2>Situation</h2><Choice label="Practise with" value={pick} onChange={setPick} options={[{ value: 'any', name: 'Surprise me', more: 'As in the exam' }, ...tasks.map(t => ({ value: t.id, name: t.title, more: uses(s, exam, t.id) ? 'Practised before' : '' }))]} /></section>
    </Setup>
  );
}

/** Where the discussion goes on from a card. `end`: what ends an answer. */
const DISCUSS = (end: string) => ['The examiner asks about a subject in general, not about your own life. In the exam, it goes on from your card.', 'Say what you think, why, and what other people may think. Give an example.', end, 'A real examiner reacts to what you say, and may interrupt you. This one asks prepared questions.'];
export function ConversationPractice({ exam }: { exam: Exam }) {
  const s = useStore(), { areas, clarify = [], subjects, neutral } = exam.conversation!, talk = nameOf(exam, 'conversation'), goesOn = areas.some(a => a.after), begin = (from: Area[]) => newCourse(themesOf(from), clarify, Math.random, { short: exam.short, neutral }), draw = () => leastUsed(areas, a => uses(s, exam, a.id), subjects), some = inLetters(subjects);
  const [pick, setPick] = useState('any'), [any, setAny] = useState(draw), one = areas.find(a => a.id === pick), chosen: Area[] = one ? [one] : any;
  // The first question is drawn before the start, so that its sound is ready when the learner taps.
  const [opening, setOpening] = useState(() => nextAsk(begin(any), 0)), course = useRef<Course>(newCourse(any));
  const st = useStages(exam, 'conversation', () => aboutOf(chosen, course.current.asked));
  const redraw = (from: Area[]) => setOpening(nextAsk(begin(from), 0));
  const ready = (c: Course | undefined) => { if (c?.now) st.player.prepare([...(subjectOf(c.areas, c.now)?.intro ? [subjectOf(c.areas, c.now)!.intro!] : []), c.now.ask, ...c.now.followUps, ...(c.now.back ? [c.now.back] : []), ...(c.unclear ? [c.unclear.line] : []), ...c.short, ...(c.neutral ? [c.neutral] : [])].map(l => l.id)); };
  useEffect(() => ready(opening?.course), [opening]);
  if (st.stage.is === 'talk') {
    const { mind } = st.stage;
    const ask = (h: Hand, first?: Line) => { const n = nextAsk(course.current, h.share(), Math.random, h.secs(), h.spoke()); if (!n) return h.finish(); course.current = n.course; ready(n.course); h.say(...[...(first ? [first] : []), ...n.lines].map(line => ({ line }))); };
    const back = (h: Hand) => { const b = askBack(course.current); if (b) { course.current = b.course; h.say({ line: b.line, about: YOURS }); } else ask(h); };
    return <Talk title={talk} limit={minutesOf(exam, 'conversation') * 60_000} player={st.player} sound={st.sound} first={opening?.lines ?? []} record={st.stage.record} hands={st.stage.hands} ready="Your turn: answer" mind={mind} onTurns={st.note} onDone={st.done} onExit={st.exit}
      think={mind ? async (wavs, h) => {
        const { now, left } = course.current, t = await mind.answer(now!, wavs, left, h.said()), d = t.does;
        return came(t, d.is === 'say' ? x => x.say({ line: d.line }) : d.is === 'repeat' ? x => x.repeat(exam.fill) : d.is !== 'on' ? null
          : x => { course.current = { ...course.current, left: inOrder(course.current.left, d.order) }; if (d.back) back(x); else ask(x, d.first); }, d.is !== 'on' || (d.back && !!course.current.back));
      } : undefined}
      speaking={goesOn ? { label: 'I have finished speaking', then: h => ask(h) } : undefined} hear={{ label: 'Next question', then: h => ask(h), ...(course.current.back && { other: { label: ASKED, then: () => {}, next: back } }) }} keep={() => { const c = course.current; return () => { course.current = c; }; }}
      choose={{ title: 'What next?', body: () => (course.current.back ? <p>Did you ask the examiner a question too? Tap “I asked a question back” to hear an answer.</p> : null),
        actions: h => <><button type="button" class="btn main" onClick={() => ask(h)}>Next question</button>{course.current.back && <button type="button" class="btn" onClick={() => back(h)}>I asked a question back</button>}<Finish onClick={h.finish} /></> }} />;
  }
  if (st.stage.is === 'review') {
    return <Review exam={exam} phase="conversation" title={talk} turns={st.stage.turns} practice={st.stage.practice} notes={isLed(exam) && !st.stage.turns.some(t => t.who === 'examiner' && t.about === YOURS) ? [NO_QUESTION] : []} onExit={st.exit} onAgain={() => { const d = draw(); setAny(d); redraw(one ? [one] : d); st.again(); }}
      model={<TalkModel areas={chosen} asked={course.current.asked} />} />;
  }
  return (
    <Setup exam={exam} phase="conversation" blocked={!opening} onStart={r => { course.current = opening!.course; st.start(r, opening!.lines); }} steps={goesOn ? DISCUSS('When you have finished an answer, tap. The next question comes.') : [isLed(exam) ? 'The examiner names a subject and asks a question. Listen first, without the words.' : 'The examiner asks a question. Listen first, without the words.', 'Answer aloud and give reasons and examples.', isLed(exam) ? 'You must ask the examiner at least one question. When you have asked something back, tap “I asked a question back”.' : 'Ask something back when you can. Both of you keep the conversation going.']}
      alone={goesOn ? DISCUSS('When you stop, the next question comes.') : [isLed(exam) ? 'The examiner names a subject and asks a question. Listen first, without the words.' : 'The examiner asks a question. Listen first, without the words.', 'Answer aloud and give reasons and examples. When you stop, the next question comes.', `${isLed(exam) ? 'You must ask the examiner at least one question.' : 'Ask something back when you can.'} ${inPractice() ? `The examiner answers it. If not, tap “${ASKED}” while you speak.` : `Then tap “${ASKED}”, and the examiner answers.`}`]}>
      <section class="card"><h2>{goesOn ? 'What it is about' : 'Subject areas'}</h2><Choice label="Talk about" folded={goesOn ? 'Choose a subject' : undefined} value={pick} onChange={v => { setPick(v); const a = areas.find(x => x.id === v); redraw(a ? [a] : any); }} options={[{ value: 'any', name: goesOn ? 'Surprise me' : `${some[0]!.toUpperCase()}${some.slice(1)} ${subjects === 1 ? 'area' : 'areas'}, chosen for me`, more: 'As in the exam' }, ...areas.map(a => ({ value: a.id, name: a.title, more: uses(s, exam, a.id) ? 'Practised before' : '' }))]} />
        {one?.words && <Words a={one} />}</section>
    </Setup>
  );
}
