import type { ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { exam } from './lib/exam.ts';
import { PHASE } from './lib/phases.ts';
import { useRoute } from './lib/router.ts';
import { applyLook } from './lib/look.ts';
import { useStore } from './lib/store.ts';
import { PHASES, type Phase } from './lib/types.ts';
import { firstPlace } from './lib/update.ts';
import { ExamPage } from './screens/Exam.tsx';
import { Home } from './screens/Home.tsx';
import { MyTopic } from './screens/MyTopic.tsx';
import { ConversationPractice, InteractivePractice, TopicPractice } from './screens/Practice.tsx';
import { Practise } from './screens/Practise.tsx';
import { Privacy } from './screens/Privacy.tsx';
import { Progress } from './screens/Progress.tsx';
import { Settings } from './screens/Settings.tsx';
import { Title } from './ui/bits.tsx';
import { Entrance } from './ui/Entrance.tsx';
import { Frame } from './ui/Frame.tsx';
import { Bar, Corner } from './ui/Scenes.tsx';

const PAGES: Record<string, { title: string; view: () => ComponentChildren }> = {
  home: { title: 'Home', view: () => <Home /> }, exam: { title: 'About the exam', view: () => <ExamPage /> }, practise: { title: 'Practise', view: () => <Practise /> }, 'my-topic': { title: 'My topic', view: () => <MyTopic /> },
  progress: { title: 'Progress', view: () => <Progress /> }, settings: { title: 'Settings', view: () => <Settings /> }, privacy: { title: 'Privacy', view: () => <Privacy /> },
};
const SCENE: Record<string, () => ComponentChildren> = { home: () => <Bar />, 'my-topic': () => <Corner /> };
const PRACTICE = { topic: TopicPractice, interactive: InteractivePractice, conversation: ConversationPractice };

applyLook();

export function App() {
  const { theme, text } = useStore().settings, [page = 'home', a = ''] = useRoute(), key = `${page}/${a}`;
  const phase = page === 'practise' && PHASES.includes(a as Phase) ? (a as Phase) : null, found = Object.hasOwn(PAGES, page) && (!a || phase) ? PAGES[page]! : null;
  useLayoutEffect(applyLook, [theme, text]);
  useLayoutEffect(() => { scrollTo(0, firstPlace()); document.title = `${phase ? PHASE[phase].name : found?.title ?? 'Page not found'} · Speakeasy`; }, [key]);
  if (phase && exam) { const P = PRACTICE[phase]; return <P key={key} exam={exam} />; }
  return <><Entrance /><Frame key={key} page={page} scene={Object.hasOwn(SCENE, page) ? SCENE[page]!() : undefined}>{found ? found.view() : <><Title>Page not found</Title><p class="row"><a class="btn main" href="#/home">Go to the home page</a></p></>}</Frame></>;
}
