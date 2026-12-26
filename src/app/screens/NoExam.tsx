import type { ExamId } from '../lib/types.ts';
import { GetNew } from '../ui/GetNew.tsx';

/**
 * In place of what belongs to an exam. `exam` is null when a newer version of the app, on another device, has chosen one that this version does not have.
 * Otherwise its content did not arrive: it comes in a file of its own, and is kept on the device after the first visit.
 */
export const NoExam = ({ exam }: { exam: ExamId | null }) => (exam === null
  ? <section class="card"><h2>Update the app to practise for this exam</h2><p>On another device, you chose an exam that this version of the app does not have. What you did for it is safe here. The general practice works as before.</p><GetNew none="This is the newest version that the app could find, and it does not have the exam yet. Try again later." /></section>
  : <section class="card"><h2>The exercises are not here</h2><p>They could not be loaded. Check your connection, then try again.</p><p class="row"><button type="button" class="btn main" onClick={() => location.reload()}>Try again</button></p></section>);
