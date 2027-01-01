import { useEffect, useRef, useState } from 'preact/hooks';
import { useCast } from '../examiner/voice.ts';
import { leastOf, practiceOf, tappedOf } from '../lib/count.ts';
import { soundsOf } from '../lib/exams.ts';
import { planOne, tappedIn, type Mock } from '../lib/mock.ts';
import { uses } from '../lib/next.ts';
import { Player, type Sound } from '../lib/player.ts';
import { go } from '../lib/router.ts';
import { linesInScript, reached, scriptOf, type Script } from '../lib/script.ts';
import { addPractice } from '../lib/state.ts';
import { store, useStore } from '../lib/store.ts';
import { asksIn, isEasy, isTapped, type Exam } from '../lib/types.ts';
import { Marked } from './Board.tsx';
import { Answers, KINDS, Letters, ScriptModel } from './Kinds.tsx';
import { MockTalk, useExam } from './MockTalk.tsx';
import { Choice, Setup } from './Practice.tsx';
import { Results, Review } from './Review.tsx';
import type { Turn } from './Talk.tsx';

const saidIn = (turns: readonly Turn[]) => turns.flatMap(t => (t.who === 'examiner' ? [t.line.id] : []));
/** An exercise for one part that follows a script. It runs like a mock exam with only this part, but with the words when they are wanted and with a way to finish at any time. */
export function ScriptPractice({ exam, phase }: { exam: Exam; phase: keyof typeof KINDS }) {
  const s = useStore(), kind = KINDS[phase], options = kind.of(exam), [pick, setPick] = useState('any'), draw = (id: string): Script => scriptOf(exam, phase, x => uses(store.state, exam, x), Math.random, id === 'any' ? undefined : id)!;
  const [script, setScript] = useState(() => draw('any')), [stage, setStage] = useState<{ turns: Turn[]; practice: string | null } | 'setup' | 'talk'>('setup'), [sound, setSound] = useState<Sound>('idle');
  const ref = useRef<Player | null>(null), on = useRef<{ sound: (s: Sound, at: number) => void; cut: () => void } | null>(null);
  const player = ref.current ??= new Player(soundsOf(exam), (x, at) => { setSound(x); on.current?.sound(x, at); }, () => on.current?.cut()), run = useExam(exam, player, () => {}), cast = useCast(exam.id, player);
  on.current = run;
  useEffect(() => () => { ref.current?.close(); ref.current = null; }, []);
  useEffect(() => { player.prepare([...linesInScript(script), ...(exam.beep ? [exam.beep] : [])].map(l => l.id)); }, [script]);
  const exit = () => go('practise'), start = (record: boolean) => { cast.begin(); run.begin(planOne(exam, script), record); setStage('talk'); };
  const done = (m: Mock) => {
    const run = m.runs[1]!, { turns } = run, about = reached(script, saidIn(turns)), practice = isTapped(phase) ? tappedOf(phase, about, tappedIn(run).map(t => t.right), run.used / 1000) : practiceOf(phase, about, turns.flatMap(t => (t.who === 'you' ? [t.secs] : [])), undefined, leastOf(exam));
    if (practice) store.update(x => addPractice(x, exam.id, practice));
    setStage({ turns, practice: practice?.id ?? null });
  };
  if (stage === 'talk') return run.mock && <MockTalk exam={exam} run={run} mock={run.mock} sound={sound} words={false} way={{ asked: false, stay: () => {}, leave: exit, exit }} form={null} solo onDone={done} />;
  const again = () => { cast.again(); setScript(draw(pick)); setStage('setup'); scrollTo(0, 0); };
  if (stage !== 'setup' && script.sets) return <Results exam={exam} phase={phase} turns={stage.turns} onExit={exit} onAgain={again}><Marked s={script} turns={stage.turns} /></Results>;
  if (stage !== 'setup') return <Review exam={exam} phase={phase} title="" turns={stage.turns} practice={stage.practice} onExit={exit} onAgain={again} extra={<Answers s={script} exam={exam} turns={stage.turns} />} model={<ScriptModel s={script} said={saidIn(stage.turns)} who={asksIn(exam)} />} />;
  return (
    <Setup exam={exam} phase={phase} onStart={start} steps={kind.steps(exam)}>
      <section class="card"><h2>{phase === 'roleplay' ? 'Situations' : 'What it is about'}</h2>
        <Choice label="Practise with" value={pick} folded={kind.choose} onChange={v => { setPick(v); setScript(draw(v)); }} options={[{ value: 'any', name: kind.any(exam), more: 'As in the exam' }, ...options.map(x => ({ value: x.id, name: x.title, more: [x.more, x.uses.some(id => uses(s, exam, id)) && 'Practised before.'].filter(Boolean).join(' ') }))]} /></section>
      {phase === 'personal' && !exam.personal?.every && !isEasy(exam) && <Letters />}
    </Setup>
  );
}
