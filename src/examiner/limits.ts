/** All the limits of the examiner that listens, in one place. They are counted here, outside the models, and most of them again in the worker. */
import { RATE } from '../audio.ts';

/** The smaller of the two that write down speech, on every device: the larger one is slower and hears learners hardly better. */
export const SPEECH = 'moonshine-tiny';
/** Only the end of a long turn is heard, in seconds. */
export const HEARD = 20;
export const MOST_SAMPLES = HEARD * RATE;
/** The longest text that goes in or comes out, in letters. A minute of quick speech is about 1,000. */
export const MOST_LETTERS = 1000;
/** So many sentences go to the worker at once. More go one batch after the other. */
export const MOST_TEXTS = 64;
/** The numbers that stand for the meaning of a sentence. */
export const NUMBERS = 384;
/** How long the examiner may think about a turn, in ms. Then the exam goes on without the model, and its worker is stopped. */
export const PATIENCE = { phone: 8_000, computer: 4_000 };
/** How long a turn may wait besides, in ms, until the examples of its task are learnt. The next turn has them then. */
export const LEARN = 3_000;
/** How long nothing may be heard from a worker that starts, and how long the start may take in all. Nobody waits for it: the exam goes on meanwhile. */
export const START = 25_000, START_MOST = 120_000;
/** The last stop for one piece of work, should nobody else be counting. */
export const WORK = 30_000;
/** After so many failures in one part, the models are left alone until the next one. */
export const FAILURES = 2;
