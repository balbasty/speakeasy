// Tries the check trial with the real model, in Chromium or in WebKit, the engine of Safari:
//   node e2e/check.mjs --dist <build> --models <folder with the files as on Hugging Face> [--browser webkit] [--only <part of a name>] [--shots <folder>]
// WebKit needs a screen, WebKitGTK and its driver: xvfb-run -a node e2e/check.mjs … --browser webkit
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_CSP, checkPageCsp, headersFor, PAGE_CSP } from '../scripts/headers.ts';
import { modelHost } from './model.mjs';
import { launch, layoutFaults, option, serve } from './serve.mjs';

const { server, site, base, asked, out } = serve(), host = modelHost(site, base), only = option('--only'), shots = option('--shots'), webkit = option('--browser') === 'webkit';
const wait = ms => new Promise(r => setTimeout(r, ms)), RESULTS = 'speakeasy:trial-check:results', MARK = 'speakeasy:trial-check:busy';
const checker = `/check/${readdirSync(join(out, 'check')).find(f => f.startsWith('checker-'))}`;
let failures = 0, driver, browser;

/** What both browsers can do, so that every test runs in both. */
async function open(size = [375, 812], scheme = 'light') {
  let js, click, close, shot = async () => {}, page = null;
  if (webkit) {
    const port = 7000 + process.pid % 2000; driver ??= spawn('WebKitWebDriver', [`--port=${port}`], { stdio: 'ignore' }); await wait(1500);
    const ask = async (method, path, body) => { const r = await fetch(`http://127.0.0.1:${port}/session${path}`, { method, body: body && JSON.stringify(body) }), { value } = await r.json(); if (!r.ok) throw new Error(JSON.stringify(value).slice(0, 500)); return value; };
    const { sessionId } = await ask('POST', '', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER ?? '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
    js = async script => ask('POST', `/${sessionId}/execute/async`, { script: `const done = arguments[arguments.length - 1]; (async () => (${script}))().then(x => done(x ?? null), e => done('ERROR ' + e));`, args: [] });
    click = async xpath => { const e = Object.values(await ask('POST', `/${sessionId}/element`, { using: 'xpath', value: xpath }))[0]; await ask('POST', `/${sessionId}/element/${e}/click`, {}); };
    close = () => ask('DELETE', `/${sessionId}`).catch(() => {});
    var go = path => ask('POST', `/${sessionId}/url`, { url: base + path });
  } else {
    browser ??= await launch();
    const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, colorScheme: scheme }); page = await context.newPage();
    page.on('pageerror', e => { console.error(`   page error: ${e}`); failures++; }); page.on('dialog', d => d.accept());
    js = script => page.evaluate(`(async () => (${script}))()`); click = xpath => page.click(`xpath=${xpath}`); close = () => context.close();
    go = path => page.goto(base + path); shot = async (name, from) => { if (!shots) return; if (from) await js(`document.querySelector('${from}').scrollIntoView()`); await page.screenshot({ path: join(shots, `${name}.png`), fullPage: !from }); };
  }
  const until = async (what, script, ms = 60e3) => { for (const end = Date.now() + ms; Date.now() < end; await wait(200)) { const x = await js(script); if (x) return x; } throw new Error(`${what} never came. The page says: ${String(await js('document.querySelector("main")?.innerText')).slice(0, 3000)}`); };
  const p = {
    get page() { return page; }, /** Goes on in another tab. */ use: n => { page = n; }, js, until, go, shot, close,
    tap: async name => { const x = `//button[not(@disabled) and starts-with(normalize-space(), '${name}')]`; await until(`the button ${name}`, `!!document.evaluate(${JSON.stringify(x)}, document, null, 9).singleNodeValue`); await click(x); },
    says: (text, ms) => until(text, `document.body.innerText.includes(${JSON.stringify(text)})`, ms),
    text: () => js('document.querySelector("main").innerText'),
    rounds: () => js(`JSON.parse(localStorage.getItem('${RESULTS}') ?? '{"rounds":[]}').rounds`),
    mark: () => js(`JSON.parse(localStorage.getItem('${MARK}'))`),
    ended: (n, ms = 180e3) => until(`round ${n}`, `JSON.parse(localStorage.getItem('${RESULTS}') ?? '{"rounds":[]}').rounds.length >= ${n}`, ms),
    choose: n => js(`(() => { const s = document.querySelector('#rounds'); s.value = '${n}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`),
    hide: () => js(`(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); })()`),
    show: () => js(`(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); })()`),
    async ready() { await go('trial-check'); await p.says('Passed.'); if (!await js('document.body.innerText.includes("The model is on this device.")')) { await wait(500); if (await js('document.body.innerText.includes("Nothing is downloaded until you tap")')) await p.tap('Download ('); await p.says('The model is on this device.', 120e3); } },
    /** The microphone gives our own clip of the phrase on the screen. */
    pretend: () => js(`(() => { const Real = window.AudioContext; window.mics = []; MediaDevices.prototype.getUserMedia = async () => {
      const word = document.querySelector('[data-word]').dataset.word, a = new Real(), to = a.createMediaStreamDestination(), s = a.createBufferSource(); s.buffer = await a.decodeAudioData(await (await fetch('./audio/general/again/emma/' + word + '.mp3')).arrayBuffer());
      s.connect(to); s.start(a.currentTime + .3); window.spoken = false; s.onended = () => { window.spoken = true; }; window.mics.push(...to.stream.getTracks()); return to.stream; }; })()`),
    async speak() { await js('window.spoken = false'); await p.tap('Record'); await until('the end of the clip', 'window.spoken === true', 20e3); await wait(300); await js(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Stop')?.click()`); await p.says('Listen to yourself'); },
  };
  return p;
}
async function step(name, run, ...how) {
  if (only && !name.includes(only)) return;
  const t = Date.now(); let p;
  site.edit = null; site.headers = null; host.stopAt = Infinity; host.ranges = true; host.asked.length = 0; asked.length = 0;
  try { p = await open(...how); await run(p); console.log(`ok ${name} (${Date.now() - t} ms)`); } catch (e) { failures++; console.error(`FAILED ${name}\n${e.stack}`); } finally { await p?.close(); }
}
/** A worker that says whatever a test wants, in place of ours. */
const hostile = code => { site.edit = (file, body) => (file.startsWith('/check/') ? code : body); };
const TESTED = "{ type: 'tested', network: true, text: true, left: [] }";

try {
  await step('the app and the other pages keep their policies', async p => {
    const rules = readFileSync(join(out, '_headers'), 'utf8');
    assert.equal(headersFor(rules, checker)['content-security-policy'], `${CHECK_CSP}; frame-ancestors 'none'`); assert.equal(headersFor(rules, '/')['content-security-policy'], `${PAGE_CSP}; frame-ancestors 'none'`);
    for (const f of ['index', 'trial', 'trial-examiner', 'trial-chat']) assert.ok(!readFileSync(join(out, `${f}.html`), 'utf8').includes('trial-check'), `${f} does not name it`);
    for (const f of readdirSync(join(out, 'assets')).filter(f => /^(index|trial|examiner|chat|main)-.*\.js$/.test(f))) assert.ok(!readFileSync(join(out, 'assets', f), 'utf8').includes('trial-check'), `${f} does not name it`);
    assert.ok(!readFileSync(join(out, 'sw.js'), 'utf8').includes('check/'), 'the app does not store it');
    assert.match(readFileSync(join(out, 'trial-check.html'), 'utf8'), new RegExp(`content="${checkPageCsp(['https://huggingface.co', 'https://*.hf.co']).replace(/[*.]/g, '\\$&')}"`));
    await p.go('');
    assert.equal(await p.js(`WebAssembly.instantiate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,127,3,2,1,0,7,5,1,1,102,0,0,10,6,1,4,0,65,42,11])).then(() => 'ran', () => 'refused')`), 'refused', 'the app cannot run WebAssembly');
  });
  await step('the worker has no way out', async p => {
    const answer = site.answer, real = readFileSync(join(out, checker));
    const probe = `const out = {}, no = async f => { try { await f(); return 'works'; } catch { return 'refused'; } }, start = async make => { let w; try { w = make(); } catch { return 'refused'; } return new Promise(r => { w.onmessage = () => r('works'); w.onerror = e => { e.preventDefault?.(); r('refused'); }; setTimeout(r, 1500, 'silent'); }); };
      out.site = await no(() => fetch('/icon.svg')); out.data = await no(() => fetch('data:,x')); out.text = await no(() => (0, eval)('1')); out.make = await no(() => new Function('1')()); out.load = await no(() => import('/recorder-worklet.js?leak')); out.blobScript = await no(() => import(URL.createObjectURL(new Blob(['export {}'], { type: 'text/javascript' }))));
      out.file = await start(() => new Worker('/check/hello.js', { type: 'module' })); out.engine = await start(() => new Worker('/engine/hello.js')); out.blob = await start(() => new Worker(URL.createObjectURL(new Blob(['postMessage(1)']))));
      out.wasm = await no(() => WebAssembly.instantiate(new Uint8Array([0,97,115,109,1,0,0,0]))); postMessage(out);`;
    const after = `\n;{ const names = ['caches', 'indexedDB', 'BroadcastChannel', 'Worker', 'SharedWorker', 'fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts']; postMessage({ left: names.filter(n => n in globalThis || typeof globalThis[n] !== 'undefined'), nav: ['storage', 'serviceWorker', 'locks'].filter(n => navigator[n] !== undefined) }); }`;
    const send = (res, headers, body) => { res.writeHead(200, { ...headers, 'content-type': 'text/javascript' }).end(body); return true; };
    site.answer = (path, req, res, headers) => (path === '/check/probe.js' ? send(res, headers, probe) : path === '/check/after.js' ? send(res, headers, Buffer.concat([real, Buffer.from(after)])) : path.endsWith('/hello.js') ? send(res, headers, 'postMessage(1)') : answer(path, req, res, headers));
    try {
      await p.go('trial-check'); await p.says('Passed.');
      const from = (path, test) => p.js(`new Promise((r, no) => { const w = new Worker('${path}', { type: 'module' }); w.onerror = e => r('error ' + e.message); w.onmessage = ({ data }) => { if (${test}) { r(data); w.terminate(); } }; })`);
      const seen = await from('/check/probe.js', 'true'); console.log(`   ${JSON.stringify(seen)}`);
      const { wasm, ...rest } = seen; assert.equal(wasm, 'works'); for (const [k, v] of Object.entries(rest)) assert.notEqual(v, 'works', k);
      assert.ok(!asked.includes('/recorder-worklet.js'), 'import() told the server nothing'); assert.ok(!asked.includes('/check/hello.js') && !asked.includes('/engine/hello.js'));
      assert.deepEqual(await from('/check/after.js', "'nav' in data"), { left: [], nav: [] }, 'nothing is left of the browser’s storage');
    } finally { site.answer = answer; }
  });
  for (const [name, csp] of [['lost', undefined], ['too wide', "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'"], ['too wide for text', "default-src 'none'; script-src 'self' 'unsafe-eval'"]])
    await step(`a policy that is ${name}: nothing can be downloaded or recorded`, async p => {
      site.headers = (path, h) => { if (!path.startsWith('/check/')) return h; const { 'content-security-policy': _, ...rest } = h; return csp ? { ...rest, 'content-security-policy': csp } : rest; };
      await p.go('trial-check'); await p.says('The test failed'); if (name === 'lost') await p.shot('failed', 'main');
      assert.deepEqual(await p.js(`[...document.querySelectorAll('button')].filter(b => /^(Download|Start)/.test(b.textContent)).map(b => b.disabled)`), [true, true, true]); assert.deepEqual(host.asked, []);
    });
  await step('nothing is downloaded before the tap, and a broken download goes on', async p => {
    await p.go('trial-check'); await p.says('Passed.'); await p.shot('start', 'header'); assert.deepEqual(host.asked, []); assert.ok(!asked.some(a => a.startsWith('/engine/')));
    assert.match(await p.text(), /You need to download 332 MB once\. Use Wi-Fi\./);
    host.stopAt = 60e6; await p.tap('Download ('); await p.until('the problem', '!!document.querySelector("#model ~ .problem")'); console.log(`   ${await p.js('document.querySelector("#model ~ .problem").textContent')}`);
    host.stopAt = Infinity; await p.tap('Download ('); await p.says('The model is on this device.', 120e3); console.log(`   ${host.asked.join(', ')}`); assert.ok(Number(host.asked.at(-1).split(' ')[1]) >= 16777216);
  });
  await step('Part 1, two rounds, then removal', async p => {
    await p.ready(); await p.choose(3); await p.tap('Start Part 1'); await p.until('the mark', `!!localStorage.getItem('${MARK}')`); await p.says('Round 2 of 3', 240e3); await p.shot('running', '#part1');
    if (!webkit) await p.page.context().setOffline(true); // on the way, without a connection
    await p.ended(2, 240e3); await p.says('Round 3 of 3', 30e3); await p.tap('Stop'); await p.ended(3); const rounds = await p.rounds();
    for (const r of rounds) console.log(`   ${r.end} open ${Math.round(r.openMs)} files ${Math.round(r.filesMs)} start ${Math.round(r.startMs)} ms, heap ${r.heapMB} MB, words ${r.words.map(w => `${w.word}:${w.heard}:${w.margin.toFixed(1)}:${Math.round(w.ms)}`).join(' ')}`);
    assert.deepEqual(rounds.map(r => r.end), ['done', 'done', 'stopped']); assert.ok(rounds[0].heapMB < 450, 'the weights were read one by one'); assert.ok(rounds.slice(0, 2).every(r => r.words.length === 10 && r.words.filter(w => w.heard === 'right').length >= 9)); assert.equal(await p.mark(), null);
    await p.tap('Share results'); const text = await p.js('document.querySelector("pre").textContent'), shared = JSON.parse(text); assert.deepEqual(Object.keys(shared), ['page', 'device', 'safetyTest', 'rounds', 'each']); await p.shot('results', '#results');
    if (!webkit) await p.page.context().setOffline(false);
    await p.js(`(async () => { const c = await caches.open('speakeasy-trial:models'); await c.put('/other', new Response('x')); })()`); await p.tap('Remove the model'); await p.says('The model has been removed.');
    assert.deepEqual(await p.js(`(async () => (await (await caches.open('speakeasy-trial:models')).keys()).map(r => new URL(r.url).pathname))()`), ['/other']);
  });
  for (const [name, set] of [['whole', "document.querySelector('fieldset input[type=checkbox]').click()"], ['4-bit', "document.querySelectorAll('input[name=bits]')[1].click()"]]) await step(`the switch: ${name}`, async p => {
    await p.go('trial-check'); await p.says('Passed.'); await p.js(set); await wait(500); await p.tap('Download ('); await p.says('The model is on this device.', 120e3); await p.choose(1); await p.tap('Start Part 1'); await p.ended(1, 240e3);
    const [r] = await p.rounds(); console.log(`   ${r.end} ${r.message ?? ''} files ${Math.round(r.filesMs)} start ${Math.round(r.startMs)} ms, heap ${r.heapMB} MB, ${r.words.map(w => `${w.word}:${w.heard}:${w.margin.toFixed(1)}:${Math.round(w.ms)}`).join(' ')}`); assert.equal(r.end, 'done'); assert.equal(name === 'whole' ? r.pieces : r.bits, name === 'whole' ? false : '4');
  });
  await step('Part 2 with a voice', async p => {
    await p.ready(); await p.pretend(); await p.tap('Start Part 2'); await p.says('Phrase 1 of 10'); await p.shot('speak', '#part2');
    for (let i = 0; i < 10; i++) { await p.says(`Phrase ${i + 1} of 10`); await p.speak(); if (i === 0) await p.shot('judge', '#part2'); await p.tap(i % 3 ? 'I said it right' : 'Not sure'); }
    await p.ended(1); await p.says('What the model heard'); await p.shot('heard', '#part2'); const [r] = await p.rounds(); console.log(`   ${r.words.map(w => `${w.word}:${w.heard}:${w.margin?.toFixed(1)}:${w.secs.toFixed(1)}s:${w.sure}`).join(' ')}`);
    assert.equal(r.end, 'done'); assert.equal(r.words.filter(w => w.sure).length, 6); assert.ok(r.words.filter(w => w.heard === 'right').length >= 8); assert.ok(r.words.every(w => w.secs <= 4));
    assert.ok(await p.js("window.mics.every(t => t.readyState === 'ended')"), 'microphone off'); assert.match(await p.text(), /not a judgement of your English/);
  });
  await step('a page hidden while recording, and while the model works', async p => {
    await p.ready(); await p.pretend(); await p.tap('Start Part 2'); await p.speak(); await p.tap('Not sure'); await p.tap('Record'); await p.says('Speak now.'); await p.hide(); await p.show();
    await p.says('your recordings are gone'); assert.ok(await p.js("window.mics.every(t => t.readyState === 'ended')")); assert.equal(await p.js("document.querySelectorAll('audio').length"), 0); assert.deepEqual(await p.rounds(), []);
    await p.choose(3); await p.tap('Start Part 1'); await p.says('Listening to the phrases', 90e3); assert.equal((await p.mark()).stage, 'words'); await p.hide(); assert.equal(await p.mark(), null); await p.show(); await p.says('You left the page, so the test stopped');
    const rounds = await p.rounds(); assert.deepEqual(rounds.map(r => [r.end, r.stage]), [['hidden', 'words']]); await wait(4000); assert.equal((await p.rounds()).length, 1, 'no other round starts');
    await p.go('trial-check'); await p.says('Passed.'); assert.ok(!await p.js("!!document.querySelector('[data-crash]')"), 'that was not a crash');
  });
  await step('a page that closed: it says where, and can try again', async p => {
    // The test browser of WebKit drops the stored files of a page some time after it was left, so there the model may only be stored once.
    if (webkit) { await p.go('third-party.txt'); await p.js(`localStorage.setItem('${MARK}', JSON.stringify({ bits: '8', pieces: true, part: 1, round: 2, stage: 'start', done: 0 }))`); } else { // the process of the page is really killed
      await p.ready(); const context = p.page.context(); await p.choose(1); await p.tap('Start Part 1'); await p.says('Listening to the phrases', 90e3); p.use(await context.newPage()); const other = p.page;
      await p.go('trial-check'); await p.says('Passed.'); await wait(3500); assert.equal(await other.locator('[data-crash]').count(), 0, 'a second tab does not take a round that is going on for a crash'); assert.ok(await p.mark());
      await other.close(); const biggest = renderers().map(pid => [pid, Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0)]).sort((a, b) => b[1] - a[1])[0][0]; process.kill(biggest, 'SIGKILL'); await wait(800); p.use(await context.newPage());
    }
    await p.go('trial-check');
    await p.says('The last round did not finish.'); await p.shot('crashed', 'header'); const { end, stage } = (await p.rounds())[0]; assert.equal(end, 'closed'); assert.equal(stage, webkit ? 'start' : 'words'); assert.equal(await p.mark(), null);
    if (webkit) { await p.tap('Download ('); await p.says('The model is on this device.', 120e3); }
    await p.choose(1); await p.tap('Try again'); await p.ended(2); const again = (await p.rounds())[1]; assert.equal(again.end, 'done', again.message);
  });
  await step('a mark, results and settings that somebody changed', async p => {
    await p.go('trial-check'); await p.js(`(() => { localStorage.setItem('${MARK}', '{"stage":"<img src=x onerror=alert(1)>","part":9}'); localStorage.setItem('${RESULTS}', '{"rounds":[null,5,{"part":1,"round":1,"done":0,"bits":"8","pieces":true,"end":"failed","stage":"start","message":"<b>x</b>","words":[{"word":"evil","secs":1,"ms":1}]},{"part":1,"round":1e99}]}'); localStorage.setItem('speakeasy:trial-check:settings', '[]'); })()`);
    await p.go('trial-check'); await p.says('Passed.'); assert.equal(await p.js("document.querySelectorAll('main img, main b').length"), 0); assert.match(await p.text(), /Rounds: 1\./); assert.ok(!(await p.text()).includes('evil'));
  });
  await step('a worker that lies', async p => {
    site.headers = (path, { 'cache-control': _, ...h }) => ({ ...h, 'cache-control': 'no-store' }); // the browser may keep the real one for an hour
    await p.ready();
    const answers = ["{ type: 'answer', heard: 0, margin: NaN, fit: 0, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 0, margin: 1e9, fit: 0, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 7, margin: 1, fit: 0, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 0, margin: 1, fit: 0, symbols: '<img src=x>', heapMB: 1 }", "{ type: 'answer', heard: 0, margin: 1, fit: 0, symbols: 'constructor', heapMB: 1 }", "{ type: 'answer', heard: 1, margin: '3', fit: 0, symbols: '', heapMB: 1 }", 'null', "{ type: 'answer', heard: 1, margin: -2, fit: -1, symbols: 's eɪ', heapMB: 1, word: 'evil', html: '<img src=x>' }", "{ type: 'answer', heard: null, margin: 0, fit: -9, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 0, margin: Infinity, fit: 0, symbols: '', heapMB: 1 }"];
    hostile(`let n = 0; const all = [${answers}]; onmessage = ({ data }) => postMessage(data.type === 'load' ? { type: 'ready', heapMB: 1 } : all[n++]); postMessage(${TESTED});`);
    await p.choose(1); await p.tap('Start Part 1'); await p.ended(1); const [r] = await p.rounds(); assert.deepEqual(r.words.map(w => w.heard ?? w.refused), [true, true, true, true, true, true, true, 'mistake', 'neither', true]); assert.ok(!JSON.stringify(r).includes('evil'));
    const cases = [["postMessage({ type: 'error', message: '<img src=x onerror=alert(1)> bad' })", /bad/], [`postMessage(${TESTED}); postMessage({ type: 'ready', heapMB: 1 }); postMessage({ type: 'ready', heapMB: 1 })`, /without being asked/], ["postMessage({ type: 'tested', network: 1 })", /makes no sense/], ["postMessage({ type: 'answer', heard: 0, margin: 1, fit: 0, symbols: '', heapMB: 1 })", /makes no sense/], [`onmessage = () => postMessage({ type: 'ready', heapMB: 'much' }); postMessage(${TESTED})`, /makes no sense/], [`onmessage = () => { throw new Error('boom'); }; postMessage(${TESTED})`, /boom/]];
    for (const [i, [code, says]] of cases.entries()) { hostile(code); await p.choose(1); await p.tap('Start Part 1'); await p.ended(i + 2, 30e3); const last = (await p.rounds()).at(-1); assert.equal(last.end, 'failed', code); assert.match(last.message, says); assert.equal(await p.js("document.querySelectorAll('main img').length"), 0); }
  });
  if (!webkit) for (const [name, w, h, scheme] of [['phone', 375, 812, 'dark'], ['tablet', 768, 1024, 'light'], ['laptop', 1280, 800, 'dark'], ['small', 320, 640, 'light']]) await step(`the layout on a ${name}`, async p => {
    await p.go('trial-check'); await p.says('Passed.'); assert.deepEqual(await layoutFaults(p.page), []);
    await p.js(`localStorage.setItem('${RESULTS}', JSON.stringify({ rounds: [{ bits: '8', pieces: true, part: 1, round: 1, end: 'failed', stage: 'start', message: 'x', done: 0, words: [] }, { bits: '8', pieces: true, part: 2, round: 1, end: 'done', done: 2, openMs: 20, filesMs: 1000, startMs: 3000, ms: 20000, words: [{ word: 'fish', secs: 1.5, ms: 1800, heard: 'right', margin: 4.2, sure: true }, { word: 'thirsty', secs: 1.5, ms: 1800, heard: 'mistake', margin: -1.1, sure: false }] }] }))`);
    await p.go('trial-check'); await p.says('What the model heard'); await p.tap('Share results'); assert.deepEqual(await layoutFaults(p.page), []); await p.shot(name);
  }, [w, h], scheme);
  if (!webkit) await step('Hugging Face is the only other site it asks', async p => { // here with the page as it is published, and an answer in place of that site
    const swap = site.swap; site.swap = null; const outside = [];
    try {
      await p.page.context().route(u => !u.href.startsWith(base), r => { outside.push(r.request().url()); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }, body: 'not the file' }); });
      await p.go('trial-check'); await p.says('Passed.'); assert.deepEqual(outside, []); await p.tap('Download ('); await p.says('not the expected one'); assert.equal(outside.length, 1); assert.match(outside[0], /^https:\/\/huggingface\.co\/onnx-community\/.*\/resolve\/c69750f5043e5e1f8a71ab95dd3b98338c280c92\/vocab\.json$/);
    } finally { site.swap = swap; }
  });
} finally { driver?.kill(); await browser?.close(); server.close(); }
process.exit(failures ? 1 : 0);

/** Only those that this test started: other browsers on this computer are none of its business. */
function renderers() {
  const all = new Map(readdirSync('/proc').filter(x => /^\d+$/.test(x)).flatMap(pid => { try { return [[Number(pid), { parent: Number(/PPid:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]), command: readFileSync(`/proc/${pid}/cmdline`, 'utf8') }]]; } catch { return []; } }));
  const mine = pid => { for (let p = pid; p > 1; p = all.get(p)?.parent ?? 0) if (p === process.pid) return true; return false; };
  return [...all].filter(([pid, { command }]) => /type=renderer/.test(command) && mine(pid)).map(([pid]) => pid);
}
