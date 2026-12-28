import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { GAP_MAX, TEXT_MAX, fits, marksOf, toggled, wordCount, type Answers } from '../lib/paper.ts';
import { inLetters } from '../lib/phases.ts';
import type { Choosing, Passage, Questions, ReadingPaper, WritingTask } from '../lib/types.ts';
import { Icon, plain, upper } from '../ui/bits.tsx';

/** What lies on the desk in the reading and writing parts, and how it looks afterwards. All of it is shown as text, also what the learner typed. */

const Paragraphs = ({ text }: { text: string }) => <>{text.split('\n\n').map((p, i) => <p key={i} class="lines">{p}</p>)}</>;
/** A picture with figures, as tables: everybody can read them, and a screen reader too. Shares of a whole get a bar as well. */
const Facts = ({ of }: { of: NonNullable<Passage['facts']> }) => <><p class="soft">{of.source}</p>{of.sections.map(s => { const bars = s.rows.length > 1 && s.rows.every(r => /^\d{1,3}%$/.test(r.value)); return (
  <table key={s.heading} class="facts"><caption>{s.heading}</caption><tbody>{s.rows.map(r => <tr key={r.label}><th scope="row">{r.label}{bars && <i style={{ width: r.value }} />}</th><td>{r.value}</td></tr>)}</tbody></table>); })}</>;
/** The texts to read. `numbered`: the paragraphs have numbers, because the questions name them. */
export function Texts({ of, numbered = false }: { of: readonly Passage[]; numbered?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  return <div class="passages" ref={box}>
    {of.length > 1 && <div class="row jump" role="group" aria-label="Go to a text">{of.map((t, i) => <button key={t.letter} type="button" class="btn" onClick={() => { const at = box.current?.querySelectorAll('article')[i]; at?.scrollIntoView({ block: 'start' }); at?.focus({ preventScroll: true }); }}><span class="sr">Text </span>{t.letter}</button>)}</div>}
    {of.map(t => <article key={t.letter ?? t.title} class="card" tabIndex={-1} aria-label={t.letter ? `Text ${t.letter}` : undefined}>
      {(t.letter || t.kind) && <p class="who">{t.letter ? `Text ${t.letter}${t.kind ? `: ${t.kind}` : ''}` : upper(t.kind!)}</p>}{t.title && <h2>{t.title}</h2>}
      {t.facts ? <Facts of={t.facts} /> : numbered ? <ol class="numbered">{t.text!.split('\n\n').map((p, i) => <li key={i}><b><span class="sr">Paragraph </span>{i + 1}</b><p>{p}</p></li>)}</ol> : <Paragraphs text={t.text ?? ''} />}
    </article>)}
  </div>;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const itemsOf = (q: Questions) => (q.type === 'gaps' ? q.groups.flatMap(g => g.items) : q.type === 'truths' ? [] : q.items);
const numbers = (q: Questions): [number, number] => { const n = q.type === 'truths' ? q.numbers : itemsOf(q).map(i => i.n); return [n[0]!, n.at(-1)!]; };
const HEAD: Record<Questions['type'], (q: Questions) => ComponentChildren> = {
  titles: () => 'Choose a title for each paragraph. One title is too many.',
  which: () => 'Which text is each statement about? You can choose a text more than once.',
  truths: q => `Choose the ${inLetters(q.type === 'truths' ? q.numbers.length : 0)} statements that are true. The order does not matter.`,
  gaps: q => `Complete the ${q.type === 'gaps' && q.groups.length > 1 ? 'notes' : 'sentences'}. Use one, two or three words from the ${q.type === 'gaps' && q.groups.length > 1 ? 'texts' : 'text'}, or a number.`,
  choose: () => 'Choose the best answer for each question.',
  swap: () => 'Choose the word that can replace the marked one. The sentence must still mean the same.',
  fill: () => 'Choose the word that fits each gap.',
  insert: () => 'Choose a sentence for each gap. One sentence is too many.',
};
/** “a” for the first choice */
const letterOf = (i: number) => 'abcdef'[i]!;
export const chosen = (i: Choosing, letter: string): string => i.options['abcdef'.indexOf(letter || ' ')] ?? '';
/** One question with a few choices. `ask`: what stands above them, where the question has no words of its own. */
export const Choices = ({ of: i, ask, now, onAnswer }: { of: Choosing; ask?: string; now: string; onAnswer: (id: string, value: string) => void }) => <fieldset class="choice one-of"><legend>{i.n}. {i.ask ?? ask}</legend>{i.options.map((o, k) => <label key={k}><input type="radio" name={i.id} checked={now === letterOf(k)} onChange={() => onAnswer(i.id, letterOf(k))} /> <span><b>{letterOf(k)}</b> {o}</span></label>)}</fieldset>;
/** One kind of question, to be answered. */
function Asked({ q, answers, onAnswer }: { q: Questions; answers: Answers; onAnswer: (id: string, value: string) => void }) {
  if (q.type === 'titles' || q.type === 'insert') { const what = q.type === 'titles' ? 'title' : 'sentence'; return <><ul class="options">{q.options.map(o => <li key={o.letter}><b>{o.letter}</b> {o.text}</li>)}</ul>
    {q.items.map(i => <label key={i.id} class="field pick"><span>{i.n}. {'paragraph' in i ? `Paragraph ${i.paragraph}` : 'Gap'}</span><select value={answers[i.id] ?? ''} onChange={e => onAnswer(i.id, e.currentTarget.value)}><option value="">Choose a {what}</option>{q.options.map(o => <option key={o.letter} value={o.letter}>{o.letter}. {o.text}</option>)}</select></label>)}</>; }
  if (q.type === 'which') return <>{q.items.map(i => <fieldset key={i.id} class="letters"><legend>{i.n}. {i.text}</legend><div>{LETTERS.map(l => <label key={l}><input type="radio" name={i.id} checked={answers[i.id] === l} onChange={() => onAnswer(i.id, l)} /> <span><span class="sr">Text </span>{l}</span></label>)}</div></fieldset>)}</>;
  if (q.type === 'truths') {
    const now = answers[q.id] ?? '', most = q.numbers.length;
    return <><ul class="checks">{q.options.map(o => <li key={o.letter}><label><input type="checkbox" checked={now.includes(o.letter)} disabled={now.length >= most && !now.includes(o.letter)} onChange={() => onAnswer(q.id, toggled(now, o.letter, most))} /> <span><b>{o.letter}</b> {o.text}</span></label></li>)}</ul>
      <p class="soft" role="status">{now.length} of {most} chosen.{now.length >= most && ' To change your mind, take one out first.'}</p></>;
  }
  if (q.type === 'choose' || q.type === 'swap' || q.type === 'fill') return <>{q.items.map(i => <Choices key={i.id} of={i} ask="Which is right?" now={answers[i.id] ?? ''} onAnswer={onAnswer} />)}</>;
  return <>{q.groups.map((g, k) => <div key={k}>{g.heading && <h3>{g.heading}</h3>}{g.items.map(i => { const [before, after] = i.sentence.split('___'); return <p key={i.id} class="gapline">{i.n}. {before}<input type="text" value={answers[i.id] ?? ''} maxLength={GAP_MAX} aria-label={`Question ${i.n}: ${before} (gap) ${after}`} autocomplete="off" autocapitalize="off" ref={plain} spellcheck={false} onInput={e => onAnswer(i.id, e.currentTarget.value)} />{after}</p>; })}</div>)}</>;
}
export const Sheet = ({ paper, answers, onAnswer }: { paper: ReadingPaper; answers: Answers; onAnswer: (id: string, value: string) => void }) => <>{paper.questions.map(q => { const [a, b] = numbers(q); return <section key={q.type} class="card"><h2>Questions {a} to {b}</h2><p>{HEAD[q.type](q)}</p><Asked q={q} answers={answers} onAnswer={onAnswer} /></section>; })}</>;

/** A question that has been marked: right or wrong, what was right, and where the text says it. `verdict`: in place of “Not right”. `more`: what else there is to say about the answers. */
export const Result = ({ n, ask, mine, right, answer, why, proof, from, verdict = 'Not right', more }: { n: string; ask: ComponentChildren; mine: string; right: boolean; answer: string; why: string; proof?: string | undefined; from?: string; verdict?: string; more?: ComponentChildren }) => <li class={right ? 'right' : 'wrong'}>
  <p><b>{n}</b> {ask}</p><p class="msg"><Icon name={right ? 'tick' : 'close'} size={20} /> <span><b>{right ? 'Right' : mine ? verdict : 'No answer'}.</b> {mine && <>You: {mine}. </>}{!right && <>Answer: <b>{answer}</b>.</>}</span></p>
  <details><summary>Why</summary><p>{why}</p>{proof && <p>{from && `Text ${from}: `}“<span class="lines">{proof}</span>”</p>}{more}</details></li>;
/** A question with a few choices, afterwards: also why each wrong one is wrong. */
export const Chosen = ({ of: i, ask = i.ask ?? '', now }: { of: Choosing; ask?: string; now: string }) => <Result n={`${i.n}.`} ask={ask} mine={now && `${now}, “${chosen(i, now)}”`} right={now === i.answer} answer={`${i.answer}, “${chosen(i, i.answer)}”`} why={i.why} proof={i.proof}
  more={<ul class="bullets">{i.options.map((o, k) => letterOf(k) !== i.answer && <li key={k}><b>{letterOf(k)}</b> “{o}”: {i.not[letterOf(k)]}</li>)}</ul>} />;
function Marked({ q, answers }: { q: Questions; answers: Answers }) {
  if (q.type === 'titles' || q.type === 'insert') { const name = (l: string) => { const o = q.options.find(x => x.letter === l); return o ? `${o.letter}, ${o.text}` : ''; }; return <><ol class="results">{q.items.map(i => <Result key={i.id} n={`${i.n}.`} ask={'paragraph' in i ? `Paragraph ${i.paragraph}` : 'Gap'} mine={name(answers[i.id] ?? '')} right={answers[i.id] === i.answer} answer={name(i.answer)} why={i.why} proof={i.proof} />)}</ol><p class="soft">{q.type === 'titles' ? 'Nobody needs title' : 'No gap needs sentence'} {name(q.unused.letter)}. {q.unused.why}</p></>; }
  if (q.type === 'which') return <ol class="results">{q.items.map(i => <Result key={i.id} n={`${i.n}.`} ask={i.text} mine={answers[i.id] ? `text ${answers[i.id]}` : ''} right={answers[i.id] === i.answer} answer={`text ${i.answer}`} why={i.why} proof={i.proof} from={i.answer} />)}</ol>;
  if (q.type === 'truths') { const now = answers[q.id] ?? ''; return <ol class="results">{q.options.map(o => { const chosen = now.includes(o.letter); return <li key={o.letter} class={chosen === o.correct ? 'right' : 'wrong'}><p><b>{o.letter}</b> {o.text}</p>
    <p class="msg"><Icon name={chosen === o.correct ? 'tick' : 'close'} size={20} /> <span><b>{o.correct ? 'True' : 'Not true'}.</b> {chosen ? 'You chose it.' : 'You did not choose it.'}</span></p><details><summary>Why</summary><p>{o.why}</p><p>{o.from && `Text ${o.from}: `}“<span class="lines">{o.proof}</span>”</p></details></li>; })}</ol>; }
  if (q.type === 'choose' || q.type === 'swap' || q.type === 'fill') return <ol class="results">{q.items.map(i => <Chosen key={i.id} of={i} now={answers[i.id] ?? ''} />)}</ol>;
  return <ol class="results">{itemsOf(q).map(i => { if (!('sentence' in i)) return null; const mine = (answers[i.id] ?? '').trim(); return <Result key={i.id} n={`${i.n}.`} ask={i.sentence.replace(/___\.?/, '…')} mine={mine && `“${mine}”`} right={fits(mine, i.accept)} answer={i.answer} why={i.why} proof={i.proof} from={i.from} />; })}</ol>;
}
export const Results = ({ paper, answers }: { paper: ReadingPaper; answers: Answers }) => <>{paper.questions.map(q => { const [a, b] = numbers(q), { right, of } = marksOf(q, answers); return <section key={q.type} class="card"><h2>Questions {a} to {b}</h2><p><b>{right} of {of} right</b></p><p>{HEAD[q.type](q)}</p><Marked q={q} answers={answers} /></section>; })}
  <section class="card"><details><summary>Read the {paper.texts.length > 1 ? 'texts' : 'text'} again</summary><Texts of={paper.texts} numbered={paper.texts.length < 2} /></details></section></>;

/** What to write. */
export const Prompt = ({ task }: { task: WritingTask }) => <section class="card"><p class="who">{upper(task.genre)}, {task.words[0]} to {task.words[1]} words</p><h2>{task.title}</h2><p>{task.prompt}</p></section>;
const Length = ({ text, task: { words: [least, most] } }: { text: string; task: WritingTask }) => { const n = wordCount(text), fine = n >= least && n <= most; return <p id="length" class="msg"><Icon name={fine ? 'tick' : 'info'} size={20} /> <span><b class="count">{n}</b> {n === 1 ? 'word' : 'words'}. {fine ? 'That is the right length.' : n > most ? `${n - most} more than ${most}.` : `The task asks for ${least} to ${most}.`}</span></p>; };
export function Pad({ task, text, hand, onText, onHand }: { task: WritingTask; text: string; hand: boolean; onText: (t: string) => void; onHand: (on: boolean) => void }) {
  return <section class="card pad"><h2>Your text</h2>
    <ul class="checks"><li><label><input type="checkbox" checked={hand} onChange={e => onHand(e.currentTarget.checked)} /> <span>I write by hand, on paper, as in the real exam</span></label></li></ul>
    {hand ? <p>Write on paper, and count the words there. The clock goes on here. Afterwards you see the checklist and a model answer.</p>
      : <><Length text={text} task={task} /><label class="field"><span class="sr">Your text</span><textarea rows={12} maxLength={TEXT_MAX} value={text} aria-describedby="length" autocomplete="off" ref={plain} spellcheck={false} onInput={e => onText(e.currentTarget.value)} /></label>
        <p class="soft">Titles and addresses do not count in the real exam. The app counts everything. It does not check your spelling: in the exam, you have to do that yourself.</p></>}
    <p class="soft">Your text is only on this page. It is not saved and not sent. It is lost when you leave.</p></section>;
}

/** The learner's own text, with a way to take it along. */
export function Mine({ task, text, hand }: { task: WritingTask; text: string; hand: boolean }) {
  const [copied, setCopied] = useState(''), field = useRef<HTMLTextAreaElement>(null);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied('Copied. You can paste it into another app.'); } catch { field.current?.select(); setCopied('Your browser did not copy it. The text is marked now, so you can copy it yourself.'); } };
  const paper = hand && <p>You wrote on paper. Take it, and compare it with the list.</p>;
  if (!text.trim()) return paper || <p>You did not write anything here.</p>;
  return <>{paper}{hand && <p>You also typed this:</p>}<Length text={text} task={task} /><label class="field"><span class="sr">Your text</span><textarea ref={field} rows={12} readOnly value={text} spellcheck={false} /></label>
    <p class="row"><button type="button" class="btn" onClick={() => void copy()}>Copy my text</button></p><p class="soft" role="status">{copied}</p></>;
}
export const WritingModel = ({ task }: { task: WritingTask }) => <div class="model"><h3>A model answer</h3><p class="soft">{wordCount(task.model)} words. There are many other good answers.</p><Paragraphs text={task.model} />
  {task.points && <><h4>Ideas in the texts</h4><p>A good answer uses several of these, in its own words. It does not need all.</p><ul class="bullets">{task.points.map(p => <li key={p.point}>{p.point} <small>(Text {p.from})</small></li>)}</ul></>}</div>;
