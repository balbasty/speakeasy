// Tries the examiner trial, and the way back from Google, in WebKit, the engine of Safari: npm run build, then xvfb-run -a npm run test:webkit [-- --only <part of a name>]
// Needs WebKitGTK with its driver (webkit2gtk-driver). Without the setting below it has no shared memory, so the engine's helper threads would never be tried.
process.env.JSC_useSharedArrayBuffer = '1';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_CSP, EXAMINER_CSP } from '../scripts/headers.ts';
import { breaks } from './breaks.mjs';
import { INVENTED } from './figures.mjs';
import { args, faint, judge, last } from './quiet.mjs';
import { blank, option, root, serve, tapFaults, tapsNoted } from './serve.mjs';

if (!option('--dist')) process.argv.push('--dist', 'dist');
const { server, site, base, asked, out, reads, writes, ukvi, academic: lca } = serve(), fixture = existsSync(join(out, 'test/fixture')), study = readFileSync(join(out, 'privacy.html'), 'utf8').includes('Academic'), port = 7000 + process.pid % 2000, driver = spawn('WebKitWebDriver', [`--port=${port}`], { stdio: 'ignore' }), only = option('--only');
const wait = ms => new Promise(r => setTimeout(r, ms));
const ask = async (method, path, body) => { const r = await fetch(`http://127.0.0.1:${port}/session${path}`, { method, body: body && JSON.stringify(body) }), { value } = await r.json(); if (!r.ok) throw new Error(JSON.stringify(value).slice(0, 500)); return value; };
const clip = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', join(root, 'test/fixture/speech/question.mp3'), '-f', 's16le', '-ar', '48000', '-ac', '1', '-'], { maxBuffer: 1e8 }).toString('base64');
let failures = 0;

/** `strategy`: `none` for looking at a page that is still loading. */
async function step(name, run, strategy = 'normal') {
  if (only && !name.includes(only)) return;
  const t = Date.now(), { sessionId } = await ask('POST', '', { capabilities: { alwaysMatch: { pageLoadStrategy: strategy, 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER ?? '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
  const js = (script, ...args) => ask('POST', `/${sessionId}/execute/sync`, { script, args });
  const until = async (what, script, ms = 120e3) => { for (const end = Date.now() + ms; Date.now() < end; await wait(300)) { const x = await js(`return ${script}`); if (x) return x; } throw new Error(`${what} never came. The page says: ${await js('return document.querySelector("main").innerText.slice(0, 3000)')}`); };
  const tap = name => until(`the button ${name}`, `(() => { const b = [...document.querySelectorAll('button')].find(b => !b.disabled && (b.textContent.trim() === ${JSON.stringify(name)} || (${JSON.stringify(name)} === 'Load (' && b.textContent.startsWith('Load (')))); b?.click(); return !!b; })()`);
  const p = {
    js, until, tap, id: `/${sessionId}`,
    /** A real press and release of the mouse at a place of the page. */
    press: ([x, y]) => ask('POST', `/${sessionId}/actions`, { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 0, x, y }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }),
    go: path => ask('POST', `/${sessionId}/url`, { url: base + path }), results: () => js("return JSON.parse(localStorage.getItem('speakeasy:trial-examiner:results'))"),
    async open(together) {
      await ask('POST', `/${sessionId}/url`, { url: `${base}trial-examiner` });
      await until('the choice of models', "document.querySelectorAll('input[name=speech]').length === 2"); assert.deepEqual(await js("return [crossOriginIsolated, typeof SharedArrayBuffer]"), [true, 'function']);
      await js("[...document.querySelectorAll('input[name=speech]')].at(-1).click()"); if (!together) await js("document.querySelector('label.tick input').click()"); await wait(200); await tap('Load (');
    },
    /** A real click, which lets the page make a sound. */
    async click(name) { const b = Object.values(await ask('POST', `/${sessionId}/element`, { using: 'xpath', value: `//button[normalize-space()='${name}']` }))[0]; await ask('POST', `/${sessionId}/execute/sync`, { script: "arguments[0].scrollIntoView({ block: 'center' })", args: [{ 'element-6066-11e4-a52e-4f735466cecf': b }] }); await wait(300); await ask('POST', `/${sessionId}/element/${b}/click`, {}); },
    size: (width, height) => ask('POST', `/${sessionId}/window/rect`, { width, height }),
    ready: () => until('Ready', "!!document.querySelector('.ready') || document.querySelector('.problem')?.textContent", 200e3),
    /** One turn with synthetic speech from a pretend microphone. */
    async turn() {
      await tap('Start');
      await js(`const raw = new Int16Array(Uint8Array.from(atob(arguments[0]), c => c.charCodeAt(0)).buffer), Real = window.AudioContext;
        window.MediaDevices.prototype.getUserMedia = async () => { const a = new Real(), s = a.createBufferSource(), to = a.createMediaStreamDestination(), b = a.createBuffer(1, raw.length, 48000); to.channelCount = 1; /* see quiet.mjs */ b.getChannelData(0).set(Float32Array.from(raw, x => x / 32768)); s.buffer = b; s.connect(to); s.start(a.currentTime + .4); s.onended = () => { window.spoken = true; }; return to.stream; };`, clip);
      await until('Record', "[...document.querySelectorAll('button')].some(b => !b.disabled && b.textContent.startsWith('Record'))");
      const button = Object.values(await ask('POST', `/${sessionId}/element`, { using: 'xpath', value: "//button[starts-with(normalize-space(), 'Record')]" }))[0];
      await ask('POST', `/${sessionId}/element/${button}/click`, {}); // a real click, or there is no sound
      await until('the end of the clip', 'window.spoken', 30e3); await tap('Stop'); return until('an answer', "document.querySelector('[data-kind]')?.innerText", 200e3);
    },
  };
  try { await run(p); console.log(`ok ${name} (${Date.now() - t} ms)`); } catch (e) { failures++; console.error(`FAILED ${name}\n${e.stack}`); } finally { site.edit = null; site.headers = null; site.answer = null; await ask('DELETE', `/${sessionId}`).catch(() => {}); }
}
await step('the way back from Google', async p => {
  // Another origin that closes itself off, as Google's page does. A refusal is enough to show that this tab still knows what it asked for, and nothing goes to Google.
  site.answer = (path, req, res, headers) => { if (path !== '/away') return false; res.writeHead(200, { ...headers, 'content-type': 'text/html', 'content-security-policy': '', 'cross-origin-opener-policy': 'same-origin' }).end(`<script>location.replace(${JSON.stringify(`${base}#error=access_denied&state=${'a'.repeat(64)}`)})</script>`); return true; };
  await p.go('#/settings'); await p.until('Settings', "document.querySelector('.sync') !== null");
  await p.js("sessionStorage.setItem('speakeasy:sign-in', JSON.stringify({ state: 'a'.repeat(64), at: Date.now(), route: '#/settings', then: 'sync' })); location.assign(arguments[0])", `${base.replace('localhost', '127.0.0.1')}away`);
  await p.until('the answer', "document.querySelector('.sync')?.innerText.includes('You did not give the app access')", 20e3);
  assert.deepEqual(await p.js("return [location.href, sessionStorage.getItem('speakeasy:sign-in')]"), [`${base}#/settings`, null]);
  site.answer = null;
});
await step('the app opens with its panel, from the device, and takes on a release', async p => {
  const has = async (what, script, ms = 15e3) => { for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (await p.js(`return ${script}`).catch(() => false)) return; throw new Error(`${what} never came: ${await p.js('return document.body.outerHTML.slice(0, 500)').catch(String)}`); }, n = '(document.querySelector("script[type=module]").src.match(/\\.e(\\d+)\\.js$/)?.[1] ?? "1")', state = JSON.stringify({ ...blank('gese-7'), settings: { theme: 'system', text: 'normal', opening: 'short' } });
  await p.go('terms'); await has('a page', "document.readyState === 'complete' && location.pathname === '/terms'"); await p.js("localStorage.setItem('speakeasy:state', arguments[0]); localStorage.setItem('speakeasy:been', '1')", state);
  // The main script is held back for a while, so that the panel can be seen.
  let held = null; site.answer = (path, _, res) => { if (held === false || !/^\/assets\/index-[\w-]+\.js$/.test(path)) return false; held = () => res.writeHead(307, { location: `${path}?again` }).end(); return true; };
  await p.js('setTimeout(() => location.replace(arguments[0]), 0)'.replace('arguments[0]', JSON.stringify(base))); await has('the panel', "!!document.querySelector('#early.entrance svg.street') && document.querySelector('#early progress').getAttribute('aria-label') === 'Loading'");
  assert.equal(await p.js("return document.querySelector('#app').childElementCount"), 0); const go = held; held = false; go();
  const open = "document.body && !('old' in document.body.dataset) && !!document.querySelector('.frame h1') && !document.querySelector('.entrance, #early')"; await has('the app', open); await has('the worker', '!!navigator.serviceWorker?.controller', 60e3); await wait(3000);
  const sent = () => asked.filter(a => /^\/(assets\/.*)?$/.test(a)); site.edition = 2; asked.length = 0;
  await p.js("sessionStorage.clear(); document.body.dataset.old = ''"); await p.go(''); await has('the app', open); assert.equal(await p.js(`return ${n}`), '1'); console.log(`   the stored version was open after ${await p.js('return Math.round(performance.now())')} ms at most`);
  await wait(9000); assert.deepEqual(sent().filter(a => a.startsWith('/assets/') && !/\.e2\.js$/.test(a)), [], 'only what has changed is fetched'); assert.equal(await p.js(`return ${n}`), '1', 'the open page stays as it is');
  site.answer = () => true; await p.js("document.body.dataset.old = ''"); await p.go(''); await has('the app', open); assert.equal(await p.js(`return ${n}`), '2', 'the next opening shows the release, though the network hangs'); site.answer = null; site.edition = 1;
}, 'none');
await step('the app opens, and a tap on the cat ends on the same page', async p => {
  await p.go('terms'); await p.js("localStorage.setItem('speakeasy:state', arguments[0]); sessionStorage.setItem('speakeasy:in', '1')", JSON.stringify(blank('gese-7')));
  const cat = () => p.js("const r = document.querySelector('.scene .a-cat').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]");
  for (const route of ['home', 'my-topic', 'progress', 'exam', 'privacy']) {
    await p.go('terms'); await p.go(`#/${route}`); await p.until('the cat', "!!document.querySelector('.frame .scene .a-cat')"); await wait(500);
    await p.js(`const real = setTimeout; window.setTimeout = (f, t, ...a) => real(f, t === 1480 ? 4000 : t, ...a); window.frame = document.querySelector('.frame');`); await p.press(await cat());
    await p.until('the entrance', "!!document.querySelector('.encore.go')"); await wait(1900);
    const off = await p.js(`const at = s => [...document.querySelectorAll(s + ' .art')].slice(0, 1).flatMap(a => [...a.querySelectorAll('.a-cat, .a-lamp, .a-light')]).map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), own = at('.frame .scene'); return ['.close', '.inside'].map(s => Math.max(...at(s).flatMap((r, i) => r.map((v, k) => Math.abs(v - own[i][k])))));`);
    assert.ok(off.every(d => d < 1), `${route} ${off}`);
    await p.until('the page', "!document.querySelector('.entrance')"); assert.deepEqual(await p.js("return [location.hash, document.querySelector('.frame') === window.frame]"), [`#/${route}`, true]);
  }
});
await step('the app opens, and every tap on the cat counts', async p => {
  await p.go('terms'); await p.js("localStorage.setItem('speakeasy:state', arguments[0]); sessionStorage.setItem('speakeasy:in', '1')", JSON.stringify(blank('gese-7')));
  const cat = () => p.js("const r = document.querySelector('.scene .a-cat').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]"), files = /^\/assets\/(phone|cab|bus|clock|bookshop|chips|boat|ten|pillar|bricks)-[\w-]+\.js$/; let seed = 11; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const route of ['home', 'my-topic', 'progress', 'privacy']) {
    await p.go('terms'); await p.go(`#/${route}`); await p.until('the cat', "!!document.querySelector('.frame .scene .a-cat')"); await wait(1000); await p.js(`(${tapsNoted})()`); const at = await cat();
    for (let i = 0; i < 16; i++) { await p.press(at); await wait([60, 300, 700, 1300, 1600, 1750, 1900, 2300][Math.floor(dice() * 8)] + dice() * 100); }
    await p.until('the end', "!document.querySelector('.entrance')"); const taps = await p.js('return window.taps'); assert.equal(taps.length, 16); assert.deepEqual(tapFaults(taps), [], route);
  }
  // Safari remembers a file that did not come. Once the network is back, the cat plays again.
  await p.js("return navigator.serviceWorker.getRegistrations().then(l => Promise.all(l.map(r => r.unregister()))).then(() => true)"); let how = 'fail'; site.answer = (path, _, res) => { if (path === '/sw.js') { res.writeHead(404).end(); return true; } if (!files.test(path) || how === 'come') return false; if (how === 'fail') res.destroy(); return true; };
  for (const bad of ['fail', 'hang']) {
    how = bad; await p.go('terms'); await p.go('#/progress'); await p.until('the cat', "!!document.querySelector('.frame .scene .a-cat')"); await wait(4000); const at = await cat(), plays = async () => { await p.press(at); await wait(1700); return p.js("return !!document.querySelector('.encore')"); };
    for (let i = 0; i < 4; i++) assert.equal(await plays(), false, bad); how = 'come'; await wait(6000); assert.ok(await plays(), `it plays again after ${bad}`); await wait(700); assert.ok(await plays());
  }
  site.answer = undefined;
});
const seen = starts => starts.map(s => [s.threads, s.together, s.works ?? false]);
/** What was published at first: the helper threads were not allowed to use WebAssembly. */
const strict = (path, headers) => (path.startsWith('/engine/') ? { ...headers, 'content-security-policy': headers['content-security-policy'].replace(EXAMINER_CSP, APP_CSP) } : headers);
const count = (file, body) => (/\/engine\/.*\.mjs$/.test(file) ? `if (globalThis.name?.startsWith('em-pthread')) fetch(new URL('/helper-started', import.meta.url)).catch(() => {});\n${body}` : body);

try {
  await wait(1500);
  for (const together of [true, false]) await step(`${together ? 'both models' : 'one at a time'}, with helper threads`, async p => {
    asked.length = 0; site.edit = count; await p.open(together); assert.equal(await p.ready(), true); assert.ok(asked.filter(a => a === '/helper-started').length >= (together ? 1 : 2), 'helpers were used');
    const says = await p.turn(); console.log(`   ${says.replaceAll('\n', ' ')}`); assert.match(says, /your working hours/); const { starts } = await p.results(); assert.ok(seen(starts).every(s => s[0] === 2 && s[2]), JSON.stringify(starts));
  });
  for (const together of [true, false]) await step(`the first published policy, ${together ? 'both models' : 'one at a time'}: it starts again without helpers`, async p => {
    site.headers = strict; await p.open(together); assert.equal(await p.ready(), true); console.log(`   loaded: ${JSON.stringify((await p.results()).starts)}`);
    const says = await p.turn(); assert.match(says, /your working hours/); const { starts } = await p.results(); console.log(`   after a turn: ${JSON.stringify(starts)}`);
    const bad = starts.filter(s => s.failed); assert.ok(bad.length > 0 && bad.every(s => /Refused to create a WebAssembly object/.test(s.failed.message) && s.failed.recovered)); assert.ok(starts.some(s => s.threads === 1 && s.works)); // the last one may still be getting ready for the next turn
  });
  for (const way of ['fails', 'hangs']) await step(`a helper thread ${way} at the start`, async p => { site.edit = breaks(way); await p.open(true); assert.equal(await p.ready(), true); assert.deepEqual(seen((await p.results()).starts), [[2, true, false], [1, true, true]]); });
  await step('a helper thread dies during a turn', async p => {
    site.edit = breaks('dies'); await p.open(true); assert.equal(await p.ready(), true); await p.js("new BroadcastChannel('break').postMessage(1)"); await wait(300);
    assert.match(await p.turn(), /your working hours/); const { starts, attempts } = await p.results(); assert.deepEqual([seen(starts).at(-1), attempts.length, starts[0].failed?.recovered], [[1, true, true], 1, true], JSON.stringify(starts));
  });
  // WebKitGTK has no graphics chip to offer, so this only shows that the engine of the large models starts here, under the page's policy, and that the page says what is missing.
  await step('the engine of the chat trial starts', async p => {
    const gpu = "Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => ADAPTER } });\n";
    site.edit = (file, body) => { if (!/\/assets\/(chat|worker)-.*\.js$/.test(file)) return null; const text = String(body).replaceAll('https://huggingface.co/', `${base}none/`); return gpu.replace('ADAPTER', file.includes('/chat-') ? "({ features: new Set(['shader-f16']), limits: {} })" : 'null') + text; };
    asked.length = 0; await p.go('trial-chat'); await p.tap('Load Gemma 4 E2B while it downloads');
    const says = await p.until('a reason', "document.querySelector('li[data-chat=e2b] [role=alert]')?.textContent"), files = asked.filter(a => /litertlm/.test(a)); console.log(`   ${says} (${files.join(' ')})`);
    assert.match(says, /No GPU adapter found/); assert.ok(files.some(f => f.endsWith('.js')) && files.some(f => f.endsWith('.wasm')));
  });
  await step('a faint microphone', async p => {
    await p.go('#/practise/sounds/th-s'); await p.until('the page', "[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Say the words')"); await p.js(`(${faint})(arguments[0])`, args);
    await p.click('Say the words'); await p.until('the example', 'window.quiet.played === 1', 20e3); await p.click('Record'); await p.until('the recording', "document.querySelector('meter') !== null", 20e3); await wait(3000); await p.click('Stop');
    await p.until('both sounds', 'window.quiet.played >= 3', 30e3); judge(await p.js(`return ${last}`));
  });
  await step('writing a text', async p => {
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('ise-2')))})`); await p.js(`location.replace('${base}#/practise/writing')`); await wait(1000); await p.until('the page', "/writing$/i.test(document.querySelector('h1')?.textContent)", 30e3); await p.tap('Start'); await p.until('the desk', "!!document.querySelector('.pad textarea')", 10e3);
    await p.js("const t = document.querySelector('.pad textarea'); t.value = 'secret '.repeat(150); t.dispatchEvent(new Event('input', { bubbles: true }));"); await p.until('the count', "document.querySelector('.count').textContent === '150' && document.querySelector('#length').textContent.includes('That is the right length.')", 10e3);
    await p.js('history.back()'); await p.until('the question', "!!document.querySelector('dialog[open]') && location.hash === '#/practise/writing'", 10e3); await p.tap('Stay'); await p.tap('I have finished writing'); await p.until('the text again', "document.querySelector('main textarea')?.value.startsWith('secret secret')", 10e3);
    const kept = await p.js('return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'); assert.doesNotMatch(kept, /secret/); assert.match(kept, /words\\*":150/);
  });
  await step('a listening with marked answers', async p => {
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('languagecert-general')))})`); await p.js(`location.replace('${base}#/practise/notes')`); await wait(1000); await p.until('the page', "document.querySelector('h1')?.textContent === 'Complete the notes'", 30e3);
    const bar = text => p.until(text, `document.querySelector('.soundbar')?.textContent.includes(${JSON.stringify(text)})`, 30e3); await p.click('Start'); await bar('Time to read'); await p.js("const t = document.querySelector('.notepad input'); t.value = 'garden'; t.dispatchEvent(new Event('input', { bubbles: true }));"); assert.equal(await p.js("return document.querySelector('.notepad input').getAttribute('autocorrect')"), 'off');
    // The tap here starts a sound after a pause, as on a phone. Then the second time starts by itself.
    await p.click('Play it now'); await bar('First time'); await bar('Second time in'); await bar('Second time'); await p.js('history.back()'); await p.until('the question', "!!document.querySelector('dialog[open]') && location.hash === '#/practise/notes'", 10e3); await bar('Paused'); await p.tap('Stay'); await p.click('Go on'); await bar('Both times are over'); await p.tap('Check'); await p.until('the marks', "document.querySelector('h1').textContent === '1 of 7 right'", 10e3);
    const kept = await p.js('return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'); assert.doesNotMatch(kept, /garden/); assert.match(kept, /score\\*":\[1,7\]/);
  });
  // Safari gives a button no focus when it is tapped, so the app has to lead back to the gap by itself.
  if (reads) await step('a text without some of its sentences', async p => {
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('languagecert-general')))})`); await p.size(480, 800); await p.js(`location.replace('${base}#/practise/missing')`); await wait(1000); await p.until('the page', "document.querySelector('h1')?.textContent === 'Missing sentences'", 30e3); await p.click('Start'); await p.until('the gaps', "document.querySelectorAll('.gap').length === 6", 10e3);
    const at = sel => p.js(`const e = [...document.querySelectorAll('${sel}')].at(-1); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]`), tap = async sel => { await p.press(await at(sel)); await wait(400); }, focus = () => p.js("return document.activeElement.className + ' ' + document.activeElement.textContent.slice(0, 5)");
    assert.ok(await p.js("return innerWidth < 900")); await tap('.gap'); await p.until('the list', "!!document.querySelector('dialog[open]')", 5e3); const place = await p.js("return document.querySelector('.session-body').scrollTop"); await tap('dialog .rows li:nth-child(2) button'); assert.equal(await p.js("return document.querySelector('dialog')"), null); assert.equal(await focus(), 'gap full 17. B'); assert.equal(await p.js("return document.querySelector('.session-body').scrollTop"), place, 'the text stays where it was');
    await tap('.gap'); await p.until('the list', "!!document.querySelector('dialog[open]')", 5e3); await p.js("document.querySelector('dialog').close()"); await p.until('no list', "!document.querySelector('dialog')", 5e3); assert.match(await focus(), /^gap full 17/); await p.size(1200, 800); await wait(500); assert.ok(await p.js("return innerWidth >= 900 && !!document.querySelector('.beside')")); await tap('.gap'); await tap('.beside .rows li:nth-child(3) button'); assert.equal(await focus(), 'gap full 17. C');
    await p.tap('Check my answers'); await p.until('the question', "!!document.querySelector('dialog[open]')", 5e3); await p.js("document.querySelector('dialog .row .btn:last-child').click()"); await p.until('the marks', "/^\\d of 6 right$/.test(document.querySelector('h1').textContent)", 10e3); assert.match(await p.js("return localStorage.getItem('speakeasy:state')"), /"score":\[\d,6\]/); await p.js('localStorage.clear()');
  });
  if (reads) await step('a mock exam of the reading', async p => {
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('languagecert-general')))})`); await p.size(480, 800); await p.js(`location.replace('${base}#/practise/paper/reading')`); await wait(1000); await p.until('the page', "document.querySelector('h1')?.textContent === 'Mock exam: reading'", 30e3); await p.js('const now = Date.now.bind(Date); window.add = 0; Date.now = () => now() + window.add;'); await p.click('Start the exam');
    await p.until('the first part', "document.querySelectorAll('.one-of').length === 11", 10e3); await p.js("document.querySelectorAll('.one-of').forEach(f => f.querySelector('input').click())"); await p.tap('Go to part 2'); await p.until('the gaps', "document.querySelectorAll('.gap').length === 6", 10e3); await p.js("document.querySelectorAll('.parts-nav button')[3].click()"); await p.until('the long text', "document.querySelectorAll('.numbered li').length > 1", 10e3); assert.equal(await p.js("return document.documentElement.scrollWidth > innerWidth"), false);
    await p.js('history.back()'); await p.until('the question', "!!document.querySelector('dialog[open]') && location.hash === '#/practise/paper/reading'", 10e3); await p.tap('Stay'); await p.js('window.add = 50 * 60_000 - 20_000'); await wait(1500); assert.match(await p.js("return document.querySelector('.timer').textContent"), /^0:\d\d left$/); await p.js('window.add = 50 * 60_000'); await p.until('the end', "/^\\d+ of 30 right$/.test(document.querySelector('h1').textContent) && document.querySelector('main').innerText.includes('The time is up')", 10e3); await p.js('localStorage.clear()');
  });
  for (const academic of ukvi?.includes('reading') ? [false, ...(study ? [true] : [])] : []) await step(`the reading of IELTS${academic ? ' Academic' : ', with letters, gaps and a table'}`, async p => {
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('ielts-ukvi')))})`); await p.js(`localStorage.setItem('speakeasy:module', '${academic ? 'academic' : 'general'}')`); await p.size(480, 800); await p.js(`location.replace('${base}#/practise/paper/reading')`); await wait(1000); await p.until('the page', `document.querySelector('h1')?.textContent === 'Mock exam: ${academic ? 'Academic ' : ''}reading'`, 30e3); await p.js('const now = Date.now.bind(Date); window.add = 0; Date.now = () => now() + window.add;'); await p.click('Start the exam');
    const side = () => p.js("[...document.querySelectorAll('.sides button')].at(-1).click()"), narrow = async () => assert.equal(await p.js('return document.documentElement.scrollWidth > innerWidth'), false), count = sel => p.js(`return document.querySelectorAll('${sel}').length`);
    // Any paper goes through this. What only the fixture has is counted too.
    for (const [n, counts] of academic ? [[1, {}], [2, {}], [3, {}]] : [[1, { '.verdict': 6 }], [2, { '.gap-table [role=row]': 3 }], [3, { '.lettered li': 6 }]]) {
      if (n > 1) await p.tap(`Go to part ${n}`); await p.until(`part ${n}`, `document.querySelector('main').innerText.includes('Part ${n} of 3')`, 10e3); if (fixture) for (const sel in counts) assert.equal(await count(sel), counts[sel], sel); await narrow(); await side();
      const [asked, typed] = await p.js("const sets = [...document.querySelectorAll('.verdict, .one-of, .pick-letter')], gaps = [...document.querySelectorAll('.note-gap input')]; sets.forEach(f => f.querySelectorAll('input')[1].click()); gaps.forEach(t => { t.value = '<b>secret</b>'; t.dispatchEvent(new Event('input', { bubbles: true })); }); return [sets.length, gaps.length]"); assert.ok(asked + typed > 0, `part ${n} has questions`); if (fixture && !academic && n === 2) await p.until('one letter, once', "document.querySelectorAll('.letter-key .taken').length === 1", 5e3); assert.equal(await count('main input:checked') > 0, asked > 0); await narrow();
    }
    await p.js('window.add = 60 * 60_000'); await p.until('the end', "/^\\d+ of 40 right$/.test(document.querySelector('h1').textContent) && document.querySelector('main').innerText.includes('The time is up')", 10e3); assert.doesNotMatch(await p.js('return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'), /secret/); await p.js('localStorage.clear()');
  });
  if (study && ukvi?.includes('writing')) await step('the drawings of IELTS Academic', async p => {
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('ielts-ukvi')))}); localStorage.setItem('speakeasy:module', 'academic')`); await p.size(480, 800); await p.js(`location.replace('${base}#/practise')`); await wait(1000); await p.until('the page', "document.querySelector('h1')?.textContent === 'Practise'", 30e3); if (!await p.js(`return !!document.querySelector('a[href="#/practise/chart"]')`)) return console.log('   not in this build');
    const kinds = new Set(), count = await (async () => { await p.js("location.hash = '#/practise/chart'"); await p.until('the tasks', "document.querySelectorAll('.choice input').length > 1", 10e3); return p.js("return document.querySelectorAll('.choice input').length"); })();
    for (let i = 1; i < count; i++) {
      await p.js("location.hash = '#/practise/chart'"); await p.until('the tasks', "document.querySelectorAll('.choice input').length > 1", 10e3); await p.js(`document.querySelectorAll('.choice input')[${i}].click()`); await p.click('Start'); await p.until('the drawing', "!!document.querySelector('.figures')", 10e3);
      // Each drawing has a size, each area its pattern, and nothing is wider than the page.
      const [names, empty, wide, bare] = await p.js("const size = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }; return [[...document.querySelectorAll('.figure figcaption small:first-child')].map(e => e.textContent), [...document.querySelectorAll('.figure .field-of > svg, .figure .round, .figure .dot svg, .figure .swatch, .figure .line-key svg')].filter(e => !size(e)).length, document.documentElement.scrollWidth > innerWidth, [...document.querySelectorAll('.figure [fill^=url]')].filter(e => !document.getElementById(e.getAttribute('fill').slice(5, -1))).length]"); names.forEach(n => kinds.add(n)); assert.deepEqual([empty, wide, bare], [0, false, 0], names.join());
      await p.js("document.querySelector('button[aria-label=Leave], .session button')?.click()"); await p.until('the question', "!!document.querySelector('dialog')", 5e3); await p.js("[...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Leave').click()"); await p.until('Practise again', "document.querySelector('h1')?.textContent === 'Practise'", 10e3);
    }
    assert.ok(kinds.size >= 4, [...kinds].join()); await p.js('localStorage.clear()');
  });
  // No exam has figures with a forecast yet: an invented one takes the place of General, see e2e/figures.mjs. The address of the file is a new one, so that nothing kept from before answers for it.
  if (fixture && writes) await step('a figure with a forecast and events, in a report and in a talk', async p => {
    const { swap } = site; site.swap = (f, body) => (/languagecert-general-[\w-]+\.js$/.test(f) ? INVENTED : swap?.(f, body) ?? body);
    try {
      await p.go('terms'); await p.js("navigator.serviceWorker?.getRegistrations().then(all => all.forEach(r => r.unregister())); caches.keys().then(all => all.forEach(k => caches.delete(k)))"); await wait(500); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('languagecert-general')))})`); await p.size(480, 800); await p.js(`location.replace('${base}#/practise')`); await wait(1000); await p.until('the page', "document.querySelector('h1')?.textContent === 'Practise'", 30e3);
      const seen = () => p.js("const size = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, all = s => [...document.querySelectorAll('.figures ' + s)]; return [all('.field-of > svg, .dot svg, .swatch, .line-key svg, .event').filter(e => !size(e)).length, document.documentElement.scrollWidth > innerWidth, all('.now').length > 0, all('.mark.ahead, .bar.ahead').length > 0]");
      for (const i of [1, 2, 3, 4, 5]) {
        await p.js("location.hash = '#/practise/sources'"); await p.until('the tasks', "document.querySelectorAll('.choice input').length > 1", 10e3); await p.js(`document.querySelectorAll('.choice input')[${i}].click()`); await p.click('Start'); await p.until('the drawing', "!!document.querySelector('.figures')", 10e3); assert.deepEqual(await seen(), [0, false, true, true], `report ${i}`);
        await p.js("document.querySelector('button[aria-label=Leave]').click()"); await p.until('the question', "!!document.querySelector('dialog')", 5e3); await p.js("[...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Leave').click()"); await p.until('Practise again', "document.querySelector('h1')?.textContent === 'Practise'", 10e3);
      }
      await p.js("location.hash = '#/practise/talk'"); await p.until('the talks', "document.querySelectorAll('.choice input').length > 1", 10e3); await p.click('Start without recording'); await p.until('the notes', "document.querySelector('h1')?.textContent === 'Make your notes'", 30e3); assert.deepEqual(await seen(), [0, false, true, true]); await p.click('I am ready'); await p.until('the talk', "document.querySelector('h1')?.textContent === 'Your turn: give your talk'", 30e3); await p.click('Start speaking'); await p.until('the clock', "/left to talk$/.test(document.querySelector('.timer')?.textContent)", 10e3); assert.deepEqual(await seen(), [0, false, true, true]);
      await p.js('localStorage.clear()');
    } finally { site.swap = swap; }
  });
  for (const [exam, min, given] of [...(writes ? [['languagecert-general', 45, '']] : []), ...(ukvi?.includes('writing') ? [['ielts-ukvi', 60, '!']] : [])]) await step(`a mock exam of the writing${given && ', a letter and an essay'}`, async p => { // `given`: whether a short text goes with the first task
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank(exam)))})`); await p.size(480, 800); await p.js(`location.replace('${base}#/practise/paper/writing')`); await wait(1000); await p.until('the page', "document.querySelector('h1')?.textContent === 'Mock exam: writing'", 30e3); await p.js('const now = Date.now.bind(Date); window.add = 0; Date.now = () => now() + window.add;'); await p.click('Start the exam');
    const type = text => p.js("const t = document.querySelector('.pad textarea'); t.value = arguments[0]; t.dispatchEvent(new Event('input', { bubbles: true }));", text), own = '<b>secret</b> <img src=x onerror="window.broken=1"> ';
    await p.until('the first text', `${given || '!!'}document.querySelector('.given') && !!document.querySelector('.pad textarea')`, 10e3); await type(own + 'word '.repeat(110)); await p.until('the count', "document.querySelector('.count').textContent === '114'", 5e3); assert.equal(await p.js("return document.documentElement.scrollWidth > innerWidth"), false); await p.tap('Go to part 2'); await p.until('the second text', "document.querySelector('.pad textarea').value === '' && !document.querySelector('.given')", 10e3); await type(own + 'word '.repeat(20));
    await p.js('history.back()'); await p.until('the question', "!!document.querySelector('dialog[open]') && location.hash === '#/practise/paper/writing'", 10e3); await p.tap('Stay'); await p.js(`window.add = ${min} * 60_000 - 20_000`); await wait(1500); assert.match(await p.js("return document.querySelector('.timer').textContent"), /^0:\d\d left$/); await p.js(`window.add = ${min} * 60_000`); await p.until('the end', "document.querySelector('main').innerText.includes('The time is up') && document.querySelector('main').innerText.includes('Writing: no mark')", 10e3);
    await p.js("document.querySelector('.topics button').click()"); await p.until('the text', "document.querySelector('main textarea')?.value.startsWith('<b>secret</b>')", 5e3); const kept = await p.js('return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'); assert.doesNotMatch(kept, /secret/); assert.match(kept, /words\\*":114/); assert.equal(await p.js('return window.broken ?? 0'), 0); await p.js('localStorage.clear()');
  });
  // One tap at the start, and then every sound begins by itself, also after a silence. The clock goes fast, the sounds as they are.
  await step('a mock exam of the listening', async p => {
    await p.go('terms'); await p.js(`sessionStorage.clear(); localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('languagecert-general')))})`); await p.js(`location.replace('${base}#/practise/listen')`); await wait(1000); await p.until('the page', "document.querySelector('h1')?.textContent === 'Mock exam: listening'", 30e3);
    await p.js("const now = Date.now.bind(Date); window.add = 0; window.fast = 0; Date.now = () => now() + window.add; setInterval(() => { window.add += window.fast; }, 300); window.heard = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return play.call(this).then(() => { window.heard.push('played'); }, e => { window.heard.push(e.name); throw e; }); };");
    const bar = text => p.until(text, `document.querySelector('.soundbar')?.textContent.includes(${JSON.stringify(text)})`, 120e3);
    await p.tap('Check the sound'); await p.until('all sounds', "document.querySelector('main').textContent.includes('All recordings are ready.')", 60e3); await p.click('Start the exam'); await bar('time to read'); await p.js("document.querySelector('.one-of input').click(); window.fast = 3000"); await bar('Part 1, conversation 1 of 7, first time'); await bar('Part 2, conversation 1 of 5, second time');
    await p.js('history.back()'); await p.until('the question', "!!document.querySelector('dialog[open]') && location.hash === '#/practise/listen'", 10e3); await p.tap('Go on'); await bar('Part 3'); await p.js("const t = document.querySelector('.notepad input'); t.value = 'garden'; t.dispatchEvent(new Event('input', { bubbles: true }));");
    await p.until('the end', "/^\\d+ of 30 right$/.test(document.querySelector('h1')?.textContent)", 240e3); const heard = await p.js('return window.heard'); console.log(`   ${heard.length} sounds`); assert.ok(heard.length > 60 && heard.every(x => x === 'played'), heard.join(' '));
    const kept = await p.js('return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'); assert.doesNotMatch(kept, /garden/); assert.match(kept, /score\\*":\[\d,7\]/); await p.js(`localStorage.clear(); sessionStorage.clear()`);
  });
  // From one skill to the next, with a player of its own for each that has sound, and a reload on the way.
  if (reads && writes) await step('a mock exam of all four skills', async p => {
    await p.go('terms'); await p.js(`sessionStorage.clear(); localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('languagecert-general')))})`); await p.size(480, 800); await p.js(`location.replace('${base}#/practise/whole')`); await wait(1000);
    const title = t => p.until(t, `[...document.querySelectorAll('h1, h2')].some(h => h.textContent === ${JSON.stringify(t)})`, 30e3), desk = () => p.until('the desk', "!!document.querySelector('.desk')", 10e3), end = name => p.js(`[...document.querySelectorAll('dialog[open] button')].find(b => b.textContent === '${name}').click()`), note = () => p.js("return JSON.parse(sessionStorage.getItem('speakeasy:whole'))");
    await title('Mock exam: all four skills'); await p.click('Start with the listening'); await p.until('all sounds', "document.querySelector('main').textContent.includes('All recordings are ready.')", 60e3); await p.click('Start the exam'); await p.until('the sound', "!!document.querySelector('.soundbar')", 10e3); await p.tap('End the exam'); await wait(300); await end('End the exam'); await title('Next: Reading'); await p.click('Go on: Reading'); await desk(); assert.equal((await note()).at, 1);
    await ask('POST', `${p.id}/refresh`, {}); await title('Next: Reading'); await p.until('what happened', "document.querySelector('main').textContent.includes('interrupted in the reading')", 10e3); await p.click('Skip the reading'); await title('Next: Writing'); await p.click('Start the writing'); await desk(); await p.js("const t = document.querySelector('.pad textarea'); t.value = 'secret '.repeat(150); t.dispatchEvent(new Event('input', { bubbles: true }));"); await p.js("[...document.querySelectorAll('.parts-nav button')].at(-1).click()"); await p.tap('Hand in'); await wait(300); await end('Hand in'); await title('Next: Speaking');
    await p.click('Go on: Speaking'); await title('Sound and microphone'); await p.click('Start without recording'); await p.until('the turn of the learner', "[...document.querySelectorAll('button')].some(b => b.textContent === 'Start speaking' && !b.disabled)", 60e3); await p.click('Start speaking'); await wait(1500); await p.click('I have finished speaking'); await wait(500); await p.js("document.querySelector('.session-top button').click()"); await wait(300); await end('End the exam'); await title('That was the last skill'); await p.click('See the whole exam'); await title('All four skills');
    const kept = await p.js('return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'); assert.doesNotMatch(kept, /secret|speakeasy:whole/); assert.match(await p.js("return document.querySelector('.log').innerText"), /1 of 2 texts: 150 words/); await p.js('localStorage.clear(); sessionStorage.clear()');
  });
  // Everything once. The longest silence between two parts, one minute, goes by as it is.
  if (ukvi?.includes('listening')) await step('a listening that is heard once', async p => {
    const kept = async () => { const all = await p.js('return JSON.stringify([{ ...localStorage }, { ...sessionStorage }])'); assert.doesNotMatch(all, /garden|promise/); return all; }, open = async (page, h1) => { await p.go('terms'); await p.js(`sessionStorage.clear(); localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank('ielts-ukvi')))})`); await p.js(`location.replace('${base}#/practise/${page}')`); await wait(1000); await p.until('the page', `document.querySelector('h1')?.textContent === '${h1}'`, 30e3); }, letters = "[...document.querySelectorAll('.pick-letter')].map(f => 'ABCDEFGH'[[...f.querySelectorAll('input')].findIndex(i => i.checked)] ?? '-').join('')";
    const bar = text => p.until(text, `document.querySelector('.soundbar')?.textContent.includes(${JSON.stringify(text)})`, 150e3), tap = async (n, l) => { await p.press(await p.js(`const e = document.querySelectorAll('.pick-letter')[${n}].querySelectorAll('label')['ABCDEFGH'.indexOf('${l}')]; e.scrollIntoView({ block: 'end' }); const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]`)); await wait(300); };
    await open('briefing', 'Everyday talk'); await p.click('Start'); await bar('Time to read'); await tap(0, 'F'); await tap(1, 'F'); assert.equal(await p.js(`return ${letters}`), '-F---'); await tap(1, 'F'); assert.equal(await p.js(`return ${letters}`), '-----', 'the same letter again takes it out'); await tap(0, 'F'); await tap(1, 'B'); await p.click('Play it now'); await bar('You hear this once'); await bar('The recording is over'); await p.tap('Check'); await p.until('the marks', "document.querySelector('h1').textContent === '2 of 5 right'", 10e3); assert.match(await kept(), /score\\*":\[2,5\]/);
    await open('listen', 'Mock exam: listening'); await p.js("const now = Date.now.bind(Date); window.add = 0; window.fast = 0; Date.now = () => now() + window.add; setInterval(() => { window.add += window.fast; }, 300); window.heard = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return play.call(this).then(() => { window.heard.push('played'); }, e => { window.heard.push(e.name); throw e; }); };");
    await p.tap('Check the sound'); await p.until('all sounds', "document.querySelector('main').textContent.includes('All recordings are ready.')", 60e3); await p.click('Start the exam'); await bar('time to read'); await p.js("const t = document.querySelector('.note-gap input'); t.value = 'garden'; t.dispatchEvent(new Event('input', { bubbles: true })); window.fast = 3000"); await bar('Part 1, recording 2 of 2, playing'); await p.js('window.fast = 0'); await bar('Part 1, time to check 0:5'); await bar('Part 2'); await p.js('window.fast = 3000');
    await p.until('the end', "/^1 of 40 right$/.test(document.querySelector('h1')?.textContent)", 400e3); const heard = await p.js('return window.heard'); console.log(`   ${heard.length} sounds`); assert.ok(heard.length > 20 && heard.every(x => x === 'played'), heard.join(' ')); assert.match(await kept(), /score\\*":\[1,10\]/); await p.js(`localStorage.clear(); sessionStorage.clear()`);
  });
  // The examiner hears the end of each turn. Nobody taps after the start, but for the tiles. The sounds are those of the real exam, and the microphone is a pretend one.
  for (const [exam, part, lost] of [['gese-7', 'conversation'], ['gese-5', 'topic'], ['languagecert-b1', 'roleplay'], ['ise-2', 'interactive'], ['ielts-life-b1', 'personal'], ['ielts-life-b1', 'decide'], ['languagecert-general', 'aloud'], ...(lca ? [['languagecert-academic', 'talk']] : []), ['ielts-ukvi', 'talk'], ['ielts-ukvi', 'conversation'], ['gese-7', 'conversation', true]]) await step(`hears when a turn is over, ${exam} ${part}${lost ? ', without the first sound' : ''}`, async p => {
    // Without it nothing sounds from the tap at the start. The next sound has to come by itself all the same.
    let gone = null; if (lost) site.answer = (path, _, res) => { if (!/^\/audio\/.*\.mp3$/.test(path)) return false; gone ??= path; if (path === gone) res.writeHead(404).end(); return path === gone; };
    await p.go('terms'); await p.js("localStorage.setItem('speakeasy:state', arguments[0]); localStorage.setItem('speakeasy:examiner', 'listen')", JSON.stringify(blank(exam))); await p.js(`location.replace('${base}#/practise/${part}')`); await wait(1000); await p.until('the page', "[...document.querySelectorAll('button')].some(b => b.textContent === 'Start and record')", 30e3); assert.ok(await p.js("return !!document.querySelector('.which')"));
    await p.js(`const raw = Int16Array.from(new Int16Array(Uint8Array.from(atob(arguments[0]), c => c.charCodeAt(0)).buffer)), Real = window.AudioContext, now = Date.now.bind(Date), t0 = now(); Date.now = () => t0 + (now() - t0) * 5;
      Object.assign(window, { tracks: [], made: [], players: new Set(), faults: [], from: null }); addEventListener('click', () => { window.from ??= new Real(); void window.from.resume(); }, true); // as for a real page, only a tap starts it
      window.AudioContext = class extends Real { constructor(...a) { super(...a); window.made.push(this); } };
      window.MediaDevices.prototype.getUserMedia = async () => { const a = window.from ??= new Real(), s = a.createBufferSource(), to = a.createMediaStreamDestination(), b = a.createBuffer(1, 48000 * 40, 48000), d = b.getChannelData(0); to.channelCount = 1; /* see quiet.mjs */ window.silent ??= !window.players.size; if (a.state !== 'running') await a.resume(); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .002; raw.forEach((x, i) => { d[i + 40000] += x / 32768; }); s.buffer = b; s.connect(to); s.start(); window.tracks.push(...to.stream.getTracks()); return to.stream; };
      const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.players.add(this); return play.call(this); };
      setInterval(() => { if (window.tracks.some(t => t.readyState === 'live') && [...window.players].some(x => !x.paused && !x.ended && x.currentTime > 0)) window.faults.push(document.querySelector('h1').textContent); }, 40);`, clip);
    await p.click('Start and record'); let tiles = 0;
    for (const end = Date.now() + 240e3; ;) {
      const [h, step] = await p.js("return [document.querySelector('h1')?.textContent ?? '', document.querySelector('.turn')?.dataset.step]"); if (/Time is up|That was the last|How did it go/.test(h)) break; if (Date.now() > end) throw new Error(`Never ended: ${h} ${await p.js('return document.querySelector("main").innerText')}`);
      assert.doesNotMatch(h, /stopped|What next/); assert.equal(await p.js("return document.querySelector('main').innerText.includes('Your browser did not start the sound')"), false); if (step === 'choose') { await p.js("const b = [...document.querySelectorAll('.tiles button, .ideas button')]; b[arguments[0] % b.length].click()", tiles++); } await wait(200);
    }
    await wait(7000); const [turns, faults, off, shut] = await p.js("return [window.tracks.length, window.faults, window.tracks.every(t => t.readyState === 'ended'), window.made.every(a => a.state === 'closed')]"); console.log(`   ${turns} turns, ${tiles} tiles`); assert.ok(turns >= 2, String(turns)); assert.deepEqual([faults, off, shut], [[], true, true]); if (lost) assert.equal(await p.js('return window.silent'), true, 'the first sound was missing');
  });
  // No microphone here. This shows that the parts follow each other and the examiner speaks without a tap at each change.
  for (const [exam, parts, first] of [['gese-7', ['1 ', '2 ', '3 '], 'Talk about your topic'], ['gese-5', ['1 ', '2 '], 'Your turn: say what your topic is'], ['languagecert-b1', ['1:', '2:', '3:', '4A:', '4B:'], 'Your turn: answer'], ['ise-2', ['1 ', '2 ', '3 ', '4 '], 'Talk about your topic'], ['ielts-life-b1', ['1A:', '1B:', '2A:', '2B:'], 'Your turn: answer'], ['languagecert-general', ['1 ', '2 ', '3 ', '4 '], 'Your turn: answer'], ...(lca ? [['languagecert-academic', ['1 ', '2 ', '3 ', '4 '], 'Your turn: answer']] : []), ['ielts-ukvi', ['1 ', '2 ', '3 '], 'Your turn: answer']]) await step(`a mock exam without recording, ${exam}`, async p => {
    const heading = t => p.until(t, `document.querySelector('h1')?.textContent === ${JSON.stringify(t)}`, 60e3), part = n => p.until(`part ${n}`, `!!document.querySelector('.part')?.textContent.startsWith('Part ${n}')`, 150e3), enabled = name => p.until(name, `[...document.querySelectorAll('button')].some(b => !b.disabled && b.textContent.trim() === ${JSON.stringify(name)})`, 200e3); // a listening text comes twice, about a minute each time
    await p.go('terms'); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(blank(exam)))})`); await p.js(`location.replace('${base}#/practise/mock')`); await wait(1000); await heading(exam === 'ise-2' ? 'Full mock exam: speaking and listening' : ['languagecert-general', 'languagecert-academic', 'ielts-ukvi'].includes(exam) ? 'Mock exam: speaking' : 'Full mock exam'); await p.tap('Check sound and microphone'); await enabled('Start without recording');
    await p.js("const now = Date.now.bind(Date); window.add = 0; window.fast = 0; Date.now = () => now() + window.add; setInterval(() => { window.add += window.fast; }, 300); window.heard = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return play.call(this).then(() => { window.heard.push('played'); }, e => { window.heard.push(e.name); throw e; }); };");
    await p.click('Start without recording'); await heading('Your turn: answer'); await p.tap('Start speaking'); await heading('Speak aloud now'); await p.tap('I have finished speaking'); await part(parts[0]); await heading(first);
    // Back leads straight back and asks. The exam is as it was.
    await enabled('Start speaking'); await p.js('history.back()'); await p.until('the question', "!!document.querySelector('dialog[open]') && location.hash === '#/practise/mock'", 10e3); await p.tap('Go on'); await part(parts[0]); await p.until('no question', "!document.querySelector('dialog')", 10e3);
    for (const n of parts.slice(1)) { await enabled('Start speaking'); await p.js('window.fast = 3000'); await part(n); await p.js(`window.fast = ${n === '1B:' ? 1000 : 0}`); }
    // The short talk begins with a silence for notes, which passes as fast as the rest.
    if (exam === 'languagecert-b1') await p.js('window.fast = 1000'); await enabled('Start speaking'); await p.js('window.fast = 3000'); await heading(['languagecert-general', 'languagecert-academic', 'ielts-ukvi'].includes(exam) ? 'That was all of the speaking' : 'That was the whole exam'); const heard = await p.js('return window.heard'); console.log(`   ${heard.join(' ')}`); assert.ok(heard.length >= 8 && heard.every(x => x === 'played'));
    // A second Back leaves.
    await p.js('history.back()'); await p.until('the question', "!!document.querySelector('dialog[open]') && location.hash === '#/practise/mock'", 10e3); await p.js('history.back()'); await heading('Practise'); assert.equal(await p.js('return location.hash'), '#/practise');
  });
} finally { driver.kill(); server.close(); }
process.exit(failures ? 1 : 0);
