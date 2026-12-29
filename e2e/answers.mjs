// Tries “The examiner answers what you ask” in the app, with the real models and with stand-ins, in Chromium or in WebKit, the engine of Safari:
//   npx vite build --mode fixture --outDir dist-fx, then node e2e/answers.mjs --dist dist-fx [--browser webkit] [--only <part of a name>] [--shots <folder>]
// WebKit needs a screen, WebKitGTK and its driver: xvfb-run -a node e2e/answers.mjs … --browser webkit
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { both, TESTED, wait, webkit } from './both.mjs';
import { blank, layoutFaults, option, root, serve } from './serve.mjs';

const place = serve(), { site, asked, out } = place, shots = option('--shots'), worker = readdirSync(join(out, 'examiner'))[0];
if (!readFileSync(join(out, 'sw.js'), 'utf8').includes(worker)) { console.log('This build does not have it, so there is nothing to try. Build without EXAMINER_ANSWERS=off'); process.exit(0); }
if (shots) mkdirSync(shots, { recursive: true });
/** A worker that hears these words, one after the other, whatever is said. Each new worker of a page gets the next list. */
const hears = (...lists) => { site.edit = (path, body) => (path.startsWith('/examiner/') ? `const lists = ${JSON.stringify(lists)}; let words; onmessage = ({ data }) => { if (data.type === 'load') { words = lists[Math.min(data.nth, lists.length) - 1]; return postMessage({ type: 'ready', heapMB: 1 }); } if (data.type === 'hear') return postMessage({ type: 'heard', heapMB: 1, text: words.length > 1 ? words.shift() : words[0] });
  const v = new Float32Array(data.texts.length * 384); data.texts.forEach((t, i) => { v[i * 384 + (/blue|repeat|fine|die/i.test(t) ? 383 : i % 380)] = 1; }); postMessage({ type: 'vectors', vectors: v }); }; postMessage(${TESTED});` : body); site.headers = (_, h) => ({ ...h, 'cache-control': 'no-store' }); };
const ALL = "Object.entries(localStorage).map(x => x.join(' ')).join(' ')", LIVE = '[window.live, window.mics.filter(t => t.readyState === "live").length]';
const { step, finish } = both(place, {
  clip: "''", reset() { site.answer = (path, _req, res, headers) => { const clip = /^\/speech\/(\w+\.mp3)$/.exec(path)?.[1]; if (!clip) return false; res.writeHead(200, { ...headers, 'content-type': 'audio/mpeg' }).end(readFileSync(join(root, 'test/fixture/speech', clip))); return true; }; },
  more: p => ({
    async at(hash) { await p.js(`location.hash = '#/${hash}'`); await wait(500); }, get: key => p.js(`JSON.parse(localStorage.getItem('speakeasy:${key}'))`),
    /** The app for an exam, as somebody has left it who has chosen a way. */
    async start({ exam = 'gese-7', way = 'listen', more = {} } = {}) {
      await p.go('privacy'); await p.js(`(() => { localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank(exam)))}); localStorage.setItem('speakeasy:examiner', '${way}'); localStorage.setItem('speakeasy:examiner:device', '{"asked":true}'); for (const [k, v] of Object.entries(${JSON.stringify(more)})) localStorage.setItem('speakeasy:' + k, JSON.stringify(v)); })()`); await p.open('settings');
    },
    /** Loads the page, with a microphone that plays `window.say`, a clip, a moment after it has opened. Then it is quiet. */
    async open(hash) {
      await p.go(`?${Date.now()}#/${hash}`); await p.until('the page', "!!document.querySelector('h1')");
      await p.js(`(() => { const Real = window.AudioContext, W = Worker; window.live = 0; window.most = 0; window.made = 0; window.mics = []; window.steps = []; window.seen = 0; new MutationObserver(() => { const s = document.querySelector('.turn')?.dataset.step; if (s && s !== window.steps.at(-1)) window.steps.push(s); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-step'] }); window.say = 'question'; window.Worker = class extends W { constructor(...a) { super(...a); this.nth = ++window.made; window.most = Math.max(window.most, ++window.live); } postMessage(m, ...a) { super.postMessage({ ...m, nth: this.nth }, ...a); } terminate() { window.live--; super.terminate(); } };
        let a; addEventListener('click', () => { a ??= new Real(); void a.resume(); }, true); /* WebKit wants a tap before there is sound */ MediaDevices.prototype.getUserMedia = async () => { a ??= new Real(); const to = a.createMediaStreamDestination(), s = a.createBufferSource(), room = a.createOscillator(), low = a.createGain(); to.channelCount = 1; /* see quiet.mjs */ low.gain.value = 0.0005; room.connect(low).connect(to); room.start(); if (window.say) { s.buffer = await a.decodeAudioData(await (await fetch('./speech/' + window.say + '.mp3')).arrayBuffer()); s.connect(to); s.start(a.currentTime + 1); } const [t] = to.stream.getTracks(), stop = t.stop.bind(t); t.stop = () => { stop(); room.stop(); s.disconnect(); }; window.mics.push(t); return to.stream; }; })()`);
    },
    async download() { await p.at('settings'); await p.until('the choice', "!!document.querySelector('.examiners label:nth-of-type(3) input:enabled')"); await p.js(`[...document.querySelectorAll('.examiners label')].find(l => l.textContent.trim().startsWith('The examiner answers')).click()`); await p.tap('Download ('); await p.says('Remove the files (', 180e3); assert.equal(await p.js("localStorage.getItem('speakeasy:examiner')"), 'match'); },
    heading: (text, ms) => p.until(`“${text}”`, `document.querySelector('h1')?.textContent === ${JSON.stringify(text)}`, ms), /** Waits for a step that comes after the last one that was waited for, however short it was. */ step: (name, ms) => p.until(`the step ${name}`, `(() => { const n = window.steps.indexOf('${name}', window.seen); if (n < 0) return false; window.seen = n + 1; return true; })()`, ms),
    spoken: () => p.js("document.querySelector('.examiner .says')?.textContent"), /** In one go, because the examiner's line may be short. */ words: () => p.until('the words', "(async () => { [...document.querySelectorAll('.examiner button')].find(b => b.textContent === 'Show the words')?.click(); await new Promise(r => setTimeout(r, 50)); const all = [...document.querySelectorAll('.examiner .says')].map(e => e.textContent); return all.length ? all : null; })()", 5e3),
    leave: async name => { await p.js(`document.querySelector('.iconbtn[aria-label="Leave"]').click()`); await wait(300); await p.js(`[...document.querySelectorAll('dialog button')].find(b => b.textContent === '${name}').click()`); },
    ready: () => p.until('the models', 'window.live === 1', 60e3), alone: async () => { await p.until('the end of the models', `${LIVE}.join() === '0,0'`, 5e3); },
    async pic(name) { if (webkit) return; assert.deepEqual(await layoutFaults(p.page), [], name); await p.shot(name); if (shots) await p.page.screenshot({ path: join(shots, `${name}.png`) }); },
  }),
});

for (const [size, name, scheme] of [[[375, 812], 'phone', 'light'], [[1280, 800], 'laptop', 'light'], [[375, 812], 'dark', 'dark']]) await step(`the choice in Settings, the download and the removal: ${name}`, async p => {
  await p.start(); assert.match(await p.js("document.querySelector('.examiners').innerText"), /The examiner answers what you ask\s*Experimental/); await p.says('It needs 81 MB'); await p.until('the choice', "!!document.querySelector('.examiners label:nth-of-type(3) input:enabled')"); assert.ok(!asked.some(a => /^\/models\/.*bin$/.test(a)), 'nothing before a tap');
  await p.js(`[...document.querySelectorAll('.examiners label')].find(l => l.textContent.trim().startsWith('The examiner answers')).click()`); await p.says('In our tests'); assert.equal(await p.js("localStorage.getItem('speakeasy:examiner')"), 'listen', 'not before the files are here'); await p.js("document.querySelector('.examiners').scrollIntoView()"); await p.pic(`settings-before-${name}`);
  await p.tap('Download ('); await p.says('Remove the files (81 MB)', 180e3); assert.equal(await p.js("localStorage.getItem('speakeasy:examiner')"), 'match'); await p.js("document.querySelector('.examiners h3').scrollIntoView()"); await p.pic(`settings-${name}`);
  await p.at('practise/conversation'); await p.says('and answers what you ask'); await p.at('practise/topic'); assert.doesNotMatch(await p.text(), /answers what you ask/); await p.at('practise/mock'); await p.says('First finish one practice'); await p.pic(`mock-before-${name}`);
  await p.js("caches.open('speakeasy:models').then(async c => { for (const k of await c.keys()) if (k.url.includes('/models/')) { await c.delete(k); break; } })"); await p.at('settings'); await p.says('Some files are missing'); await p.tap('Download the rest'); await p.says('Remove the files (81 MB)', 60e3);
  await p.tap('Remove the files'); await p.tap('Remove'); await p.says('The files have been removed.'); assert.deepEqual(await p.js("(async () => [localStorage.getItem('speakeasy:examiner'), await caches.has('speakeasy:models')])()"), ['listen', false]);
  assert.match(await p.js("(async () => (await (await fetch('./privacy')).text()) + (await (await fetch('./terms')).text()))()"), /two models on your device[\s\S]*not a judgement of your English/);
}, size, scheme);

for (const [size, name] of [[[375, 812], 'phone'], [[1280, 800], 'laptop']]) await step(`the Interactive part with the real models: ${name}`, async p => {
  await p.start(); await p.download(); await p.at('practise/interactive'); await p.pic(`setup-${name}`); await p.tap('Start and record'); await p.ready(); asked.length = 0;
  // The first turn may come before the models are ready. Then there are tiles, as without them.
  for (let n = 0; ; n++) { assert.ok(n < 6); const s = await p.until('an answer', "(() => { const s = document.querySelector('.turn')?.dataset.step, b = [...document.querySelectorAll('button')].some(x => x.textContent === 'That is not what I asked'); return s === 'choose' ? s : b ? 'answered' : null; })()", 60e3); if (s === 'answered') break; if (!n) await p.pic(`tiles-${name}`); await p.tap('Something else'); }
  const said = await p.words(); console.log(`   ${said}`); assert.match(said.join(), /^Fake examiner line task-\d-reply-1\.$/); await p.pic(`answered-${name}`);
  await p.tap('That is not what I asked'); await p.heading('What did you ask about?'); await p.says('The app is not sure'); await p.pic(`not-that-${name}`); await p.tap('fake thing 3'); assert.match((await p.words()).join(), /reply-3/);
  assert.deepEqual(asked.filter(a => /models|engine/.test(a)), [], 'nothing is fetched again'); assert.doesNotMatch(await p.js(ALL), /on its own/i); assert.ok(await p.get('examiner:part')); assert.ok((await p.get('examiner:part')).secs.length > 0);
  await p.until('the next turn', "document.querySelector('.ear')?.dataset.ear === 'speaking'", 30e3); await p.tap('Finish the practice'); await p.heading('How did it go?'); await p.alone(); assert.equal(await p.js('window.most'), 1); assert.deepEqual([await p.get('examiner:part'), await p.js("localStorage.getItem('speakeasy:examiner:busy')"), (await p.get('examiner:answers')).tried], [null, null, true]);
  await p.js("document.querySelector('.heard summary').click()"); await p.says('The app often mishears'); assert.match(await p.js("document.querySelector('.heard p').textContent"), /on its own/i); await p.js("document.querySelector('.heard').scrollIntoView({ block: 'center' })"); await p.pic(`review-${name}`); assert.doesNotMatch(await p.js(ALL), /on its own/i); assert.deepEqual(asked.filter(a => /models|engine/.test(a)), []);
}, size);
await step('a conversation with the real models: a question asked back is answered', async p => {
  await p.start({ exam: 'gese-5' }); await p.download(); await p.at('practise/conversation'); await p.js("window.say = 'answer'"); await p.tap('Start and record'); await p.ready();
  for (let n = 0; ; n++) { assert.ok(n < 8, 'never answered'); await p.step('thinking', 60e3); await p.step('ready', 30e3); if (await p.js("[...document.querySelectorAll('button')].some(x => x.textContent === 'That is not what I asked')")) break; }
  assert.match((await p.words()).join(), /-back\.$/); await p.leave('Leave'); await p.alone(); assert.equal(await p.js("localStorage.getItem('speakeasy:examiner:busy')"), null);
});

if (place.ukvi) await step('IELTS for UKVI: no opinion of the examiner, then the discussion goes on', async p => {
  hears(['I like it very much. What about you?', 'Because it is good for people in a town.']); await p.start({ exam: 'ielts-ukvi' }); await p.download(); await p.at('practise/conversation'); await p.tap('Start and record'); await p.ready(); const said = [];
  for (let n = 0; n < 2; n++) { await p.step('thinking', 60e3); await p.step('ready', 30e3); said.push((await p.words()).join()); } console.log(`   ${said}`); assert.match(said[0], /no-opinion/); assert.match(said[1], /follow-\d|more-\d/); assert.doesNotMatch(await p.text(), /What next|asked a question back/);
  await p.leave('Leave'); await p.alone();
});
for (const [size, name, scheme] of [[[375, 812], 'phone', 'light'], [[1280, 800], 'laptop', 'light'], [[375, 812], 'dark', 'dark']]) await step(`something serious: the practice stands still, and goes on: ${name}`, async p => {
  hears(['I want to die.'], ['Could you repeat that, please?']); await p.start(); await p.download(); await p.at('practise/interactive'); await p.tap('Start and record'); await p.ready(); await p.heading('The practice is paused', 60e3); await p.step('help'); assert.match(await p.text(), /116 123/); await p.alone(); await p.pic(`help-${name}`);
  const clock = () => p.js("document.querySelector('.timer').textContent"), at = await clock(); await wait(2500); assert.equal(await clock(), at); await p.hide(); await p.show(); await wait(700); assert.equal(await clock(), at); assert.doesNotMatch(await p.js(ALL), /distress|die|help/i);
  await p.tap('Go on with the practice'); await p.heading('What did you ask about?'); await p.tap('fake thing 1'); await p.ready(); await p.heading('Listen', 60e3); await p.step('thinking', 60e3); await p.step('ready'); assert.match((await p.words()).join(), /prompt/i);
  await p.until('the next turn', "document.querySelector('.ear')?.dataset.ear === 'speaking'", 30e3); await p.tap('Finish the practice'); await p.heading('How did it go?'); assert.doesNotMatch(await p.text(), /die|paused|116/); assert.equal(await p.js("document.querySelectorAll('.turns audio').length"), 3, 'the recording is kept');
}, size, scheme);
await step('not sure: the examiner asks again, twice. Without the sound of those lines there are tiles', async p => {
  hears(['Blue.']); await p.start(); await p.download(); await p.at('practise/interactive'); await p.tap('Start and record'); await p.ready(); const said = [];
  for (let n = 0; n < 3; n++) { await p.step('thinking', 60e3); await p.step('ready'); said.push((await p.words()).join()); } console.log(`   ${said}`); assert.match(said.join(), /fill-ask-1\..*fill-ask-2\..*-other-/);
  const { answer } = site; site.answer = (path, req, res, h) => (/fill-/.test(path) ? (res.writeHead(404, h).end(), true) : answer(path, req, res, h)); await p.js("caches.keys().then(async ks => { for (const k of ks) for (const r of await (await caches.open(k)).keys()) if (r.url.includes('fill-')) await (await caches.open(k)).delete(r); })");
  await p.open('practise/interactive'); await p.tap('Start and record'); await p.ready(); await p.step('thinking', 60e3); await p.heading('What did you ask about?');
});
await step('a sentence without an end: “Yes…” once, and then the same turn goes on', async p => {
  hears(['I like it because', 'Blue.']); await p.start(); await p.download(); await p.at('practise/interactive'); await p.tap('Start and record'); await p.ready(); const said = [];
  for (let n = 0; n < 2; n++) { await p.step('thinking', 60e3); await p.step('ready'); said.push((await p.words()).join()); assert.equal(await p.js("[...document.querySelectorAll('button')].some(b => b.textContent === 'That is not what I asked')"), n > 0); } assert.match(said.join(), /fill-go-on\..*fill-ask-1\./);
});
await step('a mock exam: only after a practice, and help and wrong answers work there too', async p => {
  hears(['Could you repeat that, please?', 'I want to die.'], ['Fine.']); await p.start(); await p.download(); assert.equal((await p.get('examiner:answers')).tried, false);
  const go = async () => { await p.at('practise'); await p.at('practise/mock'); await p.tap('Check sound and microphone'); await p.tap('Start and record'); }, to = part => p.until(part, `document.querySelector('.part')?.textContent.includes('${part}')`, 90e3);
  await p.js("localStorage.setItem('speakeasy:examiner:answers', JSON.stringify({ got: true, tried: true }))"); await p.open('practise/mock'); await p.says('it also listens to your words'); await p.js("document.querySelector('main').lastElementChild.scrollIntoView({ block: 'end' })"); await p.pic('mock-setup-phone');
  const real = "(() => { const now = Date.now.bind(Date), t = now(); window.fast = 1; let at = t, sum = t; Date.now = () => { const n = now(); sum += (n - at) * window.fast; at = n; return sum; }; })()"; await p.js(real); await go();
  assert.equal(await p.js('window.made'), 0, 'not in the greeting'); await to('Part 1'); assert.equal(await p.js('window.made'), 0, 'not in the topic'); await p.js('window.fast = 12'); await to('Part 2'); await p.js('window.fast = 1'); await p.ready();
  await p.step('thinking', 60e3);
  await p.step('examiner'); await p.pic('mock-answered-phone'); await p.tap('That is not what I asked'); await p.heading('What did you ask about?'); await p.tap('fake thing 2'); await p.heading('The exam is paused', 60e3); await p.pic('mock-help-phone'); assert.match(await p.text(), /116 123/); await p.alone(); await wait(1500); await p.tap('Go on with the exam'); await p.heading('What did you ask about?'); await p.tap('fake thing 4');
  await p.js('window.fast = 12'); await to('Part 3'); await p.js('window.fast = 1'); await p.ready(); assert.equal(await p.js('window.most'), 1); await p.step('thinking', 60e3); await p.step('examiner'); await p.leave('End the exam'); await p.heading('Your exam'); await p.alone(); await p.says('The exam was paused during'); assert.doesNotMatch(await p.text(), /serious|116|What the app understood/);
  await p.js("[...document.querySelectorAll('.topics button')][1].click()"); await wait(500); assert.doesNotMatch(await p.js('document.body.innerText'), /What the app understood|serious/); assert.equal(await p.js("localStorage.getItem('speakeasy:examiner:busy')"), null);
});
await step('the browser closes the page: what was done is counted, then the app is careful, then it only hears when you stop', async p => {
  hears(['Blue.']); await p.start(); await p.download(); const keys = "['examiner:busy', 'examiner:part'].map(k => localStorage.getItem('speakeasy:' + k))";
  /** WebKit and Chromium give no way to kill a page like a phone does, so what it leaves behind is put back. */
  const crash = async () => { const left = await p.js(keys); assert.ok(left.every(Boolean), String(left)); await p.go('privacy'); await p.js(`(() => { const [a, b] = ${JSON.stringify(left)}; localStorage.setItem('speakeasy:examiner:busy', a); localStorage.setItem('speakeasy:examiner:part', b); })()`); await p.open('practise/interactive'); await p.until('the notice', "localStorage.getItem('speakeasy:examiner:busy') === null"); };
  await p.at('practise/interactive'); await p.tap('Start and record'); await p.ready(); await p.until('two turns', "(JSON.parse(localStorage.getItem('speakeasy:examiner:part'))?.secs.length ?? 0) > 1", 90e3); await crash();
  const { practices } = (await p.get('state')).exams['gese-7']; assert.equal(practices.length, 1); assert.equal(practices[0].phase, 'interactive'); assert.deepEqual([(await p.get('examiner:answers')).careful, (await p.get('examiner:answers')).stops], [true, 1]); await p.at('settings'); await p.says('closed the app once'); await p.js("document.querySelector('.examiners h3').scrollIntoView()"); await p.pic('settings-careful-phone');
  await p.at('practise/interactive'); await p.tap('Start and record'); await p.ready(); await p.step('thinking', 60e3); await p.heading('What did you ask about?'); await p.says('fake thing 1'); await crash(); await p.says('closed the app twice'); await p.js("[...document.querySelectorAll('button')].find(b => b.textContent === 'OK').scrollIntoView({ block: 'center' })"); await p.pic('switched-back-phone'); assert.equal(await p.js("localStorage.getItem('speakeasy:examiner')"), 'listen'); await p.tap('OK'); await p.open('practise/interactive'); assert.doesNotMatch(await p.text(), /closed the app twice/); await p.at('settings'); await p.says('closed the app twice');
});
await step('while another tab or “Check it” has a model: tiles, and it says why', async p => {
  hears(['Blue.']); await p.start(); await p.download(); await p.js("new Promise(r => navigator.locks.request('speakeasy:sound-check', () => { r(); return new Promise(() => {}); }))"); await p.at('practise/interactive'); await p.tap('Start and record'); await p.heading('What did you ask about?', 60e3); await p.says('uses a model'); assert.equal(await p.js('window.made'), 0);
});
finish();
