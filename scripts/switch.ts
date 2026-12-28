/** For one build, or one run of the tests, SOUND_CHECK=on or SOUND_CHECK=off counts instead of what src/config.ts says, and so does EXAMINER_ANSWERS. */
for (const name of ['SOUND_CHECK', 'EXAMINER_ANSWERS']) {
  const way = process.env[name];
  if (way && !['on', 'off'].includes(way)) throw new Error(`${name} is “${way}”. It can be on or off`);
  if (way) Object.assign(globalThis, { [`__${name}__`]: way === 'on' });
}

export {};
