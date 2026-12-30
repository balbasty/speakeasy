import { SKILLS } from '../../src/config.ts';
import { only } from '../../scripts/skills.ts';
import { twofold } from './content.ts';

/** With the skills that this build has: see scripts/skills.ts. */
export default only(twofold(), SKILLS['ielts-ukvi'], 165);
