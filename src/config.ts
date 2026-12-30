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

export type Skill = 'speaking' | 'listening' | 'reading' | 'writing';
declare const __SKILLS__: Readonly<Record<string, readonly Skill[]>> | undefined;
/**
 * Which skills the app has of each exam that is taken skill by skill, in any order. The other exams are not in it: they are always here as a whole. Nobody sets this: the build makes it from
 * the content (scripts/skills.ts), so that what the app says of an exam before its content is loaded can never be ahead of it. Without the content of an exam that is still being
 * written, nothing in the app, the terms or the description names it. Only a build with the invented content can leave something out, to test the time before: SKILLS=ielts-ukvi:speaking.
 */
export const SKILLS: Readonly<Partial<Record<string, readonly Skill[]>>> = (typeof __SKILLS__ === 'object' ? __SKILLS__ : undefined) ?? {};

declare const __PARTLY__: Readonly<Record<string, readonly Skill[]>> | undefined;
/** The skills of which the app has something, but not all. They are not in SKILLS. */
export const PARTLY: Readonly<Partial<Record<string, readonly Skill[]>>> = (typeof __PARTLY__ === 'object' ? __PARTLY__ : undefined) ?? {};

declare const __ACADEMIC__: Readonly<Record<string, readonly Skill[]>> | undefined;
/** The same for Academic, of an exam that comes as General Training and as Academic: the skills that are not the same there, and that the app has. */
export const ACADEMIC: Readonly<Partial<Record<string, readonly Skill[]>>> = (typeof __ACADEMIC__ === 'object' ? __ACADEMIC__ : undefined) ?? {};

declare const __SOUND_CHECK__: boolean | undefined;
/**
 * Whether the app has the check of sounds, “Check my sounds”. When it is off, nothing offers it, nothing of it is downloaded or started, and learners say
 * themselves how a word went. What it noted before is still read, joined and synced.
 * One build can differ: SOUND_CHECK=on or SOUND_CHECK=off before the command. The tests of a build find out by themselves.
 */
export const SOUND_CHECK: boolean = (typeof __SOUND_CHECK__ === 'boolean' ? __SOUND_CHECK__ : undefined) ?? true;
