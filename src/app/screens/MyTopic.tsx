import { useRef } from 'preact/hooks';
import { POINTS_MAX, POINT_MAX, TITLE_MAX, changeTopic, hasTopic, prepOf } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { areaOf, looksLikeScript } from '../lib/topic.ts';
import { inLetters } from '../lib/phases.ts';
import { minutesOf, pointsOf, type Exam, type ExamId } from '../lib/types.ts';
import { OlderTopics } from '../sync/Sync.tsx';
import { Icon, Title } from '../ui/bits.tsx';
import { NoExam } from './NoExam.tsx';
import { Advice } from './Practice.tsx';

export const MyTopic = ({ id, exam }: { id: ExamId | null; exam: Exam | null }) => (id && exam && !exam.topic ? <Surprise id={id} exam={exam} /> : id ? <Edit key={id} id={id} exam={exam} /> : <><Title>My topic</Title><NoExam /><OlderTopics exam={null} /></>);
/** An exam where nobody brings a topic. One that was written all the same, perhaps in a newer version, is kept but not shown. */
const Surprise = ({ id, exam }: { id: ExamId; exam: Exam }) => <><Title>My topic</Title>
  <section class="card"><p>You do not bring a topic to this exam.{!exam.bank && (exam.computer ? ' You get a role card, and you do not know it before.' : ' The examiner gives you one, and you do not know it before.')}</p>{exam.talk && <><p>{exam.computer ? 'You can practise that: with a new card each time, one minute to read it, and a talk.' : 'You can practise that: with a new subject each time, 30 seconds for notes, and a short talk.'}</p><p class="row"><a class="btn main" href="#/practise/talk">Practise a short talk</a></p></>}</section>
  <OlderTopics exam={id} /></>;
function Edit({ id, exam }: { id: ExamId; exam: Exam | null }) {
  const { topic } = prepOf(useStore(), id), form = pointsOf(exam), rows = Math.max(form, topic.points.length, 1), points = Array.from({ length: rows }, (_, i) => topic.points[i] ?? ''), filled = points.filter(p => p.trim()).length, area = areaOf(topic.title, id), list = useRef<HTMLOListElement>(null);
  /** Empty places at the end are not kept: a form shows them anyway. */
  const save = (title: string, ps: string[]) => { const last = form ? ps.findLastIndex(p => p.trim()) + 1 : ps.length; store.update(s => changeTopic(s, id, title, ps.slice(0, last))); };
  const focus = (i: number) => setTimeout(() => list.current?.querySelectorAll('input')[i]?.focus());
  return (
    <>
      <Title sub="Choose something you know well and like talking about. Write a few words for each point, not sentences.">My topic</Title>
      <section class="card">
        <label class="field"><span>Topic</span><input type="text" value={topic.title} maxLength={TITLE_MAX} autocomplete="off" aria-describedby="area" onInput={e => save(e.currentTarget.value, topic.points)} /></label>
        <p id="area" class="hint" role="status">{area && <><Icon name="info" size={20} /> <span>This may belong to “{area}”, one of the exam’s subject areas. Your topic should be about something else.</span></>}</p>
        <h2 id="points">Points</h2>{form ? <><p>The form for this exam has {inLetters(form)} points. The examiner picks them in any order, so each one must make sense alone.</p>
          <p class="msg" role="status"><Icon name={filled === form ? 'tick' : 'info'} size={20} /> <span>{filled < form ? `You have ${inLetters(filled)} of ${inLetters(form)}. The exam needs ${inLetters(form)}, so think of ${inLetters(form - filled)} more.` : filled > form ? `You have ${inLetters(filled)}, and the form has room for ${inLetters(form)}. Take ${inLetters(filled - form)} out.` : `All ${inLetters(form)} points are here.`}</span></p></> : <p class="soft">Four or five points are enough for {inLetters(exam ? minutesOf(exam, 'topic') : 5)} minutes.</p>}
        <ol class="points" ref={list} aria-labelledby="points">{points.map((p, i) => (
          <li key={i}><div><input type="text" aria-label={`Point ${i + 1}`} aria-describedby={`hint-${i}`} value={p} maxLength={POINT_MAX} autocomplete="off" onInput={e => save(topic.title, points.map((x, j) => (j === i ? e.currentTarget.value : x)))} onKeyDown={e => { if (form && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); focus(i + 1); } else if (e.key === 'Enter' && !e.isComposing && points.length < POINTS_MAX) { e.preventDefault(); save(topic.title, points.toSpliced(i + 1, 0, '')); focus(i + 1); } }} />
            {points.length > Math.max(form, 1) && <button type="button" class="iconbtn" aria-label={`Remove point ${i + 1}`} onClick={() => { save(topic.title, points.toSpliced(i, 1)); focus(Math.max(0, i - 1)); }}><Icon name="close" size={20} /></button>}</div>
            <p id={`hint-${i}`} class="hint" role="status">{looksLikeScript(p) && <><Icon name="info" size={20} /> <span>This looks like a full sentence. A few words are better: reciting a text lowers your mark.</span></>}</p></li>))}</ol>
        {!form && points.length < POINTS_MAX && <p><button type="button" class="btn" onClick={() => { save(topic.title, [...points, '']); focus(points.length); }}><Icon name="plus" size={20} /> Add a point</button></p>}
        <p class="soft">Saved as you type. {form ? 'In the real exam you bring a form with these points, and the examiner sees it.' : 'The examiner sees your notes in the real exam.'}</p>
        {hasTopic(topic) && exam && filled >= Math.min(form, 1) && <p class="row"><a class="btn main" href="#/practise/topic">Practise my topic</a></p>}
      </section>
      {exam && <Advice exam={exam} />}
      {exam?.topic?.steps && <section class="card"><h2>How to prepare</h2><ol class="how">{exam.topic.steps.map(x => <li key={x.title}><b>{x.title}</b> {x.text}</li>)}</ol></section>}
      {exam?.topic?.example && <section class="card"><h2>Notes that work</h2><h3>{exam.topic.example.title}</h3><ul class="bullets">{exam.topic.example.good.map(x => <li key={x}>{x}</li>)}</ul><h3>Notes that do not work</h3><p>“{exam.topic.example.bad}”</p><p>{exam.topic.example.why}</p></section>}
      {exam?.topic?.ask && <section class="card"><h2>Questions for the examiner</h2><p>You can ask something too. These fit almost any topic.</p><ul class="bullets">{exam.topic.ask.map(x => <li key={x}>{x}</li>)}</ul></section>}
      <OlderTopics exam={id} />
      {exam?.topic && <section class="card"><h2>Ideas</h2><p>These show how short your {form ? 'points' : 'notes'} can be. Choose your own topic if you can.</p>{exam.topic.ideas.map(x => <details key={x.title}><summary>{x.title}</summary><ul class="bullets">{x.points.map(p => <li key={p}>{p}</li>)}</ul></details>)}</section>}
    </>
  );
}
