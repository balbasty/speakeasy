// One Interactive part of GESE 7 as people get it: the built app with its real content, real recordings and real models. Only the microphone is made up: it plays our own clips.
//   npm run build, then node e2e/real.mjs [--dist dist] [--browser webkit]
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { both, wait } from './both.mjs';
import { blank, option, root, serve } from './serve.mjs';

if (!option('--dist')) process.argv.push('--dist', 'dist');
const place = serve(), { site, asked, out } = place, exam = JSON.parse(readFileSync(join(root, 'content/gese-7.json'), 'utf8')), task = exam.interactive.tasks.find(t => t.id === 'dog'), again = exam.fill.again.filter(a => a.in.includes('interactive')).map(a => a.line);
if (existsSync(join(out, 'test'))) throw new Error('This is a build for tests. Give the one that people get: npm run build');
const { step, finish } = both(place, {
  clip: "''", reset() { site.answer = (path, _req, res, headers) => { const clip = /^\/speech\/(\w+\.mp3)$/.exec(path)?.[1]; if (!clip) return false; res.writeHead(200, { ...headers, 'content-type': 'audio/mpeg' }).end(readFileSync(join(root, 'test/fixture/speech', clip))); return true; }; },
  more: () => ({}),
});
await step('GESE 7 Interactive with everything real', async p => {
  await p.go('privacy'); await p.js(`(() => { localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('gese-7')))}); localStorage.setItem('speakeasy:examiner:device', '{"asked":true}'); })()`);
  await p.go('#/settings'); await p.until('the choice', "!!document.querySelector('.examiners label:nth-of-type(3) input:enabled')"); await p.js("document.querySelector('.examiners label:nth-of-type(3) input').click()"); await p.tap('Download (81'); await p.says('Remove the files (', 180e3);
  // What the app really plays, to the end: the audio element says so. And a microphone that says one clip for each turn.
  await p.js(`(() => { const names = new Map(), blob = Response.prototype.blob, url = URL.createObjectURL, play = HTMLMediaElement.prototype.play; window.played = []; window.turns = ['question', 'unsure'];
    Response.prototype.blob = async function () { const b = await blob.call(this); b.from = this.url; return b; }; URL.createObjectURL = b => { const u = url.call(URL, b); names.set(u, b.from ?? 'own'); return u; };
    HTMLMediaElement.prototype.play = function () { const name = names.get(this.src), began = performance.now(); this.addEventListener('ended', () => { window.played.push({ id: /([^/]+)\\.mp3$/.exec(name)?.[1] ?? name, folder: /audio\\/([^/]+)\\//.exec(name)?.[1], secs: this.duration, took: (performance.now() - began) / 1000, muted: this.muted || !this.volume }); }, { once: true }); return play.call(this); };
    let a; addEventListener('click', () => { a ??= new AudioContext(); void a.resume(); }, true);
    MediaDevices.prototype.getUserMedia = async () => { a ??= new AudioContext(); const to = a.createMediaStreamDestination(), room = a.createOscillator(), low = a.createGain(), clip = window.turns.shift(); to.channelCount = 1; /* see quiet.mjs */ low.gain.value = 0.0005; room.connect(low).connect(to); room.start(); if (clip) { const s = a.createBufferSource(); s.buffer = await a.decodeAudioData(await (await fetch('./speech/' + clip + '.mp3')).arrayBuffer()); s.connect(to); s.start(a.currentTime + 1); } return to.stream; }; })()`);
  await p.js("location.hash = '#/practise/interactive'"); await p.says(task.title); await p.js(`[...document.querySelectorAll('label')].find(l => l.textContent.includes(${JSON.stringify(task.title)})).click()`); asked.length = 0; await wait(500); await p.tap('Start and record');
  const heard = async n => { await p.until(`${n} lines`, `window.played.length >= ${n}`, 90e3); return p.js('window.played'); }, one = await heard(3);
  console.log(`   ${JSON.stringify(one)}`); const text = id => [task.prompt, ...task.replies.map(r => r.line), ...task.other, ...again].find(l => l.id === id)?.text; for (const { id } of one) console.log(`   ${id}: ${text(id)}`);
  assert.equal(one[0].id, task.prompt.id); assert.equal(one[1].id, task.replies.find(r => r.about === 'your working hours').line.id); assert.equal(one[2].id, again[0].id);
  for (const x of one) { assert.equal(x.folder, 'gese-7'); assert.ok(!x.muted && x.secs > 0.5 && x.took > x.secs * 0.9, JSON.stringify(x)); }
  assert.deepEqual(asked.filter(a => /^\/(models|engine)/.test(a)), [], 'the models are on the device'); assert.doesNotMatch(await p.js("Object.entries(localStorage).join(' ')"), /on its own/i);
});
finish();
