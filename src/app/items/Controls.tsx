import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Choosing } from '../lib/types.ts';
import { Icon } from '../ui/bits.tsx';
import { Filling, Paragraphs } from '../screens/Sheets.tsx';
import { chosenIn, gapId, givenIn, letterOf, orderIn, type Answers } from './mark.ts';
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
export function Ticks({ item, answers, onAnswer }: Props<ItemOf<'all-right' | 'one-right'>>) {
  const several = item.kind === 'all-right', chosen = chosenIn(item, answers), toggle = (k: number) => onAnswer({ [item.id]: chosen.map((c, i) => (i === k ? !several || !c : several && c) ? letterOf(i) : '').join('') });
  return <><section class="card"><Paragraphs text={item.text} /></section>
    <section class="card"><fieldset class="choice one-of"><legend>{item.ask}</legend>{item.options.map((o, k) => <label key={k}><input type={several ? 'checkbox' : 'radio'} name={item.id} checked={chosen[k]} onChange={() => toggle(k)} /> <span>{o.text}</span></label>)}</fieldset></section></>;
}
