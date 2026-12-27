import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SOUND_CHECK } from '../../config.ts';
import { slipOf } from '../check/asked.ts';
import { Heard, nowOf, type Now, type Understood } from '../check/CheckIt.tsx';
import { possible, useChoice } from '../check/choice.ts';
import { Offer, useOffered } from '../check/Offer.tsx';
import { Rough } from '../check/Rough.tsx';
import { mistakeIn, remarkOn } from '../check/say.ts';
import type { Outcome, Session as Checks } from '../check/session.ts';
import { Player, type Sound } from '../lib/player.ts';
import type { Take } from '../lib/recorder.ts';
import { addChecked, addTried, addPractised, addResult } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { Icon, Title, plural } from '../ui/bits.tsx';
import { BackButton, Session } from '../ui/Session.tsx';
import { canCheck, opening, repeat, type Item } from './choose.ts';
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
  const [sound, setSound] = useState<{ sound: Sound; at: number }>({ sound: 'idle', at: 0 }), [round, setRound] = useState<(Begin & { items: Item[]; n: number }) | null>(null), ref = useRef<Player | null>(null), checks = useRef<Promise<Checks> | null>(null);
  const player = ref.current ??= new Player(GENERAL_SOUNDS, (s, at) => setSound({ sound: s, at }));
  // The model stays between two words and two rounds, because starting it again takes time, and some browsers give its memory back late. It goes with the round.
  const session = () => checks.current ??= import('../check/session.ts').then(m => new m.Session(), e => { checks.current = null; throw e; }), end = () => void checks.current?.then(s => s.end(), () => {});
  useEffect(() => () => { ref.current?.close(); ref.current = null; end(); }, []);
  const begin = (b: Begin, items = b.make()) => { if (!items.length) return setRound(null); start(player, items[0]!); setRound(r => ({ ...b, items, n: (r?.n ?? 0) + 1 })); };
  const playing = { player, ...sound };
  return <>{round ? <Round key={round.n} page={page} title={round.title} items={round.items} playing={playing} more={round.make} session={session} onAgain={items => begin(round, items)} onClose={() => { player.stop(); end(); setRound(null); scrollTo(0, 0); }} /> : children(b => begin(b), playing)}</>;
}

/** `good`: null for what has no result, or none but what the check says. `said`: it was practised. */
interface Result { item: Item; good: boolean | null; said: boolean }
/** What the check says about one exercise. `now` is on the screen, and `last` is what counts. `turn` tells an answer that comes too late to be shown. */
interface Entry { now: Now | null; last: Understood | null; run: Promise<void>; turn: number }

/** Goes through some exercises, one by one. Each result is kept at once, so leaving early loses nothing. */
function Round({ page, title, items, playing, more, session, onAgain, onClose }: { page: string; title: string; items: Item[]; playing: Playing; more: () => Item[]; session: () => Promise<Checks>; onAgain: (items: Item[]) => void; onClose: () => void }) {
  const [n, setN] = useState(0), [results, setResults] = useState<Result[]>([]), item = items[n], { player } = playing;
  useEffect(() => { const next = items[n + 1], id = next && opening(next); if (id) player.prepare([id]); }, [n]);
  const on = useChoice().on && possible(), offered = useOffered(), book = useRef<Record<number, Entry>>({}), [, draw] = useState({});
  /** One recording for the check, or null when the learner records again. Each answer replaces the one before. */
  const check = (word: string) => (take: Take | null) => {
    const e = book.current[n] ??= { now: null, last: null, run: Promise.resolve(), turn: 0 }, turn = ++e.turn, show = (now: Now | null) => { if (e.turn === turn) e.now = now; draw({}); };
    if (!take) return show(null);
    player.stop(); show({ is: 'busy', ready: true });
    e.run = session().then(s => s.check(word, take.blob, Date.now(), ready => show({ is: 'busy', ready }))).catch((): Outcome => ({ is: 'failed' })).then(o => { const now = nowOf(word, o); if (now?.is === 'done') e.last = now; show(now); });
  };
  const done = (good: boolean | null) => {
    const x = item!, was = good === true, e = book.current[n], busy = e?.now?.is === 'busy', judged = !!e && good === true && (busy || e.last?.level === 'reliable');
    if (judged) {
      good = null;
      store.update(s => addPractised(s, x.id)); // at once, because the check may still be at work, or never end
      void e.run.then(() => { const u = e.last; if (u?.level === 'reliable') store.update(s => addChecked(s, [{ tried: u.tried, id: x.id, again: u.verdict === 'unclear' ? null : u.verdict === 'again' }])); draw({}); });
    } else if (good !== null) store.update(s => addResult(s, x.id, good!));
    // The number about a reliable sound is kept also where the word as a whole is not sure enough to change anything.
    if (e && was) void e.run.then(() => { const u = e.last; if (u?.counts && u.level !== 'reliable') store.update(s => addTried(s, [u.tried])); draw({}); });
    setResults(r => [...r, { item: x, good, said: judged || good !== null }]);
    const next = items[n + 1];
    if (next) start(player, next); else player.stop();
    setN(n + 1);
  };
  if (!item) return <Summary page={page} title={title} results={results} book={book.current} playing={playing} more={more} onAgain={onAgain} onClose={onClose} />;
  const frame = (body: ComponentChildren, actions: ComponentChildren, step: string) => <Session title={title} onLeave={onClose} aside={<p class="timer">{n + 1} of {items.length}</p>} actions={actions} scrollKey={`${n} ${step}`}>{body}</Session>;
  const rest = { playing, frame, onDone: done };
  return item.kind === 'hear' ? <Hear key={n} item={item} {...rest} /> : item.kind === 'point' ? <Understand key={n} item={item} {...rest} /> : item.kind === 'gap' ? <Missing key={n} item={item} {...rest} /> : item.kind === 'text' ? <Read key={n} item={item} {...rest} />
    : item.kind !== 'say' ? <Speak key={n} item={item} {...rest} /> : <Speak key={n} item={item} check={on ? 'yes' : offered ? 'offer' : 'off'} now={book.current[n]?.now} onCheck={check(item.word)} {...rest} />;
}

const ORDER = { again: 0, unclear: 1, fine: 2 } as const;
/** What was understood in the round, those worth another go first. */
function Words({ words, busy, playing: { player }, onAgain }: { words: { item: Item; of: Understood }[]; busy: boolean; playing: Playing; onAgain: (items: Item[]) => void }) {
  const all = [...words].sort((a, b) => ORDER[a.of.verdict] - ORDER[b.of.verdict]), more = all.filter(w => w.of.verdict !== 'fine'), good = all.filter(w => w.of.verdict === 'fine'), sure = all.filter(w => w.of.counts), remark = remarkOn(store.state.tries, sure.map(w => w.of.tried));
  return <section class="card after"><h2>What we understood</h2>
    {more.length > 0 && <ul class="again">{more.map(({ item, of }) => { const m = of.verdict === 'again' ? mistakeIn(of.word, of.way) : null; return <li key={item.id}><span><b>{of.word}</b>{of.level !== 'reliable' && <> <Rough /></>}<br /><Heard of={of} />{m && of.level === 'reliable' && <><br /><small>Comes back tomorrow</small></>}</span>
      <Listen player={player} id={opening(item)!} name="Example" label={`Example of ${of.word}`} />{m?.hear && <Listen player={player} id={m.hear.clip} name={`“${m.hear.word}”`} label={`Listen to ${m.hear.word}`} />}</li>; })}</ul>}
    {more.length > 0 && <p class="row"><button type="button" class="btn" onClick={() => onAgain(more.map(w => w.item))}>Practise {more.length > 1 ? 'these' : 'this'} again</button></p>}
    {good.length > 0 && <p>We understood {more.length ? 'the others: ' : `${good.length > 1 ? 'every word that you checked' : 'the word that you checked'}: `}{good.map(({ of: { word, level } }, i) => <span key={word}>{i > 0 && ', '}<b>{word}</b>{level !== 'reliable' && <> <Rough /></>}</span>)}</p>}
    {busy && <p role="status">Checking the last word…</p>}
    {remark && <p class="msg"><Icon name="info" size={20} /> <span>{remark}</span></p>}
    {all.length > 0 && <p class="soft">The app can be wrong. Trust your ear too.</p>}</section>;
}

function Summary({ page, title, results, book, playing, more, onAgain, onClose }: { page: string; title: string; results: Result[]; book: Record<number, Entry>; playing: Playing; more: () => Item[]; onAgain: (items: Item[]) => void; onClose: () => void }) {
  const did = results.filter(r => r.said), again = [...new Map(did.filter(r => r.good === false).map(r => [r.item.id, r.item])).values()], next = useMemo(more, []), { player } = playing;
  const words = results.flatMap(({ item }, i) => { const of = book[i]?.last; return of ? [{ item, of }] : []; }), busy = Object.values(book).some(e => e.now?.is === 'busy'), marked = words.filter(({ of }) => of.verdict === 'again' && of.level === 'reliable').map(w => ({ item: w.item, topic: slipOf(w.of.word, w.of.way).topic })), repeated = (xs: Item[]) => onAgain(repeat(general, xs, Math.random));
  return (
    <Session title={title} back={page} onLeave={onClose} scrollKey="end" actions={<>{next.length > 0 && <button type="button" class="btn main" onClick={() => onAgain(next)}>Another round</button>}<BackButton main={!next.length} to={page} onClick={onClose} /></>}>
      <Title sub={did.length ? `You did ${plural(did.length, 'exercise')}.` : 'You did not practise anything this time.'}>End of the round</Title>
      {(words.length > 0 || busy) && <Words words={words} busy={busy} playing={playing} onAgain={repeated} />}
      {again.length > 0 ? <section class="card"><h2>These come back tomorrow</h2><ul class="again">{again.map(x => <li key={x.id}><span>{labelOf(x)}</span>
        {(x.kind === 'hear' ? x.pair : x.kind === 'text' ? [] : [null]).map(w => <Listen key={w} player={player} id={w && x.kind === 'hear' ? clip.word(x.voice, w) : opening(x)!} name={w ?? 'Listen'} label={`Listen to ${w ?? labelOf(x)}`} />)}</li>)}</ul>
        <p class="row"><button type="button" class="btn" onClick={() => repeated(again)}>Practise these again now</button></p></section>
        : did.length > 0 && !marked.length && !busy && <p class="msg"><Icon name="tick" size={20} /> <span>{SOUND_CHECK ? 'Nothing from this round comes back tomorrow.' : 'Nothing from this round needs to come back.'}</span></p>}
      {did.some(r => canCheck(r.item)) && <Offer words={did.flatMap(r => (r.item.kind === 'say' ? [r.item.word] : []))} />}
      {!busy && <HardTopics did={results.map(r => r.item)} hard={again} marked={marked} />}
    </Session>
  );
}
