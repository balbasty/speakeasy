/** The addresses are in a file of their own, so that no file of the app holds them. */
export { MODEL_FILE_HOSTS, MODEL_HOST, MODEL_PATH } from './hosts.ts';

/** Browser storage is shared with other apps on the same address, so every name starts with this. */
export const PREFIX = 'speakeasy-trial:';
export const MODEL_CACHE = `${PREFIX}models`;
/** Models that understand the learner. Not shared with the speech model trial, whose “delete” button would empty it. */
export const EXAMINER_CACHE = 'speakeasy:models';
/** The two large models that make their own replies, in parts. */
export const CHAT_CACHE = 'speakeasy:chat-models';
/** Names the app to Google when somebody signs in to sync. Public by design. There is no secret, and one must never be added: see docs/GOOGLE_SYNC.md. */
export const GOOGLE_CLIENT_ID = '761091060227-t8c8832urd0ehu8d2h349snff0djnbrs.apps.googleusercontent.com';
/** The model that hears sounds, for the check after a round of the general practice. */
export const SOUND_MODEL_CACHE = 'speakeasy:sound-model';

declare const __SOUND_CHECK__: boolean | undefined;
/**
 * Whether the app has the check of sounds, “Check my sounds”. When it is off, nothing offers it, nothing of it is downloaded or started, and learners say
 * themselves how a word went. What it noted before is still read, joined and synced. The trial pages have their own.
 * One build can differ: SOUND_CHECK=on or SOUND_CHECK=off before the command. The tests of a build find out by themselves.
 */
export const SOUND_CHECK: boolean = (typeof __SOUND_CHECK__ === 'boolean' ? __SOUND_CHECK__ : undefined) ?? false;
