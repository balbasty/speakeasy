/** For one build, or one run of the tests, SOUND_CHECK=on or SOUND_CHECK=off counts instead of what src/config.ts says. */
const way = process.env.SOUND_CHECK;
if (way && !['on', 'off'].includes(way)) throw new Error(`SOUND_CHECK is “${way}”. It can be on or off`);
if (way) Object.assign(globalThis, { __SOUND_CHECK__: way === 'on' });

export {};
