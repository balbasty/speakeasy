import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Player } from '../lib/player.ts';
import { addChecked, addResult } from '../lib/state.ts';
import { store } from '../lib/store.ts';
import { stayAwake } from '../lib/wake.ts';
import { Icon } from '../ui/bits.tsx';
import type { Held } from './run.ts';
import { Rough } from './Rough.tsx';
import { experimentalIn, trustedIn } from '../../check/sounds.ts';
import { nearerTo, remarkOn, verdictOf, type Verdict } from './say.ts';

interface Word { held: Held; verdict: Verdict; near: string }
type Now = { is: 'busy'; done: number } | { is: 'over'; text: string } | { is: 'done'; words: Word[]; remark: string | null };
const STAY = 'These words stay as they were.';
const OVER = {
  stopped: null, failed: `We could not check your words this time. ${STAY}`, gone: `The files for the check are no longer on this device. You can get them again in Settings. ${STAY}`,
  off: `Your browser closed this page twice during the check, so we have switched the check off. This device may not have enough memory for it. You can switch it on again in Settings. ${STAY}`,
} as const;

/** After a round, for whoever has switched the check on. It runs once, with the microphone and the player off. Then it shows what is worth another go. */
export function After({ held, player, back, onOver, onMarked, onAgain }: { held: readonly Held[]; player: Player; /** What the learner has already brought back, by its ids. */ back: readonly string[]; /** The check has ended, so sounds may play again. */ onOver: () => void; /** The words that are worth another go, by their ids. */ onMarked: (ids: string[]) => void; onAgain: (ids: string[]) => void }) {
  const [now, setNow] = useState<Now>({ is: 'busy', done: 0 }), [skip] = useState(() => new AbortController()), [mine, setMine] = useState(true), [later, setLater] = useState(back);
  useEffect(() => {
    const awake = stayAwake(), left = () => {
      if (!document.hidden) return;
      player.stop(); setMine(false); setNow(n => (n.is === 'done' ? { ...n, words: n.words.map(w => ({ ...w, held: { ...w.held, blob: new Blob() } })) } : n)); // no recording outlives the visit
      if (!skip.signal.aborted) { skip.abort(); setNow(n => (n.is === 'busy' ? { is: 'over', text: `You left the page, so the check stopped. Your recordings are deleted. ${STAY}` } : n)); }
    };
    document.addEventListener('visibilitychange', left);
    void (async () => {
      const { checkRound } = await import('./run.ts');
      const o = await checkRound(held, skip.signal, done => setNow(n => (n.is === 'busy' ? { is: 'busy', done } : n)));
      if (skip.signal.aborted) return;
      if (o.is !== 'done') return setNow({ is: 'over', text: OVER[o.is] ?? OVER.failed });
      const words = o.checked.map(c => ({ ...c, verdict: verdictOf(c.tried) })), sure = words.filter(w => trustedIn(w.held.word)); // the others leave no trace
      store.update(s => addChecked(s, sure.map(w => ({ tried: w.tried, id: w.held.id, again: w.verdict === 'again' }))));
      onMarked(sure.flatMap(w => (w.verdict === 'again' ? [w.held.id] : [])));
      setNow({ is: 'done', remark: remarkOn(store.state.tries, sure.map(w => w.tried)), words: words.map(({ held: h, verdict, way }) => (verdict === 'again' ? { held: h, verdict, near: nearerTo(h.word, way) } : { held: { ...h, blob: new Blob() }, verdict, near: '' })) });
    })().catch(() => { if (!skip.signal.aborted) setNow({ is: 'over', text: OVER.failed }); }).finally(() => { awake(); onOver(); });
    return () => { document.removeEventListener('visibilitychange', left); skip.abort(); awake(); };
  }, []);
  const card = (body: ComponentChildren) => <section class="card after"><h2>Your words</h2>{body}</section>;
  if (now.is === 'busy') return card(<><p role="status">We are checking your recordings on this device. This takes about 20 seconds.</p>
    <progress value={now.done} max={held.length} aria-label="Words checked" /><p class="row"><button type="button" class="btn" onClick={() => { skip.abort(); setNow({ is: 'over', text: `You skipped the check. ${STAY}` }); }}>Skip the check</button></p></>);
  if (now.is === 'over') return card(<p class="msg" role="status"><Icon name="info" size={20} /> <span>{now.text}</span></p>);
  const sure = now.words.filter(w => trustedIn(w.held.word)), rough = now.words.filter(w => !trustedIn(w.held.word));
  const play = (h: Held) => <><button type="button" class="btn" aria-label={`Example of ${h.word}`} onClick={() => void player.play(h.clip)}><Icon name="play" size={20} />Example</button>
    {mine && <button type="button" class="btn" aria-label={`You: ${h.word}`} onClick={() => void player.play(h.blob)}><Icon name="play" size={20} />You</button>}</>;
  const names = (ws: Word[]) => ws.map(w => w.held.word).join(', '), of = (ws: Word[], v: Verdict) => ws.filter(w => w.verdict === v);
  const again = of(sure, 'again'), fine = of(sure, 'fine'), unclear = of(sure, 'unclear'), odd = of(rough, 'again');
  return <><p class="sr" role="status">The check is done.</p>
  {sure.length > 0 && card(<>
    {again.length > 0 && <><h3>Worth another go</h3><ul class="again">{again.map(({ held: h, near }) => <li key={h.id}><span><b>{h.word}</b><br />It sounded nearer to {near}.</span>{play(h)}</li>)}</ul>
      <p>{again.length > 1 ? 'They come' : 'It comes'} back tomorrow.</p><p class="row"><button type="button" class="btn" onClick={() => onAgain(again.map(w => w.held.id))}>Practise {again.length > 1 ? 'these' : 'this'} again now</button></p></>}
    {fine.length > 0 && <><h3>Nothing stood out</h3><p>{names(fine)}</p></>}
    {unclear.length > 0 && <><h3>We could not hear these well</h3><p>{names(unclear)}</p></>}
    {now.remark && <p class="msg"><Icon name="info" size={20} /> <span>{now.remark}</span></p>}
    <p class="soft">The check is sometimes wrong. Trust your own ear too.</p>
  </>)}
  {rough.length > 0 && <section class="card after rough"><h2>Experimental</h2><p>The model often gets {new Set(rough.map(w => experimentalIn(w.held.word))).size > 1 ? 'these sounds' : 'this sound'} wrong. Trust your ear more than this.</p>
    {odd.length > 0 && <ul class="again">{odd.map(({ held: h, near }) => <li key={h.id}><span><b>{h.word}</b> <Rough /><br />The model heard something nearer to {near}.</span>{play(h)}
      {later.includes(h.id) ? <p role="status">It comes back tomorrow.</p> : <button type="button" class="btn quiet" aria-label={`Bring ${h.word} back tomorrow`} onClick={() => { store.update(s => addResult(s, h.id, false)); setLater(x => [...x, h.id]); }}>Bring it back tomorrow</button>}</li>)}</ul>}
    {of(rough, 'fine').length > 0 && <><h3>Nothing stood out <Rough /></h3><p>{names(of(rough, 'fine'))}</p></>}
    {of(rough, 'unclear').length > 0 && <><h3>The model could not tell <Rough /></h3><p>{names(of(rough, 'unclear'))}</p></>}
    <p class="soft">Nothing here changes your Review, unless you ask for it.</p></section>}</>;
}
