import { useState } from 'preact/hooks';
import { GeneralProgress, known } from '../general/pages.tsx';
import { inWords } from '../lib/clock.ts';
import { aboutNames } from '../lib/exams.ts';
import { doneIn, oftenMissed, spoken, uses } from '../lib/next.ts';
import { PHASE } from '../lib/phases.ts';
import type { Practice } from '../lib/state.ts';
import { useStore } from '../lib/store.ts';
import { PHASES, phasesOf, type Exam, type ExamId, type Phase } from '../lib/types.ts';
import { Title, date, plural } from '../ui/bits.tsx';
import { NoExam } from './NoExam.tsx';

/** How the speaking is shared between the parts. The table below says the same in words. */
function Shares({ ps, phases }: { ps: Practice[]; phases: readonly Phase[] }) {
  const all = spoken(ps) || 1; let x = 0;
  return <svg class="shares" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">{phases.map(p => { const w = spoken(ps.filter(q => q.phase === p)) / all * 100, at = x; x += w; return w > 0 && <rect key={p} class={`part-${p} s-part`} x={at} width={w} height="10" />; })}</svg>;
}
const FEW = 10;
export function Progress({ id, exam }: { id: ExamId | null; exam: Exam | null }) {
  const s = useStore(), ps = id ? doneIn(s, id, exam) : [], phases = exam ? phasesOf(exam) : PHASES, [all, setAll] = useState(false), missed = exam ? oftenMissed(s, exam) : [];
  if (!id) return <><Title>Progress</Title><NoExam /><GeneralProgress /></>;
  if (!ps.length && s.general.some(m => known.has(m.id))) return <><Title sub="What you practised, and what still comes back. This is not a mark.">Progress</Title><GeneralProgress /><section class="card"><h2>Parts of the exam</h2><p>Not practised yet.</p><p class="row"><a class="btn main" href="#/practise">Practise</a></p></section></>;
  if (!ps.length) return <><Title>Progress</Title><section class="card"><p>Nothing here yet. After a practice, you will see what you did and how long you spoke.</p><p class="row"><a class="btn main" href="#/practise">Practise</a></p></section></>;
  return (
    <>
      <Title sub="What you practised, and for how long. This is not a mark, and it does not say if you will pass.">Progress</Title>
      <section class="card"><h2>So far</h2><p class="big">{inWords(spoken(ps))}</p><p>of speaking in {plural(ps.length, 'practice', 'practices')}</p><Shares ps={ps} phases={phases} />
        <table><thead><tr><th scope="col">Part</th><th scope="col">Practices</th><th scope="col">Speaking</th></tr></thead><tbody>{phases.map(p => { const own = ps.filter(x => x.phase === p); return <tr key={p}><th scope="row" class={`part-${p}`}><i />{PHASE[p].name}</th><td>{own.length}</td><td>{own.length ? inWords(spoken(own)) : '–'}</td></tr>; })}</tbody></table></section>
      <GeneralProgress />
      <section class="card"><h2>Often left out</h2>{missed.length ? <><p>You often left these unticked. Try them next time.</p><ul class="missed">{missed.map(m => <li key={m.phase + m.item}><span>{m.item}</span><small>{PHASE[m.phase].name}: left out {m.missed} of {m.of} times</small></li>)}</ul></> : <p>When you leave the same point unticked more than once, it shows here.</p>}</section>
      {exam?.conversation && <section class="card"><h2>Subject areas</h2><ul class="areas">{exam.conversation.areas.map(a => <li key={a.id}><span>{a.title}</span><small>{uses(s, exam, a.id) ? plural(uses(s, exam, a.id), 'practice', 'practices') : 'Not practised yet'}</small></li>)}</ul></section>}
      <section class="card"><h2>Your practices</h2><ul class="log">{ps.toReversed().slice(0, all ? undefined : FEW).map(p => { const about = aboutNames(exam, p.about); return <li key={p.id} class={`part-${p.phase}`}><b><i />{PHASE[p.phase].name}</b><span>{inWords(p.secs)}</span><small>{date(p.at)}{about.length > 0 && `. ${about.join(', ')}`}</small></li>; })}</ul>
        {ps.length > FEW && <p><button type="button" class="btn" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${ps.length}`}</button></p>}</section>
    </>
  );
}
