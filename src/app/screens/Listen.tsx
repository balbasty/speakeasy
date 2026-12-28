import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { elapsed, inWords, minutes } from '../lib/clock.ts';
import { offered, soundsOf } from '../lib/exams.ts';
import { canCheck, check, counts, cueOf, cut, ended, exerciseOf, goOn, halt, isChecked, isOver, isRunning, left, listen, moreTime, noSound, onward, placeOf, soon, soundsIn, startAgain, thingOf, tick, tryAgain, type Course, type Hearing } from '../lib/listen.ts';
import { uses } from '../lib/next.ts';
import { GAP_MAX, heardItems, heardScore, practiceHeard, typedAs, type Answers } from '../lib/paper.ts';
import { nameOf, shortOf, timeOf } from '../lib/phases.ts';
import { Player, type Sound } from '../lib/player.ts';
import { go, useGuard, useUnload } from '../lib/router.ts';
import { addPractice, type Practice } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import type { Exam, HeardPhase, Listen, Recording, Speaker } from '../lib/types.ts';
import { stayAwake } from '../lib/wake.ts';
import { Dialog, Icon, Title, plural, upper, type IconName } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import type { Way } from './MockTalk.tsx';
import { Choice } from './Practice.tsx';
import { Choices, Chosen, Result } from './Sheets.tsx';

/** The listening with marked answers: no examiner and no microphone. What the learner chooses and types stays in the memory of this page. Only how many answers were right is saved: see practiceHeard. */

const PATIENCE = 45_000; // for one recording, on a slow connection
const FEW = 'One to three words.', NEXT = 'What comes next?', STRICT = 'We do not know if the real test accepts a small spelling mistake. So we count it as wrong.';
/** What one recording is called on the page. */
const THING: Record<HeardPhase, string> = { finish: 'Conversation', dialogues: 'Conversation', notes: 'Talk', debate: 'Discussion' };
const TASK: Record<HeardPhase, string> = { finish: 'Choose the line that comes next.', dialogues: 'Choose the best answer for each question.', notes: `Write what you hear. ${FEW}`, debate: 'Choose the best answer for each question.' };

/* ---------- The questions ---------- */
/** Preact would write “off” to the property, and any word turns that on. */
const plain = (e: HTMLInputElement | null) => e?.setAttribute('autocorrect', 'off');
/** A notepad with gaps. Enter goes to the next one. */
function Notes({ of, answers, onAnswer }: { of: Extract<Listen['questions'], { type: 'gaps' }>; answers: Answers; onAnswer: (id: string, value: string) => void }) {
  const box = useRef<HTMLDivElement>(null), next = (e: KeyboardEvent) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const all = [...box.current!.querySelectorAll('input')], to = all[all.indexOf(e.currentTarget as HTMLInputElement) + 1]; if (to) to.focus(); else (e.currentTarget as HTMLInputElement).blur(); };
  return <div class="card notepad" ref={box}>{of.groups.map((g, k) => <div key={k}><h2>{g.heading}</h2><p id="few" class="soft">{FEW}</p>{g.items.map(i => { const [before = '', after = ''] = i.sentence.split('___'); return <p key={i.id}><span aria-hidden="true">{i.n}. {before}</span>
    <input type="text" value={answers[i.id] ?? ''} maxLength={GAP_MAX} aria-label={`Question ${i.n}: ${before.replace(/:\s*$/, '')}, gap${after.trim() && ` ${after}`}`} aria-describedby="few" autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="next" ref={plain} onKeyDown={next} onInput={e => onAnswer(i.id, e.currentTarget.value)} />{after && <span aria-hidden="true">{after}</span>}</p>; })}</div>)}</div>;
}
const Questions = ({ of: { questions: q }, ...rest }: { of: Listen; answers: Answers; onAnswer: (id: string, value: string) => void }) => (q.type === 'gaps' ? <Notes of={q} {...rest} /> : <>{q.items.map(i => <section key={i.id} class="card"><Choices of={i} ask={NEXT} now={rest.answers[i.id] ?? ''} onAnswer={rest.onAnswer} /></section>)}</>);

/* ---------- Afterwards ---------- */
const nameFor = (s: Speaker) => (s.as ? upper(s.as) : s.sex === 'f' ? 'Woman' : 'Man');
/** What was said, with the words that show the answers. They are bold and coloured, and the number of the question stands beside them. */
function Transcript({ of: { speakers, turns }, proofs }: { of: Recording; proofs: { n: number; proof: string }[] }) {
  const marked = (text: string): ComponentChildren => {
    const at = proofs.flatMap(p => { const from = text.indexOf(p.proof); return from < 0 ? [] : [{ from, to: from + p.proof.length, n: [p.n] }]; }).sort((a, b) => a.from - b.from), parts: typeof at = [];
    for (const x of at) { const was = parts.at(-1); if (was && x.from < was.to) { was.to = Math.max(was.to, x.to); was.n.push(...x.n); } else parts.push(x); }
    let done = 0; return <>{parts.map(x => { const before = text.slice(done, x.from); done = x.to; return <>{before}<mark>{text.slice(x.from, x.to)} <small>({x.n.join(', ')})</small></mark></>; })}{text.slice(done)}</>;
  };
  return <div class="transcript">{turns.map((t, i) => <p key={i}>{speakers.length > 1 && <b>{nameFor(speakers[t.by]!)}: </b>}{marked(t.text)}</p>)}</div>;
}
/** One recording, marked: each question, what was said, and the sound as often as somebody likes. `replay`: what the player does with it. */
function Marked({ of: x, answers, replay, onReplay }: { of: Listen; answers: Answers; replay: Sound; onReplay: () => void }) {
  const { questions: q, recording } = x, playing = replay === 'playing' || replay === 'loading';
  const typed = q.type === 'gaps' ? q.groups.flatMap(g => g.items).map(i => ({ i, mine: (answers[i.id] ?? '').trim(), is: typedAs(answers[i.id] ?? '', i.accept) })) : [];
  return <>
    <section class="card"><h2>{q.type === 'gaps' ? 'Your notes' : 'Your answers'}</h2><ol class="results">{q.type === 'choose' ? q.items.map(i => <Chosen key={i.id} of={i} ask={i.ask ?? NEXT} now={answers[i.id] ?? ''} />)
      : typed.map(({ i, mine, is }) => <Result key={i.id} n={`${i.n}.`} ask={i.sentence.replace(/___\.?/, '…')} mine={mine && `“${mine}”`} right={is === 'right'} verdict={is === 'almost' ? 'Almost: check the spelling' : 'Not right'} answer={i.answer} why={i.why} proof={i.proof} more={i.accept.length > 1 && <p>Also right: {i.accept.slice(1).map(a => `“${a}”`).join(', ')}.</p>} />)}</ol>
      {typed.some(t => t.is === 'almost') && <p>{STRICT}</p>}</section>
    <section class="card"><h2>Listen again</h2><p>Listen again and read along. You can do this as often as you like.</p><p class="row"><button type="button" class="btn" onClick={onReplay}><Icon name={playing ? 'close' : 'play'} size={20} /> {playing ? 'Stop' : 'Listen again'}</button></p>{replay === 'missing' && <p role="alert">This sound is not here. Check your connection, and try again.</p>}
      <details><summary>Read what was said</summary><Transcript of={recording} proofs={heardItems(x).flatMap(i => (i.proof ? [{ n: i.n, proof: i.proof }] : []))} /></details></section></>;
}
const Honest = ({ exam }: { exam: Exam }) => <><p>{offered(exam.id).provider} does not say how many right answers give a score of 60. So this app cannot tell you your score or your level.</p><p class="soft">All questions are written for this app. No teacher has checked them. The voices are made by a computer; in the real test you hear people.</p></>;
/** Has any of its questions an answer? */
const isTried = (x: Listen, answers: Answers) => heardItems(x).some(i => (answers[i.id] ?? '').trim());
const inWordsOf = ([right, of]: readonly [number, number], tried: boolean) => (of > 1 ? `${right} of ${of} right` : right ? 'Right' : tried ? 'Not right' : 'No answer');
const uncounted = (m: Hearing, x: Listen, answers: Answers): string | null => (m.silent.includes(x.id) ? 'There was no sound, so this is not counted.' : m.again.includes(x.id) ? 'You started this one again, so it is not counted.' : !isTried(x, answers) ? 'You gave no answer, so this is not counted.' : null);

/* ---------- While it plays ---------- */
/** What happens now, in a few words, and a sign for it. */
function nowOf(m: Hearing): [IconName, string] {
  const c = cueOf(m), place = placeOf(m);
  if (m.held) return ['pause', m.held === 'cut' ? 'Interrupted' : 'Paused'];
  if (c?.is === 'answer') return m.silent.length && m.silent.includes(thingOf(m)!.item.id) ? ['info', 'No sound'] : ['tick', 'Both times are over'];
  if (c?.is === 'wait') return ['clock', c.why === 'read' ? 'Time to read' : c.why === 'between' ? 'Second time in' : 'Next'];
  return c?.is === 'hear' ? ['play', c.time === 1 ? 'First time' : 'Second time'] : ['play', place?.time ? 'Second time' : 'Listen'];
}
/** What a screen reader says. It changes only while nothing is to be heard, so that two voices never speak at once. */
function saysOf(m: Hearing, was: string): string {
  const c = cueOf(m), t = thingOf(m), place = placeOf(m); if (!c || !t || isChecked(m)) return '';
  if (m.held) return m.held === 'cut' ? 'The sound was interrupted. Choose Go on.' : 'Paused.';
  const which = place && place.of > 1 ? `${THING[c.part]} ${place.n}. ` : '';
  return c.is === 'wait' ? (m.free ? `${which}Take your time to read.` : c.why === 'read' ? `${which}Time to read: ${inWords(c.ms / 1000)}.` : `The second time comes in ${inWords(c.ms / 1000)}.`) : c.is === 'answer' ? (m.silent.includes(t.item.id) ? 'There is no sound.' : 'Now check your answers.') : was;
}
/** Runs a course on the player: starts what must be heard, counts the pauses down, and notices when something from outside comes between. */
function useHearing(player: Player, on: { current: { sound: (s: Sound) => void; cut: () => void } | null }, course: Course) {
  const [m, set] = useState(() => listen(course, Date.now())), ref = useRef(m), [now, setNow] = useState(Date.now), last = useRef<Sound>('idle'), begun = useRef(false);
  const act = (f: (m: Hearing, now: number) => Hearing) => { const t = Date.now(), next = f(ref.current, t); if (next !== ref.current) { ref.current = next; set(next); setNow(t); } return next; };
  /** Held already, so the sound has to follow. One that had not begun yet begins later, from its beginning. */
  const quiet = () => { if (ref.current.held && !player.hold()) player.stop(); };
  on.current = { sound: s => { last.current = s; if (s === 'playing') begun.current = true; }, cut: () => act(cut) };
  useLayoutEffect(() => {
    const c = cueOf(m), turn = m.go; begun.current = false;
    if (!c || (c.is !== 'say' && c.is !== 'hear')) return player.stop();
    void player.play(...(c.is === 'say' ? c.ids : [c.id])).then(() => act((x, t) => (last.current === 'missing' ? noSound(x, turn, t) : last.current === 'blocked' && x.go === turn ? cut(x, t) : ended(x, turn, t))));
  }, [m.go]);
  const counting = left(m, now) !== null && !m.held;
  useEffect(() => { if (!counting) return; const timer = setInterval(() => { act(tick); setNow(Date.now()); }, 200); return () => clearInterval(timer); }, [counting, m.go]);
  useEffect(() => { const hidden = () => { if (document.hidden && isRunning(ref.current)) { act(cut); quiet(); } }; document.addEventListener('visibilitychange', hidden); return () => document.removeEventListener('visibilitychange', hidden); }, []);
  return {
    m, act, now,
    pause() { act(halt); quiet(); },
    async goOn() {
      const c = cueOf(ref.current), sound = c?.is === 'say' || c?.is === 'hear'; if (!ref.current.held) return;
      const kept = !sound || await player.goOn(); if (document.hidden) return quiet(); // away again already
      act((x, t) => goOn(x, !kept, t, begun.current));
    },
  };
}

interface Done { m: Hearing; answers: Answers }
/** An exercise as it goes: questions while the recording plays, and after each one what was right. */
function Exercise({ exam, phase, course, player, on, replay, way, onSave, onRisk, onDone, onAgain, onExit }: { exam: Exam; phase: HeardPhase; course: Course; player: Player; on: { current: { sound: (s: Sound) => void; cut: () => void } | null }; replay: Sound; way: Way; onSave: (p: Practice) => void; onRisk: (on: boolean) => void; onDone: (d: Done) => void; onAgain: () => void; onExit: () => void }) {
  const { m, act, now, pause, goOn: on_ } = useHearing(player, on, course), [answers, setAnswers] = useState<Answers>({}), [leaving, setLeaving] = useState(false), says = useRef(''), bar = useRef<HTMLButtonElement>(null), saved = useRef<Practice | null>(null);
  const c = cueOf(m), t = thingOf(m) ?? course.things[0]!, { item } = t, at = course.things.indexOf(t), checked = isChecked(m), many = course.things.length > 1, final = at === course.things.length - 1, name = many ? `${THING[phase]} ${at + 1} of ${course.things.length}` : nameOf(exam, phase), silent = m.silent.includes(item.id), time = left(m, now), asks = leaving || way.asked;
  says.current = saysOf(m, says.current);
  useEffect(() => stayAwake(), []);
  useEffect(() => { onRisk(!checked && !isOver(m)); }, [checked, isOver(m)]);
  useEffect(() => { if (asks) pause(); }, [asks]);
  useEffect(() => { if (isOver(m)) onDone({ m, answers }); }, [m.at]);
  useEffect(() => { player.prepare(course.things.slice(at, at + 2).map(x => x.item.recording.id)); }, [at]); // the next one is there before it is needed
  /** What counts so far is saved at once, each time under the same id. */
  const mark = () => {
    const x = act(check), done = course.things.map(y => y.item).filter(y => counts(x, y.id) && isTried(y, answers)), p = done.includes(item) ? practiceHeard(phase, done, answers, elapsed(x.used, Date.now()), saved.current) : null;
    if (p) { saved.current = p; store.update(s => addPractice(s, exam.id, p)); onSave(p); }
  };
  const then = (f: (m: Hearing, now: number) => Hearing) => { bar.current?.focus({ preventScroll: true }); act(f); }, stay = () => { setLeaving(false); way.stay(); };
  if (!c) return null;
  const between = c.is === 'wait' && c.why === 'between', reading = c.is === 'wait' && c.why === 'read', [icon, what] = nowOf(m);
  const next = () => { player.stop(); act(onward); }, single = final && !many;
  if (checked) return (
    <Session title={nameOf(exam, phase)} {...(single && { back: 'Practise' })} onLeave={onExit} scrollKey={`marked ${at}`} actions={single ? <><button type="button" class="btn main" onClick={onAgain}>Practise again</button><BackButton to="Practise" onClick={onExit} /></> : <button type="button" class="btn main" onClick={next}>{final ? 'See how it went' : `Next ${THING[phase].toLowerCase()}`}</button>}>
      <Title key={`marked ${at}`} sub={<>{many ? `${name}: ${item.title}. ` : `${item.title}. `}{uncounted(m, item, answers)}</>} {...(single && { art: <Spot part={phase} /> })}>{inWordsOf(heardScore(item, answers), isTried(item, answers))}</Title>
      <Marked of={item} answers={answers} replay={replay} onReplay={() => { if (replay === 'playing' || replay === 'loading') player.stop(); else void player.play(item.recording.id); }} />
      {single && <section class="card"><Honest exam={exam} /></section>}
    </Session>
  );
  return (
    <Session title={nameOf(exam, phase)} onLeave={() => setLeaving(true)} scrollKey={`ask ${at}`}
      actions={m.held ? <button type="button" class="btn main" onClick={() => void on_()}>Go on</button>
        : silent && c.is === 'answer' ? <><button type="button" class="btn main" onClick={() => then(tryAgain)}>Try again</button><button type="button" class="btn quiet" onClick={() => { act(check); next(); }}>Go on without it</button></>
        : reading ? <><button type="button" class="btn main" onClick={() => then(soon)}>{m.free ? 'I am ready: play it' : 'Play it now'}</button>{!m.free && <button type="button" class="btn quiet" onClick={() => act(moreTime)}>More time to read</button>}</>
        : <>{between && <button type="button" class="btn" onClick={() => then(soon)}>Play the second time now</button>}
          {canCheck(m) ? <button type="button" class={c.is === 'answer' ? 'btn main' : 'btn'} onClick={mark}>{c.is === 'answer' ? 'Check' : 'Check now'}</button> : <button type="button" class="btn" onClick={pause}>Pause</button>}
          {!!m.plays[item.recording.id] && !between && <button type="button" class="btn quiet" onClick={() => then(startAgain)}>Start this one again</button>}</>}>
      <div class="soundbar"><Icon name={icon} size={22} /><p><b>{m.free ? 'Time to read' : what}</b>{time !== null && !m.held && c.is === 'wait' && c.why !== 'pause' && <span class="count"> {minutes(time)}</span>}</p>
        <button ref={bar} type="button" class="iconbtn" aria-label={m.held ? 'Go on' : 'Pause'} aria-disabled={!m.held && !isRunning(m)} onClick={() => { if (m.held) void on_(); else pause(); }}><Icon name={m.held ? 'play' : 'pause'} /></button></div>
      <Title key={`ask ${at}`} sub={<>{item.context && `${item.context.text} `}{TASK[phase]}</>}>{name}</Title>
      {silent && c.is === 'answer' && <section class="card" role="alert"><p>This recording is not here. Check your connection and try again, or go on without it. It is then not counted.</p></section>}
      {m.held === 'cut' && <p class="msg"><Icon name="info" size={20} /> <span>The sound was interrupted. It goes on from where it stopped.</span></p>}
      <Questions of={item} answers={answers} onAnswer={(id, v) => setAnswers(a => ({ ...a, [id]: v }))} />
      <p class="soft">{m.again.includes(item.id) ? 'You started this one again. You hear it more than twice, so it is not counted.' : 'You can change your answers until you check them. If you start one again, it is not counted.'}</p>
      <p class="sr" role="status">{says.current}</p>
      {asks && <Dialog title="Leave this practice?" onClose={stay}><p>{saved.current ? 'What you have checked is counted. The recording that you are in is not.' : 'This practice is not counted, and your answers are gone.'}</p>
        <p class="row"><button type="button" class="btn main" onClick={stay}>Stay</button><button type="button" class="btn" onClick={way.leave}>Leave</button></p></Dialog>}
    </Session>
  );
}

const STEPS: Record<HeardPhase, string[]> = {
  finish: ['You see three lines. Read them first.', 'You hear a short conversation without its end, two times. Choose the line that comes next.', 'After each conversation, the app shows what is right, and why.'],
  dialogues: ['You read what the conversation is about, and two questions.', 'You hear the conversation two times. Choose the best answers.', 'After each conversation, the app shows what is right, and why.'],
  notes: ['You have half a minute to read the notes. They are in the order of the talk.', 'You hear one person talking, two times. Write one to three words in each gap, or a number.', 'Then the app shows what is right, and why. A wrong letter makes an answer wrong.'],
  debate: ['You have one minute to read six questions.', 'You hear a woman and a man who do not fully agree, two times. Choose the best answers.', 'Then the app shows what is right, and why.'],
};
const itemsIn = (exam: Exam, phase: HeardPhase, set: string): Listen[] => { const s = exam.heard!.sets.find(x => x.id === set)!, ids = [s[phase]].flat(); return ids.flatMap(id => exam[phase]!.items.find(x => x.id === id) ?? []); };
/** One part on its own, in the amount of the exam. */
export function ListenPractice({ exam, phase }: { exam: Exam; phase: HeardPhase }) {
  const s = useStore(), { sets } = exam.heard!, often = (set: string) => itemsIn(exam, phase, set).reduce((n, x) => n + uses(store.state, exam, x.id), 0);
  /** What was heard least. Between equals the first set, so that the last one stays new for longest. */
  const draw = () => sets.toSorted((a, b) => often(a.id) - often(b.id))[0]!.id, [pick, setPick] = useState('any'), [any, setAny] = useState(draw), set = pick === 'any' ? any : pick, items = itemsIn(exam, phase, set);
  const [stage, setStage] = useState<{ course: Course; n: number } | Done | 'setup'>('setup'), [risk, setRisk] = useState(false), [sound, setSound] = useState<Sound>('idle'), [look, setLook] = useState<number | null>(null), [kept, setKept] = useState<Practice | null>(null), way = useGuard(risk, 'practise');
  const on = useRef<{ sound: (s: Sound) => void; cut: () => void } | null>(null), ref = useRef<Player | null>(null), player = ref.current ??= new Player(soundsOf(exam), x => { setSound(x); on.current?.sound(x); }, () => { on.current?.cut(); setSound(x => (x === 'playing' ? 'idle' : x)); }, PATIENCE);
  useUnload(risk);
  const course = () => exerciseOf(exam, phase, items), name = nameOf(exam, phase), exit = () => go('practise'), many = items.length > 1;
  useEffect(() => { if (stage === 'setup') player.prepare(soundsIn(course()).slice(0, 2)); }, [set, stage]); // so that the first sound comes at once
  useEffect(() => () => { player.close(); ref.current = null; }, []);
  const again = () => { player.stop(); setAny(draw()); setPick('any'); setLook(null); setKept(null); setStage('setup'); scrollTo(0, 0); };
  if (typeof stage === 'object' && 'course' in stage) return <Exercise key={stage.n} exam={exam} phase={phase} course={stage.course} player={player} on={on} replay={sound} way={way} onRisk={setRisk} onSave={setKept} onAgain={again} onExit={way.exit} onDone={d => { on.current = null; player.stop(); setStage(d); }} />;
  if (typeof stage === 'object') {
    const { m, answers } = stage, things = m.course.things.map(t => t.item), open = look === null ? null : things[look]!, toggle = () => { if (sound === 'playing' || sound === 'loading') player.stop(); else if (open) void player.play(open.recording.id); }, YOURS = 'Your answers';
    if (open) return <Session title={YOURS} back={YOURS} onLeave={() => { player.stop(); setLook(null); }} scrollKey={`look ${look}`} actions={<BackButton to="your answers" main onClick={() => { player.stop(); setLook(null); }} />}>
      <Title key={look} sub={<>{many && `${THING[phase]} ${look! + 1}: ${open.title}. `}{uncounted(m, open, answers)}</>}>{inWordsOf(heardScore(open, answers), isTried(open, answers))}</Title><Marked of={open} answers={answers} replay={sound} onReplay={toggle} /></Session>;
    return <Session title={name} back="Practise" onLeave={exit} scrollKey="all" actions={<><button type="button" class="btn main" onClick={again}>Practise again</button><BackButton to="Practise" onClick={exit} /></>}>
      <Title sub={<>{kept?.score ? `It took ${inWords(kept.secs)}. ` : 'Nothing was counted. '}{kept?.score && kept.about.length < things.length && `${plural(things.length - kept.about.length, THING[phase].toLowerCase())} not counted.`}</>} art={<Spot part={phase} />}>{kept?.score ? inWordsOf([kept.score[0], kept.score[1]], true) : 'How it went'}</Title>
      <section class="card"><Honest exam={exam} /></section>
      <section class="card"><h2>One by one</h2><ul class="topics">{things.map((x, i) => <li key={x.id}><button type="button" onClick={() => { player.stop(); setLook(i); }}><span><b>{many ? `${i + 1}. ` : ''}{x.title}</b><span>{inWordsOf(heardScore(x, answers), isTried(x, answers))}</span><small>{uncounted(m, x, answers) ?? ''}</small></span><Icon name="next" /></button></li>)}</ul></section>
      <p class="soft">Your answers are only on this page. When you leave it, they are gone.</p></Session>;
  }
  const label = (id: string, i: number) => { const own = itemsIn(exam, phase, id), n = own.filter(x => uses(s, exam, x.id)).length; return { value: id, name: many ? `Set ${i + 1}` : own[0]!.title, more: [!many && `${upper(own[0]!.subject)}.`, n > 0 && (n < own.length ? `Heard before: ${n} of ${own.length}.` : 'Heard before.')].filter(Boolean).join(' ') }; };
  return (
    <Frame page="practise">
      <Title sub={<>{shortOf(exam, phase)} {upper(timeOf(exam, phase))} minutes.</>} art={<Spot part={phase} />}>{name}</Title>
      <section class="card"><h2>How it works</h2><ol class="how">{STEPS[phase].map(x => <li key={x}>{x}</li>)}</ol><p>You can stop the sound at any time, and take more time to read. In the real test you cannot.</p></section>
      {sets.length > 1 && <section class="card"><h2>What to hear</h2><Choice label="Practise with" value={pick} folded="Choose what to hear" onChange={setPick} options={[{ value: 'any', name: 'Choose for me', more: 'What you have heard least' }, ...sets.map((x, i) => label(x.id, i))]} /></section>}
      <section class="card start"><h2>Ready?</h2><p>This part needs sound. Use headphones if there is noise around you, and set the volume with the buttons on your phone.</p><p class="row"><button type="button" class="btn main" onClick={() => setStage({ course: course(), n: Date.now() })}>Start</button></p>
        <p class="soft">The microphone is never used. Your answers are only on this page. The app saves how many were right, which recordings you heard, and how long it took.</p></section>
    </Frame>
  );
}
