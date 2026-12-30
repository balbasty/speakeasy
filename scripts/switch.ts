import { readFileSync, readdirSync } from 'node:fs';
import type { Exam } from '../src/app/lib/types.ts';
import { academicFrom, partlyFrom, skillsFrom } from './skills.ts';

/** For one build, or one run of the tests, SOUND_CHECK=on or SOUND_CHECK=off counts instead of what src/config.ts says, and so does EXAMINER_ANSWERS. */
for (const name of ['SOUND_CHECK', 'EXAMINER_ANSWERS']) {
  const way = process.env[name];
  if (way && !['on', 'off'].includes(way)) throw new Error(`${name} is “${way}”. It can be on or off`);
  if (way) Object.assign(globalThis, { [`__${name}__`]: way === 'on' });
}
/** What the app has of each exam: see SKILLS in src/config.ts. This runs before the mode of the build is known, so it looks at the real content, and the build with the invented content looks there: see vite.config.ts. */
const CONTENT = new URL('../content/', import.meta.url), exams = readdirSync(CONTENT).filter(f => f.endsWith('.json') && f !== 'general.json').map(f => JSON.parse(readFileSync(new URL(f, CONTENT), 'utf8')) as Exam);
export const REAL = skillsFrom(exams), ACADEMIC = academicFrom(exams), PARTLY = partlyFrom(exams, REAL);
Object.assign(globalThis, { __SKILLS__: REAL, __ACADEMIC__: ACADEMIC, __PARTLY__: PARTLY });
