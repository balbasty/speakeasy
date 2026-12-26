import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SOUND_CHECK } from '../../config.ts';
import { After } from '../check/After.tsx';
import { isOn } from '../check/choice.ts';
import { Offer } from '../check/Offer.tsx';
import type { Held } from '../check/run.ts';
import { Player, type Sound } from '../lib/player.ts';
import type { Take } from '../lib/recorder.ts';
import { addPractised, addResult } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { Icon, Title, plural } from '../ui/bits.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { canCheck, canHear, opening, repeat, type Item } from './choose.ts';
import { GENERAL_SOUNDS, general } from './content.ts';
import { HardTopics } from './Hard.tsx';
import { Hear } from './Hear.tsx';
import { Missing, Read, Understand } from './Quiet.tsx';
import { Listen, Speak, type Playing } from './Speak.tsx';
import { labelOf } from './label.ts';
import { clip } from './types.ts';

const start = (player: Player, x: Item) => { const id = opening(x); if (id) void player.play(id); else player.stop(); };
/** `checks`: which of its exercises the check can judge. Without it: all that the check knows. */
export interface Begin { title: string; make: () => Item[]; checks?: (x: Item) => boolean }
/** A page from which rounds can start. The sound starts right in the tap, because iPhones allow it only there. */
export function Rounds({ page, children }: { /** The name of the page, where every round leads back to. */ page: string; children: (begin: (b: Begin) => void, playing: Playing) => ComponentChildren }) {
  const [sound, setSound] = useState<{ sound: Sound; at: number }>({ sound: 'idle', at: 0 }), [round, setRound] = useState<(Begin & { items: Item[]; n: number }) | null>(null), ref = useRef<Player | null>(null);
  const player = ref.current ??= new Player(GENERAL_SOUNDS, (s, at) => setSound({ sound: s, at }));
  useEffect(() => () => { ref.current?.close(); ref.current = null; }, []);
  const begin = (b: Begin, items = b.make()) => { if (!items.length) return setRound(null); start(player, items[0]!); setRound(r => ({ ...b, items, n: (r?.n ?? 0) + 1 })); };
  const playing = { player, ...sound };
  return <>{round ? <Round key={round.n} page={page} title={round.title} items={round.items} playing={playing} more={round.make} can={round.checks ?? canHear} onAgain={items => begin(round, items)} onClose={() => { player.stop(); setRound(null); scrollTo(0, 0); }} /> : children(b => begin(b), playing)}</>;
}

/** `good`: null for what has no result, or not yet. `waits`: the learner has said it, and only the check can say more. `heard`: its recording was kept for the check. */
interface Result { item: Item; good: boolean | null; waits: boolean; heard: boolean }

/** Goes through some exercises, one by one. Each result is kept at once, so leaving early loses nothing. */
function Round({ page, title, items, playing, more, can, onAgain, onClose }: { page: string; title: string; items: Item[]; playing: Playing; more: () => Item[]; can: (x: Item) => boolean; onAgain: (items: Item[]) => void; onClose: () => void }) {
  const [n, setN] = useState(0), [results, setResults] = useState<Result[]>([]), item = items[n], { player } = playing;
  useEffect(() => { const next = items[n + 1], id = next && opening(next); if (id) player.prepare([id]); }, [n]);
  // For the check, if it is on: the last recording of each “Say … again.” They wait in memory until the round is over, and go when the page is left.
  const held = useRef<Held[]>([]), [checks] = useState(isOn);
  useEffect(() => { const hide = () => { if (document.hidden) held.current = []; }; document.addEventListener('visibilitychange', hide); return () => { document.removeEventListener('visibilitychange', hide); held.current = []; }; }, []);
  const done = (good: boolean | null, take: Take | null = null) => {
    const heard = checks && !!take && can(item!), waits = heard && canCheck(item!); // the check decides after the round. Without a recording, the learner does
    if (waits) good = null;
    if (waits) store.update(s => addPractised(s, item!.id)); // at once, because the check may never end
    if (good !== null) store.update(s => addResult(s, item!.id, good));
    if (heard && item!.kind === 'say') held.current.push({ id: item!.id, word: item!.word, clip: opening(item!)!, blob: take!.blob, at: Date.now() });
    setResults(r => [...r, { item: item!, good, waits, heard }]);
    const next = items[n + 1];
    if (next) start(player, next); else player.stop();
    setN(n + 1);
  };
  if (!item) return <Summary page={page} title={title} results={results} held={held.current} playing={playing} more={more} can={can} onAgain={onAgain} onClose={onClose} />;
  const frame = (body: ComponentChildren, actions: ComponentChildren, step: string) => <Session title={title} onLeave={onClose} aside={<p class="timer">{n + 1} of {items.length}</p>} actions={actions} scrollKey={`${n} ${step}`}>{body}</Session>;
  const rest = { playing, frame, onDone: done };
  return item.kind === 'hear' ? <Hear key={n} item={item} {...rest} /> : item.kind === 'point' ? <Understand key={n} item={item} {...rest} /> : item.kind === 'gap' ? <Missing key={n} item={item} {...rest} /> : item.kind === 'text' ? <Read key={n} item={item} {...rest} />
    : <Speak key={n} item={item} check={!checks || item.kind !== 'say' ? 'off' : !can(item) ? 'no' : canCheck(item) ? 'yes' : 'try'} {...rest} />;
}

function Summary({ page, title, results, held: all, playing: { player }, more, can, onAgain, onClose }: { page: string; title: string; results: Result[]; held: Held[]; playing: Playing; more: () => Item[]; can: (x: Item) => boolean; onAgain: (items: Item[]) => void; onClose: () => void }) {
  const did = results.filter(r => r.good !== null || r.waits), waiting = did.filter(r => r.waits), again = [...new Map(did.filter(r => r.good === false).map(r => [r.item.id, r.item])).values()], next = useMemo(more, []);
  const [held, setHeld] = useState(all), [checked] = useState(all.length > 0), [lost] = useState(() => results.filter(r => r.heard).length > all.length), [marked, mark] = useState<string[]>([]), checking = held.length > 0; // the check has the microphone and the player off
  return (
    <Session title={title} back={page} onLeave={onClose} scrollKey="end" actions={<>{next.length > 0 && <button type="button" class="btn main" onClick={() => onAgain(next)}>Another round</button>}<BackButton main={!next.length} to={page} onClick={onClose} /></>}>
      <Title sub={did.length ? `You did ${plural(did.length, 'exercise')}.` : 'You did not practise anything this time.'}>End of the round</Title>
      {checked && <After held={held} player={player} back={again.map(x => x.id)} onOver={() => { all.length = 0; setHeld([]); }} onMarked={mark} onAgain={ids => onAgain(repeat(general, results.map(r => r.item).filter(x => ids.includes(x.id)), Math.random))} />}
      {lost && <p class="msg"><Icon name="info" size={20} /> <span>You left the page, so the recordings from before that are deleted. The app cannot check those words. They count as practised.</span></p>}
      {again.length > 0 ? <section class="card"><h2>These come back tomorrow</h2><ul class="again">{again.map(x => <li key={x.id}><span>{labelOf(x)}</span>
        {(x.kind === 'hear' ? x.pair : x.kind === 'text' ? [] : [null]).map(w => <Listen key={w} player={player} id={w && x.kind === 'hear' ? clip.word(x.voice, w) : opening(x)!} name={w ?? 'Listen'} disabled={checking} label={`Listen to ${w ?? labelOf(x)}`} />)}</li>)}</ul>
        <p class="row"><button type="button" class="btn" onClick={() => onAgain(repeat(general, again, Math.random))}>Practise these again now</button></p></section>
        : did.length > 0 && !waiting.length && !checked && <p class="msg"><Icon name="tick" size={20} /> <span>{SOUND_CHECK ? 'Nothing from this round comes back tomorrow.' : 'Nothing from this round needs to come back.'}</span></p>}
      {did.some(r => !r.waits && can(r.item)) && <Offer words={did.flatMap(r => (r.item.kind === 'say' ? [r.item.word] : []))} />}
      {!checking && <HardTopics did={results.map(r => r.item)} hard={again} marked={results.map(r => r.item).filter(x => marked.includes(x.id))} />}
    </Session>
  );
}
