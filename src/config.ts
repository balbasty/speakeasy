/** The addresses are in a file of their own, so that no file of the app holds them. */
export { MODEL_FILE_HOSTS, MODEL_HOST, MODEL_PATH } from './hosts.ts';

/** The names of a trial that is gone, of speech models. Devices may still hold its results and models, so “Delete everything” goes on looking for them. */
export const PREFIX = 'speakeasy-trial:';
/** Models that understand the learner. */
export const EXAMINER_CACHE = 'speakeasy:models';
/** The two large models that make their own replies, in parts. */
export const CHAT_CACHE = 'speakeasy:chat-models';
/** Names the app to Google when somebody signs in to sync. Public by design. There is no secret, and one must never be added: see docs/GOOGLE_SYNC.md. */
export const GOOGLE_CLIENT_ID = '761091060227-t8c8832urd0ehu8d2h349snff0djnbrs.apps.googleusercontent.com';
/** The model that hears sounds, for “Check it” in the general practice. */
export const SOUND_MODEL_CACHE = 'speakeasy:sound-model';

declare const __EXAMINER_ANSWERS__: boolean | undefined;
/**
 * Whether Settings offers “The examiner answers what you ask”. What the examiner says for it is `fill` in the content.
 * When it is off, nothing of it is offered, downloaded or started. EXAMINER_ANSWERS=off before the command builds the app without it.
 */
export const EXAMINER_ANSWERS: boolean = (typeof __EXAMINER_ANSWERS__ === 'boolean' ? __EXAMINER_ANSWERS__ : undefined) ?? true;

declare const __MARKED_LISTENING__: boolean | undefined;
/**
 * Whether LanguageCert General has its listening with marked answers. Nobody sets this: the build looks for `heard` in the content, so that what the app says of the exam
 * before its content is loaded can never be ahead of it. Only a build with the invented content can say MARKED_LISTENING=off, to test the time before.
 */
export const MARKED_LISTENING: boolean = (typeof __MARKED_LISTENING__ === 'boolean' ? __MARKED_LISTENING__ : undefined) ?? false;

declare const __MARKED_READING__: boolean | undefined;
/** Whether it has its reading too. In the same way, the build looks for `paper` in the content. A build with the invented content can say MARKED_READING=off. There is no reading without the listening. */
export const MARKED_READING: boolean = (typeof __MARKED_READING__ === 'boolean' ? __MARKED_READING__ : undefined) ?? false;

declare const __MARKED_WRITING__: boolean | undefined;
/** Whether it has its writing too, and so all four skills. The build looks for `sources` in the content. A build with the invented content can say MARKED_WRITING=off. There is no writing without the reading. */
export const MARKED_WRITING: boolean = (typeof __MARKED_WRITING__ === 'boolean' ? __MARKED_WRITING__ : undefined) ?? false;

declare const __IELTS_UKVI__: boolean | undefined;
/** Whether the app has IELTS for UKVI. The build looks for its content, and without it nothing in the app, the terms or the description names it. A build with the invented content can say IELTS_UKVI=off. */
export const IELTS_UKVI: boolean = (typeof __IELTS_UKVI__ === 'boolean' ? __IELTS_UKVI__ : undefined) ?? false;

declare const __SOUND_CHECK__: boolean | undefined;
/**
 * Whether the app has the check of sounds, “Check my sounds”. When it is off, nothing offers it, nothing of it is downloaded or started, and learners say
 * themselves how a word went. What it noted before is still read, joined and synced.
 * One build can differ: SOUND_CHECK=on or SOUND_CHECK=off before the command. The tests of a build find out by themselves.
 */
export const SOUND_CHECK: boolean = (typeof __SOUND_CHECK__ === 'boolean' ? __SOUND_CHECK__ : undefined) ?? true;
