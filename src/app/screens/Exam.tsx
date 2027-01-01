import { Fragment } from 'preact';
import { ItemExam } from '../items/Pages.tsx';
import { levelOf, offered } from '../lib/exams.ts';
import { hereOf, inLetters as count, inList, lengthOf, nameAnd, nameOf, skillOf, timeOf, writes } from '../lib/phases.ts';
import { bySkill, differs, isOnce, numberOf, sittingsOf, type Exam, type Phase } from '../lib/types.ts';
import { Out, Title, upper } from '../ui/bits.tsx';
import { ModuleChoice } from '../ui/ModuleChoice.tsx';
import { ABOUT } from './abouts.tsx';
import { BRIEF, Settlement } from './brief.tsx';
import { CHECKED, Change, Label, ListLink, OtherLevels, RULES_READ, Says, unlisted } from './Choose.tsx';
import { NoExam } from './NoExam.tsx';

export const List = ({ of }: { of: readonly string[] }) => <>{of.length > 0 && <ul class="bullets">{of.map(x => <li key={x}>{x}</li>)}</ul>}</>;
/** How long the parts of one sitting are, beside each other. */
const Lengths = ({ exam, parts }: { exam: Exam; parts: readonly { phase: Phase; minutes: number }[] }) => <ol class={`minutes ${parts.length > 3 ? 'rows' : ''}`} style={parts.length > 3 ? undefined : { gridTemplateColumns: parts.map(p => `minmax(min-content, ${p.minutes}fr)`).join(' ') }} aria-label={`The ${count(parts.length)} parts`}>{parts.map(p => <li key={p.phase} class={`part-${p.phase}`}><i style={parts.length > 3 ? { width: `${100 * p.minutes / Math.max(...parts.map(x => x.minutes))}%` } : undefined} /><b>{nameOf(exam, p.phase)}</b><span>{timeOf(exam, p.phase)} min</span></li>)}</ol>;
export function ExamPage({ exam }: { exam: Exam | null }) {
  if (exam?.bank) return <ItemExam exam={exam} />;
  const about = exam && ABOUT[exam.id], brief = exam && BRIEF[exam.id];
  if (!exam || !about || !brief) return <><Title>About the exam</Title><NoExam /></>;
  const of = offered(exam.id), { provider } = of, { parts } = exam.mock, areas = exam.conversation?.areas.some(a => a.after) ? [] : exam.conversation?.areas ?? []; // the subjects of a discussion are ours, and no list of the exam
  const many = parts.reduce((n, _, i) => n + numberOf(exam, i).split(' and ').length, 0), apart = bySkill(exam), asked = [...(exam.heard ? ['the listening'] : []), ...sittingsOf(exam).filter(s => s.skill === 'reading').map(s => `the ${s.skill}`)]; // `asked`: the skills with questions, which the app can mark
  const Part = ({ number, phase }: { number: string; phase: Phase }) => { const own = about.parts[phase], H = exam.paper || exam.heard ? 'h4' : 'h3'; return <><H>{exam.mock.one ? nameOf(exam, phase) : <>{number}. {nameAnd(exam, phase, ',')} {timeOf(exam, phase)} minutes</>}</H><p>{own?.text}</p><List of={own?.points ?? []} /></>; };
  return (
    <>
      <Title sub={<>{exam.name}, {levelOf(of)}. <Change /> <OtherLevels of={of} /></>}>About the exam</Title>
      {brief.first && <section class="card"><h2>Read this before you choose this exam</h2>{brief.first}<p class="soft">Read on GOV.UK on {brief.read ? brief.read : exam.computer ? CHECKED : RULES_READ}. There is more at the end of this page.</p></section>}
      <section class="card"><h2>For visas, settlement and citizenship</h2><p><Label of={of} /></p>{unlisted(of) && <p>{unlisted(of)}</p>}<Says of={of} /><p><ListLink /></p></section>
      <section class="card"><h2>{exam.partly ? `The format of the ${exam.partly.here}` : 'The format'}</h2><p>{brief.how} {hereOf(exam) ? `${lengthOf(exam)} ${exam.heard && isOnce(exam.heard) ? `The ${hereOf(exam)} has ${inList([`${count(many)} parts`, `the listening ${count(exam.heard.parts.length)}`, ...sittingsOf(exam).map(s => `the ${s.skill} ${count(s.parts.length)}`)])}.` : `The ${hereOf(exam)} has ${count(many)} parts${asked.length ? `, and so ${asked.length > 1 ? 'do' : 'does'} ${inList(asked)}` : ''}.${writes(exam) ? ' The writing has two.' : ''}`}` : exam.paper ? lengthOf(exam) : exam.mock.one ? `It is one conversation, and it takes up to ${exam.mock.minutes} minutes. It has no parts. Here you see what can happen in it.` : `It takes ${exam.mock.minutes} minutes in total and has ${count(parts.length)} parts.`}</p>
        {exam.paper && !apart && <h3>Speaking and listening</h3>}{apart && <h3>Speaking</h3>}
        {!exam.mock.one && <Lengths exam={exam} parts={parts} />}
        {parts.map((p, i) => <Part key={p.phase} number={numberOf(exam, i)} phase={p.phase} />)}
        {exam.heard && <><h3>Listening</h3><p>{isOnce(exam.heard) ? '40 questions, and you hear everything once.' : '30 questions, and you hear everything twice.'}</p><Lengths exam={exam} parts={exam.heard.parts} />{exam.heard.parts.map((p, i) => <Part key={p.phase} number={String(i + 1)} phase={p.phase} />)}</>}
        {sittingsOf(exam).map(x => <Fragment key={x.skill}><h3>{upper(skillOf(x))}</h3>{differs(exam).some(d => d === x.skill) && <ModuleChoice skill={skillOf(x)} />}{x.skill === 'reading' && <p>{exam.everyday ? 40 : 30} questions in {x.minutes} minutes. There is one clock for all of it. The {exam.everyday && 'number of questions and the '}minutes for each part are {exam.everyday ? 'our own choice' : about.advice ?? 'our advice'}.</p>}{x.skill === 'writing' && <p>Two texts in {x.minutes} minutes. There is one clock for both. The minutes for each part are {about.pen?.advice ?? 'our advice'}.</p>}<Lengths exam={exam} parts={x.parts} />{x.parts.map((p, i) => <Part key={p.phase} number={String(i + 1)} phase={p.phase} />)}</Fragment>)}</section>
      {areas.length > 0 && <section class="card"><h2>The {count(areas.length)} subject areas</h2><List of={areas.map(a => a.title)} /></section>}
      <section class="card"><h2>What to show</h2>
        <h3>Things to do in English</h3><List of={about.functions} />
        <h3>Grammar</h3><List of={about.grammar} /></section>
      <section class="card"><h2>Marking</h2><p>{about.marks}</p>{about.looks && <><p>{exam.computer ? 'The people who mark the speaking look at:' : `${apart ? 'In the speaking, the' : 'The'} examiner looks at:`}</p><List of={about.looks} /></>}
        {about.pen && <><p>{about.pen.text}</p><List of={about.pen.looks} /></>}
        {!about.looks && <p>Examiners look at how well you communicate, whether you can do the things above, your grammar, your vocabulary, your pronunciation, and how smoothly you speak.</p>}
        <p>{asked.length ? `This app counts your right answers in ${inList(asked)}. ${writes(exam) ? 'It cannot understand what you say or write, so it does not mark the speaking or the writing.' : 'It cannot understand what you say, so it does not mark the speaking.'}` : apart ? 'This app does not mark you. It cannot understand what you say or write.' : exam.paper ? 'This app marks only the reading questions. It cannot understand what you say or write, so it does not mark that.' : exam.show ? `This app counts only what you tap right in “${nameOf(exam, 'show')}”. It cannot understand what you say, so it does not mark that.` : 'This app does not mark you. It cannot understand your answers.'}</p></section>
      {about.not && <section class="card"><h2>What this app does not do</h2><List of={about.not} /></section>}
      <section class="card"><h2>Source</h2><p>This page is our own short summary. The full rules are in {provider}’s guide{about.pages && `, pages ${about.pages}`}. If something differs, the guide is right.</p><p><Out href={exam.source}>{provider}’s exam guide</Out></p>{about.guide && <p><Out href={about.guide.url}>{about.guide.name}</Out></p>}{about.pen?.guide && <p><Out href={about.pen.guide.url}>{about.pen.guide.name}</Out></p>}</section>
      <Settlement of={exam.id} />
    </>
  );
}
