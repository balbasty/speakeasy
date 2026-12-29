import { existsSync } from 'node:fs';

/** For one build, or one run of the tests, SOUND_CHECK=on or SOUND_CHECK=off counts instead of what src/config.ts says, and so does EXAMINER_ANSWERS. */
for (const name of ['SOUND_CHECK', 'EXAMINER_ANSWERS']) {
  const way = process.env[name];
  if (way && !['on', 'off'].includes(way)) throw new Error(`${name} is “${way}”. It can be on or off`);
  if (way) Object.assign(globalThis, { [`__${name}__`]: way === 'on' });
}
/** Whether the content of an exam that may still be missing is there. This runs before the mode of the build is known, so a build with the invented content says IELTS_UKVI=off. */
Object.assign(globalThis, { __IELTS_UKVI__: process.env['IELTS_UKVI'] !== 'off' && existsSync(new URL('../content/ielts-ukvi.json', import.meta.url)) });
