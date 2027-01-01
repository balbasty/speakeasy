import type { ComponentChildren } from 'preact';
import type { Skill } from '../../config.ts';
import { dueOf } from '../general/choose.ts';
import { GENERAL, QUIET, generalNote, isGeneral, known, quietNote } from '../general/pages.tsx';
import { MIXED } from '../general/names.ts';
import { MIX, WHOLE, hereOf, inLetters, inList, lasts, legsOf, mockName, mockOf, mockTime, nameOf, shortOf, skillOf, wholeOf } from '../lib/phases.ts';
import { itemGroups } from '../items/Pages.tsx';
import { doneIn } from '../lib/next.ts';
import type { State } from '../lib/state.ts';
import { useStore } from '../lib/store.ts';
import { bySkill, differs, heardHere, numberOf, sittingsOf, inSitting, withExaminer, inStretches, isEasy, isTapped, type Exam, type Phase } from '../lib/types.ts';
import { wholeTime } from '../lib/whole.ts';
import { Icon, Title, date, plural, upper } from '../ui/bits.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { ModuleChoice } from '../ui/ModuleChoice.tsx';
import { Skills } from '../ui/Skills.tsx';
import { Now } from './Choose.tsx';
import { NoExam } from './NoExam.tsx';

/** One kind of practice and its exercises. The page is a list of these, so another kind only needs an entry in `groups`. */
export interface Group { id: string; name: string; skills?: readonly Skill[]; // shown in place of the name
  choice?: string; // the skill, where General Training and Academic are not the same
  tight?: true; // many exercises, with a line for each
  about: string; doors: { path: string; name: string; text: string; note: string; art: ComponentChildren }[] }
const door = (s: State, exam: Exam, p: Phase, number: string): Group['doors'][number] => {
  const last = doneIn(s, exam.id, exam).findLast(x => x.phase === p);
  return { path: p, name: `${number && `${number}. `}${nameOf(exam, p)}`, text: shortOf(exam, p), note: `${lasts(exam, p)} ${last ? `Last practised on ${date(last.at)}.` : 'Not practised yet.'}`.trim(), art: <Spot part={p} /> };
};
/** While the app has the reading of Academic, and not its writing. */
const LETTER_ONLY = 'The letter is for General Training. In Academic you describe a chart or a process in its place, which is not here yet.';
const HEARS: readonly Skill[] = ['listening'];
const MIX_DOOR: Group['doors'][number] = { path: 'listen-mix', name: MIX.name, text: MIX.short, note: 'About 5 minutes, or longer. Needs sound.', art: <Spot part="mix" /> };
/** Not where a part is made of stretches: one of them is short already. */
const mixIn = (exam: Exam): Group['doors'] => (exam.heard && !inStretches(exam.heard) ? [MIX_DOOR] : []);
const groups = (s: State, exam: Exam | null): Group[] => [
  ...(exam?.bank ? itemGroups(s, exam) : exam ? [{ id: 'exam', name: bySkill(exam) ? 'Speaking' : exam.paper ? 'Speaking and listening' : 'Parts of the exam', skills: exam.heard || exam.paper ? withExaminer(exam) : undefined, about: exam.mock.one ? 'In the exam, this is one conversation. Here you can practise one thing at a time, without a clock.' : 'Each part has the same time limit as the real exam.', doors: exam.mock.parts.map(({ phase }, i) => door(s, exam, phase, numberOf(exam, i))) }] : []),
  ...(exam?.heard ? [{ id: 'heard', name: 'Listening', skills: HEARS, about: 'No microphone. Use headphones.', doors: [...mixIn(exam), ...exam.heard.parts.map(({ phase }, i) => door(s, exam, phase, String(i + 1)))] }] : []),
  ...(exam ? sittingsOf(exam).map(x => ({ id: x.skill === 'both' ? 'paper' : x.skill, name: upper(skillOf(x)), skills: inSitting(x), about: x.skill === 'both' ? 'No microphone. In the real exam this is on paper, so write by hand now and then.' : `No microphone and no sound.${x.skill === 'writing' && differs(exam).join() === 'reading' ? ` ${LETTER_ONLY}` : ''}`, ...(differs(exam).some(d => d === x.skill) && { choice: skillOf(x) }), doors: x.parts.map(({ phase }, i) => door(s, exam, phase, String(i + 1))) })) : []),
  ...(exam && !exam.bank ? [{ id: 'mock', name: legsOf(exam).length ? 'Mock exams' : bySkill(exam) ? (exam.paper ? 'Each skill in one go' : 'The speaking and the listening in one go') : hereOf(exam) ? wholeOf(exam) : 'The whole exam', about: legsOf(exam).length ? 'No pause and no hints.' : bySkill(exam) ? `${upper(inLetters(1 + Number(!!exam.heard) + sittingsOf(exam).length))} mock exams, each with no pause and no hints.` : exam.paper ? 'The real exam has two sittings. Here are both, with no pause and no hints.' : exam.mock.one ? 'One conversation, like the real exam. There is a clock.' : 'All the parts in one go, with no pause and no hints.', doors: [{ path: 'mock', name: mockName(exam), text: exam.computer ? 'You hear each question once, and speak after the beep. Afterwards you look back, part by part.' : exam.mock.one ? 'From hello to goodbye. At the end you can listen to your answers.' : 'From the examiner’s hello to the goodbye. Afterwards you look back, part by part.', note: `${upper(mockTime(exam))} minutes.`, art: <Spot part="mock" /> },
    ...(exam.heard ? [{ path: 'listen', name: mockName(exam, 'heard'), text: `All ${inLetters(exam.heard.parts.length)} parts. Afterwards you see what was right, and why.`, note: `About ${heardHere(exam)} minutes.`, art: <Spot part="mock" /> }] : []),
    ...sittingsOf(exam).map(x => ({ ...mockOf(exam, x), text: x.skill === 'reading' ? `All ${inLetters(x.parts.length)} parts. Afterwards you see what was right, and why.` : x.skill === 'writing' ? 'Both texts. Afterwards you check them with a list, and compare them with a model answer.' : 'All four tasks. Afterwards the app marks the reading, and you look at your texts yourself.', note: `${x.minutes} minutes.`, art: <Spot part="mock" /> })),
    ...(legsOf(exam).length ? [{ path: 'whole', name: WHOLE, text: `${upper(inList(legsOf(exam).map(x => x.skill)))}, one after the other.`, note: `About ${wholeTime(legsOf(exam))}.`, art: <Spot part="mock" /> }] : [])] }] : []),
  { id: 'quiet', name: 'When you cannot speak', about: 'Short exercises on your own. The microphone is never used.', doors: [{ path: 'quiet', name: QUIET.name, text: QUIET.short, note: quietNote(s.general), art: <Spot part="quiet" /> }, ...(exam ? [...exam.mock.parts.filter(p => isTapped(p.phase)).map(p => door(s, exam, p.phase, '')), ...mixIn(exam)] : [])] },
  { id: 'general', name: 'General practice', about: isEasy(exam) ? 'Some of this is hard at your level. Start with the sounds. There is no clock.' : 'Useful for any exam, and for every day. No time limit.', doors: [
    { path: 'mix', name: MIXED.name, text: MIXED.short, note: 'Ten exercises, different each time.', art: <Spot part="mix" /> },
    ...Object.keys(GENERAL).filter(isGeneral).map(k => ({ path: k, name: GENERAL[k].name, text: GENERAL[k].short, note: generalNote(k, s.general), art: <Spot part={k} /> })),
    { path: 'review', name: 'Review', text: 'What was hard comes back here, in a short mix.', note: ((n: number) => (n ? `${plural(n, 'thing')} to review.` : 'Nothing to review now.'))(dueOf(known, s.general, Date.now()).length), art: <Spot part="review" /> },
  ] },
];

export function Practise({ exam }: { exam: Exam | null }) {
  const all = groups(useStore(), exam);
  return (
    <>
      <Title sub={exam ? null : 'Speak aloud, or listen and read.'}>Practise</Title>
      {exam ? <p class="now-for"><Now id={exam.id} /></p> : <NoExam />}
      {all.map(g => <section key={g.id} class="group" aria-labelledby={`g-${g.id}`}><h2 id={`g-${g.id}`}>{g.skills ? <Skills of={g.skills} /> : g.name}</h2><p class="soft">{g.about}</p>{g.choice && <ModuleChoice skill={g.choice} />}
        <ul class={g.tight ? 'doors tight' : 'doors'}>{g.doors.map(d => <li key={d.path}><a class="card" href={`#/practise/${d.path}`}>{d.art}<div><h3>{d.name}</h3><p>{d.text}</p>{d.note && <p class="soft">{d.note}</p>}</div><Icon name="next" /></a></li>)}</ul></section>)}
      {exam && <p class="soft">All exercises here are invented for this app. No teacher has checked them.</p>}
      <p><a class="onward" href="#/exam">About the exam <Icon name="next" size={18} /></a></p>
    </>
  );
}
