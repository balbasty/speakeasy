import { dueOf } from '../general/choose.ts';
import { known } from '../general/pages.tsx';
import { exam } from '../lib/exam.ts';
import { inWords } from '../lib/clock.ts';
import { nextStep, spoken } from '../lib/next.ts';
import { PHASE } from '../lib/phases.ts';
import { changeSettings, dayKey, daysUntil, isDate } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { PHASES } from '../lib/types.ts';
import { Icon, Out, Title, plural } from '../ui/bits.tsx';
import { InstallCard } from '../ui/Install.tsx';

export function ExamDate() {
  const { examDate } = useStore().settings, days = examDate ? daysUntil(examDate) : null;
  return <><label class="field"><span>Exam date (you can leave this empty)</span><input type="date" value={examDate ?? ''} min={dayKey()} onChange={e => { const v = e.currentTarget.value; store.update(s => changeSettings(s, { examDate: isDate(v) ? v : null })); }} /></label>
    {days !== null && <p role="status"><b>{days > 1 ? `${days} days to go.` : days === 1 ? 'Your exam is tomorrow.' : days === 0 ? 'Your exam is today. Good luck!' : 'This date has passed.'}</b></p>}</>;
}

export function Home() {
  const s = useStore(), next = nextStep(s), n = s.practices.length, due = dueOf(known, s.general, Date.now()).length, general = s.general.length;
  return (
    <>
      <Title sub="Practise for GESE Grade 7, Trinity’s speaking and listening exam at level B2.">Speakeasy</Title>
      {!exam ? <Missing /> : next === 'prepare'
        ? <section class="card next"><p class="who">Start here</p><h2>Choose your topic</h2><p>In the first part of the exam you talk about a topic of your own. Pick one and write a few notes.</p><p class="row"><a class="btn main" href="#/my-topic">Choose my topic</a><a class="btn" href="#/practise">All exercises</a></p></section>
        : <section class="card next"><p class="who">Your next step</p><h2>{PHASE[next].name}</h2><p>{PHASE[next].short} Up to {PHASE[next].minutes} minutes.</p><p class="row"><a class="btn main" href={`#/practise/${next}`}>Practise now</a><a class="btn" href="#/practise">All exercises</a></p></section>}
      <section class="card"><h2>The exam</h2><p>One examiner, 15 minutes, by video call.</p>
        <ol class="parts">{PHASES.map(p => <li key={p} class={`part-${p}`}><b><i />{PHASE[p].name}</b><span>up to {PHASE[p].minutes} min</span><small>{PHASE[p].short}</small></li>)}</ol>
        {exam && <p class="row"><a class="btn" href="#/practise/mock">Full mock exam</a></p>}
        <p><a class="onward" href="#/exam">More about the exam <Icon name="next" size={18} /></a></p></section>
      <section class="card"><h2>General practice</h2><p>Sounds and words, short sentences and useful phrases. Good for any exam.</p><p class="row"><a class="btn" href="#/practise/sounds">Sounds and words</a><a class="btn" href="#/practise/sentences">Short sentences</a><a class="btn" href="#/practise/phrases">Useful phrases</a><a class="btn" href="#/practise/quiet">Without speaking</a>{due > 0 && <a class="btn" href="#/practise/review">Review: {due}</a>}</p></section>
      <section class="card"><h2>Your progress</h2>{n ? <><p>{plural(n, 'practice', 'practices')}. You have spoken for <b>{inWords(spoken(s.practices))}</b>.</p><p><a class="onward" href="#/progress">See my progress <Icon name="next" size={18} /></a></p></> : general ? <p><a class="onward" href="#/progress">See my progress <Icon name="next" size={18} /></a></p> : <p>Your practice will show here.</p>}<ExamDate /></section>
      <Settlement />
      {n > 0 && <InstallCard />}
    </>
  );
}
export const Settlement = () => (
  <section class="card"><h2>Is this the right exam for you?</h2>
    <p>This app is for <b>one exam only</b>: Trinity GESE Grade 7, level B2.</p>
    <p>If you want to settle in the UK: level B2 applies to most settlement applications from 26 March 2027. Before then, the level can be different.</p>
    <p>Before you book, check on GOV.UK which level you need and which tests are accepted. The rules and the list of tests can change. When we wrote this, we did not find Grade 7 on the published list.</p>
    <p><Out href="https://www.gov.uk/english-language">English language rules on GOV.UK</Out></p></section>
);
export const Missing = () => <section class="card"><h2>The exercises are not here yet</h2><p>This version of the app has no exercises. Please come back later.</p></section>;
