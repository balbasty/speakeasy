import { Fragment } from 'preact';
import type { Skill } from '../../config.ts';
import { isDue } from '../general/schedule.ts';
import { frontOf } from '../items/names.ts';
import { inWords } from '../lib/clock.ts';
import { offered } from '../lib/exams.ts';
import { doneIn, nextStep, onPaper, spoken, withSound } from '../lib/next.ts';
import { Part, usePart } from '../lib/part.ts';
import { WHOLE, inLetters, legsOf, mockName, mockOf, nameOf, onPaperIn, shortOf, takesOf, timeOf } from '../lib/phases.ts';
import { changeDate, dayKey, daysUntil, hasTopic, isDate, prepOf, preparing, type State } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { pointsOf, sittingsOf, inSitting, withExaminer, type Exam, type ExamId, type Phase } from '../lib/types.ts';
import { Icon, Title, plural, upper } from '../ui/bits.tsx';
import { InstallCard } from '../ui/Install.tsx';
import { Skills } from '../ui/Skills.tsx';
import { BRIEF, Settling } from './brief.tsx';
import { Ask, Now } from './Choose.tsx';
import { NoExam } from './NoExam.tsx';

export function ExamDate({ exam }: { exam: ExamId }) {
  const { examDate } = prepOf(useStore(), exam), days = examDate ? daysUntil(examDate) : null;
  return <><label class="field"><span>Exam date (you can leave this empty)</span><input type="date" value={examDate ?? ''} min={dayKey()} onChange={e => { const v = e.currentTarget.value; store.update(s => changeDate(s, exam, isDate(v) ? v : null)); }} /></label>
    {days !== null && <p role="status"><b>{days > 1 ? `${days} days to go.` : days === 1 ? 'Your exam is tomorrow.' : days === 0 ? 'Your exam is today. Good luck!' : 'This date has passed.'}</b></p>}</>;
}

/** The content of the general practice is large. The home page needs it only to count what has come back, so only for somebody who has something waiting. */
export const review = new Part(async () => { const [{ known }, { dueOf }] = await Promise.all([import('../general/known.ts'), import('../general/choose.ts')]); return { count: (s: State) => dueOf(known, s.general, Date.now()).length }; });
export const waiting = (s: State) => s.general.some(m => isDue(m, Date.now()));

/** What one sitting of several tests, and how long it is. */
const Sitting = ({ skills, takes }: { skills: readonly Skill[]; takes: string }) => <div class="sitting-head"><h3><Skills of={skills} /></h3><b>{takes}</b></div>;
/** The parts of one sitting, and its mock exam. What happens in each is on Practise. */
const Parts = ({ exam, parts, mock, name = mockName(exam) }: { exam: Exam; parts: readonly { phase: Phase }[]; mock: string; name?: string }) => <><ol class="parts">{parts.map(({ phase: p }) => <li key={p}><b>{nameOf(exam, p)}</b><span>{timeOf(exam, p)} min</span></li>)}</ol>
  <p class="row"><a class="btn" href={`#/practise/${mock}`}>{name}</a></p></>;

export function Home({ id, exam }: { id: ExamId | null; exam: Exam | null }) {
  const s = useStore(), of = id && offered(id), done = id ? doneIn(s, id, exam) : [], next = exam && !exam.bank ? nextStep(s, exam) : null, n = done.length, paper = onPaper(done).length, heard = withSound(done).length, due = usePart(review, waiting(s))?.count(s) ?? 0, general = s.general.length;
  const bank = !!exam?.bank, front = exam && bank ? frontOf(exam) : null, rounds = id && bank ? prepOf(s, id).practices : []; // the kinds are known on the other pages: here every one counts
  return (
    <>
      <Title sub={of ? <Now id={of.id} /> : 'Practise for your English exam, and for every day.'}>Speakeasy</Title>
      {preparing(s) === null ? <Ask /> : front ? <section class="card next"><p class="who">{rounds.length ? 'Your next step' : 'Start here'}</p><h2>{front.first.name}</h2><p>{front.first.short}</p><p class="row"><a class="btn main" href={`#/practise/${front.first.path}`}>Practise now</a><a class="btn" href="#/practise">All exercises</a></p></section> : !exam || !next ? <NoExam /> : next === 'prepare'
        ? <section class="card next"><p class="who">Start here</p><h2>{hasTopic(prepOf(s, exam.id).topic) ? 'Finish your topic' : 'Choose your topic'}</h2><p>In the first part of the exam you talk about a topic of your own. {pointsOf(exam) ? `Pick one and write ${inLetters(pointsOf(exam))} short points about it.` : 'Pick one and write a few notes.'}</p><p class="row"><a class="btn main" href="#/my-topic">{hasTopic(prepOf(s, exam.id).topic) ? 'Go to my topic' : 'Choose my topic'}</a><a class="btn" href="#/practise">All exercises</a></p></section>
        : <section class="card next"><p class="who">Your next step</p><h2>{nameOf(exam, next)}</h2><p>{shortOf(exam, next)} {upper(takesOf(exam, next))} minutes.</p><p class="row"><a class="btn main" href={`#/practise/${next}`}>Practise now</a><a class="btn" href="#/practise">All exercises</a></p></section>}
      {exam && <section class="card"><h2>The exam</h2><p>{BRIEF[exam.id]?.how}</p>
        {front ? <ol class="parts">{front.sections.map(x => <li key={x.id}><b>{x.name}</b><span>{x.minutes} min</span></li>)}</ol> : <>{(exam.heard || exam.paper) && <Sitting skills={withExaminer(exam)} takes={`${exam.mock.minutes} min`} />}<Parts exam={exam} parts={exam.mock.parts} mock="mock" /></>}
        {exam.heard && <><Sitting skills={['listening']} takes={`about ${exam.heard.minutes} min`} /><Parts exam={exam} parts={exam.heard.parts} mock="listen" name={mockName(exam, 'heard')} /></>}
        {sittingsOf(exam).map(x => { const { name, path } = mockOf(exam, x); return <Fragment key={path}><Sitting skills={inSitting(x)} takes={`${x.minutes} min`} /><Parts exam={exam} parts={x.parts} mock={path} name={name} /></Fragment>; })}
        {(legsOf(exam).length > 0 || exam.course) && <p class="row"><a class="btn" href={`#/practise/${exam.course ? 'mock' : 'whole'}`}>{front?.whole ?? WHOLE}</a></p>}
        <p><a class="onward" href="#/exam">More about the exam <Icon name="next" size={18} /></a></p></section>}
      <section class="card"><h2>General practice</h2><p>Sounds and words, short sentences and useful phrases. Good for any exam.</p><p class="row"><a class="btn" href="#/practise/sounds">Sounds and words</a><a class="btn" href="#/practise/sentences">Short sentences</a><a class="btn" href="#/practise/phrases">Useful phrases</a><a class="btn" href="#/practise/quiet">Without speaking</a>{due > 0 && <a class="btn" href="#/practise/review">Review: {due}</a>}</p></section>
      <section class="card"><h2>Your progress</h2>{rounds.length ? <><p>{plural(rounds.length, 'round')} of practice, {inWords(rounds.reduce((t, p) => t + p.secs, 0))}.</p><p><a class="onward" href="#/progress">See my progress <Icon name="next" size={18} /></a></p></> : n ? <><p>{plural(n, 'practice', 'practices')}. {n > paper + heard && <>You have spoken for <b>{inWords(spoken(done))}</b>.</>}{heard > 0 && ` ${heard} of listening.`}{paper > 0 && ` ${paper} of ${exam ? onPaperIn(exam, 'or') : 'reading or writing'}.`}</p><p><a class="onward" href="#/progress">See my progress <Icon name="next" size={18} /></a></p></> : general ? <p><a class="onward" href="#/progress">See my progress <Icon name="next" size={18} /></a></p> : <p>Your practice will show here.</p>}{id && <ExamDate exam={id} />}</section>
      {id && <Settling of={id} />}
      {n + rounds.length > 0 && <InstallCard />}
    </>
  );
}
