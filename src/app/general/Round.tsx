import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Player, type Sound } from '../lib/player.ts';
import { addResult } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { Icon, Title, plural } from '../ui/bits.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { opening, repeat, type Item } from './choose.ts';
import { GENERAL_SOUNDS, general } from './content.ts';
import { HardTopics } from './Hard.tsx';
import { Hear } from './Hear.tsx';
import { Missing, Read, Understand } from './Quiet.tsx';
import { Listen, Speak, type Playing } from './Speak.tsx';
import { labelOf } from './label.ts';
import { clip } from './types.ts';

const start = (player: Player, x: Item) => { const id = opening(x); if (id) void player.play(id); else player.stop(); };
export interface Begin { title: string; make: () => Item[] }
/** A page from which rounds can start. The sound starts right in the tap, because iPhones allow it only there. */
export function Rounds({ page, children }: { /** The name of the page, where every round leads back to. */ page: string; children: (begin: (b: Begin) => void, playing: Playing) => ComponentChildren }) {
  const [sound, setSound] = useState<{ sound: Sound; at: number }>({ sound: 'idle', at: 0 }), [round, setRound] = useState<(Begin & { items: Item[]; n: number }) | null>(null), ref = useRef<Player | null>(null);
  const player = ref.current ??= new Player(GENERAL_SOUNDS, (s, at) => setSound({ sound: s, at }));
  useEffect(() => () => { ref.current?.close(); ref.current = null; }, []);
  const begin = (b: Begin, items = b.make()) => { if (!items.length) return setRound(null); start(player, items[0]!); setRound(r => ({ ...b, items, n: (r?.n ?? 0) + 1 })); };
  const playing = { player, ...sound };
  return <>{round ? <Round key={round.n} page={page} title={round.title} items={round.items} playing={playing} more={round.make} onAgain={items => begin(round, items)} onClose={() => { player.stop(); setRound(null); scrollTo(0, 0); }} /> : children(b => begin(b), playing)}</>;
}

/** Goes through some exercises, one by one. Each result is kept at once, so leaving early loses nothing. */
function Round({ page, title, items, playing, more, onAgain, onClose }: { page: string; title: string; items: Item[]; playing: Playing; more: () => Item[]; onAgain: (items: Item[]) => void; onClose: () => void }) {
  const [n, setN] = useState(0), [results, setResults] = useState<{ item: Item; good: boolean | null }[]>([]), item = items[n], { player } = playing;
  useEffect(() => { const next = items[n + 1], id = next && opening(next); if (id) player.prepare([id]); }, [n]);
  const done = (good: boolean | null) => {
    if (good !== null) store.update(s => addResult(s, item!.id, good));
    setResults(r => [...r, { item: item!, good }]);
    const next = items[n + 1];
    if (next) start(player, next); else player.stop();
    setN(n + 1);
  };
  if (!item) return <Summary page={page} title={title} results={results} playing={playing} more={more} onAgain={onAgain} onClose={onClose} />;
  const frame = (body: ComponentChildren, actions: ComponentChildren, step: string) => <Session title={title} onLeave={onClose} aside={<p class="timer">{n + 1} of {items.length}</p>} actions={actions} scrollKey={`${n} ${step}`}>{body}</Session>;
  const rest = { playing, frame, onDone: done };
  return item.kind === 'hear' ? <Hear key={n} item={item} {...rest} /> : item.kind === 'point' ? <Understand key={n} item={item} {...rest} /> : item.kind === 'gap' ? <Missing key={n} item={item} {...rest} /> : item.kind === 'text' ? <Read key={n} item={item} {...rest} />
    : <Speak key={n} item={item} {...rest} />;
}

function Summary({ page, title, results, playing: { player }, more, onAgain, onClose }: { page: string; title: string; results: { item: Item; good: boolean | null }[]; playing: Playing; more: () => Item[]; onAgain: (items: Item[]) => void; onClose: () => void }) {
  const did = results.filter(r => r.good !== null), again = [...new Map(did.filter(r => !r.good).map(r => [r.item.id, r.item])).values()], next = useMemo(more, []);
  return (
    <Session title={title} back={page} onLeave={onClose} scrollKey="end" actions={<>{next.length > 0 && <button type="button" class="btn main" onClick={() => onAgain(next)}>Another round</button>}<BackButton main={!next.length} to={page} onClick={onClose} /></>}>
      <Title sub={did.length ? `You did ${plural(did.length, 'exercise')}.` : 'You did not practise anything this time.'}>End of the round</Title>
      {again.length > 0 ? <section class="card"><h2>These come back tomorrow</h2><ul class="again">{again.map(x => <li key={x.id}><span>{labelOf(x)}</span>
        {(x.kind === 'hear' ? x.pair : x.kind === 'text' ? [] : [null]).map(w => <Listen key={w} player={player} id={w && x.kind === 'hear' ? clip.word(x.voice, w) : opening(x)!} name={w ?? 'Listen'} label={`Listen to ${w ?? labelOf(x)}`} />)}</li>)}</ul>
        <p class="row"><button type="button" class="btn" onClick={() => onAgain(repeat(general, again, Math.random))}>Practise these again now</button></p></section>
        : did.length > 0 && <p class="msg"><Icon name="tick" size={20} /> <span>Nothing from this round needs to come back.</span></p>}
      <HardTopics did={results.map(r => r.item)} hard={again} />
    </Session>
  );
}
