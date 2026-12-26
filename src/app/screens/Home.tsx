import { dueOf } from '../general/choose.ts';
import { known } from '../general/pages.tsx';
import { inWords } from '../lib/clock.ts';
import { DEFAULT, offered } from '../lib/exams.ts';
import { nextStep, spoken } from '../lib/next.ts';
import { PHASE } from '../lib/phases.ts';
import { changeSettings, dayKey, daysUntil, isDate } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { minutesOf, type Exam } from '../lib/types.ts';
import { Icon, Title, plural } from '../ui/bits.tsx';
import { InstallCard } from '../ui/Install.tsx';
import { ABOUT, Settlement } from './abouts.tsx';

export function ExamDate() {
  const { examDate } = useStore().settings, days = examDate ? daysUntil(examDate) : null;
  return <><label class="field"><span>Exam date (you can leave this empty)</span><input type="date" value={examDate ?? ''} min={dayKey()} onChange={e => { const v = e.currentTarget.value; store.update(s => changeSettings(s, { examDate: isDate(v) ? v : null })); }} /></label>
    {days !== null && <p role="status"><b>{days > 1 ? `${days} days to go.` : days === 1 ? 'Your exam is tomorrow.' : days === 0 ? 'Your exam is today. Good luck!' : 'This date has passed.'}</b></p>}</>;
}

export function Home({ exam }: { exam: Exam | null }) {
  const s = useStore(), { id, provider, name, level } = exam ? offered(exam.id) : DEFAULT, next = exam && nextStep(s, exam), n = s.practices.length, due = dueOf(known, s.general, Date.now()).length, general = s.general.length;
  return (
    <>
      <Title sub={`Practise for ${name}, ${provider}’s speaking and listening exam at level ${level}.`}>Speakeasy</Title>
      {!exam || !next ? <Missing /> : next === 'prepare'
        ? <section class="card next"><p class="who">Start here</p><h2>Choose your topic</h2><p>In the first part of the exam you talk about a topic of your own. Pick one and write a few notes.</p><p class="row"><a class="btn main" href="#/my-topic">Choose my topic</a><a class="btn" href="#/practise">All exercises</a></p></section>
        : <section class="card next"><p class="who">Your next step</p><h2>{PHASE[next].name}</h2><p>{PHASE[next].short} Up to {minutesOf(exam, next)} minutes.</p><p class="row"><a class="btn main" href={`#/practise/${next}`}>Practise now</a><a class="btn" href="#/practise">All exercises</a></p></section>}
      {exam && <section class="card"><h2>The exam</h2><p>{ABOUT[id]?.how} It takes {exam.mock.minutes} minutes.</p>
        <ol class="parts">{exam.mock.parts.map(({ phase: p, minutes }) => <li key={p} class={`part-${p}`}><b><i />{PHASE[p].name}</b><span>up to {minutes} min</span><small>{PHASE[p].short}</small></li>)}</ol>
        <p class="row"><a class="btn" href="#/practise/mock">Full mock exam</a></p>
        <p><a class="onward" href="#/exam">More about the exam <Icon name="next" size={18} /></a></p></section>}
      <section class="card"><h2>General practice</h2><p>Sounds and words, short sentences and useful phrases. Good for any exam.</p><p class="row"><a class="btn" href="#/practise/sounds">Sounds and words</a><a class="btn" href="#/practise/sentences">Short sentences</a><a class="btn" href="#/practise/phrases">Useful phrases</a><a class="btn" href="#/practise/quiet">Without speaking</a>{due > 0 && <a class="btn" href="#/practise/review">Review: {due}</a>}</p></section>
      <section class="card"><h2>Your progress</h2>{n ? <><p>{plural(n, 'practice', 'practices')}. You have spoken for <b>{inWords(spoken(s.practices))}</b>.</p><p><a class="onward" href="#/progress">See my progress <Icon name="next" size={18} /></a></p></> : general ? <p><a class="onward" href="#/progress">See my progress <Icon name="next" size={18} /></a></p> : <p>Your practice will show here.</p>}<ExamDate /></section>
      <Settlement of={id} />
      {n > 0 && <InstallCard />}
    </>
  );
}
/** Only when the content did not arrive: it comes in a file of its own, and is kept on the device after the first visit. */
export const Missing = () => <section class="card"><h2>The exercises are not here</h2><p>They could not be loaded. Check your connection, then try again.</p><p class="row"><button type="button" class="btn main" onClick={() => location.reload()}>Try again</button></p></section>;
