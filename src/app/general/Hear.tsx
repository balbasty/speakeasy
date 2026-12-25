import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../ui/bits.tsx';
import type { HearItem } from './choose.ts';
import { general } from './content.ts';
import { Sounds } from './Marked.tsx';
import { Listen, Unheard, type Frame, type Playing } from './Speak.tsx';
import { clip } from './types.ts';

/** Hear one of two words, and say which. Then both can be heard again, in the same voice. */
export function Hear({ item, playing: { player, sound }, frame, onDone }: { item: HearItem; playing: Playing; frame: Frame; onDone: (good: boolean | null) => void }) {
  const [chosen, choose] = useState<0 | 1 | null>(null), heading = useRef<HTMLHeadingElement>(null), right = item.pair[item.target], id = clip.word(item.voice, right), good = chosen === item.target;
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, [chosen]);
  const body = <section class="turn drill" data-step={chosen === null ? 'choose' : 'answer'}>
    <h1 ref={heading} tabIndex={-1}>{chosen === null ? 'Which word do you hear?' : good ? <><Icon name="tick" size={30} /> Yes, “{right}”</> : <>No, it was “{right}”</>}</h1>
    <Unheard sound={sound} />
    {chosen === null
      ? <><p class="row"><Listen player={player} id={id} name="Listen again" /></p><div class="pair">{item.pair.map((w, i) => <button key={w} type="button" class="btn" disabled={sound === 'missing'} onClick={() => { player.stop(); choose(i as 0 | 1); }}>{w}</button>)}</div></>
      : <><p class="soft">Hear both words again, as often as you like.</p><div class="pair">{item.pair.map((w, i) => <button key={w} type="button" class="btn" aria-label={`Listen to ${w}`} onClick={() => void player.play(clip.word(item.voice, w))}><span><Icon name="play" size={20} /> {w}</span><Sounds of={general.words[w]!.sounds} />{i === item.target && <small>You heard this</small>}{i === chosen && !good && <small>You chose this</small>}</button>)}</div>{!good && <p class="soft">This pair comes back tomorrow.</p>}</>}
  </section>;
  return frame(body, chosen !== null ? <button type="button" class="btn main" onClick={() => onDone(good)}>Next</button> : sound === 'missing' ? <button type="button" class="btn" onClick={() => onDone(null)}>Skip</button> : <p class="soft">Tap the word that you hear.</p>, String(chosen));
}
