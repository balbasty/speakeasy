/** The addresses are in a file of their own, so that no file of the app holds them. */
export { MODEL_FILE_HOSTS, MODEL_HOST, MODEL_PATH } from './hosts.ts';

/** Browser storage is shared with other apps on the same address, so every name starts with this. */
export const PREFIX = 'speakeasy-trial:';
export const MODEL_CACHE = `${PREFIX}models`;
/** Models that understand the learner. Not shared with the speech model trial, whose “delete” button would empty it. */
export const EXAMINER_CACHE = 'speakeasy:models';
/** The two large models that make their own replies, in parts. */
export const CHAT_CACHE = 'speakeasy:chat-models';
/** The model that hears sounds, for the check after a round of the general practice. */
export const SOUND_MODEL_CACHE = 'speakeasy:sound-model';
