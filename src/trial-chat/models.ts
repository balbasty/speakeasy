import { MODEL_HOST } from '../hosts.ts';
import { PART } from '../models.ts';
import type { FileCheck } from '../models.ts';
import { WEIGHTS } from './weights-parts.ts';

/** The two large models of this trial. They come from Hugging Face: together they are 5 GB, forty times the size of our site. */
export const CHATS = ['e2b', 'e4b'] as const;
export type Chat = (typeof CHATS)[number];
export interface Weights { id: string; name: string; repo: string; revision: string; file: string; check: FileCheck; licence: string }
export const SOURCES: Record<Chat, Weights & { id: Chat; /** Memory of the whole computer, in GB, below which the page advises against it. */ wants: number }> = {
  e2b: {
    id: 'e2b', name: 'Gemma 4 E2B', repo: 'litert-community/gemma-4-E2B-it-litert-lm', revision: 'c6a1202a829ddd234650c1adaebfa7215c935c8b', licence: 'Apache-2.0', wants: 16,
    file: 'gemma-4-E2B-it-web.litertlm', check: [2008432640, '3a08e8d94e23b814ae5414469c370c503813949acb8ceaa17e4ebf8a35af35b5'],
  },
  e4b: {
    id: 'e4b', name: 'Gemma 4 E4B', repo: 'litert-community/gemma-4-E4B-it-litert-lm', revision: 'b36a48015f01c40eb6f973fc4dd3b7e67d1f734e', licence: 'Apache-2.0', wants: 24,
    file: 'gemma-4-E4B-it-web.litertlm', check: [2969059328, '3904d826d5dddd25ea173e85204caec09e68ba038116e9b992b69cbdc94f57a0'],
  },
};
/** The voice that reads the replies: one file with 109 people in it. See piper/people.ts for those that we offer. */
export const VOICE: Weights = {
  id: 'piper', name: 'Piper', repo: 'rhasspy/piper-voices', revision: 'b35e8d70c72a6e090b48d2886a80bce91d8a9593', licence: 'CC BY 4.0',
  file: 'en/en_GB/vctk/medium/en_GB-vctk-medium.onnx', check: [76972979, 'fc3d92d266b1a6c03af2a38215e0eee430ca7fb360f641d7c3dcb17c7670c0f3'],
};
export const addressOf = (w: Weights) => `${MODEL_HOST}${w.repo}/resolve/${w.revision}/${w.file}`;
export const hashesOf = (w: Weights): readonly string[] => WEIGHTS[w.check[1]] ?? [];
/** The bytes of one part: the last one is shorter. */
export const partSize = ([size]: FileCheck, i: number) => Math.min(PART, size - i * PART);
export const gigabytes = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`;

/** Apart from the examiner trial’s models, so that each page can delete its own. The app’s “Delete everything” takes both. */
export { CHAT_CACHE } from '../config.ts';
