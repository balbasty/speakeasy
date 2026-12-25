import type { ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { exam } from './lib/exam.ts';
import { PHASE } from './lib/phases.ts';
import { useRoute } from './lib/router.ts';
import { applyLook, followDevice } from './lib/look.ts';
import { useStore } from './lib/store.ts';
import { PHASES, type Phase } from './lib/types.ts';
import { firstPlace } from './lib/update.ts';
import { Credits } from './screens/Credits.tsx';
import { ExamPage } from './screens/Exam.tsx';
import { Home } from './screens/Home.tsx';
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

const PAGES: Record<string, { title: string; view: () => ComponentChildren }> = {
  home: { title: 'Home', view: () => <Home /> }, exam: { title: 'About the exam', view: () => <ExamPage /> }, practise: { title: 'Practise', view: () => <Practise /> }, 'my-topic': { title: 'My topic', view: () => <MyTopic /> },
  progress: { title: 'Progress', view: () => <Progress /> }, settings: { title: 'Settings', view: () => <SettingsPage /> }, privacy: { title: 'Privacy', view: () => <Privacy /> }, credits: { title: 'Credits', view: () => <Credits /> },
};
const SCENE: Record<string, () => ComponentChildren> = { home: () => <Bar />, 'my-topic': () => <Corner />, exam: () => <Table turn="wait" talking={false} />, progress: () => <Shelf />, privacy: () => <Doorstep /> };
const PRACTICE = { topic: TopicPractice, interactive: InteractivePractice, conversation: ConversationPractice };

applyLook(); followDevice();

export function App() {
  const { palette, theme, text } = useStore().settings, [page = 'home', a = ''] = useRoute(), tabs = page === 'credits', key = tabs ? page : `${page}/${a}`; // a change of tab is not a new page
  const phase = page === 'practise' && PHASES.includes(a as Phase) ? (a as Phase) : null, found = Object.hasOwn(PAGES, page) && (!a || phase || tabs) ? PAGES[page]! : null;
  useLayoutEffect(applyLook, [palette, theme, text]);
  useLayoutEffect(() => { scrollTo(0, firstPlace()); document.title = `${phase ? PHASE[phase].name : found?.title ?? 'Page not found'} · Speakeasy`; }, [key]);
  const P = phase && exam ? PRACTICE[phase] : null;
  // The entrance stays first whatever the page, so that it decides only once, on arriving, whether to show.
  return <><Entrance />{P ? <P key={key} exam={exam!} /> : <Frame key={key} page={found ? page : 'nothing'} scene={!found ? <Doorstep /> : SCENE[page]?.()}>{found ? found.view() : <><Title>Page not found</Title><p class="row"><a class="btn main" href="#/home">Go to the home page</a></p></>}</Frame>}</>;
}
