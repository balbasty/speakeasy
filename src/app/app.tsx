import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { QUIET, QuietPage, GENERAL, GeneralPage, GeneralReview, GeneralTopic, isGeneral, topicOf } from './general/pages.tsx';
import { MixPage } from './general/Mix.tsx';
import { MIXED } from './general/names.ts';
import { inUse, loadExam, offered } from './lib/exams.ts';
import { nameOf } from './lib/phases.ts';
import { soundsFor } from './lib/offline.ts';
import { noteHistory, useRoute } from './lib/router.ts';
import { applyLook, followDevice } from './lib/look.ts';
import { useStore } from './lib/store.ts';
import { PHASES, phasesOf, type Exam, type ExamId, type Phase } from './lib/types.ts';
import { firstPlace } from './lib/update.ts';
import { ChoosePage } from './screens/Choose.tsx';
import { Credits } from './screens/Credits.tsx';
import { ExamPage } from './screens/Exam.tsx';
import { Home } from './screens/Home.tsx';
import { MockExam, mockName } from './screens/Mock.tsx';
import { MyTopic } from './screens/MyTopic.tsx';
import { ConversationPractice, InteractivePractice, TopicPractice } from './screens/Practice.tsx';
import { PaperMock, PaperPractice } from './screens/Paper.tsx';
import { Practise } from './screens/Practise.tsx';
import { Privacy } from './screens/Privacy.tsx';
import { Progress } from './screens/Progress.tsx';
import { ScriptPractice } from './screens/Scripted.tsx';
import { SettingsPage } from './screens/Settings.tsx';
import { Title } from './ui/bits.tsx';
import { Entrance } from './ui/Entrance.tsx';
import { Frame } from './ui/Frame.tsx';
import { Bar, Corner, Doorstep, Shelf, Table } from './ui/Scenes.tsx';

/** The exam that is chosen, and its content. `id` is null for none, and for one that this version of the app does not have: see NoExam. */
interface Chosen { id: ExamId | null; exam: Exam | null }
const PAGES: Record<string, { title: string; view: (of: Chosen) => ComponentChildren }> = {
  home: { title: 'Home', view: of => <Home {...of} /> }, exam: { title: 'About the exam', view: of => <ExamPage exam={of.exam} /> }, practise: { title: 'Practise', view: of => <Practise exam={of.exam} /> }, 'my-topic': { title: 'My topic', view: of => <MyTopic {...of} /> },
  progress: { title: 'Progress', view: of => <Progress {...of} /> }, settings: { title: 'Settings', view: of => <SettingsPage id={of.id} /> }, choose: { title: 'Your exam', view: () => <ChoosePage /> }, privacy: { title: 'Privacy', view: () => <Privacy /> }, credits: { title: 'Credits', view: () => <Credits /> },
};
const SCENE: Record<string, () => ComponentChildren> = { home: () => <Bar />, 'my-topic': () => <Corner />, exam: () => <Table turn="wait" talking={false} />, progress: () => <Shelf />, privacy: () => <Doorstep /> };
const PRACTICE: Record<Phase, (of: { exam: Exam }) => ComponentChildren> = { topic: TopicPractice, interactive: InteractivePractice, conversation: ConversationPractice,
  personal: of => <ScriptPractice {...of} phase="personal" />, roleplay: of => <ScriptPractice {...of} phase="roleplay" />, decide: of => <ScriptPractice {...of} phase="decide" />, listening: of => <ScriptPractice {...of} phase="listening" />, talk: of => <ScriptPractice {...of} phase="talk" />, report: of => <ScriptPractice {...of} phase="report" />,
  reading: of => <PaperPractice {...of} phase="reading" />, texts: of => <PaperPractice {...of} phase="texts" />, sources: of => <PaperPractice {...of} phase="sources" />, writing: of => <PaperPractice {...of} phase="writing" /> };

/** The mock exam, and the general practice, whose addresses are looked up in the lists of the content. */
function generalPage(a: string, b: string, exam: Exam | null): { title: string; view: () => ComponentChildren } | null {
  if (a === 'quiet' && !b) return { title: QUIET.name, view: () => <QuietPage /> };
  if (a === 'mix' && !b) return { title: MIXED.name, view: () => <MixPage /> };
  if (a === 'review' && !b) return { title: 'Review', view: () => <GeneralReview /> };
  if (a === 'mock' && !b && exam) return { title: mockName(exam), view: () => <MockExam exam={exam} /> };
  if (a === 'paper' && !b && exam?.paper) return { title: mockName(exam, true), view: () => <PaperMock exam={exam} /> };
  if (!isGeneral(a)) return null;
  if (!b) return { title: GENERAL[a].name, view: () => <GeneralPage kind={a} /> };
  const topic = topicOf(a, b);
  return topic && { title: topic.name, view: () => <GeneralTopic topic={topic} /> };
}

applyLook(); followDevice(); noteHistory();

/** An old link, or one for another exam: this exam does not have the part. */
const NoPart = ({ exam, phase }: { exam: Exam; phase: Phase }) => <><Title>{nameOf(exam, phase)}</Title><section class="card"><p>{offered(exam.id).name} does not have this part. Its parts are: {phasesOf(exam).map(p => nameOf(exam, p)).join(', ')}.</p><p class="row"><a class="btn main" href="#/practise">Practise</a></p></section></>;

/** The content of the chosen exam. A sync can bring another choice at any time. `undefined` while it is being loaded. */
function useContent(id: ExamId | null, first: Chosen): Exam | null | undefined {
  const [got, add] = useState<ReadonlyMap<ExamId, Exam | null>>(new Map(first.id ? [[first.id, first.exam]] : []));
  useEffect(() => { soundsFor(id); if (id && !got.has(id)) void loadExam(id).then(e => add(all => new Map(all).set(id, e))); }, [id]);
  return id ? got.get(id) : null;
}

/** `first` is the content of the exam that was chosen when the page was opened. */
export function App({ first }: { first: Chosen }) {
  const state = useStore(), { theme, text } = state.settings, id = inUse(state), now = useContent(id, first), [page = 'home', a = '', b = ''] = useRoute(), tabs = page === 'credits', key = tabs ? page : `${page}/${a}/${b}`; // a change of tab is not a new page
  const phase = page === 'practise' && PHASES.includes(a as Phase) ? (a as Phase) : null, found = Object.hasOwn(PAGES, page) && (!a || (phase && !b) || (page === 'practise' && (a === 'mock' || a === 'paper') && !b) || tabs) ? PAGES[page]! : null;
  // A practice or a mock exam goes on with the exam that it was opened with, whatever a sync brings meanwhile. It also says which exam it belongs to.
  const opened = useRef<{ key: string; exam: Exam | null }>({ key: '', exam: null });
  if (opened.current.key !== key || !opened.current.exam) opened.current = { key, exam: now ?? null };
  const { exam } = opened.current;
  const own = page === 'practise' ? generalPage(a, b, exam) : null;
  useLayoutEffect(applyLook, [theme, text]);
  useLayoutEffect(() => { scrollTo(0, firstPlace()); document.title = `${own ? own.title : found && phase ? nameOf(exam, phase) : found?.title ?? 'Page not found'} · Speakeasy`; }, [key]);
  const has = phase && exam ? phasesOf(exam).includes(phase) : null, P = found && phase && has ? PRACTICE[phase] : null;
  // The entrance stays first whatever the page, so that it decides only once, on arriving, whether to show.
  return <><Entrance />{own ? <Fragment key={key}>{own.view()}</Fragment> : P ? <P key={key} exam={exam!} /> : <Frame key={key} page={found ? page : 'nothing'} scene={!found ? <Doorstep /> : SCENE[page]?.()}>{found ? (exam && phase && !has ? <NoPart exam={exam} phase={phase} /> : now === undefined ? <p role="status">Loading the exercises…</p> : found.view({ id, exam: now })) : <><Title>Page not found</Title><p class="row"><a class="btn main" href="#/home">Go to the home page</a></p></>}</Frame>}</>;
}
