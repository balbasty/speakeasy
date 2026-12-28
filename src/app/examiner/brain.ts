/** Joins a part of the exam to the models. In a file of its own, which only comes when a part begins that uses it. */
import type { Recording } from '../../understand/examiner.ts';
import type { ExampleFile } from '../../understand/engine.ts';
import { closedModels } from '../../examiner/start.ts';
import { Listening } from '../../examiner/turns.ts';
import { answers, recover, type Mark } from './answers.ts';
import { inPractice } from './answers.ts';
import { load, mend, missing } from './model.ts';

/** The examples of what learners ask, for the exams that have them. */
const EXAMPLES: Record<string, () => Promise<ExampleFile>> = { 'gese-7': () => import('#content/understand/gese-7').then(m => m.default as ExampleFile) };
/** Null: the files are not here, or the browser closed the app too often. */
export async function start(exam: string, compares: boolean, mark: Mark): Promise<Listening | null> {
  await recover();
  if (!inPractice() || await missing()) return null;
  const examples = compares ? await EXAMPLES[exam]?.() : undefined;
  // A damaged file is thrown out, so that Settings offers to get it again.
  return new Listening(closedModels(() => load().catch(async e => { await mend().catch(() => {}); throw e; }), mark), examples ?? { exam, tasks: {} }, { careful: answers().careful });
}
/** Our own WAV files: 16 bits, one channel, after a header of 44 bytes. See lib/pcm.ts. */
export const soundOf = (wavs: readonly Blob[]): Promise<Recording> => Promise.all(wavs.map(async w => { const bytes = await w.slice(44).arrayBuffer(); return new Int16Array(bytes, 0, bytes.byteLength >> 1); }));
