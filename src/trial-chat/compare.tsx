import { useEffect, useRef, useState } from 'preact/hooks';
import { shuffled } from '../app/lib/talk.ts';
import type { Area } from '../app/lib/types.ts';
import { seconds } from '../page.tsx';
import { describe } from '../errors.ts';
import { Course } from './course.ts';
import type { Small } from './live.ts';
import { load, stop } from './live.ts';
import { CHATS, SOURCES } from './models.ts';
import { idOf } from './prompts.ts';
import type { Subject } from './prompts.ts';
import { ARMS, summarise } from './results.ts';
import type { Arm, Comparison, Load, Turn } from './results.ts';
import { Choose, Session } from './session.tsx';
import type { Voice } from './voice.ts';

export const nameOf = (a: Arm) => (a === 'prepared' ? 'Prepared lines' : SOURCES[a].name);
const LETTERS = ['A', 'B', 'C'], REPLIES = 5, HOLD = 3000;

interface Props { all: Subject[]; areas: readonly Area[]; small: Small; voice: Voice; /** How long loading took before, in milliseconds. */ usual: number; onOpen(running: boolean): void; onEnd(c: Comparison, loads: Load[]): void }
type State = { is: 'off'; problem?: string } | { is: 'preparing' | 'talking'; block: number } | { is: 'over'; result: Comparison };

/**
 * The same situation three times: with each large model, and with prepared lines only. The reader does not know which is which.
 * There is room for one large model at a time, so they come in blocks. For the prepared lines a large model is loaded too and
 * not used, or the short wait would tell. Replies come after an equal wait where possible.
 */
export function Compare({ all, areas, small, voice, usual, onOpen, onEnd }: Props) {
  const [subject, setSubject] = useState(all[0]!);
  const [state, setState] = useState<State>({ is: 'off' });
  const run = useRef({ id: 0, order: [] as Arm[], turns: [] as Turn[], loads: [] as Load[], slowest: 0, hold: HOLD, lot: 0, course: null as Course | null });
  useEffect(() => () => { run.current.id++; }, []);

  async function prepare(block: number) {
    const r = run.current, { id } = r, arm = r.order[block]!, from = performance.now();
    setState({ is: 'preparing', block });
    try {
      const { engine, load: l } = await load(arm === 'prepared' ? shuffled(CHATS)[0]! : arm, true, () => {});
      if (id !== r.id) return;
      if (arm !== 'prepared') r.loads.push(l);
      r.slowest = Math.max(r.slowest, l.ms);
      r.course = new Course(subject, areas, { engine: arm === 'prepared' ? null : engine, chooser: small.chooser });
      await r.course.settled();
      await new Promise(go => setTimeout(go, Math.max(0, r.slowest - (performance.now() - from))));
      if (id === r.id) setState({ is: 'talking', block });
    } catch (e) { if (id === r.id) { end(); setState({ is: 'off', problem: `Examiner ${LETTERS[block]} could not be loaded, so the comparison has ended. ${describe(e)}` }); } }
  }
  function start() { Object.assign(run.current, { id: run.current.id + 1, order: shuffled(ARMS), turns: [], loads: [], slowest: usual, hold: HOLD, lot: Math.random(), course: null }); onOpen(true); void prepare(0); }
  function end() { run.current.id++; run.current.course = null; setState({ is: 'off' }); onOpen(false); void stop(); }
  function blockEnd(block: number, turns: Turn[]) {
    const r = run.current;
    r.turns.push(...turns);
    r.hold = Math.min(10_000, Math.max(r.hold, ...turns.map(t => t.ms)));
    if (block + 1 < r.order.length) return void prepare(block + 1);
    const result = { where: idOf(subject), order: r.order, turns: r.turns };
    void stop(); onOpen(false); onEnd(result, r.loads); setState({ is: 'over', result });
  }

  const running = state.is === 'preparing' || state.is === 'talking', block = running ? state.block : 0;
  return (
    <>
      {!running && (
        <>
          <p>You have the same talk with three examiners: A, B and C. One is {SOURCES.e2b.name}, one is {SOURCES.e4b.name}, and one uses prepared lines only. You rate {REPLIES} replies of each, and see at the end who was who. Say much the same things to all three.</p>
          <p class="small">Each is loaded in turn, which takes a while. Replies wait at least {HOLD / 1000} seconds, so that the speed does not tell you who it is. The time to get ready can still be a hint: try to forget it. Only a finished comparison is saved.</p>
          <Choose all={all} value={subject} disabled={false} onPick={setSubject} />
          {state.is === 'off' && state.problem && <p class="problem" role="alert">{state.problem}</p>}
          <button type="button" class="btn main" onClick={start}>{state.is === 'over' ? 'Compare again' : 'Start comparing'}</button>
        </>
      )}
      {running && <h3>Examiner {LETTERS[block]} <span class="size">{block + 1} of {ARMS.length}</span></h3>}
      {state.is === 'preparing' && <><p role="status">Getting examiner {LETTERS[block]} ready. Please keep this tab open and in front…</p><progress aria-label={`Getting examiner ${LETTERS[block]} ready`} /></>}
      {state.is === 'talking' && run.current.course && (
        <Session key={`${run.current.id}.${block}`} course={run.current.course} arm={run.current.order[block]!} hear={small.hear} voice={voice} lot={run.current.lot}
          blind={{ hold: run.current.hold, most: REPLIES, before: run.current.turns.slice(0, REPLIES).map(t => t.you), onEnd: turns => blockEnd(block, turns) }} />
      )}
      {running && <button type="button" class="btn quiet" onClick={end}>Stop comparing</button>}
      {state.is === 'over' && <Reveal result={state.result} />}
    </>
  );
}

function Reveal({ result }: { result: Comparison }) {
  const rows = summarise({ turns: [], loads: [], failures: [], crashes: [], comparisons: [result] });
  return (
    <div role="status" data-reveal>
      <h3>Who was who</h3>
      <table>
        <thead><tr><th scope="col">Examiner</th><th scope="col">Good</th><th scope="col">Slightly off</th><th scope="col">Wrong</th><th scope="col">Not used</th><th scope="col">Usual time</th></tr></thead>
        <tbody>{result.order.map((arm, i) => { const s = rows.find(r => r.arm === arm); return s && <tr key={arm}><th scope="row">{LETTERS[i]}: {nameOf(arm)}</th><td>{s.good}</td><td>{s.off}</td><td>{s.wrong}</td><td>{s.replaced}</td><td>{seconds(s.ms)}</td></tr>; })}</tbody>
      </table>
      <p class="small">“Not used” counts replies that failed a check, so that you rated a prepared line in their place. Five replies are few: compare several times before you trust the difference.</p>
    </div>
  );
}
