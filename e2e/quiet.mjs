// A microphone as faint as that of an iPhone, for e2e/run.mjs and e2e/webkit.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { speechLevel, TARGET } from '../src/app/lib/loudness.ts';

const DOWN = -24;
const speech = readFileSync(new URL('../test/fixture/speech/question.mp3', import.meta.url)).toString('base64');
/** Runs in the page. The microphone says the clip again and again, 24 dB down. Keeps the recordings, and counts what plays. */
export function faint([mp3, down]) {
  const Real = window.AudioContext, make = URL.createObjectURL, play = HTMLMediaElement.prototype.play;
  window.quiet = { takes: [], played: 0 };
  URL.createObjectURL = b => { if (b.type === 'audio/wav') window.quiet.takes.push(b); return make.call(URL, b); };
  HTMLMediaElement.prototype.play = function () { window.quiet.played++; return play.call(this); };
  navigator.mediaDevices.getUserMedia = window.MediaDevices.prototype.getUserMedia = async () => {
    const a = new Real(), s = a.createBufferSource(), g = a.createGain(), to = a.createMediaStreamDestination();
    to.channelCount = 1; // as a phone's microphone. With two, WebKitGTK often gives one channel some milliseconds late, and the mix of both is weaker and hollow
    s.buffer = await a.decodeAudioData(Uint8Array.from(atob(mp3), c => c.charCodeAt(0)).buffer); s.loop = true; g.gain.value = 10 ** (down / 20); s.connect(g).connect(to); s.start(); return to.stream;
  };
}
export const args = [speech, DOWN];
/** The script that hands the last recording over, as numbers. */
export const last = "window.quiet.takes.at(-1).arrayBuffer().then(b => [...new Int16Array(b, 44)])";
export function judge(samples) {
  const level = speechLevel([Int16Array.from(samples)]); console.log(`   heard at ${level.toFixed(1)} dB, the examiner at ${TARGET}`);
  assert.ok(Math.abs(level - TARGET) < 2, `${level} dB`); assert.ok(samples.every(x => Math.abs(x) < 32500), 'nothing is cut off');
}
