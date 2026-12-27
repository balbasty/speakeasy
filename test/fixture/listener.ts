// The examiner that listens, without the app: e2e/listener.mjs drives it by hand. Only builds with the invented content have this page.
import { RATE, resample } from '../../src/audio.ts';
import { engineSettings } from '../../src/engine-file.ts';
import { Listener, closedModels } from '../../src/examiner/start.ts';
import { Listening } from '../../src/examiner/turns.ts';
import { partHashes } from '../../src/pieces.ts';
import { partPath, sourceOf } from '../../src/understand/models.ts';
import type { Speech } from '../../src/understand/models.ts';

history.replaceState(null, '', '/'); // the addresses of the app's files start there
const site = document.baseURI;
const load = async (speech: Speech) => {
  const hashes = [...new Set((['hear', 'match'] as const).flatMap(r => Object.values(sourceOf(r, speech).files).flatMap(partHashes)))];
  const { wasmBinary } = await engineSettings(site, 1);
  return { wasm: wasmBinary, parts: Object.fromEntries(await Promise.all(hashes.map(async h => [h, await (await fetch(site + partPath(h))).blob()] as const))) };
};
const samples = async (clip: string) => {
  const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await (await fetch(site + clip)).arrayBuffer());
  return Int16Array.from(resample(audio.getChannelData(0), audio.sampleRate), x => Math.max(-1, Math.min(1, x)) * 32767);
};
Object.assign(window, { x: { Listener, Listening, closedModels, load, samples } });
