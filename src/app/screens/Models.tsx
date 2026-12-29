import type { ComponentChildren } from 'preact';
import type { Area, Exam, Model, Task } from '../lib/types.ts';

/** In words, the functions that the guides list: see SYLLABUS. */
export const DOES: Record<string, string> = {
  advice: 'giving advice', suggest: 'making suggestions', past: 'describing past habits', possible: 'saying what is possible or uncertain', elicit: 'asking for information and opinions', agree: 'agreeing and disagreeing',
  keep: 'keeping the talk going', expand: 'explaining your ideas', pros: 'talking about advantages and disadvantages', speculate: 'imagining what could happen', common: 'finding what you have in common',
  future: 'talking about the future', prefer: 'saying what you prefer', recent: 'saying what you have done', reason: 'giving reasons', duration: 'saying how long things last', quantity: 'saying how much and how many',
};
/** The examples that a review shows after the checklist, one kind for each part. */
const Answer = ({ m, children }: { m: Model; children?: ComponentChildren }) => <div class="model">{children}{m.text.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}{m.notes.length > 0 && <><h4>What makes it work</h4><ul class="bullets">{m.notes.map(n => <li key={n}>{n}</li>)}</ul></>}</div>;
export const TopicModel = ({ exam: { topic } }: { exam: Exam }) => topic && <Answer m={topic.model}><h3>{topic.model.title}</h3></Answer>;
export const TaskModel = ({ task }: { task: Task }) => (<div class="model"><h3>{task.title}</h3><p class="soft">Good for {task.functions.flatMap(f => DOES[f] ?? []).join(', ')}.</p>
    <h4>Good questions to ask</h4><ul class="bullets">{task.questions.map(q => <li key={q}>{q}</li>)}</ul>
    <h4>A model conversation</h4>{task.model[0]?.who === 'you' && <p class="sayline"><b>Examiner:</b> {task.prompt.text}</p>}{task.model.map((t, i) => <p key={i} class={`sayline ${t.who}`}><b>{t.who === 'you' ? 'You' : 'Examiner'}:</b> {t.text}</p>)}</div>);
/** The questions that were asked, each with an answer, and the words of their subject. */
export function TalkModel({ areas, asked }: { areas: readonly Area[]; asked: readonly string[] }) {
  const of = areas.map(a => ({ a, qs: a.questions.filter(q => asked.includes(q.id)) })).filter(x => x.qs.length);
  return <>{of.map(({ a, qs }) => <div key={`${a.id} ${a.title}`}><h3>{a.title}</h3>{qs.map(q => <Answer key={q.id} m={q.model}><p class="sayline"><b>Examiner:</b> {q.ask.text}</p></Answer>)}{a.words && <Words a={a} />}</div>)}</>;
}
export const Words = ({ a }: { a: Area }) => <details><summary>Useful words for {a.title}</summary><dl class="phrases">{(a.words ?? []).map(w => <div key={w.word}><dt>{w.word}</dt><dd>{w.meaning}</dd></div>)}</dl></details>;
