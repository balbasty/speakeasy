import { filesFor, MODELS } from './models.ts';
import { RELEASE, SOURCES } from './understand/models.ts';
import type { Source } from './understand/models.ts';

/** `release`: the release of our repository that holds its parts. A release never changes, so new models need a new one. */
export interface Served extends Source { id: string; release: string }
const ipa = MODELS.find(m => m.id === 'ipa')!;
/** The 8-bit model that hears sounds, for the check of “Say … again.”. */
export const SOUND_MODEL: Served = { id: ipa.id, repo: ipa.repo, revision: ipa.revision, licence: ipa.licence, files: filesFor(ipa, 'wasm'), release: 'models-2' };
/** Every model that our site serves, if the build could get it. The build begins with the last one, and the largest may not keep the others waiting. */
export const SERVED: Served[] = [SOUND_MODEL, ...SOURCES.map(s => ({ ...s, release: RELEASE }))];
/** Those that .github/workflows/store-model-files.yml stores. */
export const NEWEST = 'models-2';
