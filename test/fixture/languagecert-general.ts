import { SKILLS } from '../../src/config.ts';
import { only } from '../../scripts/skills.ts';
import { writer } from './content.ts';

/** With the skills that this build has: see scripts/skills.ts. */
export default only(writer(), SKILLS['languagecert-general'], 142);
