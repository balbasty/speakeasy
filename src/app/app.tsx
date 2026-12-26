import { Fragment, type ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { QUIET, QuietPage, GENERAL, GeneralPage, GeneralReview, GeneralTopic, isGeneral, topicOf } from './general/pages.tsx';
import { MixPage } from './general/Mix.tsx';
import { MIXED } from './general/names.ts';
import { offered } from './lib/exams.ts';
import { PHASE } from './lib/phases.ts';
import { noteHistory, useRoute } from './lib/router.ts';
import { applyLook, followDevice } from './lib/look.ts';
import { useStore } from './lib/store.ts';
import { PHASES, phasesOf, type Exam, type Phase } from './lib/types.ts';
import { firstPlace } from './lib/update.ts';
import { Credits } from './screens/Credits.tsx';
import { ExamPage } from './screens/Exam.tsx';
import { Home } from './screens/Home.tsx';
import { MOCK, MockExam } from './screens/Mock.tsx';
import { MyTopic } from './screens/MyTopic.tsx';
import { ConversationPractice, InteractivePractice, TopicPractice } from './screens/Practice.tsx';
import { Practise } from './screens/Practise.tsx';
import { Privacy } from './screens/Privacy.tsx';
import { Progress } from './screens/Progress.tsx';
import { SettingsPage } from './screens/Settings.tsx';
import { Title } from './ui/bits.tsx';
import { Entrance } from './ui/Entrance.tsx';
import { Frame } from './ui/Frame.tsx';
import { Bar, Corner, Doorstep, Shelf, Table } from './ui/Scenes.tsx';

const PAGES: Record<string, { title: string; view: (exam: Exam | null) => ComponentChildren }> = {
  home: { title: 'Home', view: exam => <Home exam={exam} /> }, exam: { title: 'About the exam', view: exam => <ExamPage exam={exam} /> }, practise: { title: 'Practise', view: exam => <Practise exam={exam} /> }, 'my-topic': { title: 'My topic', view: exam => <MyTopic exam={exam} /> },
  progress: { title: 'Progress', view: exam => <Progress exam={exam} /> }, settings: { title: 'Settings', view: () => <SettingsPage /> }, privacy: { title: 'Privacy', view: () => <Privacy /> }, credits: { title: 'Credits', view: () => <Credits /> },
};
const SCENE: Record<string, () => ComponentChildren> = { home: () => <Bar />, 'my-topic': () => <Corner />, exam: () => <Table turn="wait" talking={false} />, progress: () => <Shelf />, privacy: () => <Doorstep /> };
const PRACTICE = { topic: TopicPractice, interactive: InteractivePractice, conversation: ConversationPractice };

/** The mock exam, and the general practice, whose addresses are looked up in the lists of the content. */
function generalPage(a: string, b: string, exam: Exam | null): { title: string; view: () => ComponentChildren } | null {
  if (a === 'quiet' && !b) return { title: QUIET.name, view: () => <QuietPage /> };
  if (a === 'mix' && !b) return { title: MIXED.name, view: () => <MixPage /> };
  if (a === 'review' && !b) return { title: 'Review', view: () => <GeneralReview /> };
  if (a === 'mock' && !b && exam) return { title: MOCK, view: () => <MockExam exam={exam} /> };
  if (!isGeneral(a)) return null;
  if (!b) return { title: GENERAL[a].name, view: () => <GeneralPage kind={a} /> };
  const topic = topicOf(a, b);
  return topic && { title: topic.name, view: () => <GeneralTopic topic={topic} /> };
}

applyLook(); followDevice(); noteHistory();

/** An old link, or one for another exam: this exam does not have the part. */
const NoPart = ({ exam, phase }: { exam: Exam; phase: Phase }) => <><Title>{PHASE[phase].name}</Title><section class="card"><p>{offered(exam.id).name} does not have this part. Its parts are: {phasesOf(exam).map(p => PHASE[p].name).join(', ')}.</p><p class="row"><a class="btn main" href="#/practise">Practise</a></p></section></>;

export function App({ exam }: { exam: Exam | null }) {
  const { palette, theme, text } = useStore().settings, [page = 'home', a = '', b = ''] = useRoute(), tabs = page === 'credits', key = tabs ? page : `${page}/${a}/${b}`; // a change of tab is not a new page
  const phase = page === 'practise' && PHASES.includes(a as Phase) ? (a as Phase) : null, found = Object.hasOwn(PAGES, page) && (!a || (phase && !b) || tabs) ? PAGES[page]! : null;
  const own = page === 'practise' ? generalPage(a, b, exam) : null;
  useLayoutEffect(applyLook, [palette, theme, text]);
  useLayoutEffect(() => { scrollTo(0, firstPlace()); document.title = `${own ? own.title : found && phase ? PHASE[phase].name : found?.title ?? 'Page not found'} · Speakeasy`; }, [key]);
  const has = phase && exam ? phasesOf(exam).includes(phase) : null, P = found && phase && has ? PRACTICE[phase] : null;
  // The entrance stays first whatever the page, so that it decides only once, on arriving, whether to show.
  return <><Entrance />{own ? <Fragment key={key}>{own.view()}</Fragment> : P ? <P key={key} exam={exam!} /> : <Frame key={key} page={found ? page : 'nothing'} scene={!found ? <Doorstep /> : SCENE[page]?.()}>{found ? (exam && phase && !has ? <NoPart exam={exam} phase={phase} /> : found.view(exam)) : <><Title>Page not found</Title><p class="row"><a class="btn main" href="#/home">Go to the home page</a></p></>}</Frame>}</>;
}
