/** The model that writes down words, for the exercises that ask for it. It is one of the two of the examiner that answers, in the same place on this device, so nobody downloads it twice. Loaded only when it is needed. */
import { EXAMINER_CACHE } from '../../config.ts';
import { SPEECH } from '../../examiner/limits.ts';
import type { Files } from '../../examiner/protocol.ts';
import { sourceOf } from '../../understand/models.ts';
import { download } from '../lib/download.ts';

const HEAR = sourceOf('hear', SPEECH), model = download({ cache: EXAMINER_CACHE, ids: [HEAR.id], files: Object.values(HEAR.files), got: () => { /* the choice in Settings, how the examiner listens, stays as it is */ } });
export const { SIZE, missing, offered, progress, listen, stopGetting, get, remove } = model, mend = () => model.mend();
/** Everything the worker needs, from this device only. */
export const load = async (): Promise<Files> => ({ parts: Object.fromEntries(await model.load()), wasm: await model.engine() });
