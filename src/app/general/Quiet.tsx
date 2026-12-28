import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon, plain } from '../ui/bits.tsx';
import { ANSWER_MAX, inOrder, marks } from './answers.ts';
import { shuffle, type GapItem, type PointItem, type TextItem } from './choose.ts';
import { Listen, Unheard, type Frame, type Playing } from './Speak.tsx';
import { around, clip, gapsOf, type Ask, type Gap } from './types.ts';

/** Exercises for places where one cannot speak. None of them uses the microphone, and each answer is explained. */
interface Props { playing: Playing; frame: Frame; onDone: (good: boolean | null) => void }
const useHeading = (step: unknown) => { const heading = useRef<HTMLHeadingElement>(null); useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]); return heading; };
const Next = ({ onClick }: { onClick: () => void }) => <button type="button" class="btn main" onClick={onClick}>Next</button>;
const Skip = ({ onDone }: { onDone: Props['onDone'] }) => <button type="button" class="btn" onClick={() => onDone(null)}>Skip</button>;
const Verdict = ({ good, children }: { good: boolean; children?: ComponentChildren }) => (good ? <><Icon name="tick" size={30} /> Yes{children}</> : <>Not this time</>);
const Tomorrow = () => <p class="soft">This one comes back tomorrow.</p>;

interface Option { text: string; why?: string }
const optionsOf = (a: Ask): Option[] => shuffle([{ text: a.right }, ...a.wrong.map(([text, why]) => ({ text, why }))], Math.random);
const Options = ({ of, onChoose, disabled }: { of: Option[]; onChoose: (o: Option) => void; disabled?: boolean }) => <div class="options">{of.map(o => <button key={o.text} type="button" class="btn" disabled={disabled} onClick={() => onChoose(o)}>{o.text}</button>)}</div>;
/** All the options once more, each wrong one with its reason. The words say what the colours show. */
const Answers = ({ of, right, chosen }: { of: Option[]; right: string; chosen: Option }) => <ul class="answers">{of.map(o => <li key={o.text} data-right={o.text === right}>
  {(o.text === right || o === chosen) && <small>{o.text === right && <><Icon name="tick" size={18} /> Best answer</>}{o === chosen && (o.text === right ? ', and yours' : 'Your answer')}</small>}<b>{o.text}</b>{o.why && <span>{o.why}</span>}</li>)}</ul>;

/** Somebody speaks. First find the point, then what is best to say. */
export function Understand({ item: { point: p }, playing: { player, sound }, frame, onDone }: { item: PointItem } & Props) {
  const [part, setPart] = useState<0 | 1>(0), [chosen, choose] = useState<Option | null>(null), [good, setGood] = useState(true), ask = part ? p.next : p.point, options = useMemo(() => optionsOf(ask), [part]), heading = useHeading(`${part} ${!!chosen}`);
  const question = part ? 'What is best to say now?' : p.kind === 'situation' ? 'What is the real problem?' : 'What is the main point?';
  const body = <section class="turn drill" data-step={chosen ? 'answer' : 'choose'}>
    <h1 ref={heading} tabIndex={-1}>{chosen ? <Verdict good={chosen.text === ask.right} /> : question}</h1>
    {chosen && <p class="soft">{question}</p>}
    <Unheard sound={sound} />
    <p class="row"><Listen player={player} id={clip.point(p.id)} name="Listen again" /></p>
    {chosen ? <Answers of={options} right={ask.right} chosen={chosen} /> : <Options of={options} disabled={sound === 'missing' && !part} onChoose={o => { player.stop(); choose(o); if (o.text !== ask.right) setGood(false); }} />}
    {chosen && <details><summary>Show the words</summary><p>{p.text}</p></details>}
    {chosen && !!part && !good && <Tomorrow />}
  </section>;
  return frame(body, chosen ? <Next onClick={() => { if (part) return onDone(good); setPart(1); choose(null); }} /> : sound === 'missing' && !part ? <Skip onDone={onDone} /> : <p class="soft">{part ? 'Question 2 of 2' : 'Question 1 of 2'}</p>, `${part} ${!!chosen}`);
}

/** A sentence with its gaps filled, so that the missing words stand out. */
const Whole = ({ text }: { text: string }) => { const pieces = gapsOf(text); return <p class="whole">{around(text).map((x, i) => <>{x}{pieces[i] && <b>{pieces[i]}</b>}</>)}</p>; };
/** Missing words, typed or chosen. With `id` the sentence is heard; without, there is a hint. */
function Fill({ gap, hint, id, playing: { player, sound }, frame, onDone }: { gap: Gap; hint?: string; id?: string } & Props) {
  const right = gapsOf(gap.text), pieces = around(gap.text), [typed, type] = useState(right.map(() => '')), [picking, pick] = useState(false), [answer, setAnswer] = useState<string[] | null>(null), heading = useHeading(!!answer);
  const options = useMemo(() => shuffle([right, ...gap.wrong], Math.random), []), given = answer ?? typed, each = marks(gap, right, given), good = each.every(Boolean), form = 'fill-form', silent = !!id && sound === 'missing';
  const body = <section class="turn drill" data-step={answer ? 'answer' : 'choose'}>
    <h1 ref={heading} tabIndex={-1}>{answer ? <Verdict good={good} /> : id ? 'What are the missing words?' : 'Complete the sentence'}</h1>
    {id && <><Unheard sound={sound} /><p class="row"><Listen player={player} id={id} name="Listen again" /></p></>}
    {answer ? <><Whole text={gap.text} />{!good && <p>Your answer: <b>{given.join(' … ')}</b></p>}<p>{gap.about}</p>{!good && <Tomorrow />}</>
      : <><form id={form} class="fill" autocomplete="off" onSubmit={e => { e.preventDefault(); if (typed.every(t => t.trim())) { player.stop(); setAnswer(typed); } }}>
          {pieces.map((x, i) => <>{x}{i < right.length && (picking ? <span class="blank">{'___'}</span> : <input key={i} type="text" value={typed[i]} maxLength={ANSWER_MAX} size={Math.max(8, right[i]!.length + 2)} autocapitalize="none" ref={plain} spellcheck={false} disabled={silent} aria-label={right.length > 1 ? `Gap ${i + 1} of ${right.length}` : 'Missing words'} onInput={e => { const v = e.currentTarget.value; type(t => t.map((y, j) => (j === i ? v : y))); }} />)}</>)}</form>
        {hint && <p class="soft">Use: {hint}</p>}
        {picking ? <div class="options">{options.map(o => <button key={o.join()} type="button" class="btn" disabled={silent} onClick={() => { player.stop(); setAnswer(o); }}>{o.join(' … ')}</button>)}</div> : !silent && <p class="row"><button type="button" class="btn quiet" onClick={() => pick(true)}>Show choices</button></p>}</>}
  </section>;
  return frame(body, answer ? <Next onClick={() => onDone(good)} /> : silent ? <Skip onDone={onDone} /> : picking ? <p class="soft">Tap the right words.</p> : <button type="submit" form={form} class="btn main" disabled={!typed.every(t => t.trim())}>Check</button>, String(!!answer));
}
export const Missing = ({ item, ...rest }: { item: GapItem } & Props) => <Fill gap={item.gap} id={clip.gap(item.gap.id)} {...rest} />;

/** Read and answer: choose, put in order, or write. */
export function Read({ item: { of }, ...rest }: { item: TextItem } & Props) {
  return of.type === 'write' ? <Fill gap={of} hint={of.hint} {...rest} /> : of.type === 'order' ? <Order of={of} {...rest} /> : <Choose of={of} {...rest} />;
}
function Choose({ of, frame, onDone }: { of: TextItem['of'] & { type: 'choose' } } & Props) {
  const [chosen, choose] = useState<Option | null>(null), options = useMemo(() => optionsOf(of), []), heading = useHeading(!!chosen), good = chosen?.text === of.right, gap = of.text.includes('___');
  const body = <section class="turn drill" data-step={chosen ? 'answer' : 'choose'}>
    {of.situation && <p class="cue">{of.situation}</p>}
    <h1 ref={heading} tabIndex={-1} class={gap && !chosen ? 'sentence' : ''}>{chosen ? <Verdict good={good} /> : gap ? of.text.split('___').map((x, i) => <>{i > 0 && <span class="blank"><span aria-hidden="true">___</span><span class="sr">gap</span></span>}{x}</>) : of.text}</h1>
    {chosen && (gap ? <Whole text={of.text.replace('___', `[${of.right}]`)} /> : <p class="soft">{of.text}</p>)}
    {chosen ? <Answers of={options} right={of.right} chosen={chosen} /> : <Options of={options} onChoose={choose} />}
    {chosen && !good && <Tomorrow />}
  </section>;
  return frame(body, chosen ? <Next onClick={() => onDone(good)} /> : <p class="soft">Tap the best answer.</p>, String(!!chosen));
}
/** The buttons stay where they are, so that the finger and the keyboard keep their place. A second tap takes a part out again. */
function Order({ of, frame, onDone }: { of: TextItem['of'] & { type: 'order' } } & Props) {
  const tray = useMemo(() => shuffle(of.parts.map((_, i) => i), Math.random), []), [chosen, setChosen] = useState<number[]>([]), [done, finish] = useState(false), heading = useHeading(done), good = inOrder(of.parts, chosen), built = [of.start, ...chosen.map(i => of.parts[i])].join(' ');
  const body = <section class="turn drill" data-step={done ? 'answer' : 'choose'}>
    <p class="cue">{of.situation}</p>
    <h1 ref={heading} tabIndex={-1}>{done ? <Verdict good={good} /> : 'Put the words in order'}</h1>
    {done ? <><p class="whole"><b>{[of.start, ...of.parts].join(' ')}</b></p>{!good && <p>Your answer: <b>{built}</b></p>}<p>{of.about}</p>{!good && <Tomorrow />}</>
      : <><p class="whole" role="status">{built}{chosen.length < of.parts.length && ' …'}</p><div class="tray">{tray.map(i => <button key={i} type="button" class="btn" aria-pressed={chosen.includes(i)} onClick={() => setChosen(c => (c.includes(i) ? c.filter(x => x !== i) : [...c, i]))}>{of.parts[i]}</button>)}</div></>}
  </section>;
  return frame(body, done ? <Next onClick={() => onDone(good)} /> : <button type="button" class="btn main" disabled={chosen.length < of.parts.length} onClick={() => finish(true)}>Check</button>, String(done));
}
