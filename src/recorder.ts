export type MicProblem = 'unsupported' | 'denied' | 'missing' | 'busy';
export class MicError extends Error { constructor(readonly problem: MicProblem, detail = '') { super(detail || problem); } }

/** What to tell the reader. */
export const MIC: Record<MicProblem, string> = {
  denied: 'The microphone is blocked. Allow it for this page in your browser settings, then try again.',
  unsupported: 'This browser cannot record sound on this page. Try a recent version of Safari, Chrome, Edge or Firefox.',
  missing: 'No microphone was found. Connect one, then try again.',
  busy: 'The microphone could not start. Close other apps that use it, then try again.',
};
