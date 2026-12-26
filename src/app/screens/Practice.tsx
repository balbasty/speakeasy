import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { practiceOf } from '../lib/count.ts';
import { soundsOf } from '../lib/exams.ts';
import { uses } from '../lib/next.ts';
import { PHASE } from '../lib/phases.ts';
import { Player, type Sound } from '../lib/player.ts';
import { go } from '../lib/router.ts';
import { addPractice, hasTopic, prepOf } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { aboutOf, askBack, freshLine, leastUsed, newCourse, nextAsk, reply, type Course } from '../lib/talk.ts';
import { minutesOf, type Area, type Exam, type Line, type Phase, type Task } from '../lib/types.ts';
import { Icon, Title } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { TalkModel, TaskModel, TopicModel, Words } from './Models.tsx';
import { Review } from './Review.tsx';
import { Talk, type Turn } from './Talk.tsx';

type Stage = { is: 'setup' } | { is: 'talk'; record: boolean } | { is: 'review'; turns: Turn[]; practice: string | null };

/** Setting up, talking and looking back, which work the same way for every part of the exam. */
function useStages(exam: Exam, phase: Phase, about: () => string[]) {
  const [stage, setStage] = useState<Stage>({ is: 'setup' }), [sound, setSound] = useState<Sound>('idle'), ref = useRef<Player | null>(null);
  const player = ref.current ??= new Player(soundsOf(exam), setSound);
  useEffect(() => () => { ref.current?.close(); ref.current = null; }, []);
  const exit = () => go('practise');
  return {
    stage, sound, player, exit, again: () => { setStage({ is: 'setup' }); scrollTo(0, 0); },
    /** From a tap, so that the browser lets the examiner speak. */
    start(record: boolean, first: Line | null) { if (first) void player.play(first.id); setStage({ is: 'talk', record }); },
    done(turns: Turn[]) {
      const practice = practiceOf(phase, about(), turns.flatMap(t => (t.who === 'you' ? [t.secs] : [])));
      if (practice) store.update(s => addPractice(s, exam.id, practice));
      setStage({ is: 'review', turns, practice: practice?.id ?? null });
    },
  };
}

function Setup({ exam, phase, onStart, blocked, steps, children }: { exam: Exam; phase: Phase; onStart: (record: boolean) => void; blocked?: boolean; steps: string[]; children: ComponentChildren }) {
  const { name, short } = PHASE[phase];
  return (
    <Frame page="practise">
      <Title sub={<>{short} Up to {minutesOf(exam, phase)} minutes.</>} art={<Spot part={phase} />}>{name}</Title>
      <section class="card"><h2>How it works</h2><ol class="how">{steps.map(s => <li key={s}>{s}</li>)}</ol></section>
      {children}
      <section class="card start"><h2>Ready?</h2>
        <div class="row"><button type="button" class="btn main" disabled={blocked} onClick={() => onStart(true)}>Start and record</button><button type="button" class="btn" disabled={blocked} onClick={() => onStart(false)}>Start without recording</button></div>
        <p class="soft">Your browser may ask to use the microphone. It is on only while you speak. Recordings stay on this page and are deleted when you leave it.</p></section>
    </Frame>
  );
}
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; name: string; more?: string }[]; onChange: (v: T) => void }) {
  return <fieldset class="choice"><legend>{label}</legend>{options.map(o => <label key={o.value}><input type="radio" name={label} checked={o.value === value} onChange={() => onChange(o.value)} /> <span>{o.name}{o.more && <small>{o.more}</small>}</span></label>)}</fieldset>;
}
const Finish = ({ onClick }: { onClick: () => void }) => <button type="button" class="btn quiet" onClick={onClick}>Finish</button>;

/** What a turn may have been about. */
export const Abouts = ({ task, said, onTell }: { task: Task; said: string[]; onTell: (about: string | null) => void }) => <div class="tiles">{task.replies.map(r => <button key={r.about} type="button" class="btn" onClick={() => onTell(r.about)}>{r.about}{said.includes(r.line.id) && <><Icon name="tick" size={18} /><span class="sr"> (already asked)</span></>}</button>)}<button type="button" class="btn" onClick={() => onTell(null)}>Something else</button></div>;

/** The learner's own topic, or one of the ideas. */
export function useTopicPick(exam: Exam) {
  const { topic } = prepOf(useStore(), exam.id), own = hasTopic(topic), { ideas } = exam.topic, [pick, setPick] = useState(own ? 'own' : '0'), idea = ideas[Number(pick)];
  const chosen = pick === 'own' ? { title: topic.title.trim() || 'My topic', points: topic.points.filter(p => p.trim()) } : { title: idea?.title ?? '', points: idea?.points ?? [] };
  return { own, mine: pick === 'own', chosen, choice: <Choice label="Talk about" value={pick} onChange={setPick} options={[...(own ? [{ value: 'own', name: chosen.title && pick === 'own' ? chosen.title : topic.title || 'My topic', more: 'Your own topic' }] : []), ...ideas.map((x, i) => ({ value: String(i), name: x.title, more: 'An idea to try' }))]} /> };
}
export const Notes = ({ of }: { of: { title: string; points: string[] } }) => <section class="card notes"><h2>{of.title}</h2><ul class="bullets">{of.points.map((p, i) => <li key={i}>{p}</li>)}</ul></section>;

export function TopicPractice({ exam }: { exam: Exam }) {
  const { own, chosen, choice } = useTopicPick(exam), { interruptions } = exam.topic, st = useStages(exam, 'topic', () => []);
  useEffect(() => { st.player.prepare(interruptions.map(l => l.id)); }, []);
  const notes = <Notes of={chosen} />;
  if (st.stage.is === 'talk') return <Talk title="Topic" limit={minutesOf(exam, 'topic') * 60_000} player={st.player} sound={st.sound} first={null} record={st.stage.record} notes={notes} ready="Talk about your topic" onDone={st.done} onExit={st.exit}
    speaking={{ label: 'Stop for a question', then: h => { const l = freshLine(interruptions, h.said()); if (l) h.say(l); else h.finish(); } }}
    choose={{ title: 'What next?', actions: h => <><button type="button" class="btn main" onClick={() => { const l = freshLine(interruptions, h.said()); if (l) h.say(l); }}>Hear a question</button><button type="button" class="btn" onClick={h.carryOn}>Carry on talking</button><Finish onClick={h.finish} /></> }} />;
  if (st.stage.is === 'review') return <Review exam={exam} phase="topic" title="Topic" turns={st.stage.turns} practice={st.stage.practice} onAgain={st.again} onExit={st.exit} model={<TopicModel exam={exam} />} />;
  return (
    <Setup exam={exam} phase="topic" onStart={r => st.start(r, null)} steps={['Talk about your topic. Your notes stay on the screen.', 'When you pause, tap “Stop for a question”. The examiner asks something.', 'Answer, then go on with your topic.']}>
      <section class="card"><h2>Your topic</h2>
        {choice}
        <p><a class="onward" href="#/my-topic">{own ? 'Change my topic' : 'Write my own topic'}</a></p></section>
      {notes}
    </Setup>
  );
}

/** Only for an exam with this part: app.tsx looks first. */
export function InteractivePractice({ exam }: { exam: Exam }) {
  const s = useStore(), { tasks } = exam.interactive!, draw = () => leastUsed(tasks, t => uses(s, exam, t.id), 1)[0]!;
  const [pick, setPick] = useState('any'), [any, setAny] = useState(draw), task: Task = tasks.find(t => t.id === pick) ?? any;
  const st = useStages(exam, 'interactive', () => [task.id]);
  useEffect(() => { st.player.prepare([task.prompt, ...task.replies.map(r => r.line), ...task.other].map(l => l.id)); }, [task.id]);
  if (st.stage.is === 'talk') return <Talk title="Interactive" limit={minutesOf(exam, 'interactive') * 60_000} player={st.player} sound={st.sound} first={task.prompt} record={st.stage.record} ready="Your turn: ask or comment" onDone={st.done} onExit={st.exit}
    choose={{
      title: 'What did you ask about?',
      body: h => { const tell = (about: string | null) => { const l = reply(task, about, h.said()); if (l) h.say(l, about ?? undefined); }; return (
        <><p>The app cannot understand you, so tap what fits best. The examiner then answers.</p><Abouts task={task} said={h.said()} onTell={tell} /></>); },
      actions: h => <><button type="button" class="btn" onClick={h.carryOn}>Carry on talking</button><Finish onClick={h.finish} /></>,
    }} />;
  if (st.stage.is === 'review') return <Review exam={exam} phase="interactive" title="Interactive" turns={st.stage.turns} practice={st.stage.practice} onAgain={() => { setAny(draw()); st.again(); }} onExit={st.exit} model={<TaskModel task={task} />} />;
  return (
    <Setup exam={exam} phase="interactive" onStart={r => st.start(r, task.prompt)} steps={['The examiner describes a situation. Listen first, without the words.', 'Ask questions and give your opinion. You must keep the talk going: the examiner will not help.', 'After each turn, tap what you asked about. The examiner answers.']}>
      <section class="card"><h2>Situation</h2><Choice label="Practise with" value={pick} onChange={setPick} options={[{ value: 'any', name: 'Surprise me', more: 'As in the exam' }, ...tasks.map(t => ({ value: t.id, name: t.title, more: uses(s, exam, t.id) ? 'Practised before' : '' }))]} /></section>
    </Setup>
  );
}

export function ConversationPractice({ exam }: { exam: Exam }) {
  const s = useStore(), { areas } = exam.conversation, draw = () => leastUsed(areas, a => uses(s, exam, a.id), 2);
  const [pick, setPick] = useState('two'), [two, setTwo] = useState(draw), one = areas.find(a => a.id === pick), chosen: Area[] = one ? [one] : two;
  // The first question is drawn before the start, so that its sound is ready when the learner taps.
  const [opening, setOpening] = useState(() => nextAsk(newCourse(two), 0)), course = useRef<Course>(newCourse(two));
  const st = useStages(exam, 'conversation', () => aboutOf(chosen, course.current.asked));
  const redraw = (from: Area[]) => setOpening(nextAsk(newCourse(from), 0));
  const ready = (c: Course | undefined) => { if (c?.now) st.player.prepare([c.now.ask, ...c.now.followUps, c.now.back].map(l => l.id)); };
  useEffect(() => ready(opening?.course), [opening]);
  if (st.stage.is === 'talk') {
    const ask = (h: { say: (l: Line) => void; share: () => number; finish: () => void }) => { const n = nextAsk(course.current, h.share()); if (!n) return h.finish(); course.current = n.course; ready(n.course); h.say(n.line); };
    return <Talk title="Conversation" limit={minutesOf(exam, 'conversation') * 60_000} player={st.player} sound={st.sound} first={opening?.line ?? null} record={st.stage.record} ready="Your turn: answer" onDone={st.done} onExit={st.exit}
      choose={{ title: 'What next?', body: () => (course.current.back ? <p>Did you ask the examiner a question too? Tap “I asked a question back” to hear an answer.</p> : null),
        actions: h => <><button type="button" class="btn main" onClick={() => ask(h)}>Next question</button>{course.current.back && <button type="button" class="btn" onClick={() => { const b = askBack(course.current); if (b) { course.current = b.course; h.say(b.line, 'your question'); } }}>I asked a question back</button>}<Finish onClick={h.finish} /></> }} />;
  }
  if (st.stage.is === 'review') {
    return <Review exam={exam} phase="conversation" title="Conversation" turns={st.stage.turns} practice={st.stage.practice} onExit={st.exit} onAgain={() => { const d = draw(); setTwo(d); redraw(one ? [one] : d); st.again(); }}
      model={<TalkModel areas={chosen} asked={course.current.asked} />} />;
  }
  return (
    <Setup exam={exam} phase="conversation" blocked={!opening} onStart={r => { course.current = opening!.course; st.start(r, opening!.line); }} steps={['The examiner asks a question. Listen first, without the words.', 'Answer aloud and give reasons and examples.', 'Ask something back when you can. Both of you keep the conversation going.']}>
      <section class="card"><h2>Subject areas</h2><Choice label="Talk about" value={pick} onChange={v => { setPick(v); const a = areas.find(x => x.id === v); redraw(a ? [a] : two); }} options={[{ value: 'two', name: 'Two areas, chosen for me', more: 'As in the exam' }, ...areas.map(a => ({ value: a.id, name: a.title, more: uses(s, exam, a.id) ? 'Practised before' : '' }))]} />
        {one && <Words a={one} />}</section>
    </Setup>
  );
}
