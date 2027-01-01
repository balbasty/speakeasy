import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { inWords } from '../lib/clock.ts';
import { offered } from '../lib/exams.ts';
import { keyOf, mark } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { WHO, asksIn, helpOf, type Exam, type Phase, type Phrase } from '../lib/types.ts';
import { Out, Title } from '../ui/bits.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import type { Turn } from './Talk.tsx';

function Playback({ take, n }: { take: Blob; n: number }) {
  const url = useMemo(() => URL.createObjectURL(take), [take]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <audio controls preload="metadata" src={url} aria-label={`Your recording ${n}`} />;
}

const LONG = 400; // letters. A text as long as this, and any recording, is shown once, although it was heard twice
/** What was said, in order, with the learner's own recordings. */
export function Turns({ turns, who = 'examiner', words = false }: { turns: Turn[]; who?: 'examiner' | 'computer'; /** Also what the app understood, where it listened to the words. Not after a mock exam. */ words?: boolean }) {
  let n = 0;
  const once = turns.filter((t, i) => t.who === 'you' || (t.line.by !== 'recording' && t.line.text.length < LONG) || turns.findIndex(x => x.who === 'examiner' && x.line.id === t.line.id) === i);
  return <ol class="turns">{once.map((t, i) => (t.who === 'examiner'
    ? <li key={i}><p class="who">{WHO[t.line.by ?? who]}{t.about && <span class="soft">, about {t.about}</span>}</p><p>{t.line.text}</p></li>
    : <li key={i} class="you"><p class="who">You <span class="soft">{inWords(t.secs)}</span></p>{t.take ? <Playback take={t.take.blob} n={++n} /> : <p class="soft">Not recorded</p>}{words && t.heard && <details class="heard"><summary>What the app understood</summary><p>{t.heard}</p><p class="soft">The app often mishears, also good English. This says nothing about your pronunciation.</p></details>}</li>))}</ol>;
}
export const Checks = ({ list, ticks, disabled, onChange }: { list: string[]; ticks: string[]; disabled: boolean; onChange: (ticks: string[]) => void }) =>
  <ul class="checks">{list.map(c => <li key={c}><label><input type="checkbox" disabled={disabled} checked={ticks.includes(c)} onChange={e => onChange(e.currentTarget.checked ? [...ticks, c] : ticks.filter(y => y !== c))} /> <span>{c}</span></label></li>)}</ul>;
export const Phrases = ({ of }: { of: Phrase[] }) => <section class="card"><h2>Useful phrases</h2><dl class="phrases">{of.map(p => <div key={p.text}><dt>{p.text}</dt><dd>{p.use}</dd></div>)}</dl></section>;

/** After a practice with things to tap, which the app has marked. */
export function Results({ exam, phase, turns, onAgain, onExit, children }: { exam: Exam; phase: Phase; turns: readonly Turn[]; onAgain: () => void; onExit: () => void; children: ComponentChildren }) {
  const taps = turns.flatMap(t => (t.who === 'you' && t.tapped ? [t.tapped] : [])), right = taps.filter(t => t.right).length;
  return (
    <Session title="" back="Practise" onLeave={onExit} scrollKey="review" actions={<><button type="button" class="btn main" onClick={onAgain}>Practise again</button><BackButton to="Practise" onClick={onExit} /></>}>
      <Title sub={taps.length ? `${right} of ${taps.length} right.` : 'You did not tap anything, so this is not counted.'} art={<Spot part={phase} />}>How did it go?</Title>
      {children}<Phrases of={helpOf(exam, phase).phrases} />
    </Session>
  );
}
/** After a practice: listen back, tick the checklist, and only then compare with a model answer. */
export function Review({ exam, phase, title, turns, practice, model, notes = [], extra, onAgain, onExit }: { exam: Exam; phase: Phase; title: string; turns: Turn[]; practice: string | null; model: ComponentChildren; notes?: string[]; extra?: ComponentChildren; onAgain: () => void; onExit: () => void }) {
  const { checklist, phrases } = helpOf(exam, phase), [ticks, setTicks] = useState<string[]>([]), [open, setOpen] = useState(false), next = useRef<HTMLHeadingElement>(null);
  const mine = turns.filter(t => t.who === 'you'), secs = mine.reduce((t, x) => t + x.secs, 0), recorded = mine.some(t => t.take);
  useEffect(() => { if (open) { next.current?.scrollIntoView({ block: 'start' }); next.current?.focus({ preventScroll: true }); } }, [open]);
  const save = () => {
    if (practice) store.update(s => mark(s, exam.id, practice, checklist.filter(c => ticks.includes(c)).map(c => keyOf(phase, c)), checklist.filter(c => !ticks.includes(c)).map(c => keyOf(phase, c))));
    setOpen(true);
  };
  return (
    <Session title={title} back="Practise" onLeave={onExit} scrollKey="review" actions={open ? <><button type="button" class="btn main" onClick={onAgain}>Practise again</button><BackButton to="Practise" onClick={onExit} /></> : <><button type="button" class="btn main" onClick={save}>Save and see a model answer</button><button type="button" class="btn quiet" onClick={() => setOpen(true)}>Skip the checklist</button></>}>
      <Title sub={mine.length ? <>You spoke for {inWords(secs)}{practice ? '.' : ', which is too short to count.'}</> : 'You did not speak this time, so this is not counted.'} art={<Spot part={phase} />}>How did it go?</Title>
      <section class="card"><h2>1. {recorded ? 'Listen to yourself' : 'What was said'}</h2>
        {recorded && <p class="soft">Your recordings are only on this page. They are deleted when you close it.</p>}
        <Turns turns={turns} who={asksIn(exam)} words />
        {notes.length > 0 && <><h3>What this part of the exam needs</h3><ul class="bullets">{notes.map(n => <li key={n}>{n}</li>)}</ul></>}
        {extra}
      </section>
      <section class="card"><h2>2. Check yourself</h2><p>Tick what you did. Be honest: only you see this.</p>
        <Checks list={checklist} ticks={ticks} disabled={open} onChange={setTicks} />
      </section>
      {open && <><section class="card"><h2 ref={next} tabIndex={-1}>3. Compare</h2><p>{turns.some(t => t.who === 'you' && t.heard) ? 'This app cannot judge your answer' : 'This app cannot understand your answer'}, so it gives no mark. Compare what you said with this example. There are many other good answers.</p>{model}</section>
        <Phrases of={phrases} />
        <p class="soft">Exam format: <Out href={exam.source}>{offered(exam.id).provider}’s exam guide</Out></p></>}
    </Session>
  );
}
