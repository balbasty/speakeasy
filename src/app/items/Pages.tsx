import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { GeneralProgress } from '../general/pages.tsx';
import { inWords } from '../lib/clock.ts';
import { aboutNames, levelOf, offered } from '../lib/exams.ts';
import { inLetters, inList } from '../lib/phases.ts';
import { inHours } from '../lib/whole.ts';
import { prepOf, type State } from '../lib/state.ts';
import { possible } from '../examiner/answers.ts';
import { useStore } from '../lib/store.ts';
import type { Exam } from '../lib/types.ts';
import { Out, Title, date, plural } from '../ui/bits.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BRIEF, Settlement } from '../screens/brief.tsx';
import { CHECKED, Change, Label, ListLink, OtherLevels } from '../screens/Choose.tsx';
import { List } from '../screens/Exam.tsx';
import type { Group } from '../screens/Practise.tsx';
import type { Skill } from '../../config.ts';
import { EASY, easyDoor } from './easy.ts';
import { formOf, often, placeOf } from './forms.ts';
import { KINDS, isTimed, sectionsHere, skillsOfBank, touchedIn } from './kinds.ts';
import type { Played } from './mark.ts';
import { BOTH_MIX, HEARD_MIX, QUICK, SAID_MIX, frontOf, isWhole, mockNameOf, type Mock } from './names.ts';
import { offeredIn } from './run.ts';
import { hasSaidMix, spokenIn, type Spoken } from './say.ts';
import { writtenIn, type Written } from './text.ts';
import { HEAR_KINDS, KIND_IDS, MIXED, READ_KINDS, SAY_KINDS, type Kind } from './types.ts';

/** The pages about an exam of many short items. The other exams have theirs in screens/. */

const SHORT: Record<Played['kind'] | Written['kind'] | Spoken['kind'], string> = {
  intro: 'About you. It does not count.',
  'read-aloud': 'A short text to read.',
  repeat: 'A sentence, word for word.',
  figure: 'A graph, a table or a process.',
  picture: 'A place, and people who do something.',
  retell: 'A talk of a minute and a half.',
  'hear-answer': 'A short story, and three questions about it.',
  'short-answer': 'A question that you hear once.',
  discussion: 'Three people. Who thinks what?',
  situation: 'What you say to one person.',
  'gap-list': 'A text with gaps, and four words for each.',
  'gap-bank': 'A short text, and one list of words for all its gaps.',
  order: 'Mixed-up parts of a text. Move them up or down.',
  'all-right': 'A text and a question with two or three right answers.',
  'one-right': 'A text and a question with one right answer.',
  'hear-gaps': 'A talk, and its text with gaps. Write what you hear.',
  'hear-end': 'The last words are missing. Choose them.',
  spot: 'A talk, and a text in which a few words are different.',
  dictation: 'One sentence. Write all its words.',
  'hear-all': 'A talk and a question with two or three right answers.',
  'hear-one': 'A talk and a question with one right answer.',
  'hear-summary': 'A talk and four summaries. Only one is right.',
  'sum-text': 'A text of about 250 words. Say what matters in one sentence.',
  essay: 'A question, and 200 to 300 words about it.',
  'sum-heard': 'A talk that you hear once. Then write 50 to 70 words.',
};
/** Where a test tells a story, and not a talk. */
const TELL = 'A short story, in your own words.';
/** The mixes, and what each can have. All of them are stored as `mixed`, so the items of a round tell which one it was. */
const MIXES = { said: SAID_MIX, read: QUICK, heard: HEARD_MIX, both: BOTH_MIX };
type Mix = keyof typeof MIXES;
const mixOf = (bank: Exam['bank'], about: readonly string[]): Mix => { const needs = about.flatMap(id => { const i = bank?.find(x => x.id === id); return i ? [KINDS[i.kind].needs] : []; }), heard = needs.map(n => !!n.sound); return needs.some(n => n.mic) ? 'said' : !heard.includes(true) ? 'read' : heard.includes(false) ? 'both' : 'heard'; };
/** The rounds that this version knows, the newest last. */
const roundsIn = (s: State, exam: Exam) => prepOf(s, exam.id).practices.filter(p => p.phase === MIXED || (KIND_IDS as readonly string[]).includes(p.phase)).map(p => ({ ...p, what: p.phase === MIXED ? mixOf(exam.bank, p.about) : p.phase as Kind }));
const isMix = (k: Kind | Mix): k is Mix => Object.hasOwn(MIXES, k), nameIn = (k: Kind | Mix) => (isMix(k) ? MIXES[k].name : KINDS[k].name);

/** By skill, in the order of the test. With so many kinds, each has one line: what it is, and when it was last practised once it was. */
export function itemGroups(s: State, exam: Exam): Group[] {
  const { easy } = formOf(exam), done = roundsIn(s, exam), here = offeredIn(exam), door = (what: keyof typeof SHORT | Mix, path: string = what) => { const p = done.findLast(x => x.what === what); return { path: `quick${path && `/${path}`}`, name: nameIn(what), text: (easy && easyDoor(what)) || (isMix(what) ? MIXES[what].short : what === 'retell' && placeOf(formOf(exam), what).story ? TELL : SHORT[what]), note: p ? `Last practised on ${date(p.at)}.` : '', art: <Spot part={isMix(what) ? 'mix' : what} /> }; };
  const heard = here.filter(k => KINDS[k].needs.sound).map(k => door(k)), read = here.filter(k => !KINDS[k].needs.sound).map(k => door(k)), written = writtenIn(exam).map(k => door(k)), spoken = spokenIn(exam).map(k => door(k)), { tests } = formOf(exam), one = !tests.includes('reading'), all: Group[] = [ // `one`: nothing is read or written, and whoever speaks has listened first
    { id: 'speaking', name: one ? 'Speaking and listening' : 'Speaking', skills: one ? tests : ['speaking'], about: easy ? EASY.group : `${one ? 'You listen or look, and then you speak. ' : ''}The app does not mark what you say. It also works without a microphone.`, doors: [...(hasSaidMix(exam) ? [door('said', 'speaking')] : []), ...spoken] }, { id: 'writing', name: 'Writing', skills: ['writing'], about: 'No microphone. The app does not mark your texts.', doors: written },
    { id: 'reading', name: 'Reading', skills: ['reading'], about: 'No microphone and no sound.', doors: read.length ? [door('read', ''), ...read] : [] }, { id: 'listening', name: 'Listening', skills: ['listening'], about: 'No microphone. Use headphones.', doors: heard.length ? [door('heard', 'listening'), ...heard, ...(read.length ? [door('both')] : [])] : [] }];
  const sections = sectionsHere(exam), whole = isWhole(exam), countOf = (x: (typeof sections)[number]) => x.blocks.reduce((n, b) => n + b.count, 0), timed = (of: Mock, minutes: number, text: string): Group['doors'][number] => ({ path: of === 'all' ? 'mock' : `mock/${of}`, name: mockNameOf(exam, of), text, note: `About ${inHours(whole ? minutes : Math.round(minutes / 5) * 5)}.`, art: <Spot part="mock" /> });
  if (sections.length) all.push({ id: 'mock', name: whole ? 'The whole test' : 'Mock exams', about: easy ? EASY.test.about : whole ? 'With a clock, and no hints.' : 'With the clocks of the test, and no hints.', doors: [...(isTimed(exam, 'all') ? [timed('all', sections.reduce((n, x) => n + x.minutes, 0), whole ? `${countOf(sections[0]!)} exercises. ${easy ? EASY.test.after : 'Afterwards you look back.'}` : 'All three parts, one after the other.')] : []), ...(whole ? [] : sections.map(x => timed(x.id, x.minutes, `${countOf(x)} exercises. Afterwards you look back.`)))] });
  return all.filter(g => g.doors.length).map(g => ({ ...g, tight: true }));
}

/** Every kind that can be practised here. */
const hereIn = (exam: Exam): Kind[] => [...offeredIn(exam), ...writtenIn(exam), ...spokenIn(exam)];
const FEW = 10;
export function ItemProgress({ exam }: { exam: Exam }) {
  const s = useStore(), ps = roundsIn(s, exam), [all, setAll] = useState(false), secs = ps.reduce((n, p) => n + p.secs, 0);
  const { tests, score } = formOf(exam), here = hereIn(exam), rows = ([...KIND_IDS, 'said', 'read', 'heard', 'both'] as const).filter(k => ps.some(p => p.what === k) || here.some(x => x === k) || (k === 'read' && tests.includes('reading')) || (k === 'said' && hasSaidMix(exam)) || (k === 'heard' && offeredIn(exam).some(x => KINDS[x].needs.sound)));
  return <>
    <Title sub={`What you practised. This is not ${score}, and it does not say if you will pass.`}>Progress</Title>
    {ps.length > 0 ? <section class="card"><h2>So far</h2><p><b>{inWords(secs)}</b> in {plural(ps.length, 'round')}</p>
      <table><thead><tr><th scope="col">Exercise</th><th scope="col" class="nums">Rounds</th><th scope="col" class="nums">Points</th></tr></thead><tbody>{rows.map(k => { const own = ps.filter(p => p.what === k), [a, b] = own.reduce(([x, y], p) => [x + (p.score?.[0] ?? 0), y + (p.score?.[1] ?? 0)], [0, 0]); return <tr key={k}><th scope="row" class={`part-${isMix(k) ? MIXED : k}`}><i />{nameIn(k)}</th><td>{own.length}</td><td class="nums">{b ? `${a} of ${b}` : '–'}</td></tr>; })}</tbody></table>{here.includes('hear-answer') && <p class="soft">In “{KINDS['hear-answer'].name}”, only typed answers give points, because the app checks those. What you said, you check yourself.</p>}</section>
      : <section class="card"><h2>Rounds</h2><p>Nothing here yet. After a round, you will see it here.</p><p class="row"><a class="btn main" href="#/practise">Practise</a></p></section>}
    <GeneralProgress />
    {ps.length > 0 && <section class="card"><h2>Your rounds</h2><ul class="log">{ps.toReversed().slice(0, all ? undefined : FEW).map(p => { const about = aboutNames(exam, p.about); return <li key={p.id} class={`part-${p.phase}`}><b><i />{nameIn(p.what)}</b><span>{inWords(p.secs)}</span><small>{date(p.at)}{p.score && `. ${p.score[0]} of ${p.score[1]} ${p.phase === 'hear-answer' ? 'typed answers right' : 'points'}`}{p.ticked.length + p.missed.length > 0 && (p.phase === 'hear-answer' ? `. By your own check, ${p.ticked.length} of ${p.ticked.length + p.missed.length} right` : `. ${p.ticked.length} of ${p.ticked.length + p.missed.length} ticked`)}{p.words !== undefined && `. ${plural(p.words, 'word')}`}{about.length > 0 && `. ${about.join(', ')}`}</small></li>; })}</ul>
      {ps.length > FEW && <p><button type="button" class="btn" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${ps.length}`}</button></p>}</section>}
  </>;
}

const NOT_YET = ', not in this app yet';
/** The list of kinds on the page about the exam: what each is called here, and how often it comes. */
const Kinds = ({ exam, of }: { exam: Exam; of: readonly Kind[] }) => { const { kinds } = formOf(exam), here = hereIn(exam); return <ul class="bullets">{of.map(k => { const p = kinds[k]; return p && <li key={k}>{KINDS[k].name}: {often(p)}{!here.includes(k) && NOT_YET}</li>; })}</ul>; };
/** Much is the same at A1 and A2, and it is said in easy words. */
const easySaid = (level: 'A1' | 'A2', own: string, limits: readonly string[], source: string): Said => ({
  Format: ({ exam }) => <><p>The test takes about {frontOf(exam).sections[0]!.minutes} minutes. There is no break. It is a test of speaking and listening. It has {inLetters(Object.keys(formOf(exam).kinds).length)} kinds of question:</p>
      <Kinds exam={exam} of={SAY_KINDS} />
      <p>You hear everything one time. You record each answer one time. You cannot go back.</p>
      <p>You get a board and a pen. You can write words on it while you listen.</p>
      <p>You must be over 18. There is one test for level A1, one for A2 and one for B1. Book the test for level {level}.</p></>,
  Marking: () => <><p>A computer checks your answers. You pass or you do not pass. There is one result for speaking and listening together.</p>
      <p>Speak clearly, and do not stop for a long time. Do what the task says.</p>
      <p>The result usually comes after two days. Sometimes it takes five days. If you do not pass, you can take the test again.</p>
      <p>Pearson does not say what you need to pass. So we cannot tell you if you will pass.</p></>,
  own, limits, source,
  plain: () => [`We do not work with Pearson, and Pearson did not check this app. We wrote all the ${own}.`, 'No teacher checked the exercises. The real test can be easier or harder.', `The app cannot hear if you speak well.${possible() ? ' It can show you the words that it heard, but it often makes mistakes.' : ''}`, ...limits, 'A computer made the voices, and they sound British. In the real test, people also speak in other ways.', 'The general practice in this app is for levels B1 and B2. It is harder than your test.'],
});
/** What the page says about one test. `limits`: what the app does not do, beside what is true of each of these exams. `own`: what we have invented for it. */
interface Said { Format: (of: { exam: Exam }) => ComponentChildren; Marking: () => ComponentChildren; own: string; limits: readonly string[]; /** In place of what is said of each of these exams. */ plain?: () => readonly string[]; source: string }
const SAID: Readonly<Record<string, Said>> = {
  'pte-academic': {
    Format: ({ exam }) => <><p>The test takes about two hours. It has 65 to 75 questions of 22 types, in {inLetters(frontOf(exam).sections.length)} parts, with no break.</p>
      <ol class="parts">{frontOf(exam).sections.map(x => <li key={x.id}><b>{x.name}</b><span>{x.minutes} min</span></li>)}</ol>
      <p>You cannot go back to a question, and you hear every recording once.</p>
      <h3>The speaking and the writing</h3><p>It has ten types of question. The first one does not count. In most of the others you hear or see something, get up to 40 seconds to prepare, and speak into the microphone. The last two are writing: ten minutes for each summary, and twenty for the essay.</p>
      <Kinds exam={exam} of={SAY_KINDS} />
      <h3>The reading</h3><p>One clock runs for the whole part. It has five types of question:</p>
      <Kinds exam={exam} of={READ_KINDS} />
      <h3>The listening</h3><p>It has eight types of question:</p>
      <Kinds exam={exam} of={HEAR_KINDS} /></>,
    Marking: () => <><p>A computer marks the test. For some answers, people look at the content too. You get a score from 10 to 90 for each skill, and one for the whole test, which is not the average of the four.</p>
      <p>Pearson does not publish how points become a score. So this app counts only your points in a round, and it does not mark what you say or write. It cannot tell you your score, your level or if you will pass.</p></>,
    own: 'texts, questions and figures', limits: ['In a mock exam, the number of exercises and some of the clocks are our choice. Its first page says which.'],
    source: 'This page is our own short summary, from Pearson’s score guide of October 2026. If something differs, the guide is right.',
  },
  'pte-home-b1': {
    Format: ({ exam }) => <><p>The test takes about {frontOf(exam).sections[0]!.minutes} minutes, with no break. It tests speaking and listening together, and has four types of question:</p>
      <Kinds exam={exam} of={SAY_KINDS} />
      <p>You hear every recording once. You cannot record an answer again, or go back to a question. You can take notes on a board that you wipe clean.</p>
      <p>You must be over 18. A test at level B1 is separate from those at levels A1 and A2, so book the right one.</p></>,
    Marking: () => <><p>A computer marks the test. Pearson says that people take part too, but not in what. The only results are pass and fail, for speaking and listening together.</p>
      <p>Long pauses and unclear words can cost marks. So can an answer that does not do what the task says.</p>
      <p>The result usually comes within two days, and can take up to five. If you do not pass, you can take the test again after you have your result.</p>
      <p>Pearson does not publish what you need to pass. So this app cannot tell you if you would.</p></>,
    own: 'sentences, stories and pictures', limits: ['In the mock exam, the order of the exercises is that of Pearson’s page. We do not know if the test always keeps to it.', 'It does not know how much time you get to repeat a sentence, to describe a picture or to answer a question, because Pearson does not publish it. The times here are our choice.'],
    source: 'This page is our own short summary, from Pearson’s website in December 2026. How often some questions come is from its specification of June 2022, which is older. If something differs, Pearson is right.',
  },
  'pte-home-a1': easySaid('A1', 'sentences, conversations and pictures', ['We chose the time to speak. Pearson says only that you have 25 seconds to get ready for a picture.', 'The mock exam has the same order as Pearson’s page. We do not know if the real test always has this order.'], 'We wrote this page in our own words. The facts are from Pearson’s website in December 2026. Its specification of June 2022 says that there is one question after each conversation. If Pearson says something else now, Pearson is right.'),
  'pte-home-a2': easySaid('A2', 'sentences, stories and pictures', ['We chose the times in this app. Pearson does not say how long you can speak at level A2.', 'The mock exam has the same order as Pearson’s page. We do not know if the real test always has this order.'], 'We wrote this page in our own words. The facts are from Pearson’s website in December 2026. How often pictures and stories come is also in its specification of June 2022. That says that you tell a story again. If Pearson says something else now, Pearson is right.'),
};
export function ItemExam({ exam }: { exam: Exam }) {
  const of = offered(exam.id), brief = BRIEF[exam.id], { tests } = formOf(exam), { Format, Marking, own, limits, plain, source } = SAID[exam.id]!, heard = hereIn(exam).some(k => KINDS[k].needs.sound), whole = skillsOfBank(exam), some = touchedIn(exam).filter(x => !whole.includes(x)), none = tests.filter(x => !whole.includes(x) && !some.includes(x)), named = (of: readonly Skill[], and = 'and') => inList(of.map(x => `the ${x}`)).replace(' and ', ` ${and} `);
  const lacks = [...(none.length ? [`no practice for ${named(none, 'or')} of this test yet`] : []), ...(some.length ? [`only a part of ${named(some)}`] : [])];
  return <>
    <Title sub={<>{exam.name}, {levelOf(of)}. <Change /> <OtherLevels of={of} /></>}>About the exam</Title>
    {brief?.first && <section class="card"><h2>Read this before you choose this exam</h2>{brief.first}<p class="soft">Read on GOV.UK on {brief.read ?? CHECKED}. There is more at the end of this page.</p></section>}
    <section class="card"><h2>For visas, settlement and citizenship</h2><p><Label of={of} /></p><p><ListLink /></p></section>
    <section class="card"><h2>The format</h2><p>{brief?.how}</p><Format exam={exam} /></section>
    <section class="card"><h2>Marking</h2><Marking /></section>
    <section class="card"><h2>What this app does not do</h2><List of={plain ? [...plain(), ...(lacks.length ? [`It has ${lacks.join(', and ')}.`] : [])] : [`It is not connected with Pearson, and Pearson has not checked it. All ${own} here are invented for this app.`, 'No teacher has checked the exercises. They can be easier or harder than in the real test.', ...(spokenIn(exam).length && possible() ? ['It cannot judge how you speak. It can show what it heard in a recording, but that is experimental and often wrong.'] : []), ...(lacks.length ? [`It has ${lacks.join(', and ')}.`] : []), ...limits, ...(heard ? ['The voices are made by a computer, and they are British. In the real test you hear people with different accents.'] : [])]} /></section>
    <section class="card"><h2>Source</h2><p>{source}</p><p><Out href={exam.source}>{of.provider} about this test</Out></p></section>
    <Settlement of={exam.id} />
  </>;
}
