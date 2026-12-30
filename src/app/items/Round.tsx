import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { around } from '../lib/paper.ts';
import { useGuard, useUnload } from '../lib/router.ts';
import { addPractice, prepOf, type Practice } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import type { Exam } from '../lib/types.ts';
import { LeaveQuestion } from '../screens/MockTalk.tsx';
import { Paragraphs } from '../screens/Sheets.tsx';
import { Icon, Title, plural } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { Bank, Lists, Order, Ticks } from './Controls.tsx';
import { KINDS } from './kinds.ts';
import { chosenIn, emptyIn, gapId, markOf, orderIn, pairsOf, sumIn, type Answers, type Played } from './mark.ts';
import { QUICK } from './names.ts';
import { FEWEST, MOST, answer, away, back, begin, check, checkedIn, finish, next, offeredIn, pointsIn, practiceOfRun, roundOf, stepOf, usesIn, type Filter, type Going } from './run.ts';
import type { ItemOf, Kind } from './types.ts';

/** Rounds of short items: one on the screen at a time, then what was right and why. The answers stay in the memory of this page. */

/** What to do, above an item. */
const DO: Record<Played['kind'], string> = {
  'gap-list': 'Choose the word that fits each gap.',
  'gap-bank': 'Put a word into each gap. Some words are left over.',
  order: 'Put the parts in the right order.',
  'all-right': 'Choose all the right answers. A wrong answer takes a point away.',
  'one-right': 'Choose the best answer.',
};
const HOW: Record<Played['kind'], string[]> = {
  'gap-list': ['You read a short text with gaps. Under it, each gap has four words.', 'Often one small word beside the gap decides, such as “of” or “as”.', 'Each right word is one point.'],
  'gap-bank': ['You read a short text with gaps and a list of words. Tap a gap, then a word. Or tap only a word: it goes into the next empty gap.', 'Tap a gap with a word to take the word out.', 'Each right word is one point.'],
  order: ['The parts of a text are mixed up. Move them up or down with the buttons.', 'Look for words that point back, such as “this”, “they” or “then”.', 'Two parts that belong together, one right after the other, are one point.'],
  'all-right': ['You read a text and a question. More than one answer is right, and nobody tells you how many.', 'Each right answer is one point. Each wrong one takes a point away, but you never have less than 0. So do not guess.'],
  'one-right': ['You read a short text and a question. One answer is right, and it is one point.', 'A wrong answer takes nothing away. So always choose one.'],
};
const COMES_BACK = 'A mistake comes back once, at the end of the round. That time it does not count.', NUMBERS = [FEWEST, 5, MOST] as const;

export function ItemRounds({ exam, of }: { exam: Exam; of: Kind | Filter }) {
  const bank = exam.bank!, kind = offeredIn(bank).find(k => k === of) ?? null, name = kind ? KINDS[kind].name : QUICK.name, [n, setN] = useState<number>(5), [run, setRun] = useState<Going | null>(null), count = useRef(0);
  const start = () => { count.current++; setRun(begin(roundOf(bank, of, n, usesIn(prepOf(store.state, exam.id).practices)), Date.now())); };
  if (run) return <Round key={count.current} exam={exam} title={name} first={run} onAgain={start} />;
  const info = kind && KINDS[kind], [least, most] = info?.inTest ?? [0, 0];
  return <Frame page="practise">
    <Title sub={kind ? undefined : QUICK.short} art={<Spot part={kind ?? 'mix'} />}>{name}</Title>
    <section class="card"><h2>How it works</h2><ol class="how">{(kind ? HOW[kind] : ['You see one exercise at a time. Check it, and the app shows what is right, and why.', 'Each exercise gives points, as in the test.']).map(x => <li key={x}>{x}</li>)}<li>{COMES_BACK}</li></ol>
      {info && <p class="soft">In the test this is “{info.official}”. It comes {least} or {most} times.</p>}</section>
    <section class="card start"><h2>Ready?</h2><div class="how-many"><p id="how-many">How many exercises?</p><div class="seg" role="group" aria-labelledby="how-many">{NUMBERS.map(x => <button key={x} type="button" aria-pressed={x === n} onClick={() => setN(x)}>{x}</button>)}</div></div>
      <p class="row"><button type="button" class="btn main" onClick={start}>Start</button></p>
      <p class="soft">There is no clock. Your points are saved from the third exercise on, and your answers are not.</p></section>
  </Frame>;
}

/** What was not done yet, as a question before the check. */
const emptyWords = (i: Played, n: number): string => (i.kind === 'gap-list' || i.kind === 'gap-bank' ? `${n} ${n === 1 ? 'gap is' : 'gaps are'} empty.` : i.kind === 'order' ? 'You have not moved anything.' : 'You have not chosen anything.');

function Round({ exam, title, first, onAgain }: { exam: Exam; title: string; first: Going; onAgain: () => void }) {
  const [g, set] = useState(first), [sure, setSure] = useState(false), [leaving, setLeaving] = useState(false), saved = useRef<Practice | null>(null), top = useRef<HTMLHeadingElement>(null);
  const step = stepOf(g), done = checkedIn(g).length, begun = !!step && g.stage === 'do' && !step.again && emptyIn(step.item, g.answers) < emptyIn(step.item, {}), few = done > 0 && done < FEWEST, risk = g.stage !== 'end' && (begun || few);
  const way = useGuard(risk, 'practise'); useUnload(risk);
  // Each new thing on the screen takes the focus, so that a keyboard and a screen reader begin at its top.
  useEffect(() => { top.current?.focus({ preventScroll: true }); }, [g.at, g.stage]);
  useEffect(() => { const seen = () => set(x => (document.hidden ? away(x, Date.now()) : back(x, Date.now()))); document.addEventListener('visibilitychange', seen); return () => document.removeEventListener('visibilitychange', seen); }, []);
  const change = (more: Answers) => { setSure(false); set(x => answer(x, more)); };
  if (!step) return <Ending g={g} title={title} onAgain={onAgain} onExit={way.exit} />;
  const { item, again } = step, mark = g.marks[item.id], counted = g.run.steps.filter(s => !s.again).length, later = g.run.steps.length - counted, empty = emptyIn(item, g.answers), upNext = g.run.steps[g.at + 1], last = g.stage === 'why' && !again && !!upNext?.again;
  const look = () => {
    if (empty && !sure) return setSure(true);
    const now = check(g, Date.now()); setSure(false); set(now);
    const p = again ? null : practiceOfRun(now, saved.current); if (p) { saved.current = p; store.update(s => addPractice(s, exam.id, p)); }
  };
  const go = () => set(x => next(x, Date.now())), leave = () => (risk ? setLeaving(true) : way.exit());
  const actions = g.stage === 'do' ? <><p class="ask-first" role="status">{sure && `${emptyWords(item, empty)} Check anyway?`}</p><button type="button" class="btn main" onClick={look}>{sure ? 'Check anyway' : 'Check'}</button></>
    : last ? <><button type="button" class="btn main" onClick={go}>Repeat {plural(later, 'mistake')}</button><button type="button" class="btn" onClick={() => set(finish)}>End the round</button></>
    : <button type="button" class="btn main" onClick={go}>{upNext ? 'Next' : 'End the round'}</button>;
  return <><Session title={title} onLeave={leave} aside={<p class="timer">{again ? 'Again' : `${g.at + 1} of ${counted}`}</p>} actions={actions} scrollKey={`${g.at} ${g.stage}`}>
    {g.stage === 'do' ? <div key={g.at}><header class="item-head"><h1 ref={top} tabIndex={-1}>{item.title}</h1><p>{DO[item.kind]}</p></header><Control item={item} answers={g.answers} onAnswer={change} /></div>
      : <Why key={`why ${g.at}`} item={item} answers={g.answers} top={top} again={!!again} back={!again && !!mark && mark.points < mark.of} />}
  </Session>
    {(leaving || way.asked) && <LeaveQuestion title="Leave this round?" way={{ ...way, stay: () => { setLeaving(false); way.stay(); } }}>{few ? 'Points are saved from the third exercise on. If you leave now, nothing of this round is kept.' : done ? 'The points so far are saved. Your answer here is not checked yet, and it will be lost.' : 'Your answer is not checked yet, and it will be lost.'}</LeaveQuestion>}</>;
}

function Control({ item, ...rest }: { item: Played; answers: Answers; onAnswer: (more: Answers) => void }) {
  return item.kind === 'order' ? <Order item={item} {...rest} /> : item.kind === 'gap-bank' ? <Bank item={item} {...rest} /> : item.kind === 'gap-list' ? <Lists item={item} {...rest} /> : <Ticks item={item} {...rest} />;
}

/* ---------- Afterwards ---------- */
/** Right or wrong in words and with a sign. Why something is wrong is there at once, and the rest is folded. */
const Line = ({ right, head, says, children, more }: { right: boolean; head: ComponentChildren; says: ComponentChildren; children?: ComponentChildren; more?: ComponentChildren }) => <li class={right ? 'right' : 'wrong'}><p>{head}</p><p class="msg"><Icon name={right ? 'tick' : 'close'} size={20} /> <span>{says}</span></p>{right ? <details><summary>Why</summary>{children}{more}</details> : <>{children}{more}</>}</li>;
function Why({ item, answers, top, again, back }: { item: Played; answers: Answers; top: { current: HTMLHeadingElement | null }; again: boolean; back: boolean }) {
  const m = markOf(item, answers);
  return <><header class="item-head"><h1 ref={top} tabIndex={-1}>{m.points === m.of ? 'All right' : m.points ? 'Partly right' : 'Not right'}</h1><p><b>{item.title}.</b> {sumIn(m, !!KINDS[item.kind].minus)} {m.of === 1 ? 'point' : 'points'}{again ? ', not counted this time' : ''}.{back && ' This one comes back at the end of the round.'}</p></header>
    {item.kind === 'order' ? <Pairs item={item} answers={answers} /> : item.kind === 'gap-list' || item.kind === 'gap-bank' ? <Gaps item={item} answers={answers} /> : <Chosen item={item} answers={answers} />}</>;
}
/** Each answer that could be chosen: whether it is right, whether it was chosen, and why. */
function Chosen({ item, answers }: { item: ItemOf<'all-right' | 'one-right'>; answers: Answers }) {
  const chosen = chosenIn(item, answers);
  return <><section class="card"><h2>{item.ask}</h2><ol class="results">{item.options.map((o, k) => { const mine = chosen[k]!, yes = !!o.correct; return <Line key={k} right={mine === yes} head={o.text} says={yes ? (mine ? <><b>Right.</b> You chose it.</> : <><b>This is {item.kind === 'one-right' ? 'the' : 'a'} right answer.</b> You did not choose it.</>) : mine ? <><b>Not right.</b> You chose it.</> : 'Not right, and you did not choose it.'}><p>{o.why}</p>{o.proof && <p>The text: “{o.proof}”</p>}</Line>; })}</ol></section>
    <section class="card flat"><details><summary>Read the text again</summary><Paragraphs text={item.text} /></details></section></>;
}
function Gaps({ item, answers }: { item: ItemOf<'gap-list' | 'gap-bank'>; answers: Answers }) {
  return <><section class="card flat"><h2 class="sr">Your answers</h2><ol class="results">{item.gaps.map((gap, k) => {
    const mine = answers[gapId(item, k + 1)] ?? '', right = mine === gap.answer, not = 'not' in gap ? gap.not : null, others = not ? Object.entries(not).filter(([w]) => right || w !== mine) : [];
    const against = mine && !right ? not?.[mine] ?? (item.kind === 'gap-bank' ? item.spares.find(s => s.word === mine)?.why : undefined) : undefined;
    return <Line key={k} right={right} head={<><b>{k + 1}.</b> {around(item.text, k + 1).join('…').replace('….', '…')}</>} says={right ? <><b>Right.</b> “{mine}”</> : <><b>{mine ? 'Not right.' : 'No answer.'}</b> {mine && <>You: “{mine}”. </>}Answer: <b>“{gap.answer}”</b>.</>}
      more={others.length > 0 && (right ? <Others of={others} /> : <details><summary>The other words</summary><Others of={others} /></details>)}>{against && <p>“{mine}”: {against}</p>}<p>{against && `“${gap.answer}”: `}{gap.why}</p></Line>; })}</ol>
    {item.kind === 'gap-bank' && <details><summary>The words that are left over</summary><Others of={item.spares.map(s => [s.word, s.why])} /></details>}</section>
    <section class="card flat"><details><summary>Read the whole text</summary><Paragraphs text={item.text} put={n => <b key={n} class="put">{item.gaps[n - 1]!.answer}</b>} /></details></section></>;
}
const Others = ({ of }: { of: [string, string][] }) => <ul class="bullets">{of.map(([w, why]) => <li key={w}>“{w}”: {why}</li>)}</ul>;

/** The order of the learner, with the pairs that stand together. If something is wrong, the right order follows, and each pair that was missed has its reason. */
function Pairs({ item, answers }: { item: ItemOf<'order'>; answers: Answers }) {
  const shown = orderIn(item, answers), { pairs } = pairsOf(shown), whole = pairs.every(Boolean), stood = new Set(shown.slice(1).flatMap((p, i) => (pairs[i] ? [p] : [])));
  const right = <ol class="order">{item.parts.map((text, i) => <li key={i}><p>{text}</p>{i > 0 && (whole || !stood.has(i)) && <p class="because">{item.links[i - 1]}</p>}</li>)}</ol>;
  return whole ? right : <><h2>Your order</h2><ol class="order">{shown.map((p, i) => <li key={p}><p>{item.parts[p]}</p>{pairs[i] && <p class="join">Right pair with the next part</p>}</li>)}</ol><h2>The right order</h2>{right}</>;
}

function Ending({ g, title, onAgain, onExit }: { g: Going; title: string; onAgain: () => void; onExit: () => void }) {
  const items = checkedIn(g), marks = items.map(i => g.marks[i.id]!), [points, of] = pointsIn(marks);
  return <Session title={title} back="Practise" onLeave={onExit} scrollKey="end" actions={<><button type="button" class="btn main" onClick={onAgain}>Another round</button><BackButton to="Practise" onClick={onExit} /></>}>
    <Title sub={<><b>{points} of {of} points</b> in {plural(items.length, 'exercise')}.</>}>End of the round</Title>
    <section class="card"><h2>Your exercises</h2><ol class="results">{items.map((i, k) => { const m = marks[k]!; return <li key={i.id} class={m.points === m.of ? 'right' : 'wrong'}><p><b>{i.title}</b></p><p class="msg"><Icon name={m.points === m.of ? 'tick' : 'close'} size={20} /> <span>{sumIn(m, !!KINDS[i.kind].minus)} {m.of === 1 ? 'point' : 'points'}{title === QUICK.name && `. ${KINDS[i.kind].name}`}</span></p></li>; })}</ol></section>
    <p class="soft">These points are only for this round. They are not a PTE score, and they do not say if you will pass.</p>
  </Session>;
}
