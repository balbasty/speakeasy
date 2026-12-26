import { useState } from 'preact/hooks';
import { store } from '../lib/store.ts';
import { Title } from '../ui/bits.tsx';
import { Frame } from '../ui/Frame.tsx';
import { Spot } from '../ui/Scenes.tsx';
import { general } from './content.ts';
import { everythingRound, topicsRound, type Way } from './mix.ts';
import { isOn, useChoice } from '../check/choice.ts';
import { SwitchedOff, useFiles } from '../check/Offer.tsx';
import { GENERAL, MIXED, type GeneralKind } from './names.ts';
import { Rounds, type Begin } from './Round.tsx';

/** A round across all the topics of a page. Its title is that of the page, because the name of a topic could give an answer away. */
export function MixCard({ kind, begin }: { kind: GeneralKind; begin: (b: Begin) => void }) {
  const start = (way: Way, name: string) => <button type="button" class="btn main" onClick={() => begin({ title: GENERAL[kind].name, make: () => topicsRound(general, way, store.state.general, Date.now(), Math.random) })}>{name}</button>;
  return <section class="card"><h2>A mix</h2><p>{kind === 'sounds' ? 'Words from all the sounds, different each time.' : 'From all the subjects, different each time.'}</p>
    <p class="row">{kind === 'sounds' ? <>{start('hear', 'Listen and choose')}{start('say', 'Say the words')}</> : start(kind, 'Start')}</p></section>;
}

/** Kept while the app is open, as in “Without speaking”. */
let speak = true;
export function MixPage() {
  useFiles();
  const [on, turn] = useState(speak), checks = useChoice().on && isOn();
  return <Rounds page={MIXED.name}>{begin => <Frame page="practise">
    <Title sub={MIXED.short} art={<Spot part="mix" />}>{MIXED.name}</Title>
    <SwitchedOff />
    <section class="card"><h2>Ten exercises</h2>
      <div class="field"><p id="speak-now">Can you speak now?</p><div class="seg" role="group" aria-labelledby="speak-now">{([[true, 'Speaking'], [false, 'Listening only']] as const).map(([v, name]) => <button key={name} type="button" aria-pressed={on === v} onClick={() => { speak = v; turn(v); }}>{name}</button>)}</div></div>
      <p role="status">{on ? 'Tell close words apart, say words and sentences, and answer with a good phrase.' : 'Tell close words apart, write missing words, and understand somebody.'}</p>
      <p class="row"><button type="button" class="btn main" onClick={() => begin({ title: MIXED.name, make: () => everythingRound(general, on, store.state.general, Date.now(), Math.random) })}>Start</button></p>
      <p class="soft">{on ? `When you record, the microphone is on only until you tap Stop. Recordings stay on this page. They are deleted when you go on${checks ? ', or after the round if the app checks them,' : ''} or leave the page.` : 'The microphone is never used.'} Stop at any time. What you have done is kept.</p></section>
    <section class="card"><h2>What comes first</h2><p>Up to about half is what was hard before and has come back. Then comes what you have practised least.</p></section>
  </Frame>}</Rounds>;
}
