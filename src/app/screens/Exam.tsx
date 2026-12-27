import { offered } from '../lib/exams.ts';
import { PHASE, inLetters as count } from '../lib/phases.ts';
import type { Exam } from '../lib/types.ts';
import { Out, Title } from '../ui/bits.tsx';
import { ABOUT, Settlement } from './abouts.tsx';
import { Change, Label, ListLink, Says, unlisted } from './Choose.tsx';
import { NoExam } from './NoExam.tsx';

const List = ({ of }: { of: readonly string[] }) => <>{of.length > 0 && <ul class="bullets">{of.map(x => <li key={x}>{x}</li>)}</ul>}</>;
export function ExamPage({ exam }: { exam: Exam | null }) {
  const about = exam && ABOUT[exam.id];
  if (!exam || !about) return <><Title>About the exam</Title><NoExam /></>;
  const of = offered(exam.id), { provider, name, level } = of, { minutes, parts } = exam.mock, { areas } = exam.conversation;
  return (
    <>
      <Title sub={<>{provider} {name}, level {level}. <Change /></>}>About the exam</Title>
      <section class="card"><h2>For visas, settlement and citizenship</h2><p><Label of={of} /></p>{unlisted(of) && <p>{unlisted(of)}</p>}<Says of={of} /><p><ListLink /></p></section>
      <section class="card"><h2>The format</h2><p>{about.how} It takes {minutes} minutes in total and has {count(parts.length)} parts.</p>
        <ol class="minutes" style={{ gridTemplateColumns: parts.map(p => `minmax(min-content, ${p.minutes}fr)`).join(' ') }} aria-label={`The ${count(parts.length)} parts`}>{parts.map(p => <li key={p.phase} class={`part-${p.phase}`}><i /><b>{PHASE[p.phase].name}</b><span>up to {p.minutes} min</span></li>)}</ol>
        {parts.map((p, i) => { const own = about.parts[p.phase]; return <><h3>{i + 1}. {PHASE[p.phase].name}, up to {p.minutes} minutes</h3><p>{own?.text}</p><List of={own?.points ?? []} /></>; })}</section>
      <section class="card"><h2>The {count(areas.length)} subject areas</h2><List of={areas.map(a => a.title)} /></section>
      <section class="card"><h2>What to show</h2>
        <h3>Things to do in English</h3><List of={about.functions} />
        <h3>Grammar</h3><List of={about.grammar} /></section>
      <section class="card"><h2>Marking</h2><p>{about.marks}</p>
        <p>Examiners look at how well you communicate, whether you can do the things above, your grammar, your vocabulary, your pronunciation, and how smoothly you speak.</p>
        <p>This app does not mark you. It cannot understand your answers.</p></section>
      <section class="card"><h2>Source</h2><p>This page is our own short summary. The full rules are in {provider}’s guide, pages {about.pages}. If something differs, the guide is right.</p><p><Out href={exam.source}>{provider}’s exam guide</Out></p></section>
      <Settlement of={exam.id} />
    </>
  );
}
