/** The two small models of the examiner that answers: gets them from our own site, keeps them on this device, and lets them go. The page “The listening examiner” keeps the same files in the same place. Loaded only when it is needed. */
import { EXAMINER_CACHE } from '../../config.ts';
import { SPEECH } from '../../examiner/limits.ts';
import type { Files } from '../../examiner/protocol.ts';
import { sourceOf } from '../../understand/models.ts';
import { download } from '../lib/download.ts';
import { setAnswers } from './answers.ts';
import { saveWay, savedWay } from './choice.ts';

const SOURCES = [sourceOf('hear', SPEECH), sourceOf('match', SPEECH)];
/** Whoever has downloaded it wants it. */
const model = download({ cache: EXAMINER_CACHE, ids: SOURCES.map(s => s.id), files: SOURCES.flatMap(s => Object.values(s.files)), got: () => { setAnswers({ got: true, stops: 0, careful: false, told: false }); saveWay('match'); } });
export const { SIZE, missing, offered, progress, listen, stopGetting, get } = model, mend = () => model.mend();
/** Everything the worker needs, from this device only. */
export const load = async (): Promise<Files> => ({ parts: Object.fromEntries(await model.load()), wasm: await model.engine() });
export async function remove(): Promise<void> { await model.remove(); setAnswers({ got: false, stops: 0, careful: false, tried: false }); if (savedWay() === 'match') saveWay('listen'); }
