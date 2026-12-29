import { useEffect, useRef, useState } from 'preact/hooks';
import { voicesNow } from '../examiner/voice.ts';
import { Player, type Sound } from '../lib/player.ts';
import type { Exam, ReadOut } from '../lib/types.ts';
import { Icon } from '../ui/bits.tsx';
import type { Turn } from './Talk.tsx';

/** What the learner recorded while reading: everything between the examiner's “please start” and the next thing that the examiner says. */
export function readingIn(begin: string, turns: readonly Turn[]): Blob[] {
  const from = turns.findLastIndex(t => t.who === 'examiner' && t.line.id === begin), rest = from < 0 ? [] : turns.slice(from + 1), to = rest.findIndex(t => t.who === 'examiner');
  return (to < 0 ? rest : rest.slice(0, to)).flatMap(t => (t.who === 'you' && t.take ? [t.take.blob] : []));
}
/** After reading aloud: the learner and an example, one after the other. The app only plays them. It says nothing about how it was, because it cannot know. */
export function ReadBack({ exam, passage, turns }: { exam: Exam; passage: ReadOut; turns: readonly Turn[] }) {
  const [sound, setSound] = useState<Sound>('idle'), [now, setNow] = useState<'you' | 'example' | null>(null), [lost, setLost] = useState<'you' | 'example'>('example'), mine = readingIn(exam.aloud!.begin.id, turns), order = useRef<('you' | 'example')[]>([]), ref = useRef<Player | null>(null);
  const player = ref.current ??= new Player(voicesNow(exam.id), (s, at) => { setSound(s); setLost(order.current[at] ?? 'example'); setNow(s === 'playing' || s === 'loading' ? order.current[at] ?? null : null); });
  useEffect(() => {
    const hide = () => { if (document.hidden) player.stop(); };
    player.prepare([passage.text.id]); document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); ref.current?.close(); ref.current = null; };
  }, []);
  const play = (you: boolean, example: boolean) => { order.current = [...(you ? mine.map(() => 'you' as const) : []), ...(example ? ['example' as const] : [])]; void player.play(...(you ? mine : []), ...(example ? [passage.text.id] : [])); };
  return <section class="readback"><h3>{mine.length ? 'Your reading and an example' : 'An example'}</h3>
    <p>{mine.length ? 'Hear yourself first, and then the example. Listen for the short stops at the end of a sentence, and for the words that are a little stronger.' : 'There is no recording of your reading, so you can only hear the example.'}</p>
    <p class="passage">{passage.text.text}</p>
    <p class="row">{mine.length > 0 && <button type="button" class="btn" onClick={() => play(true, true)}><Icon name="play" size={20} />You, then the example</button>}{mine.length > 0 && <button type="button" class="btn quiet" data-now={now === 'you'} onClick={() => play(true, false)}>You</button>}<button type="button" class={mine.length ? 'btn quiet' : 'btn'} data-now={now === 'example'} onClick={() => play(false, true)}>Example</button>{now && <button type="button" class="btn quiet" onClick={() => player.stop()}>Stop</button>}</p>
    <p class="soft" role="status">{now === 'you' ? 'You' : now === 'example' ? 'The example' : ''}</p>
    {sound === 'missing' && <p class="msg bad" role="alert"><Icon name="info" size={20} /> <span>{lost === 'you' ? 'Your browser cannot play your recording. You can still hear the example.' : 'This sound is not here. Check your connection, then tap again.'}</span></p>}
    {sound === 'blocked' && <p class="soft" role="status">Your browser did not start the sound. Tap again.</p>}
    <p class="soft">The example is a computer voice, and there are other good ways to read this text. The app gives no score for reading aloud.</p></section>;
}
