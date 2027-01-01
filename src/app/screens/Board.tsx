import type { Script } from '../lib/script.ts';
import type { Spot, ToShow } from '../lib/types.ts';
import { drawingOf } from '../items/drawn.ts';
import type { DrawnId } from '../items/types.ts';
import { Icon, upper } from '../ui/bits.tsx';
import type { Turn } from './Talk.tsx';

/** The things to tap when the examiner asks for one: letters in a picture, or words and numbers on a card. */

/** The picture that a question is about. */
export const Seen = ({ scene, title }: { scene: DrawnId; title: string }) => <div class="board"><div class="drawn"><svg viewBox="0 0 400 300" role="img" aria-label={`A picture: ${title}. To answer the questions, you must see it.`}>{drawingOf(scene)}</svg></div></div>;
/** What somebody hears who cannot see the picture: the letter, and what is there without the word of the request. */
const called = (s: Spot) => (s.tell ? `${s.name}: ${s.tell}` : s.name);
/** `onTap` is missing while the examiner speaks, and when there is only something to look back at. `picked`: what was tapped last. */
export const Board = ({ of, picked, onTap }: { of: ToShow; picked?: string | undefined; onTap?: ((name: string) => void) | null }) => {
  const keys = of.spots.map(s => <li key={s.name} style={s.x === undefined ? undefined : { left: `${s.x}%`, top: `${s.y}%` }}>{onTap === undefined ? <span class="tap"><span aria-hidden="true">{s.name}</span><span class="sr">{called(s)}</span></span>
    : <button type="button" class="tap" aria-label={called(s)} aria-disabled={onTap ? undefined : 'true'} data-picked={picked === s.name ? 'true' : undefined} onClick={() => onTap?.(s.name)}>{s.name}</button>}</li>);
  return of.scene ? <div class="board"><div class="drawn"><svg viewBox="0 0 400 300" aria-hidden="true">{drawingOf(of.scene)}</svg><ul class="taps" aria-label="The letters in the picture">{keys}</ul></div></div> : <div class="board"><ul class="taps card-of" aria-label="The card">{keys}</ul></div>;
};
/** The set that a request belongs to. */
export const setOf = (s: Script, ask: string | undefined): ToShow | undefined => s.sets?.find(x => x.asks.some(a => a.ask.id === ask)) ?? s.sets?.[0];

/** What was asked and what was tapped, with the right answers. */
export function Marked({ s, turns }: { s: Script; turns: readonly Turn[] }) {
  return <>{s.sets!.map(x => {
    const done = x.asks.flatMap(a => { const at = turns.findLastIndex(t => t.who === 'examiner' && t.line.id === a.ask.id), tap = at < 0 ? undefined : turns.slice(at).find(t => t.who === 'you' && t.tapped); return tap?.who === 'you' ? [{ ...a, tapped: tap.tapped! }] : []; }), tell = (name: string) => x.spots.find(o => o.name === name)?.tell;
    return done.length > 0 && <section key={x.id} class="card"><h2>{x.title}</h2><Board of={x} />
      <ol class="tapped">{done.map(a => <li key={a.ask.id} data-right={a.tapped.right}><p><b>{a.ask.text}</b></p><p><Icon name={a.tapped.right ? 'tick' : 'close'} size={20} /> <span>{a.tapped.right ? `Right: ${a.answer}.` : `You tapped ${a.tapped.name}. The right answer is ${a.answer}.`}{tell(a.answer) && <span class="soft"> {upper(tell(a.answer)!)}.</span>}</span></p></li>)}</ol></section>;
  })}</>;
}
