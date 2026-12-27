import type { ComponentChildren } from 'preact';
import { dueOf } from '../general/choose.ts';
import { GENERAL, QUIET, generalNote, isGeneral, known, quietNote } from '../general/pages.tsx';
import { MIXED } from '../general/names.ts';
import { PHASE, shortOf } from '../lib/phases.ts';
import { doneIn } from '../lib/next.ts';
import type { State } from '../lib/state.ts';
import { useStore } from '../lib/store.ts';
import { asMinutes, numberOf, type Exam } from '../lib/types.ts';
import { Icon, Title, date, plural } from '../ui/bits.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { MOCK } from './Mock.tsx';
import { Now } from './Choose.tsx';
import { NoExam } from './NoExam.tsx';

/** One kind of practice and its exercises. The page is a list of these, so another kind only needs an entry in `groups`. */
interface Group { id: string; name: string; about: string; doors: { path: string; name: string; text: string; note: string; art: ComponentChildren }[] }
const groups = (s: State, exam: Exam | null): Group[] => [
  ...(exam ? [{ id: 'exam', name: 'Parts of the exam', about: 'Each part has the same time limit as the real exam.', doors: exam.mock.parts.map(({ phase: p, minutes }, i) => {
    const last = doneIn(s, exam.id, exam).findLast(x => x.phase === p);
    return { path: p, name: `${numberOf(exam, i)}. ${PHASE[p].name}`, text: shortOf(exam, p), note: `Up to ${asMinutes(minutes)} minutes. ${last ? `Last practised on ${date(last.at)}.` : 'Not practised yet.'}`, art: <Spot part={p} /> };
  }) }] : []),
  ...(exam ? [{ id: 'mock', name: 'The whole exam', about: 'All the parts in one go, with no pause and no hints.', doors: [{ path: 'mock', name: MOCK, text: 'From the examiner’s hello to the goodbye. Afterwards you look back, part by part.', note: `About ${exam.mock.minutes} minutes.`, art: <Spot part="mock" /> }] }] : []),
  { id: 'quiet', name: 'When you cannot speak', about: 'Short exercises on your own. The microphone is never used.', doors: [{ path: 'quiet', name: QUIET.name, text: QUIET.short, note: quietNote(s.general), art: <Spot part="quiet" /> }] },
  { id: 'general', name: 'General practice', about: 'Useful for any exam, and for every day. No time limit.', doors: [
    { path: 'mix', name: MIXED.name, text: MIXED.short, note: 'Ten exercises, different each time.', art: <Spot part="mix" /> },
    ...Object.keys(GENERAL).filter(isGeneral).map(k => ({ path: k, name: GENERAL[k].name, text: GENERAL[k].short, note: generalNote(k, s.general), art: <Spot part={k} /> })),
    { path: 'review', name: 'Review', text: 'What was hard comes back here, in a short mix.', note: ((n: number) => (n ? `${plural(n, 'thing')} to review.` : 'Nothing to review now.'))(dueOf(known, s.general, Date.now()).length), art: <Spot part="review" /> },
  ] },
];

export function Practise({ exam }: { exam: Exam | null }) {
  const all = groups(useStore(), exam);
  return (
    <>
      <Title sub="Speak aloud, or listen and read.">Practise</Title>
      {exam ? <p class="now-for"><Now id={exam.id} /></p> : <NoExam />}
      {all.map(g => <section key={g.id} class="group" aria-labelledby={`g-${g.id}`}><h2 id={`g-${g.id}`}>{g.name}</h2><p class="soft">{g.about}</p>
        <ul class="doors">{g.doors.map(d => <li key={d.path}><a class="card" href={`#/practise/${d.path}`}>{d.art}<div><h3>{d.name}</h3><p>{d.text}</p><p class="soft">{d.note}</p></div><Icon name="next" /></a></li>)}</ul></section>)}
      <p><a class="onward" href="#/exam">About the exam <Icon name="next" size={18} /></a></p>
    </>
  );
}
