import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { GAP_MAX, TEXT_MAX, around, cutAt, fits, gapsOf, inGaps, lettersOf, limitIn, marksOf, piecesOf, placeOf, placed, spareIn, toggled, typedAs, wordCount, type Answers } from '../lib/paper.ts';
import { inLetters, inList } from '../lib/phases.ts';
import { sparesOf, type Block, type Choosing, type Limit, type Not, type Passage, type Questions, type ReadingPaper, type Verdict, type WritingTask } from '../lib/types.ts';
import { Dialog, Icon, plain, upper } from '../ui/bits.tsx';
import { PlanMap } from '../ui/PlanMap.tsx';

/** What lies on the desk in the reading and writing parts, and how it looks afterwards. All of it is shown as text, also what the learner typed. */

/** The comma or the full stop with which a text goes on after a gap. */
const signOf = (text: string): string => /^[.,;:!?)]+/.exec(text)?.[0] ?? '';
/** A text with something in its gaps. A sign stays with the gap before it, so that it never stands alone on the next line. */
const woven = (text: string, put: (n: number) => ComponentChildren): ComponentChildren => cutAt(text).map((x, i, all) => {
  if (typeof x === 'string') return i ? x.slice(signOf(x).length) : x;
  const sign = signOf(String(all[i + 1])); return sign ? <span key={x} class="closed">{put(x)}{sign}</span> : put(x);
});
/** `put`: what stands in each gap. `field`: that is something to tap or to fill, and not a word of the text. */
export const Paragraphs = ({ text, put, field }: { text: string; put?: ((n: number) => ComponentChildren) | undefined; field?: boolean }) => <>{piecesOf(text).map(({ heading, text: p }, i) => { const words = <p key={i} class="lines">{!put ? p : field ? woven(p, put) : cutAt(p).map(x => (typeof x === 'number' ? put(x) : x))}</p>; return heading ? <Fragment key={i}><h3>{heading}</h3>{words}</Fragment> : words; })}</>;
/** A picture with figures, as tables: everybody can read them, and a screen reader too. Shares of a whole get a bar as well. */
const Facts = ({ of }: { of: NonNullable<Passage['facts']> }) => <><p class="soft">{of.source}</p>{of.sections.map(s => { const bars = s.rows.length > 1 && s.rows.every(r => /^\d{1,3}%$/.test(r.value)); return (
  <table key={s.heading} class="facts"><caption>{s.heading}</caption><tbody>{s.rows.map(r => <tr key={r.label}><th scope="row">{r.label}{bars && <i style={{ width: r.value }} />}</th><td>{r.value}</td></tr>)}</tbody></table>); })}</>;
/** The texts to read. `numbered`: the paragraphs have numbers, because the questions name them. Those of a text that is `lettered` have letters. */
export function Texts({ of, numbered = false, put }: { of: readonly Passage[]; numbered?: boolean; put?: (n: number) => ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null);
  return <div class="passages" ref={box}>
    {of.length > 1 && <Jump of={of} box={box} />}
    {of.map(t => <OneText key={t.letter ?? t.title} of={t} numbered={numbered} put={put} />)}
  </div>;
}
/** A button for each of several texts, which leads to it. `box`: what holds the texts. */
const Jump = ({ of, box }: { of: readonly Passage[]; box: { current: HTMLElement | null } }) => <div class="row jump" role="group" aria-label="Go to a text">{of.map((t, i) => <button key={t.letter} type="button" class="btn" onClick={() => { const at = box.current?.querySelectorAll('article')[i]; at?.scrollIntoView({ block: 'start' }); at?.focus({ preventScroll: true }); }}><span class="sr">Text </span>{t.letter}</button>)}</div>;
const OneText = ({ of: t, numbered = false, put }: { of: Passage; numbered?: boolean; put?: ((n: number) => ComponentChildren) | undefined }) => <article class="card" tabIndex={-1} aria-label={t.letter ? `Text ${t.letter}` : undefined}>
      {(t.letter || t.kind) && <p class="who">{t.letter ? `Text ${t.letter}${t.kind ? `: ${t.kind}` : ''}` : upper(t.kind!)}</p>}{t.title && <h2>{t.title}</h2>}
      {t.facts ? <Facts of={t.facts} /> : t.lettered ? <ol class="numbered lettered">{piecesOf(t.text!).map((p, i) => <li key={i}><b><span class="sr">Paragraph </span>{lettersOf(i + 1).at(-1)}</b><div>{p.heading && <h3>{p.heading}</h3>}<p class="lines">{p.text}</p></div></li>)}</ol> : numbered ? <ol class="numbered">{t.text!.split('\n\n').map((p, i) => <li key={i}><b><span class="sr">Paragraph </span>{i + 1}</b><p>{p}</p></li>)}</ol> : <Paragraphs text={t.text ?? ''} put={put} />}
    </article>;

const LETTERS = ['A', 'B', 'C', 'D'];
const itemsOf = (q: Questions) => (q.type === 'gaps' ? q.groups.flatMap(g => g.items) : q.type === 'truths' ? [] : q.items);
const numbers = (q: Questions): [number, number] => { const n = q.type === 'truths' ? q.numbers : itemsOf(q).map(i => i.n); return [n[0]!, n.at(-1)!]; };
/** What the options are, where they have no words of their own: the paragraphs or the texts. */
const bareOf = (q: Extract<Questions, { type: 'match' }>): '' | 'text' | 'paragraph' => (q.options.some(o => o.text) ? '' : /^\d/.test(q.options[0]!.letter) ? 'text' : 'paragraph');
const HEAD: Record<Questions['type'], (q: Questions) => ComponentChildren> = {
  titles: () => 'Choose a title for each paragraph. One title is too many.',
  which: q => `${q.type === 'which' && q.items[0]?.not ? 'Choose the text that answers each question.' : 'Which text is each statement about?'} You can choose a text more than once.`,
  truths: q => (q.type === 'truths' && q.ask ? '' : `Choose the ${inLetters(q.type === 'truths' ? q.numbers.length : 0)} statements that are true. The order does not matter.`),
  gaps: q => q.type === 'gaps' && q.limit ? limitIn(q.limit) : `Complete the ${q.type === 'gaps' && q.groups.length > 1 ? 'notes' : 'sentences'}. Use one, two or three words from the ${q.type === 'gaps' && q.groups.length > 1 ? 'texts' : 'text'}, or a number.`,
  choose: () => 'Choose the best answer for each question.',
  swap: () => 'Choose the word that can replace the marked one. The sentence must still mean the same.',
  fill: () => 'Choose the word that fits each gap.',
  insert: q => { const n = q.type === 'insert' ? sparesOf(q).length : 0; return `Choose a sentence for each gap. ${n > 1 ? `${upper(inLetters(n))} sentences are` : 'One sentence is'} too many.`; },
  agree: q => (q.type === 'agree' && q.views ? 'Does the writer think so? Choose “yes” if the writer says it, “no” if the writer says the opposite, and “not given” if the text does not say.' : 'Does the text say so? Choose “true” if it does, “false” if it says the opposite, and “not given” if it does not say.'),
  match: q => (q.type === 'match' && q.once ? 'Each letter is right for one question at most.' : `You can choose a ${q.type === 'match' && bareOf(q) || 'letter'} more than once.`),
};
/** “a” for the first choice */
const letterOf = (i: number) => 'abcdef'[i]!;
export const chosen = (i: Choosing, letter: string): string => i.options['abcdef'.indexOf(letter || ' ')] ?? '';
/** One question with a few choices. `ask`: what stands above them, where the question has no words of its own. `shown`: in place of its words. */
export const Choices = ({ of: i, ask, shown, now, onAnswer }: { of: Choosing; ask?: string; shown?: ComponentChildren; now: string; onAnswer: (id: string, value: string) => void }) => <fieldset class="choice one-of"><legend>{i.n}. {shown ?? i.ask ?? ask}</legend>{i.options.map((o, k) => <label key={k}><input type="radio" name={i.id} checked={now === letterOf(k)} onChange={() => onAnswer(i.id, letterOf(k))} /> <span><b>{letterOf(k)}</b> {o}</span></label>)}</fieldset>;
type OnAnswer = (id: string, value: string) => void;
type Kind<T extends Questions['type']> = Extract<Questions, { type: T }>;
/** The sentence with its marked word, which is bold and has a line under it, and is named for a screen reader. */
const Marking = ({ of: { ask, mark } }: { of: Kind<'swap'>['items'][number] }) => { const [a, b] = ask.split(mark); return <>{a}<u class="marked">{mark}</u>{b}<span class="sr"> The marked word: {mark}.</span></>; };
/** The same sentence with another word in that place. */
const swapped = ({ ask, mark }: Kind<'swap'>['items'][number], word: string) => ask.split(mark).join(/^\p{Lu}/u.test(mark) ? upper(word) : word);

/** A text with a few gaps, and below it the choices for each. A gap in the text shows the word that was chosen, and leads to its choices. */
export function Filling({ q, text, answers, onAnswer }: { q: Kind<'fill'>; text: Passage; answers: Answers; onAnswer: OnAnswer }) {
  const box = useRef<HTMLDivElement>(null);
  const open = (i: number) => { const at = box.current?.querySelectorAll('fieldset')[i]; at?.scrollIntoView({ block: 'center' }); at?.querySelector<HTMLInputElement>('input:checked, input')?.focus({ preventScroll: true }); };
  return <div ref={box}>{text.title && <h3>{text.title}</h3>}<div class="filling"><Paragraphs text={text.text ?? ''} field put={n => { const i = q.items.findIndex(x => x.n === n), word = q.items[i] ? chosen(q.items[i], answers[q.items[i].id] ?? '') : ''; return <button key={n} type="button" class="hole" aria-label={`Gap ${n}: ${word || 'empty'}. Go to its choices`} onClick={() => open(i)}><small>{n}</small> {word}</button>; }} /></div>
    {q.items.map(i => { const [a, b] = around(text.text ?? '', i.n); return <Choices key={i.id} of={i} shown={<>{a}<span aria-hidden="true">_____</span><span class="sr">gap</span>{b}</>} now={answers[i.id] ?? ''} onAnswer={onAnswer} />; })}</div>;
}

const WIDE = '(min-width: 56.25em)';
/** A text without some of its sentences. Each gap is a button in the text. On a phone it opens the list of sentences, and on a wide screen the list stands beside the text. */
function Missing({ q, text, head, answers, onAnswer }: { q: Kind<'insert'>; text: Passage; head: ComponentChildren; answers: Answers; onAnswer: OnAnswer }) {
  const [at, setAt] = useState<string | null>(null), [wide, setWide] = useState(() => matchMedia(WIDE).matches), [said, setSaid] = useState(''), gaps = useRef<Record<string, HTMLButtonElement | null>>({}), from = useRef<string | null>(null), list = useRef<HTMLHeadingElement>(null);
  useEffect(() => { const m = matchMedia(WIDE), on = () => { from.current = null; setAt(null); setWide(m.matches); }; m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  // Back to the gap when the list has closed. Not every browser does this by itself after a tap.
  useLayoutEffect(() => { if (at === null && from.current) { gaps.current[from.current]?.focus({ preventScroll: true }); from.current = null; } }, [at]);
  const now = q.items.find(i => i.id === at) ?? (wide ? q.items[0]! : null), holder = (letter: string) => q.items.find(i => answers[i.id] === letter), free = q.options.filter(o => !holder(o.letter)).map(o => o.letter);
  const open = (id: string) => { from.current = id; setAt(id); if (wide) { list.current?.focus({ preventScroll: true }); } };
  const pick = (letter: string) => {
    const { id } = now!, had = letter ? holder(letter) : undefined;
    if ((answers[id] ?? '') !== letter) { for (const [k, v] of Object.entries(placed(q, answers, id, letter))) if ((answers[k] ?? '') !== v) onAnswer(k, v); setSaid(had ? `Sentence ${letter} was in gap ${had.n}, which is empty now. ` : ''); }
    if (wide) gaps.current[id]?.focus({ preventScroll: true }); else { from.current = id; setAt(null); }
  };
  const row = (letter: string, words: ComponentChildren) => { const on = (answers[now!.id] ?? '') === letter; return <li key={letter}><button type="button" aria-pressed={on} onClick={() => pick(letter)}>{letter && <b>{letter}</b>}<span>{words}</span>{on && <Icon name="tick" size={20} />}</button></li>; };
  const choices = now && (([a, b]) => <><p class="near">{a} <b class="slot"><span class="sr">gap </span>{now.n}</b> {b}</p>
    <ul class="rows">{q.options.map(o => { const there = holder(o.letter); return row(o.letter, <>{o.text}{there && there.id !== now.id && <small>now in gap {there.n}</small>}</>); })}{row('', 'Leave empty')}</ul></>)(around(text.text ?? '', now.n, true));
  return <div class="missing"><section class="card">{head}{text.title && <h3>{text.title}</h3>}
    <Paragraphs text={text.text ?? ''} put={n => { const i = q.items.find(x => x.n === n)!, o = q.options.find(x => x.letter === answers[i.id]); return <button key={n} type="button" ref={e => { gaps.current[i.id] = e; }} class={o ? 'gap full' : 'gap'} aria-haspopup={wide ? undefined : 'dialog'} aria-current={wide && now?.id === i.id ? 'true' : undefined} onClick={() => open(i.id)}><b>{n}.</b> <span>{o ? <><b>{o.letter}</b> {o.text}</> : 'Choose a sentence'}</span></button>; }} />
    <p class="soft" role="status">{said}{free.length > sparesOf(q).length ? `Not used yet: ${free.join(', ')}.` : `Every gap has a sentence. ${inList(free)} ${free.length > 1 ? 'are' : 'is'} left over.`}</p></section>
    {wide ? <section class="card beside"><h2 ref={list} tabIndex={-1}>Gap {now!.n}</h2>{choices}</section> : now && <Dialog title={`Gap ${now.n}`} onClose={() => setAt(null)}>{choices}</Dialog>}</div>;
}
/** Words as short as this stand in two columns, so that a long list leaves room for the questions. */
const SHORT = 10;
/** A letter for each question, from one list. The list stays in view while the page moves, and shows where its letters are. */
function Matching({ q, answers, onAnswer }: { q: Kind<'match'>; answers: Answers; onAnswer: OnAnswer }) {
  const [said, setSaid] = useState(''), where = (letter: string) => q.items.filter(i => answers[i.id] === letter);
  const pick = (id: string, letter: string) => {
    const had = q.once && letter ? where(letter).find(i => i.id !== id) : undefined, next = had ? placed(q, answers, id, letter) : { ...answers, [id]: letter };
    for (const i of q.items) if ((next[i.id] ?? '') !== (answers[i.id] ?? '')) onAnswer(i.id, next[i.id] ?? '');
    setSaid(had ? `${letter} was the answer to question ${had.n}, which is empty now.` : '');
  };
  /** The arrows only move. A letter is chosen with the space bar, so that none is taken from another question on the way. */
  const move = (e: KeyboardEvent) => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!by) return; e.preventDefault(); const all = [...(e.currentTarget as HTMLElement).querySelectorAll('input')]; all[(all.indexOf(e.target as HTMLInputElement) + by + all.length) % all.length]?.focus(); };
  const bare = bareOf(q), many = q.options.length > 8 || q.options[0]!.letter === 'i', short = many && q.options.every(o => (o.text ?? '').length <= SHORT);
  const key = !bare && <ul class={`letter-key${many ? ' many' : ''}${short ? ' short' : ''}`} style={short ? { '--rows': Math.ceil(q.options.length / 2) } : undefined} {...(many && { tabIndex: 0, 'aria-label': 'The letters' })}>{q.options.map(o => { const at = where(o.letter); return <li key={o.letter} class={q.once && at.length ? 'taken' : undefined}><b>{o.letter}</b> <span>{o.text}</span>{at.length > 0 && <small><span class="sr">chosen for question </span>{at.map(i => i.n).join(', ')}</small>}</li>; })}</ul>;
  return <>{q.plan ? <><div class="map-key"><PlanMap of={q.plan} taken={q.options.filter(o => where(o.letter).length).map(o => o.letter)} /></div><details><summary>The map in words</summary>{key}</details></> : key}
    <div class={q.flow ? 'steps-down' : undefined}>{q.items.map(i => { const now = answers[i.id] ?? '', [a, b] = i.text.split('___'); return <fieldset key={i.id} class="pick-letter" onKeyDown={move}><legend>{i.n}. {b === undefined ? upper(i.text) : <>{a}<span class="closed"><b class="slot"><span class="sr">gap </span>{now || ' '}</b>{signOf(b)}</span>{b.slice(signOf(b).length)}</>}</legend>
      <div class={many ? 'many' : undefined}>{q.options.map(o => <label key={o.letter}><input type="radio" name={i.id} checked={now === o.letter} onClick={() => { if (now === o.letter) pick(i.id, ''); }} onChange={() => pick(i.id, o.letter)} /><span>{bare && <span class="sr">{upper(bare)} </span>}{o.letter}{!bare && <span class="sr">: {o.text}</span>}</span></label>)}</div></fieldset>; })}</div>
    <p class="soft" role="status">{said}</p></>;
}
/** From one gap to the next with Enter, and out of the last one. `box`: what holds them. */
export const onEnter = (box: { current: HTMLElement | null }) => (e: KeyboardEvent) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const all = [...box.current!.querySelectorAll('input')], to = all[all.indexOf(e.currentTarget as HTMLInputElement) + 1]; if (to) to.focus(); else (e.currentTarget as HTMLInputElement).blur(); };
/** Notes, a form or a table, line by line, with the gaps inside the lines. `as`: a summary is running text, and a table has cells. On a narrow page, each row of it is a list with the names of the columns. */
export function Lines({ q, answers, onAnswer }: { q: Kind<'gaps'>; answers: Answers; onAnswer: OnAnswer }) {
  const box = useRef<HTMLDivElement>(null), next = onEnter(box);
  const filled = (g: Kind<'gaps'>['groups'][number], l: string) => woven(l, n => { const i = g.items.find(y => y.n === n); if (!i) return n; const [before = '', after = ''] = i.sentence.split('___');
    return <span key={i.id} class="note-gap"><b aria-hidden="true">{i.n}</b><input type="text" value={answers[i.id] ?? ''} maxLength={GAP_MAX} aria-label={`Question ${i.n}: ${before.replace(/:\s*$/, '')} (gap)${after}`} autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="next" ref={plain} onKeyDown={next} onInput={e => onAnswer(i.id, e.currentTarget.value)} /></span>; });
  if (q.as === 'table') { const [g] = q.groups, [head = [], ...rows] = g!.text!.split('\n').map(r => r.split(' | ')); return <div class="gap-table" ref={box}>{g!.heading && <h3 id={`t${g!.items[0]!.id}`}>{g!.heading}</h3>}<div role="table" aria-labelledby={g!.heading ? `t${g!.items[0]!.id}` : undefined} aria-label={g!.heading ? undefined : 'Table'} style={{ '--cols': head.length }}>
    <div role="row" class="heads">{head.map((h, k) => <span key={k} role="columnheader">{h}</span>)}</div>{rows.map((r, j) => <div key={j} role="row">{r.map((c, k) => <div key={k} role={k ? 'cell' : 'rowheader'}>{k > 0 && <small aria-hidden="true">{head[k]}</small>}<span>{filled(g!, c)}</span></div>)}</div>)}</div></div>; }
  return <div class={q.as === 'summary' ? 'note-lines summary' : 'note-lines'} ref={box}>{q.groups.map((g, k) => <div key={k}>{g.heading && <h3>{g.heading}</h3>}{(g.text ?? g.items.map(i => i.sentence.replace('___', `[${i.n}]`)).join('\n')).split('\n').map((l, j) => <p key={j}>{filled(g, l)}</p>)}</div>)}</div>;
}
const FACTS: readonly Verdict[] = ['true', 'false', 'not given'], VIEWS: readonly Verdict[] = ['yes', 'no', 'not given'];
/** One kind of question, to be answered. */
function Asked({ q, text, answers, onAnswer }: { q: Exclude<Questions, { type: 'insert' }>; text?: Passage; answers: Answers; onAnswer: OnAnswer }) {
  if (q.type === 'titles') return <><ul class="options">{q.options.map(o => <li key={o.letter}><b>{o.letter}</b> {o.text}</li>)}</ul>
    {q.items.map(i => <label key={i.id} class="field pick"><span>{i.n}. Paragraph {i.paragraph}</span><select value={answers[i.id] ?? ''} onChange={e => onAnswer(i.id, e.currentTarget.value)}><option value="">Choose a title</option>{q.options.map(o => <option key={o.letter} value={o.letter}>{o.letter}. {o.text}</option>)}</select></label>)}</>;
  if (q.type === 'which') return <>{q.items.map(i => <fieldset key={i.id} class="letters"><legend>{i.n}. {i.text}</legend><div>{LETTERS.map(l => <label key={l}><input type="radio" name={i.id} checked={answers[i.id] === l} onChange={() => onAnswer(i.id, l)} /> <span><span class="sr">Text </span>{l}</span></label>)}</div></fieldset>)}</>;
  if (q.type === 'truths') {
    const now = answers[q.id] ?? '', most = q.numbers.length;
    return <><ul class="checks">{q.options.map(o => <li key={o.letter}><label><input type="checkbox" checked={now.includes(o.letter)} disabled={now.length >= most && !now.includes(o.letter)} onChange={() => onAnswer(q.id, toggled(now, o.letter, most))} /> <span><b>{o.letter}</b> {o.text}</span></label></li>)}</ul>
      <p class="soft" role="status">{now.length} of {most} chosen.{now.length >= most && ' To change your mind, take one out first.'}</p></>;
  }
  if (q.type === 'agree') return <>{q.items.map(i => <fieldset key={i.id} class="pick-letter verdict"><legend>{i.n}. {i.text}</legend><div>{(q.views ? VIEWS : FACTS).map(a => <label key={a}><input type="radio" name={i.id} checked={answers[i.id] === a} onChange={() => onAnswer(i.id, a)} /><span>{upper(a)}</span></label>)}</div></fieldset>)}</>;
  if (q.type === 'match') return <Matching q={q} answers={answers} onAnswer={onAnswer} />;
  if (q.type === 'swap') return <>{q.items.map(i => <Choices key={i.id} of={i} shown={<Marking of={i} />} now={answers[i.id] ?? ''} onAnswer={onAnswer} />)}</>;
  if (q.type === 'fill') return <Filling q={q} text={text!} answers={answers} onAnswer={onAnswer} />;
  if (q.type === 'choose') return <>{q.items.map(i => <Choices key={i.id} of={i} ask="Which is right?" now={answers[i.id] ?? ''} onAnswer={onAnswer} />)}</>;
  if (q.limit) return <Lines q={q} answers={answers} onAnswer={onAnswer} />;
  return <>{q.groups.map((g, k) => <div key={k}>{g.heading && <h3>{g.heading}</h3>}{g.items.map(i => { const [before, after] = i.sentence.split('___'); return <p key={i.id} class="gapline">{i.n}. {woven(i.sentence.replace('___', `[${i.n}]`), () =>
    <input key={i.n} type="text" value={answers[i.id] ?? ''} maxLength={GAP_MAX} aria-label={`Question ${i.n}: ${before} (gap) ${after}`} autocomplete="off" autocapitalize="off" ref={plain} spellcheck={false} onInput={e => onAnswer(i.id, e.currentTarget.value)} />)}</p>; })}</div>)}</>;
}
/** What stands above one kind of question: the text that it is about, where there are several, and what to do. */
const Top = ({ q, children }: { q: Questions; children?: ComponentChildren }) => { const [a, b] = numbers(q); return <>{'from' in q && q.from && <p class="who">Text {q.from}</p>}<h2>Questions {a} to {b}</h2>{children}{q.type === 'match' && <p>{q.ask}</p>}<p>{HEAD[q.type](q)}</p></>; };
/** Several short texts, each with its own questions beside it, or below it on a phone. What to do is said once. */
function Pairs({ paper, answers, onAnswer }: { paper: ReadingPaper; answers: Answers; onAnswer: OnAnswer }) {
  const box = useRef<HTMLDivElement>(null);
  return <div class="duos" ref={box}><p>{HEAD.choose(paper.questions[0]!)}</p><Jump of={paper.texts} box={box} />
    {paper.texts.map(t => <div key={t.letter} class="duo"><OneText of={t} />{paper.questions.map((q, k) => 'from' in q && q.from === t.letter && <section key={k} class="card" aria-label={`${'items' in q && q.items.length > 1 ? 'Questions' : 'Question'} about text ${t.letter}`}><h2>{titleOf(q)}</h2><Asked q={q} answers={answers} onAnswer={onAnswer} /></section>)}</div>)}</div>;
}
/** “Questions 1 and 2”, or “Question 1” for one alone */
const titleOf = (q: Questions): string => { const [a, b] = numbers(q); return a === b ? `Question ${a}` : `Questions ${a} and ${b}`; };
/** `pairs`: each text has its own question, or two of them. */
export const Sheet = ({ paper, answers, onAnswer, pairs }: { paper: ReadingPaper; answers: Answers; onAnswer: OnAnswer; pairs: boolean }) => pairs ? <Pairs paper={paper} answers={answers} onAnswer={onAnswer} /> : <>{paper.questions.map((q, k) => { const text = paper.texts[0]!, head = <Top q={q} />; return q.type === 'insert' ? <Missing key={k} q={q} text={text} head={head} answers={answers} onAnswer={onAnswer} /> : <section key={k} class="card">{head}<Asked q={q} text={text} answers={answers} onAnswer={onAnswer} /></section>; })}</>;

/** A question that has been marked: right or wrong, what was right, and where the text says it. `from`: the text, or `place`: the text and the paragraph. `verdict`: in place of “Not right”. `note`: an “a” or “the” that is a word too many. `more`: what else there is to say about the answers. */
export const Result = ({ n, ask, mine, right, answer, why, proof, from, place, verdict = 'Not right', note, more }: { n: string; ask: ComponentChildren; mine: string; right: boolean; answer: string; why: string; proof?: string | undefined; from?: string; place?: string | undefined; verdict?: string; note?: string | false | undefined; more?: ComponentChildren }) => <li class={right ? 'right' : 'wrong'}>
  <p><b>{n}</b> {ask}</p><p class="msg"><Icon name={right ? 'tick' : 'close'} size={20} /> <span><b>{right ? 'Right' : mine ? verdict : 'No answer'}.</b> {mine && <>You: {mine}. </>}{!right && <>Answer: <b>{answer}</b>.</>}</span></p>{note && <p>In the real test, “{note}” counts as a word, so leave it out.</p>}
  <details><summary>Why</summary><p>{why}</p>{proof && <p>{(from || place) && `${place || `Text ${from}`}: `}“<span class="lines">{proof}</span>”</p>}{more}</details></li>;
/** A question with a few choices, afterwards: also why each wrong one is wrong. */
export const Chosen = ({ of: i, ask = i.ask ?? '', now, proof = i.proof, place }: { of: Choosing; ask?: ComponentChildren; now: string; proof?: string | undefined; place?: string }) => <Result n={`${i.n}.`} ask={ask} mine={now && `${now}, “${chosen(i, now)}”`} right={now === i.answer} answer={`${i.answer}, “${chosen(i, i.answer)}”`} why={i.why} proof={proof} place={place}
  more={<ul class="bullets">{i.options.map((o, k) => letterOf(k) !== i.answer && <li key={k}><b>{letterOf(k)}</b> “{o}”: {i.not[letterOf(k)]}</li>)}</ul>} />;
/** Why the answer of the learner is wrong, where the content says it. */
const against = (i: { answer: string; not?: Not }, mine: string, what: string) => mine && mine !== i.answer && i.not?.[mine] && <p>Why not {what} {mine}? {i.not[mine]}</p>;
const STRICT = 'We do not know if the real test accepts a small spelling mistake. So we count it as wrong.';
/** Typed words, afterwards. A wrong letter in a long word is named, and still wrong. `read`: they come from texts, so it is known where they stand. A first “the” that is a word too many is right here, and the learner is told. */
export function Typed({ of, answers, read }: { of: Kind<'gaps'>['groups'][number]['items']; answers: Answers; read?: { limit: Limit; place: (proof: string | undefined) => string } }) {
  const all = of.map(i => ({ i, mine: (answers[i.id] ?? '').trim(), is: typedAs(answers[i.id] ?? '', i.accept) }));
  return <><ol class="results">{all.map(({ i, mine, is }) => <Result key={i.id} n={`${i.n}.`} ask={(read ? i.sentence.replace(/\? ___$/, '?') : i.sentence).replace(/___\.?/, '…')} mine={mine && `“${mine}”`} right={is === 'right'} verdict={is === 'almost' ? 'Almost: check the spelling' : 'Not right'} answer={i.answer} why={i.why} proof={i.proof} place={read?.place(i.proof)} note={read && is === 'right' && spareIn(read.limit, mine)} more={i.accept.length > 1 && <p>Also right: {i.accept.slice(1).map(a => `“${a}”`).join(', ')}.</p>} />)}</ol>
    {all.some(t => t.is === 'almost') && <p>{STRICT}</p>}</>;
}
/** The right word or sentence for each gap of a text. */
const rightIn = (paper: ReadingPaper) => (n: number): string => { for (const q of paper.questions) { if (q.type === 'fill') { const i = q.items.find(x => x.n === n); if (i) return chosen(i, i.answer); } if (q.type === 'insert') { const i = q.items.find(x => x.n === n); if (i) return q.options.find(o => o.letter === i.answer)?.text ?? ''; } } return ''; };
function Marked({ q, paper, answers }: { q: Questions; paper?: ReadingPaper; answers: Answers }) {
  const place = (proof: string | undefined) => (paper && proof ? placeOf(paper, proof) : ''), text = paper?.texts[0]!.text ?? '', right = paper ? rightIn(paper) : () => '';
  if (q.type === 'titles' || q.type === 'insert') { const name = (l: string) => { const o = q.options.find(x => x.letter === l); return !o ? '' : q.type === 'titles' ? `${o.letter}, ${o.text}` : `${o.letter}, “${o.text.replace(/\.$/, '')}”`; }; return <><ol class="results">{q.items.map(i => <Result key={i.id} n={`${i.n}.`} ask={'paragraph' in i ? `Paragraph ${i.paragraph}` : (([a, b]) => (a ? <>After “{a}”</> : <>Before “{b}”</>))(around(text, i.n, true))} mine={name(answers[i.id] ?? '')} right={answers[i.id] === i.answer} answer={name(i.answer)} why={i.why} proof={inGaps(i.proof, right)} more={'not' in i && against(i, answers[i.id] ?? '', 'sentence')} />)}</ol>{sparesOf(q).map(u => <p key={u.letter} class="soft">{q.type === 'titles' ? 'Nobody needs title' : 'No gap needs sentence'} {name(u.letter)}. {u.why}</p>)}</>; }
  if (q.type === 'match') { const name = (l: string) => { const o = q.options.find(x => x.letter === l); return !o ? '' : o.text ? `${l}, “${o.text}”` : `${bareOf(q)} ${l}`; }; return <><ol class="results">{q.items.map(i => <Result key={i.id} n={`${i.n}.`} ask={upper(i.text.replace(/___\.?/, '…'))} mine={name(answers[i.id] ?? '')} right={answers[i.id] === i.answer} answer={name(i.answer)} why={i.why} proof={i.proof} place={place(i.proof)} />)}</ol>{q.plan && <details><summary>The map</summary><PlanMap of={q.plan} /></details>}
    {q.unused?.length && <details><summary>The other letters</summary><ul class="bullets">{q.unused.map(u => <li key={u.letter}>{name(u.letter)}: {u.why}</li>)}</ul></details>}</>; }
  if (q.type === 'agree') return <ol class="results">{q.items.map(i => <Result key={i.id} n={`${i.n}.`} ask={i.text} mine={answers[i.id] ?? ''} right={answers[i.id] === i.answer} answer={i.answer} why={i.why} proof={i.proof} place={place(i.proof)} />)}</ol>;
  if (q.type === 'which') return <ol class="results">{q.items.map(i => <Result key={i.id} n={`${i.n}.`} ask={i.text} mine={answers[i.id] ? `text ${answers[i.id]}` : ''} right={answers[i.id] === i.answer} answer={`text ${i.answer}`} why={i.why} proof={i.proof} from={i.answer} more={against(i, answers[i.id] ?? '', 'text')} />)}</ol>;
  if (q.type === 'truths') { const now = answers[q.id] ?? ''; return <ol class="results">{q.options.map(o => { const chosen = now.includes(o.letter); return <li key={o.letter} class={chosen === o.correct ? 'right' : 'wrong'}><p><b>{o.letter}</b> {o.text}</p>
    <p class="msg"><Icon name={chosen === o.correct ? 'tick' : 'close'} size={20} /> <span><b>{q.ask ? (o.correct ? 'Yes' : 'No') : o.correct ? 'True' : 'Not true'}.</b> {chosen ? 'You chose it.' : 'You did not choose it.'}</span></p><details><summary>Why</summary><p>{o.why}</p><p>{o.from && `Text ${o.from}: `}“<span class="lines">{o.proof}</span>”</p></details></li>; })}</ol>; }
  if (q.type === 'swap') return <ol class="results">{q.items.map(i => <Chosen key={i.id} of={i} ask={<Marking of={i} />} now={answers[i.id] ?? ''} proof={swapped(i, chosen(i, i.answer))} />)}</ol>;
  if (q.type === 'fill') return <ol class="results">{q.items.map(i => <Chosen key={i.id} of={i} ask={around(text, i.n).join('…')} now={answers[i.id] ?? ''} proof={i.proof && inGaps(i.proof, right)} />)}</ol>;
  if (q.type === 'choose') return <ol class="results">{q.items.map(i => <Chosen key={i.id} of={{ ...i, options: i.options.map(o => o.replace(/\.$/, '')) }} now={answers[i.id] ?? ''} place={place(i.proof)} />)}</ol>;
  if (!paper) return <Typed of={gapsOf(q)} answers={answers} />;
  if (q.limit) return <Typed of={gapsOf(q)} answers={answers} read={{ limit: q.limit, place }} />;
  return <ol class="results">{itemsOf(q).map(i => { if (!('sentence' in i)) return null; const mine = (answers[i.id] ?? '').trim(); return <Result key={i.id} n={`${i.n}.`} ask={i.sentence.replace(/___\.?/, '…')} mine={mine && `“${mine}”`} right={fits(mine, i.accept)} answer={i.answer} why={i.why} proof={i.proof} from={i.from} />; })}</ol>;
}
/** The questions about something to hear, one kind after the other. `done`: they are marked now. */
export const Blocks = ({ of, answers, onAnswer }: { of: readonly Block[]; answers: Answers; onAnswer?: OnAnswer }) => <>{of.map((q, k) => { const [a, b] = numbers(q), how = of.length === 1 && q.type === 'choose' && q.items.length === 1 ? '' : HEAD[q.type](q); return <section key={k} class="card block"><h2>Question{a === b ? '' : 's'} {a}{b > a && ` ${b === a + 1 ? 'and' : 'to'} ${b}`}</h2>{'ask' in q && q.ask && <p>{q.ask}</p>}
  {onAnswer ? <>{how && <p class="soft">{how}</p>}{q.type === 'gaps' ? <Lines q={q} answers={answers} onAnswer={onAnswer} /> : <Asked q={q} answers={answers} onAnswer={onAnswer} />}</> : <Marked q={q} answers={answers} />}</section>; })}</>;
export const Results = ({ paper, answers, numbered, pairs }: { paper: ReadingPaper; answers: Answers; numbered: boolean; pairs: boolean }) => <>{paper.questions.map((q, k) => { const { right, of } = marksOf(q, answers); return <section key={k} class="card">{pairs ? <><p class="who">Text {paper.texts[k]!.letter}: {paper.texts[k]!.title}</p><h2>{titleOf(q)}</h2>{of > 1 && <p><b>{right} of {of} right</b></p>}</> : <Top q={q}><p><b>{right} of {of} right</b></p></Top>}<Marked q={q} paper={paper} answers={answers} /></section>; })}
  <section class="card"><details><summary>Read the {paper.texts.length > 1 ? 'texts' : 'text'} again</summary><Texts of={paper.texts} {...(paper.questions.some(q => q.type === 'fill' || q.type === 'insert') ? { put: n => <b key={n} class="put"><small>{n}</small> {rightIn(paper)(n)}</b> } : { numbered })} /></details></section></>;

/** What to write. */
/** How long a text must be: “150 to 200”, “at least 250” or “about 250”. With “about”, up to 12% more or less is fine: our own rule, because the exam names none. */
const longIn = ({ words: [least, most], about }: WritingTask) => (most ? `${least} to ${most}` : `${about ? 'about' : 'at least'} ${least}`), NEAR = 0.12;
export const Prompt = ({ task }: { task: WritingTask }) => <section class="card"><p class="who">{upper(task.genre)}, {longIn(task)} words</p><h2>{task.title}</h2><p>{task.prompt}</p>
  {task.cover && <><p>{task.given || task.genre === 'essay' ? 'Write about:' : `In your ${task.genre}:`}</p><ul class="bullets">{task.cover.map(c => <li key={c.point}>{c.point}</li>)}</ul></>}{task.given && <div class="given"><h3>{task.given.title}</h3><Paragraphs text={task.given.text} /></div>}</section>;
export const Length = ({ text, task }: { text: string; task: WritingTask }) => { const { words: [least, most], about } = task, n = wordCount(text), over = most ? n - most : 0, fine = about ? Math.abs(n - least) <= least * NEAR : n >= least && over <= 0; return <p id="length" class="msg"><Icon name={fine ? 'tick' : 'info'} size={20} /> <span><b class="count">{n}</b> {n === 1 ? 'word' : 'words'}. {fine ? (most || about ? 'That is the right length.' : 'That is long enough.') : over > 0 ? `${over} more than ${most}.` : `The task asks for ${longIn(task)}.`}</span></p>; };
/** `computer`: the real exam is typed. `more`: what else there is to say about the length. `clock`: there is one. */
export function Pad({ task, computer, clock = true, text, hand, more, onText, onHand }: { task: WritingTask; computer: boolean; clock?: boolean; more?: ComponentChildren; text: string; hand: boolean; onText: (t: string) => void; onHand: (on: boolean) => void }) {
  return <section class="card pad"><h2>Your text</h2>
    <ul class="checks"><li><label><input type="checkbox" checked={hand} onChange={e => onHand(e.currentTarget.checked)} /> <span>I write by hand, on paper{!computer && ', as in the real exam'}</span></label></li></ul>
    {hand ? <p>Write on paper, and count the words there. {clock && 'The clock goes on here. '}Afterwards you see the checklist and a model answer.</p>
      : <><Length text={text} task={task} />{more}<label class="field"><span class="sr">Your text</span><textarea rows={12} maxLength={TEXT_MAX} value={text} aria-describedby="length" autocomplete="off" ref={plain} spellcheck={false} onInput={e => onText(e.currentTarget.value)} /></label>
        <p class="soft">{computer ? 'The app counts every word, also those of a title. It does not check or correct your spelling, so read your text again at the end.' : 'Titles and addresses do not count in the real exam. The app counts everything. It does not check your spelling: in the exam, you have to do that yourself.'}</p></>}
    <p class="soft">Your text is only on this page. It is not saved and not sent. It is lost when you leave.</p></section>;
}

/** The learner's own text, with a way to take it along. */
export function Mine({ task, text, hand, more }: { task: WritingTask; text: string; hand: boolean; more?: ComponentChildren }) {
  const [copied, setCopied] = useState(''), field = useRef<HTMLTextAreaElement>(null);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied('Copied. You can paste it into another app.'); } catch { field.current?.select(); setCopied('Your browser did not copy it. The text is marked now, so you can copy it yourself.'); } };
  const paper = hand && <p>You wrote on paper. Take it, and compare it with the list.</p>;
  if (!text.trim()) return paper || <p>You did not write anything here.</p>;
  return <>{paper}{hand && <p>You also typed this:</p>}<Length text={text} task={task} />{more}<label class="field"><span class="sr">Your text</span><textarea ref={field} rows={12} readOnly value={text} spellcheck={false} /></label>
    <p class="row"><button type="button" class="btn" onClick={() => void copy()}>Copy my text</button></p><p class="soft" role="status">{copied}</p></>;
}
/** Why a letter is written as it is. */
const STYLE: Record<NonNullable<WritingTask['style']>, string> = { personal: 'This letter is personal, because you know the reader well.', 'semi-formal': 'This letter is semi-formal, because you know the reader, but not as a friend.', formal: 'This letter is formal, because you do not know the reader.' };
export const WritingModel = ({ task }: { task: WritingTask }) => <div class="model"><h3>A model answer</h3><p class="soft">{wordCount(task.model)} words. There are many other good answers.{task.style && ` ${STYLE[task.style]}`}</p><Paragraphs text={task.model} />
  {task.cover && <><h4>The {inLetters(task.cover.length)} points</h4><ul class="bullets">{task.cover.map(c => <li key={c.point}>{upper(c.point)}: “{c.proof}”</li>)}</ul></>}
  {task.features && <><h4>The most important information</h4><ul class="bullets">{task.features.map(f => <li key={f.point}>{upper(f.point)}: “{f.proof}”</li>)}</ul></>}
  {task.points && <><h4>Ideas in the texts</h4><p>A good answer uses several of these, in its own words. It does not need all.</p><ul class="bullets">{task.points.map(p => <li key={p.point}>{p.point} <small>(Text {p.from})</small></li>)}</ul></>}</div>;
