import { Fragment } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Choosing } from '../lib/types.ts';
import { GAP_MAX } from '../lib/paper.ts';
import { Icon, plain } from '../ui/bits.tsx';
import { Filling, Paragraphs, onEnter } from '../screens/Sheets.tsx';
import { SENTENCE_MAX, bareWord, chosenIn, gapId, givenIn, letterOf, orderIn, tap, tapped, wordsOf, type Answers } from './mark.ts';
import type { ItemOf } from './types.ts';

/** What the learner does with an item. Every control works with taps and with the keyboard alone: nothing is dragged. */
interface Props<I> { item: I; answers: Answers; onAnswer: (more: Answers) => void }

/** The first words of a part, so that its buttons can be told apart by ear. */
const startOf = (text: string) => text.split(/\s+/).slice(0, 4).join(' ').replace(/[.,;:!?]+$/, '');
/** Parts of a text to move up and down. */
export function Order({ item, answers, onAnswer }: Props<ItemOf<'order'>>) {
  const shown = orderIn(item, answers), [said, say] = useState(''), pressed = useRef<{ button: HTMLElement; top: number } | null>(null);
  // A part that moves takes the focus and the place on the screen with it, so that a second tap moves the same part again.
  useLayoutEffect(() => {
    const { button, top } = pressed.current ?? {}; pressed.current = null; if (!button) return;
    button.focus({ preventScroll: true }); const by = button.getBoundingClientRect().top - top!; button.closest('.session-body')?.scrollBy(0, by);
  }, [answers[item.id]]);
  const move = (at: number, by: 1 | -1, button: HTMLElement) => {
    const to = at + by; if (to < 0 || to >= shown.length) return;
    const next = [...shown]; [next[at], next[to]] = [next[to]!, next[at]!]; pressed.current = { button, top: button.getBoundingClientRect().top };
    onAnswer({ [item.id]: next.join('') }); say(`Moved to place ${to + 1} of ${shown.length}.`);
  };
  return <><ol class="order">{shown.map((p, at) => { const text = item.parts[p]!, button = (by: 1 | -1, name: string, end: boolean) => <button type="button" class="btn" aria-label={`Move ${name.toLowerCase()}: ${startOf(text)}`} aria-disabled={end} onClick={e => move(at, by, e.currentTarget)}><span class={`${name.toLowerCase()}-sign`}><Icon name="next" size={20} /></span> {name}</button>;
    return <li key={p}><p>{text}</p><div class="moves">{button(-1, 'Up', at === 0)}{button(1, 'Down', at === shown.length - 1)}</div></li>; })}</ol>
    <p class="sr" role="status">{said}</p></>;
}

/** A text with gaps, and under it all the words, in the order of the alphabet. A word goes into the gap that was tapped, or into the next empty one. */
export function Bank({ item, answers, onAnswer }: Props<ItemOf<'gap-bank'>>) {
  const given = givenIn(item, answers), [gap, setGap] = useState<number | null>(null), [said, say] = useState(''), words = [...item.gaps.map(g => g.answer), ...item.spares.map(s => s.word)].sort((a, b) => a.localeCompare(b, 'en'));
  const open = (n: number) => { const word = given[n - 1]; if (word) { onAnswer({ [gapId(item, n)]: '' }); say(`“${word}” is back in the list. Gap ${n} is empty.`); setGap(n); } else { say(gap === n ? '' : `Now choose a word for gap ${n}.`); setGap(gap === n ? null : n); } };
  const put = (word: string) => {
    if (given.includes(word)) return; const n = gap ?? given.indexOf('') + 1; if (!n) return say('Every gap has a word. Tap a gap to take its word out.');
    onAnswer({ [gapId(item, n)]: word }); say(`“${word}” is in gap ${n}.`); setGap(null);
  };
  return <section class="card"><div class="filling"><Paragraphs text={item.text} field put={n => { const word = given[n - 1]; return <button key={n} type="button" class="hole" aria-pressed={gap === n} aria-label={`Gap ${n}, ${word || 'empty'}`} onClick={() => open(n)}><small>{n}</small> {word}</button>; }} /></div>
    <ul class="bank" aria-label="Words">{words.map(w => { const used = given.includes(w); return <li key={w}><button type="button" class="btn" aria-disabled={used} onClick={() => put(w)}>{w}{used && <small> used</small>}</button></li>; })}</ul>
    <p class="soft" role="status">{said}</p></section>;
}

/** The same screen as in the reading of the other exams, which knows its choices by letters. */
export function Lists({ item, answers, onAnswer }: Props<ItemOf<'gap-list'>>) {
  const items = item.gaps.map((g, k): Choosing => ({ id: gapId(item, k + 1), n: k + 1, options: g.options, answer: 'abcd'[g.options.indexOf(g.answer)]!, why: g.why, not: {} })), letters = Object.fromEntries(items.map(i => [i.id, 'abcd'[i.options.indexOf(answers[i.id] ?? '')] ?? '']));
  return <section class="card"><Filling q={{ type: 'fill', items }} text={{ text: item.text }} answers={letters} onAnswer={(id, letter) => onAnswer({ [id]: items.find(i => i.id === id)!.options['abcd'.indexOf(letter)] ?? '' })} /></section>;
}
/** A question about a text, with one right answer or with several. How many there are is not told, because the test does not tell it either. */
export function Ticks({ item, answers, onAnswer }: Props<ItemOf<'all-right' | 'one-right' | 'hear-end'>>) {
  const several = item.kind === 'all-right', chosen = chosenIn(item, answers), toggle = (k: number) => onAnswer({ [item.id]: chosen.map((c, i) => (i === k ? !several || !c : several && c) ? letterOf(i) : '').join('') });
  return <>{'text' in item && <section class="card"><Paragraphs text={item.text} /></section>}
    <section class="card"><fieldset class="choice one-of"><legend>{'ask' in item ? item.ask : 'What comes at the end?'}</legend>{item.options.map((o, k) => <label key={k}><input type={several ? 'checkbox' : 'radio'} name={item.id} checked={chosen[k]} onChange={() => toggle(k)} /> <span>{o.text}</span></label>)}</fieldset></section></>;
}

/** A text with a field in each gap. Enter goes to the next one. */
export function Write({ item, answers, onAnswer }: Props<ItemOf<'hear-gaps'>>) {
  const box = useRef<HTMLElement>(null), next = onEnter(box), given = givenIn(item, answers);
  return <section class="card" ref={box}><div class="summary"><Paragraphs text={item.text} field put={n => <span key={n} class="note-gap"><b aria-hidden="true">{n}</b><input type="text" value={given[n - 1]} maxLength={GAP_MAX} aria-label={`Gap ${n}`} autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="next" ref={plain} onKeyDown={next} onInput={e => onAnswer({ [gapId(item, n)]: e.currentTarget.value })} /></span>} /></div></section>;
}
/** Each word of a text is a button that stays down. Together they are one stop of the Tab key, and the arrow keys go from word to word. */
export function Spots({ item, answers, onAnswer }: Props<ItemOf<'spot'>>) {
  const chosen = tapped(item, answers), words = wordsOf(item.text), [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null);
  const key = (e: KeyboardEvent) => {
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? words.length - 1 : null; if (to === null || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); const go = Math.min(words.length - 1, Math.max(0, to)); setAt(go); box.current!.querySelectorAll('button')[go]!.focus();
  };
  return <section class="card"><div class="tapwords" role="group" aria-label="The text. Use the arrow keys to go from word to word." ref={box} onKeyDown={key}>{words.map((w, k) => <Fragment key={k}><button type="button" aria-pressed={chosen.includes(k)} aria-label={bareWord(w)} tabIndex={k === at ? 0 : -1} onFocus={() => setAt(k)} onClick={() => onAnswer({ [item.id]: tap(chosen, k) })}><span>{w}</span></button>{' '}</Fragment>)}</div>
    <p class="soft" role="status">{chosen.length ? `Chosen: ${chosen.length}` : ''}</p></section>;
}
/** One field for a sentence. Everything that would help with the words is off, as far as the browser lets a page do that. */
export const Sentence = ({ item, answers, onAnswer }: Props<ItemOf<'dictation'>>) => <section class="card dictated"><label for="sentence">Your sentence</label><textarea id="sentence" rows={3} maxLength={SENTENCE_MAX} value={answers[item.id] ?? ''} autocomplete="off" autocapitalize="off" spellcheck={false} ref={plain} onInput={e => onAnswer({ [item.id]: e.currentTarget.value })} />
  <p class="soft">If your keyboard suggests words, do not use them: the test has no suggestions.</p></section>;
