/** The model for the check: gets it from our own site in checked parts, keeps it on this device, and lets it go. Loaded only when it is needed. */
import { alone } from '../../check/alone.ts';
import { keptFiles, type Files, type Home } from '../../check/files.ts';
import { SOUND_MODEL_CACHE } from '../../config.ts';
import { SOUND_MODEL } from '../../served.ts';
import { download, fileUrl } from '../lib/download.ts';
import { choice, choose, countStop } from './choice.ts';

const VOCAB = SOUND_MODEL.files['vocab.json']!, MODEL = SOUND_MODEL.files['onnx/model_quantized.onnx']!;
const home = (): Home => ({ cache: SOUND_MODEL_CACHE, vocab: { url: fileUrl(VOCAB[1]), check: VOCAB }, model: { check: MODEL, url: (_, hash) => fileUrl(hash) } });
const model = download({ cache: SOUND_MODEL_CACHE, ids: [SOUND_MODEL.id], files: [VOCAB, MODEL], got: () => choose({ on: true, got: true, no: false, stops: 0 }) });
export const { SIZE, missing, offered, progress, listen, stopGetting, get } = model, mend = () => model.mend();
/** Everything a check needs, from this device only. */
export const load = async (): Promise<Files & { wasm: Uint8Array }> => ({ ...await keptFiles(home()), wasm: await model.engine() });

export async function remove(): Promise<void> { await model.remove(); choose({ on: false, got: false, no: true, stops: 0, each: false }); }
/** Before a round: switches the check off if it closed the page too often, or if the browser has removed files, so that no round starts that nobody can check. Settings offers it again. */
export async function look(): Promise<void> {
  if (choice().on) await alone(async () => { countStop(); }).catch(() => { /* another tab is checking */ });
  if (choice().on && await missing()) choose({ on: false });
}
