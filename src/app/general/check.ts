/**
 * The one place for an automatic check of a recording. There is none: the app plays the recording, and the learner judges.
 *
 * To add one, set `checker`. Only Speak.tsx calls it, after a recording and only for what `can` accepts. It returns a sentence to show,
 * or null when it is not sure. What it says is never saved and never decides when something comes back. It must work on the device: a
 * recording is never sent anywhere. The id of a word is “say/” and the word itself.
 */
export interface Checker { can(id: string): boolean; check(recording: Blob, id: string, signal: AbortSignal): Promise<string | null> }
export const checker = null as Checker | null;
