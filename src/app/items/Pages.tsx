import { useState } from 'preact/hooks';
import { GeneralProgress } from '../general/pages.tsx';
import { inWords } from '../lib/clock.ts';
import { aboutNames, levelOf, offered } from '../lib/exams.ts';
import { inLetters } from '../lib/phases.ts';
import { prepOf, type State } from '../lib/state.ts';
import { useStore } from '../lib/store.ts';
import type { Exam, ExamId } from '../lib/types.ts';
import { Out, Title, date, plural } from '../ui/bits.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BRIEF, Settlement } from '../screens/brief.tsx';
import { CHECKED, Change, Label, ListLink } from '../screens/Choose.tsx';
import { List } from '../screens/Exam.tsx';
import type { Group } from '../screens/Practise.tsx';
import { KINDS } from './kinds.ts';
import type { Played } from './mark.ts';
import { QUICK, SECTIONS } from './names.ts';
import { offeredIn } from './run.ts';
import { KIND_IDS, MIXED, READ_KINDS, type Kind } from './types.ts';

/** The pages about an exam of many short items. The other exams have theirs in screens/. */

const SHORT: Record<Played['kind'], string> = {
  'gap-list': 'A text with gaps, and four words for each.',
  'gap-bank': 'A short text, and one list of words for all its gaps.',
  order: 'Mixed-up parts of a text. Move them up or down.',
  'all-right': 'A text and a question with two or three right answers.',
  'one-right': 'A text and a question with one right answer.',
};
/** The rounds that this version knows, the newest last. */
const roundsIn = (s: State, id: ExamId) => prepOf(s, id).practices.filter(p => p.phase === MIXED || (KIND_IDS as readonly string[]).includes(p.phase)).map(p => ({ ...p, phase: p.phase as Kind | typeof MIXED }));
const nameIn = (p: Kind | typeof MIXED) => (p === MIXED ? QUICK.name : KINDS[p].name);

export function itemGroups(s: State, exam: Exam): Group[] {
  const done = roundsIn(s, exam.id), last = (phase: string) => { const p = done.findLast(x => x.phase === phase); return p ? `Last practised on ${date(p.at)}.` : 'Not practised yet.'; };
  return [{ id: 'reading', name: 'Reading', skills: ['reading'], about: 'No microphone and no sound.', doors: [{ path: 'quick', name: QUICK.name, text: QUICK.short, note: last(MIXED), art: <Spot part="mix" /> },
    ...offeredIn(exam.bank!).map(k => ({ path: `quick/${k}`, name: KINDS[k].name, text: SHORT[k], note: last(k), art: <Spot part={k} /> }))] }];
}

const FEW = 10;
export function ItemProgress({ id, exam }: { id: ExamId; exam: Exam }) {
  const s = useStore(), ps = roundsIn(s, id), [all, setAll] = useState(false), secs = ps.reduce((n, p) => n + p.secs, 0);
  const rows = ([...KIND_IDS, MIXED] as const).filter(k => ps.some(p => p.phase === k) || offeredIn(exam.bank!).some(x => x === k) || k === MIXED);
  return <>
    <Title sub="What you practised. This is not a PTE score, and it does not say if you will pass.">Progress</Title>
    {ps.length > 0 ? <section class="card"><h2>So far</h2><p><b>{inWords(secs)}</b> in {plural(ps.length, 'round')}</p>
      <table><thead><tr><th scope="col">Exercise</th><th scope="col" class="nums">Rounds</th><th scope="col" class="nums">Points</th></tr></thead><tbody>{rows.map(k => { const own = ps.filter(p => p.phase === k), [a, b] = own.reduce(([x, y], p) => [x + (p.score?.[0] ?? 0), y + (p.score?.[1] ?? 0)], [0, 0]); return <tr key={k}><th scope="row" class={`part-${k}`}><i />{nameIn(k)}</th><td>{own.length}</td><td class="nums">{b ? `${a} of ${b}` : '–'}</td></tr>; })}</tbody></table></section>
      : <section class="card"><h2>Rounds</h2><p>Nothing here yet. After a round, you will see your points.</p><p class="row"><a class="btn main" href="#/practise">Practise</a></p></section>}
    <GeneralProgress />
    {ps.length > 0 && <section class="card"><h2>Your rounds</h2><ul class="log">{ps.toReversed().slice(0, all ? undefined : FEW).map(p => { const about = aboutNames(exam, p.about); return <li key={p.id} class={`part-${p.phase}`}><b><i />{nameIn(p.phase)}</b><span>{inWords(p.secs)}</span><small>{date(p.at)}{p.score && `. ${p.score[0]} of ${p.score[1]} points`}{about.length > 0 && `. ${about.join(', ')}`}</small></li>; })}</ul>
      {ps.length > FEW && <p><button type="button" class="btn" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${ps.length}`}</button></p>}</section>}
  </>;
}

const span = ([a, b]: readonly [number, number]) => (a === b ? String(a) : `${a} to ${b}`);
export function ItemExam({ exam }: { exam: Exam }) {
  const of = offered(exam.id), brief = BRIEF[exam.id], here = offeredIn(exam.bank!);
  return <>
    <Title sub={<>{exam.name}, {levelOf(of)}. <Change /></>}>About the exam</Title>
    {brief?.first && <section class="card"><h2>Read this before you choose this exam</h2>{brief.first}<p class="soft">Read on GOV.UK on {CHECKED}. There is more at the end of this page.</p></section>}
    <section class="card"><h2>For visas, settlement and citizenship</h2><p><Label of={of} /></p><p><ListLink /></p></section>
    <section class="card"><h2>The format</h2><p>{brief?.how}</p><p>The test takes about two hours. It has 65 to 75 questions of 22 types, in {inLetters(SECTIONS.length)} parts, with no break.</p>
      <ol class="parts">{SECTIONS.map(x => <li key={x.id}><b>{x.name}</b><span>{x.minutes} min</span></li>)}</ol>
      <p>You cannot go back to a question, and you hear every recording once.</p>
      <h3>The reading</h3><p>One clock runs for the whole part. It has five types of question:</p>
      <ul class="bullets">{READ_KINDS.map(k => <li key={k}>{KINDS[k].name}: {span(KINDS[k].inTest)} times{!here.includes(k) && ', not in this app yet'}</li>)}</ul></section>
    <section class="card"><h2>Marking</h2><p>A computer marks the test. For some answers, people look at the content too. You get a score from 10 to 90 for each skill, and one for the whole test, which is not the average of the four.</p>
      <p>Pearson does not publish how points become a score. So this app counts only your points in a round. It cannot tell you your score, your level or if you will pass.</p></section>
    <section class="card"><h2>What this app does not do</h2><List of={['It is not connected with Pearson, and Pearson has not checked it. All texts and questions here are invented for this app.', 'No teacher has checked the exercises. They can be easier or harder than in the real test.', 'It has no practice for the speaking, the listening or the writing of this test yet, and no whole test with a clock.']} /></section>
    <section class="card"><h2>Source</h2><p>This page is our own short summary, from Pearson’s score guide of October 2026. If something differs, the guide is right.</p><p><Out href={exam.source}>{of.provider} about this test</Out></p></section>
    <Settlement of={exam.id} />
  </>;
}
