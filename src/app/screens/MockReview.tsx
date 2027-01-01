import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { inWords } from '../lib/clock.ts';
import { offered } from '../lib/exams.ts';
import { NO_QUESTION, YOURS as ASKED, ledNotes } from '../lib/lead.ts';
import { didIn, nextFor, spokenIn, tappedIn, type Mock } from '../lib/mock.ts';
import { hereOf, nameOf } from '../lib/phases.ts';
import { keyOf, mark } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { asksIn, helpOf, isLed, isTapped, type Exam, type Phase } from '../lib/types.ts';
import type { Leg } from '../lib/whole.ts';
import { Icon, Out, Title, plural } from '../ui/bits.tsx';
import { GoOn, Onward } from '../ui/Onward.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { ABOUT } from './abouts.tsx';
import { Marked } from './Board.tsx';
import { Answers, ScriptModel } from './Kinds.tsx';
import { LeaveQuestion, WHY, type Way } from './MockTalk.tsx';
import { TalkModel, TaskModel, TopicModel } from './Models.tsx';
import { Checks, Phrases, Turns } from './Review.tsx';

const YOURS = 'Your exam';
interface Look { ticks: string[]; done: 'saved' | 'skipped' | null }

/** After the exam: one page about all of it, and one for each part. No grade, no score. `saved` holds the practices that were counted, by part. */
export function MockReview({ exam, mock: m, saved, words, recorded, way, leg }: { leg?: Leg; exam: Exam; mock: Mock; saved: Record<number, string>; words: boolean; recorded: boolean; way: Way }) {
  const [at, setAt] = useState(0), [looks, setLooks] = useState<Record<number, Look>>({}), { parts } = m.plan, who = asksIn(exam);
  /** What the app has marked needs no list to tick, so it is looked at once it is open. */
  const show = (i: number) => { setAt(i); if (i && isTapped(parts[i - 1]!.phase)) setLooks(x => ({ ...x, [i]: { ticks: [], done: 'saved' } })); };
  const look = (i: number): Look => looks[i] ?? { ticks: [], done: null }, reached = (i: number) => m.runs[i]!.finished || m.runs[i]!.turns.length > 0, spoke = (i: number) => didIn(m.runs[i]!), one = !!exam.mock.one; // `one`: a single conversation, whose parts are only ours
  const time = (i: number) => { const r = m.runs[i]!, secs = spokenIn(r), taps = tappedIn(r); if (taps.length) return `${taps.filter(t => t.right).length} of ${taps.length} right.`; if (one) return secs ? `You spoke for ${inWords(secs)}.` : 'You did not speak.'; return `${secs ? `You spoke for ${inWords(secs)}` : 'You did not speak'}. The part took ${inWords(r.used / 1000)}${secs && r.used ? `, so you had ${Math.min(100, Math.round(secs * 1e5 / r.used))}% of the time` : ''}.`; };
  /** What the rules of this exam ask for in a part, beside what was done. */
  const rules = (i: number): string[] => (!isLed(exam) || !m.runs[i]!.finished ? [] : parts[i - 1]!.phase === 'topic' ? (m.lead ? ledNotes(exam.topic!, m.lead) : []) : m.runs[i]!.turns.some(t => t.who === 'examiner' && t.about === ASKED) ? [] : [NO_QUESTION]);
  const counted = (i: number) => (!m.runs[i]!.finished ? 'You ended here, so this part is not counted.' : saved[i] ? '' : 'This was too short to count.');
  const waiting = parts.findIndex((_, i) => reached(i + 1) && spoke(i + 1) && !look(i + 1).done) + 1, first = (i: number) => nameOf(exam, parts[i - 1]!.phase);

  const question = way.asked && <LeaveQuestion title="Leave your exam?" way={way}>Your recordings are only on this page. If you leave it, they are deleted.</LeaveQuestion>;
  if (at) {
    const { phase, script } = parts[at - 1]!, said = m.runs[at]!.turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : [])), set = (l: Look) => setLooks(x => ({ ...x, [at]: l }));
    const model: Partial<Record<Phase, () => ComponentChildren>> = { topic: () => <TopicModel exam={exam} />, interactive: () => m.plan.task && <TaskModel task={m.plan.task} />, conversation: () => <TalkModel areas={m.course.areas} asked={m.course.asked} /> };
    return <><PartReview key={at} exam={exam} phase={phase} sub={`${time(at)} ${counted(at)}`} turns={<><Turns turns={m.runs[at]!.turns} who={who} />{rules(at).length > 0 && <><h3>What this part of the exam needs</h3><ul class="bullets">{rules(at).map(n => <li key={n}>{n}</li>)}</ul></>}{script && <Answers s={script} exam={exam} turns={m.runs[at]!.turns} />}</>} recorded={m.runs[at]!.turns.some(t => t.who === 'you' && t.take)} model={script ? <ScriptModel s={script} said={said} who={who} /> : model[phase]?.()} look={look(at)}
      next={nextFor(exam.mock.parts[at - 1]!, helpOf(exam, phase).checklist, look(at).ticks).map(n => n.name)}
      onTicks={ticks => { set({ ticks, done: null }); keep(exam, saved[at], phase, ticks, []); }}
      onDone={save => { set({ ...look(at), done: save ? 'saved' : 'skipped' }); if (save) keep(exam, saved[at], phase, look(at).ticks, helpOf(exam, phase).checklist.filter(c => !look(at).ticks.includes(c))); }}
      onBack={() => setAt(0)} marked={isTapped(phase) && script ? <Marked s={script} turns={m.runs[at]!.turns} /> : null} onNext={waiting && waiting !== at ? { name: first(waiting), go: () => show(waiting) } : null} />{question}</>;
  }
  const again = m.runs.reduce((n, r) => n + r.again, 0), lost = m.runs.some(r => r.lost), where = (i: number) => (i ? nameOf(exam, parts[i - 1]!.phase) : 'the greeting');
  const notes = [
    ...m.stops.map(s => (s.why === 'help' ? `The exam was paused during ${where(s.at)}.` : `The exam was interrupted during ${where(s.at)}, because ${WHY[s.why]}.`)),
    ...(words ? [`You chose to see the ${who}’s words. In the real exam you only listen.`] : []), ...(lost ? [`A sound was missing, so you read some of the ${who}’s words.`] : []),
    ...(again ? [`You asked to hear the examiner again ${again === 1 ? 'once' : `${again} times`}.`] : []), ...(recorded ? [] : ['Some or all of it was not recorded.']),
  ];
  const next = [...new Map(parts.flatMap((p, i) => (look(i + 1).done === 'saved' ? nextFor(exam.mock.parts[i]!, helpOf(exam, p.phase).checklist, look(i + 1).ticks) : [])).map(n => [n.name, n])).values()], any = parts.some((p, i) => !isTapped(p.phase) && look(i + 1).done === 'saved');
  return (
    <Session title={YOURS} {...!leg && { back: 'Practise' }} onLeave={way.exit} scrollKey="all" actions={<>{waiting > 0 && <button type="button" class="btn main" onClick={() => show(waiting)}><span class="short">Look at {first(waiting)}</span></button>}{leg ? <GoOn leg={leg} main={!waiting} /> : <BackButton to="Practise" main={!waiting} onClick={way.exit} />}</>}>
      <Title sub={m.early ? 'You ended the exam early. Here is what you did.' : `${hereOf(exam) ? `You did all of the ${hereOf(exam)}` : 'You did the whole exam'}. Take your time to look back.`} art={<Spot part="mock" />}>{YOURS}</Title>
      {leg && <Onward leg={leg} />}
      <section class="card"><h2>{one ? 'What you did' : 'Part by part'}</h2><p>Listen to yourself and tick what you did. {recorded && 'Your recordings are only on this page. They are deleted when you leave it.'}</p>
        <ul class="topics">{parts.map((p, i) => <li key={p.phase}><button type="button" disabled={!reached(i + 1)} onClick={() => show(i + 1)}><span><b>{p.number && `${p.number}. `}{nameOf(exam, p.phase)}</b><span>{reached(i + 1) ? time(i + 1) : 'You did not get to this part.'}</span>
          <small>{reached(i + 1) && <>{counted(i + 1)} {look(i + 1).done && <><Icon name="tick" size={18} /> Looked at</>}</>}</small></span>{reached(i + 1) && <Icon name="next" />}</button></li>)}</ul>
        {spoke(0) && <details><summary>The greeting</summary><Turns turns={m.runs[0]!.turns} who={who} /></details>}</section>
      {notes.length > 0 && <section class="card"><h2>About this exam</h2><ul class="bullets">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul></section>}
      <section class="card"><h2>What to practise next</h2>{next.length ? <><p>These exercises fit what you did not tick.</p><ul class="bullets">{next.map(n => <li key={n.name}><a class="onward" href={`#/${n.go}`}>{n.name}</a></li>)}</ul><p class="soft">They open another page, and your recordings are then deleted.</p></>
        : <p>{any ? 'You ticked everything so far. Try another mock exam in a few days.' : 'When you have ticked the list of a part, exercises that fit show here.'}</p>}</section>
      <section class="card"><h2>How the real exam is marked</h2><p>{ABOUT[exam.id]?.marks}</p>
        <p>This app cannot mark you. It does not understand what you say, so it gives no grade and cannot tell you if you would pass.</p><p><Out href={exam.source}>{offered(exam.id).provider}’s exam guide</Out></p></section>
      {question}
    </Session>
  );
}
/** Ticks are saved as they are made. What was left out is saved only when the whole list is done. */
const keep = (exam: Exam, id: string | undefined, phase: Phase, ticked: string[], missed: string[]) => { if (id) store.update(s => mark(s, exam.id, id, ticked.map(c => keyOf(phase, c)), missed.map(c => keyOf(phase, c)))); };

function PartReview({ exam, phase, sub, turns, recorded, model, marked, look, next, onTicks, onDone, onBack, onNext }: {
  exam: Exam; phase: Phase; sub: string; turns: ComponentChildren; recorded: boolean; model: ComponentChildren; marked: ComponentChildren; look: Look; next: string[]; onTicks: (ticks: string[]) => void; onDone: (save: boolean) => void; onBack: () => void; onNext: { name: string; go: () => void } | null;
}) {
  const { checklist, phrases } = helpOf(exam, phase), open = !!look.done, before = useRef(open), compare = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (open && !before.current) { compare.current?.scrollIntoView({ block: 'start' }); compare.current?.focus({ preventScroll: true }); } before.current = open; }, [open]);
  return (
    <Session title={nameOf(exam, phase)} back={YOURS} onLeave={onBack} scrollKey={phase} actions={open ? <>{onNext && <button type="button" class="btn main" onClick={onNext.go}><span class="short">Look at {onNext.name}</span></button>}<BackButton to="your exam" main={!onNext} onClick={onBack} /></>
      : <><button type="button" class="btn main" onClick={() => onDone(true)}>Save and see a model answer</button><button type="button" class="btn quiet" onClick={() => onDone(false)}>Skip the checklist</button></>}>
      <Title sub={sub} art={<Spot part={phase} />}>{nameOf(exam, phase)}</Title>
      {marked ? <>{marked}<Phrases of={phrases} /></> : <><section class="card"><h2>1. {recorded ? 'Listen to yourself' : 'What was said'}</h2>{turns}</section>
      <section class="card"><h2>2. Check yourself</h2><p>Tick what you did. Be honest: only you see this.</p><Checks list={checklist} ticks={look.ticks} disabled={open} onChange={onTicks} /></section>
      {open && <><section class="card"><h2 ref={compare} tabIndex={-1}>3. Compare</h2><p>There are many other good answers.</p>{model}</section>
        <Phrases of={phrases} />
        {look.done === 'saved' && next.length > 0 && <section class="card"><h2>What to practise next</h2><p>{plural(next.length, 'exercise')} for what you did not tick:</p><ul class="bullets">{next.map(n => <li key={n}>{n}</li>)}</ul><p class="soft">The links are on the page “{YOURS}”, so that you can look at the other parts first.</p></section>}</>}</>}
    </Session>
  );
}
