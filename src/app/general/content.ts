import data from '../../../content/general.json';
import type { General } from './types.ts';

/** scripts/validate.ts checks the file before every build. */
export const general = data as unknown as General;
export const GENERAL_SOUNDS = './audio/general/';
