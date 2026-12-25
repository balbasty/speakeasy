import type { ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { exam } from './lib/exam.ts';
import { PHASE } from './lib/phases.ts';
import { useRoute } from './lib/router.ts';
import { store, useStore } from './lib/store.ts';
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
import { Frame } from './ui/Frame.tsx';

const PAGES: Record<string, { title: string; view: () => ComponentChildren }> = {
  home: { title: 'Home', view: () => <Home /> }, exam: { title: 'About the exam', view: () => <ExamPage /> }, practise: { title: 'Practise', view: () => <Practise /> }, 'my-topic': { title: 'My topic', view: () => <MyTopic /> },
  progress: { title: 'Progress', view: () => <Progress /> }, settings: { title: 'Settings', view: () => <Settings /> }, privacy: { title: 'Privacy', view: () => <Privacy /> },
};
const PRACTICE = { topic: TopicPractice, interactive: InteractivePractice, conversation: ConversationPractice };

const dark = matchMedia('(prefers-color-scheme: dark)');
function applyLook() {
  const { theme, text } = store.state.settings, d = document.documentElement.dataset;
  d.theme = theme === 'system' ? (dark.matches ? 'dark' : 'light') : theme;
  d.text = text;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', d.theme === 'dark' ? '#0a1713' : '#f6f0e2');
}
applyLook();
dark.addEventListener('change', applyLook);

export function App() {
  const { theme, text } = useStore().settings, [page = 'home', a = ''] = useRoute(), key = `${page}/${a}`;
  const phase = page === 'practise' && PHASES.includes(a as Phase) ? (a as Phase) : null, found = Object.hasOwn(PAGES, page) && (!a || phase) ? PAGES[page]! : null;
  useLayoutEffect(applyLook, [theme, text]);
  useLayoutEffect(() => { scrollTo(0, firstPlace()); document.title = `${phase ? PHASE[phase].name : found?.title ?? 'Page not found'} · Speakeasy`; }, [key]);
  if (phase && exam) { const P = PRACTICE[phase]; return <P key={key} exam={exam} />; }
  return <Frame key={key} page={page}>{found ? found.view() : <><Title>Page not found</Title><p class="row"><a class="btn main" href="#/home">Go to the home page</a></p></>}</Frame>;
}
