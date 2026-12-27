import { useState } from 'preact/hooks';
import { Message } from '../ui/bits.tsx';
import { canListen, saveWay, setDevice, useWay, type Way } from './choice.ts';

/** Settings → The examiner. The choice belongs to this device. */
export function ExaminerCard() {
  const { way, more } = useWay(), can = canListen(), [lost, setLost] = useState(false), choose = (w: Way) => setLost(!saveWay(w));
  const now: Way = can ? way : 'tap';
  return <section class="card examiners"><h2>The examiner</h2>
    <fieldset class="choice"><legend class="sr">How the examiner knows that you have finished</legend>
      <label><input type="radio" name="examiner" checked={now === 'tap'} onChange={() => choose('tap')} /> <span>You tap<small>You tap when you start and stop speaking.</small></span></label>
      <label><input type="radio" name="examiner" disabled={!can} checked={now === 'listen'} onChange={() => choose('listen')} /> <span>The examiner hears when you stop <b class="new">New</b><small>{can ? 'You tap once to start a part. Then the microphone opens by itself when it is your turn, and closes when you stop. The screen shows when it is on. The app does not understand your words, so sometimes you still tap to say what you talked about.' : 'This browser cannot record sound here.'}</small></span></label></fieldset>
    {now === 'listen' && <div class="more">
      <ul class="checks"><li><label><input type="checkbox" checked={more} onChange={e => setDevice({ more: e.currentTarget.checked })} /> <span>Give me more time before the examiner answers</span></label></li></ul>
      <p class="soft">It works best in a quiet room. Wireless headphones can sound worse while the microphone is on. If you use a screen reader, choose “You tap”: the microphone would hear it.</p></div>}
    <p class="soft">This is for this device only.</p>
    <Message m={lost ? { bad: true, text: 'This browser did not let the app save your choice.' } : null} /></section>;
}
