// Writes test/fixture/voices.json: how loud each 20 ms of some of the app's own clips is, in dB, for the tests of the end of a turn (test/ends.test.ts).
// Usage: node scripts/voice-traces.mjs. Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { Powers } from '../src/app/lib/loudness.ts';

const CLIPS = ['gese-7/dog-prompt', 'gese-7/dog-reply-1', 'gese-7/dog-reply-4', 'gese-7/birthday-reply-2', 'gese-7/holiday-prompt', 'gese-7/customs-1-back', 'gese-7/customs-2-back', 'gese-7/customs-4-back', 'gese-7/education-1-back', 'gese-7/education-3-back', 'gese-7/education-5-back', 'gese-7/greeting-hello', 'gese-7/closing-end', 'ise-2/letters-reply-1', 'ise-2/letters-reply-3', 'ise-2/jacket-reply-2', 'ise-2/housework-reply-5', 'ise-2/credit-reply-4', 'ise-2/promotion-reply-6', 'ise-2/speech-reply-7'];
const trace = name => {
  const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', new URL(`../public/audio/${name}.mp3`, import.meta.url).pathname, '-f', 's16le', '-ar', '16000', '-ac', '1', '-'], { maxBuffer: 1e8 }), powers = [];
  new Powers(p => powers.push(Math.max(-99, Math.round(10 * Math.log10(p + 1e-12))))).push(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  return powers;
};
writeFileSync(new URL('../test/fixture/voices.json', import.meta.url), `{\n${CLIPS.map(c => `${JSON.stringify(c)}: ${JSON.stringify(trace(c))}`).join(',\n')}\n}\n`);
