import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { inUse, loadExam } from './lib/exams.ts';
import { soundsFor } from './lib/offline.ts';
import { Part, usePart } from './lib/part.ts';
import { noteHistory, useRoute } from './lib/router.ts';
import { applyLook, followDevice } from './lib/look.ts';
import { useStore } from './lib/store.ts';
import type { Exam, ExamId } from './lib/types.ts';
import { firstPlace } from './lib/update.ts';
import type { Chosen } from './rest.tsx';
import { Home } from './screens/Home.tsx';
import { Bar } from './ui/Bar.tsx';
import { Title } from './ui/bits.tsx';
import { Entrance } from './ui/Entrance.tsx';
import { Frame } from './ui/Frame.tsx';

applyLook(); followDevice(); noteHistory();

/** Every page but the home page. main.tsx loads it before the first render if it is needed at once, and otherwise as soon as the app is open. */
export const rest = new Part(() => import('./rest.tsx'));
export const isHome = ([page = 'home', a]: string[]) => page === 'home' && !a;

/** The content of the chosen exam. A sync can bring another choice at any time. `undefined` while it is being loaded. */
function useContent(id: ExamId | null, first: Chosen): Exam | null | undefined {
  const [got, add] = useState<ReadonlyMap<ExamId, Exam | null>>(new Map(first.id ? [[first.id, first.exam]] : []));
  useEffect(() => { soundsFor(id); if (id && !got.has(id)) void loadExam(id).then(e => add(all => new Map(all).set(id, e))); }, [id]);
  return id ? got.get(id) : null;
}

/** Until the other pages are there, which is mostly at once. */
const Coming = () => rest.failed ? <><Title>This page did not load</Title><p>Check your connection, then try again.</p><p class="row"><button type="button" class="btn main" onClick={() => location.reload()}>Try again</button></p></> : <p class="coming" role="status">Loading…</p>;

/** `first` is the content of the exam that was chosen when the page was opened. */
export function App({ first }: { first: Chosen }) {
  const state = useStore(), { theme, text } = state.settings, id = inUse(state), now = useContent(id, first), route = useRoute(), [page = 'home', a = '', b = ''] = route, key = page === 'credits' ? page : `${page}/${a}/${b}`; // a change of tab is not a new page
  const home = isHome(route), others = usePart(rest, !home);
  // A practice or a mock exam goes on with the exam that it was opened with, whatever a sync brings meanwhile. It also says which exam it belongs to.
  const opened = useRef<{ key: string; exam: Exam | null }>({ key: '', exam: null });
  if (opened.current.key !== key || !opened.current.exam) opened.current = { key, exam: now ?? null };
  const at = home ? { title: 'Home', view: <Frame key={key} page="home" scene={<Bar />}>{now === undefined ? <p role="status">Loading the exercises…</p> : <Home id={id} exam={now} />}</Frame> }
    : others ? others.place(route, key, id, now, opened.current.exam) : { title: '', view: <Frame key={key} page={page}><Coming /></Frame> };
  useLayoutEffect(applyLook, [theme, text]);
  useLayoutEffect(() => { scrollTo(0, firstPlace()); }, [key]);
  useLayoutEffect(() => { document.title = `${at.title && `${at.title} · `}Speakeasy`; }, [at.title]);
  // The entrance stays first whatever the page, so that it decides only once, on arriving, whether to show.
  return <><Entrance />{at.view}</>;
}
