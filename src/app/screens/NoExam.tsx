import { inUse } from '../lib/exams.ts';
import { preparing } from '../lib/state.ts';
import { useStore } from '../lib/store.ts';
import { GetNew } from '../ui/GetNew.tsx';
import { WHICH } from './Choose.tsx';

/**
 * In place of what belongs to an exam. There are three reasons: none has been chosen yet; a newer version of the app, on another device, has chosen one that
 * this version does not have; or its content did not arrive. It comes in a file of its own, and is kept on the device after the first visit.
 */
export function NoExam() {
  const s = useStore();
  if (preparing(s) === null) return <section class="card"><h2>{WHICH}</h2><p>The exercises for the exam, and your topic, are different for each exam.</p><p class="row"><a class="btn main" href="#/choose">Choose your exam</a></p></section>;
  if (inUse(s) === null) return <section class="card"><h2>Update the app to practise for this exam</h2><p>On another device, you chose an exam that this version of the app does not have. What you did for it is safe here. The general practice works as before.</p><GetNew none="This is the newest version that the app could find, and it does not have the exam yet. Try again later." /><p><a class="onward" href="#/choose">Choose another exam</a></p></section>;
  return <section class="card"><h2>The exercises are not here</h2><p>They could not be loaded. Check your connection, then try again.</p><p class="row"><button type="button" class="btn main" onClick={() => location.reload()}>Try again</button></p></section>;
}
