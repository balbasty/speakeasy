import { SKILLS } from '../../src/config.ts';
import { only } from '../../scripts/skills.ts';
import { scholar } from './content.ts';

/** With the skills that this build has: see scripts/skills.ts. */
export default only(scholar(), SKILLS['languagecert-academic'], 154);
