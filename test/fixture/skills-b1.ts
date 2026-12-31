import { SKILLS } from '../../src/config.ts';
import { only } from '../../scripts/skills.ts';
import { FAKE } from './content.ts';

/** With the skills that this build has: see scripts/skills.ts. */
export default only(FAKE['skills-b1']!(), SKILLS['skills-b1'], 174);
