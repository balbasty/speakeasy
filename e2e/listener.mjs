// Tries the closed worker of the examiner that listens with the real models, in Chromium or in WebKit, the engine of Safari. The app does not use it yet, so this has a page of its own:
//   node e2e/listener.mjs [--dist <build with --mode fixture and the models>] [--browser webkit] [--only <part of a name>]
// WebKit needs a screen, WebKitGTK and its driver: xvfb-run -a node e2e/listener.mjs … --browser webkit
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_CSP, headersFor } from '../scripts/headers.ts';
import { both, TESTED, wait } from './both.mjs';
import { root, serve } from './serve.mjs';

const place = serve(), { site, asked, out } = place, json = f => JSON.parse(readFileSync(join(root, f), 'utf8'));
const file = `/examiner/${readdirSync(join(out, 'examiner'))[0]}`, exam = json('content/gese-7.json'), examples = json('content/understand/gese-7.json');
const task = exam.interactive.tasks.find(t => t.id === 'dog'), question = exam.conversation.areas.flatMap(a => a.questions).find(q => q.id === 'education-1');
const ids = [task.prompt, ...task.replies.map(r => r.line), ...task.other].map(l => l.id);
const hostile = code => { site.edit = (path, body) => (path.startsWith('/examiner/') ? code : body); site.headers = (_, h) => ({ ...h, 'cache-control': 'no-store' }); }, answers = more => `onmessage = ({ data }) => { ${more} }; postMessage(${TESTED});`;
const READY = "if (data.type === 'load') return postMessage({ type: 'ready', heapMB: 1 });", SAME = "if (data.type === 'compare') { const v = new Float32Array(data.texts.length * 384); data.texts.forEach((_, i) => { v[i * 384 + i % 9] = 1; }); return postMessage({ type: 'vectors', vectors: v }); }";
const { step, finish } = both(place, {
  clip: "''", reset() { site.answer = (path, _req, res, headers) => { const clip = /^\/speech\/(\w+\.mp3)$/.exec(path)?.[1]; if (!clip) return false; res.writeHead(200, { ...headers, 'content-type': 'audio/mpeg' }).end(readFileSync(join(root, 'test/fixture/speech', clip))); return true; }; },
  more: p => ({
    async start() { await p.go('test/fixture/listener.html'); await p.until('the page', '!!window.x'); await p.js(`(() => { window.task = ${JSON.stringify(task)}; window.question = ${JSON.stringify(question)}; window.examples = ${JSON.stringify(examples)}; const Real = Worker; window.live = 0; window.most = 0; window.made = 0; window.Worker = class extends Real { constructor(...a) { super(...a); window.made++; window.most = Math.max(window.most, ++window.live); } terminate() { window.live--; super.terminate(); } }; })()`); },
    /** An examiner whose worker is a stand-in, so it needs no files. */
    async pretend(patience = 3000) { await p.start(); await p.js(`(() => { window.e = new x.Listening(x.closedModels(async () => ({ wasm: new Uint8Array(1), parts: {} })), window.examples, { patience: ${patience} }); e.begin(task); })()`); },
    ready: ms => p.until('the models', "(() => e.state === 'ready' && [e.state])()", ms),
    turn: () => p.js("e.turn(task, [new Int16Array(16000)], [task.prompt.id])"),
  }),
});

await step('the policy: no network, no code from text, nothing left', async p => {
  const sent = headersFor(readFileSync(join(out, '_headers'), 'utf8'), file); assert.equal(sent['content-security-policy'], `${CHECK_CSP}; frame-ancestors 'none'`);
  await p.start(); assert.deepEqual(await p.js("(async () => { const l = new x.Listener(), t = await l.test(); l.end(); return t; })()"), { page: true, network: true, text: true, left: [] });
});
for (const [wide, csp] of [['is lost', null], ['lets it use the network', "default-src 'none'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'"], ['lets it load another script of the site', "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'"], ['lets it load a script made of text', "default-src 'none'; script-src data: 'wasm-unsafe-eval'"]]) await step(`a policy that ${wide}: no model starts, and no file is fetched`, async p => {
  site.headers = (path, h) => { if (!path.startsWith('/examiner/')) return h; const { 'content-security-policy': _, ...rest } = h; return { ...rest, 'cache-control': 'no-store', ...(csp && { 'content-security-policy': csp }) }; };
  await p.start(); await p.js("(() => { window.e = new x.Listening(x.closedModels(() => x.load('moonshine-tiny')), window.examples); e.begin(task); })()");
  await p.until('the end', "e.state === 'off' && window.live === 0", 30e3); assert.equal((await p.turn()).say, null); assert.ok(!asked.some(a => a.startsWith('/models/')));
});

await step('real turns with the real models', async p => {
  await p.start();
  const begun = Date.now(); await p.js(`(() => { window.e = new x.Listening(x.closedModels(() => x.load('moonshine-tiny')), window.examples, { patience: 30000 }); e.begin(task); })()`);
  assert.equal((await p.turn()).without, 'wait', 'nobody waits for a model'); await p.ready(120e3); const ready = Date.now() - begun; asked.length = 0;
  const timed = work => p.js(`(async () => { const t = performance.now(), a = await (${work}); return { ...a, ms: Math.round(performance.now() - t) }; })()`), clip = n => `await x.samples('speech/${n}.mp3')`;
  await p.js(`(async () => { window.clips = { question: ${clip('question')}, unsure: ${clip('unsure')}, answer: ${clip('answer')} }; })()`);
  const one = await timed('e.turn(task, [clips.question], [task.prompt.id])'), two = await timed('e.turn(task, [clips.unsure], [task.prompt.id])'), three = await timed('e.answer(question, [clips.answer], question.followUps)');
  console.log(`   ready after ${ready} ms; ${JSON.stringify([one, two, three])}`);
  assert.equal(one.kind, 'reply'); assert.equal(one.say, task.replies.find(r => r.about === 'your working hours').line.id); assert.match(one.heard, /on its own/i); assert.ok(two.say === null || ids.includes(two.say));
  assert.equal(three.back, true); assert.deepEqual([...three.next].sort(), question.followUps.map(l => l.id).sort());
  assert.deepEqual(asked.filter(a => !a.startsWith('/speech/')), [], 'nothing is sent or fetched'); assert.deepEqual(await p.js('[window.made, window.most, localStorage.length, document.body.innerText.trim(), (await caches.keys()).length]'), [1, 1, 0, '', 0]);
  await p.js('e.end()'); assert.equal(await p.js('window.live'), 0); await p.until('the lock', "(async () => !(await navigator.locks.query()).held.some(l => l.name === 'speakeasy:sound-check'))()", 5e3);
});

await step('a worker that lies: only our own lines come out, and it is ended', async p => {
  const words = "Is the dog old? <img src=x onerror=alert(1)> \\u202Eevil";
  hostile(answers(`${READY} ${SAME} postMessage({ type: 'heard', heapMB: 1, text: '${words}', say: 'evil', html: '<b>' });`)); await p.pretend(); await p.ready(); const good = await p.turn(); assert.ok(good.say === null || ids.includes(good.say)); assert.doesNotMatch(JSON.stringify(good), /[<>\u202e]|"evil"|html/); assert.equal(await p.js('window.live'), 1); await p.js('e.end()'); await wait(1200);
  for (const bad of ["{ type: 'heard', heapMB: 1, text: 'x'.repeat(1001) }", "{ type: 'heard', heapMB: 1, text: { toString: () => 'x' }.toString }", "{ type: 'heard', text: 5, heapMB: 1 }", "{ type: 'ready', heapMB: 1 }", "{ type: 'answer', say: 'dog-prompt' }", "null"]) {
    hostile(answers(`${READY} ${SAME} try { postMessage(${bad}); } catch { postMessage(1); }`)); await p.pretend(); await p.ready(); const a = await p.turn(); assert.deepEqual([a.say, a.without, a.heard], [null, 'failed', ''], bad); assert.equal(await p.js('window.live'), 0, bad);
  }
  hostile(answers(`${READY} ${SAME.replace('= 1; });', '= NaN; });')}`)); await p.pretend(); await p.until('the end', "e.state === 'off' && window.live === 0"); assert.equal((await p.turn()).say, null);
  hostile(answers(`${READY} ${SAME} postMessage({ type: 'heard', heapMB: 1, text: 'Hello there.' }); for (let i = 0; i < 1000; i++) postMessage({ type: 'heard', heapMB: 1, text: 'Hello there.' });`)); await p.pretend(); await p.ready(); await p.turn(); await p.until('the end of a flood', 'window.live === 0', 5e3);
});
await step('a worker that hangs is stopped in time, and after the second time it stays off', async p => {
  hostile(answers(`${READY} ${SAME} for (;;);`)); await p.pretend(700); await p.ready();
  let t = Date.now(), a = await p.turn(); assert.equal(a.without, 'late'); assert.ok(Date.now() - t < 2500); assert.equal(await p.js('window.live'), 0);
  assert.equal((await p.turn()).without, 'wait'); await p.ready(); assert.equal((await p.turn()).without, 'late'); a = await p.turn(); assert.equal(a.without, 'off'); await wait(1500); assert.deepEqual(await p.js('[window.made, window.live, window.most]'), [2, 0, 1]);
});
await step('a hidden page stops the worker, and the next turn starts it again', async p => {
  hostile(answers(`${READY} ${SAME} postMessage({ type: 'heard', heapMB: 1, text: 'Could you repeat that, please?' });`)); await p.pretend(); await p.ready(); assert.equal((await p.turn()).say, task.prompt.id);
  await p.hide(); assert.equal(await p.js('window.live'), 0); await p.show(); assert.equal((await p.turn()).without, 'wait'); await p.ready(); assert.equal((await p.turn()).kind, 'again'); assert.equal(await p.js('window.most'), 1);
  await p.js("e.end()"); assert.equal((await p.turn()).say, null); await wait(1300); assert.equal(await p.js('window.live'), 0);
});
await step('while another tab or “Check it” has a model, none is started', async p => {
  hostile(answers(READY)); await p.start(); await p.js("(async () => { await new Promise(r => navigator.locks.request('speakeasy:sound-check', () => { r(); return new Promise(() => {}); })); window.e = new x.Listening(x.closedModels(async () => ({ wasm: new Uint8Array(1), parts: {} })), window.examples); e.begin(task); })()"); await wait(300); assert.equal((await p.turn()).without, 'busy'); assert.equal(await p.js('window.made'), 0);
});
finish();
