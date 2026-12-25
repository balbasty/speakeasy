import { exam } from '../lib/exam.ts';
import { PHASE } from '../lib/phases.ts';
import { useStore } from '../lib/store.ts';
import { PHASES } from '../lib/types.ts';
import { Icon, Title, date } from '../ui/bits.tsx';
import { Missing } from './Home.tsx';

export function Practise() {
  const s = useStore();
  return (
    <>
      <Title sub="Practise each part of the exam with real time limits. Speak aloud, then check yourself.">Practise</Title>
      {!exam ? <Missing /> : <ul class="doors">{PHASES.map((p, i) => { const last = s.practices.findLast(x => x.phase === p); return <li key={p}><a class="card" href={`#/practise/${p}`}><h2>{i + 1}. {PHASE[p].name}</h2><p>{PHASE[p].short}</p><p class="soft">Up to {PHASE[p].minutes} minutes. {last ? `Last practised on ${date(last.at)}.` : 'Not practised yet.'}</p><Icon name="next" /></a></li>; })}</ul>}
      <p><a class="onward" href="#/exam">About the exam</a></p>
    </>
  );
}
