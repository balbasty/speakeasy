// Tries “Check my sounds” in the app with the real model, in Chromium or in WebKit, the engine of Safari:
//   node e2e/sounds.mjs --dist <build with the models> [--browser webkit] [--only <part of a name>] [--shots <folder>]
// WebKit needs a screen, WebKitGTK and its driver: xvfb-run -a node e2e/sounds.mjs … --browser webkit
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_CSP } from '../scripts/headers.ts';
import { both, TESTED, wait, webkit } from './both.mjs';
import { layoutFaults, serve } from './serve.mjs';

const place = serve(), { site, asked, out } = place, CACHE = 'speakeasy:sound-model', CHOICE = 'speakeasy:check', BUSY = 'speakeasy:check:busy', SOUNDS = '#/practise/sounds/', FAILED = 'We could not check your words this time.';
const checker = `/check/${readdirSync(join(out, 'check')).find(f => f.startsWith('checker-'))}`, plain = p => p.replace(/^\//, '');
/** An answer for every word, from a worker that stands in for ours. */
const answers = margin => `onmessage = ({ data }) => postMessage(data.type === 'load' ? { type: 'ready', heapMB: 1 } : { type: 'answer', heard: ${margin < 0 ? 1 : 0}, margin: ${margin}, fit: -0.5, symbols: 's eɪ', heapMB: 1 }); postMessage(${TESTED});`;
const parts = () => asked.filter(a => a.startsWith('/models/') && a.endsWith('.bin')), engines = () => asked.filter(a => a.startsWith('/engine/'));
const H = JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8')).sounds.find(t => t.id === 'h').again;
const { step, hostile, renderers, finish } = both(place, {
  clip: "document.querySelector('h1.word b').textContent", reset() { site.answer = null; },
  more: p => ({
    tries: () => p.js("(JSON.parse(localStorage.getItem('speakeasy:state'))?.tries.lists ?? []).flatMap(l => l.tries.map(t => ({ id: l.id, ...t })))"),
    choice: () => p.js(`JSON.parse(localStorage.getItem('${CHOICE}'))`), busy: () => p.js(`localStorage.getItem('${BUSY}')`),
    gone: async text => { await wait(500); assert.ok(!(await p.text()).includes(text), `“${text}” is there`); },
    async at(hash) { await p.js(`location.hash = ${JSON.stringify(hash)}`); await wait(300); },
    async start() { await p.go('#/settings'); await p.until('the settings', "!!document.querySelector('h1')?.textContent.includes('Settings')"); },
    async download() { await p.at('#/settings'); await p.says('Check my sounds'); await p.tap('Download ('); await p.says('Check after a round', 180e3); },
    /** Everything that is needed, and a microphone that says the phrase on the screen. */
    async ready() { await p.start(); await p.download(); await p.pretend(); },
    /** One round of “Say the words”. `say`: how many of “Say … again.” are recorded. */
    async round(topic = 'i-ee', say = 7) {
      await p.at('#/practise'); await p.at(`#/practise/sounds${topic && `/${topic}`}`); await p.tap('Say the words'); let said = 0;
      for (let n = 1; n <= 10; n++) {
        await p.says(`${n} of 10`);
        if (said < say && await p.js("!!document.querySelector('h1.word b')")) { said++; await p.js('window.spoken = false'); await p.tap('Record'); await p.until('the end of the clip', 'window.spoken === true', 20e3); await wait(250); await p.tap('Stop'); } else { await p.tap('Without recording'); await p.tap('I have said it'); }
        await p.tap('Next');
      }
      await p.says('End of the round');
    },
    /** Both ways on are in sight, whatever the check says. */ out: () => p.js("[...document.querySelectorAll('.session-actions button')].map(b => b.getBoundingClientRect()).every(r => r.top >= 0 && r.bottom <= innerHeight && r.height >= 43.5)"),
    over: ms => p.until('the end of the check', "(t => /sometimes wrong/.test(t) && t)(document.querySelector('.after')?.innerText)", ms ?? 180e3),
  }),
});

try {
  await step('off by default: nothing is downloaded, kept or said', async p => {
    await p.start(); await p.says('Check my sounds'); await p.says('Download ('); await p.shot('settings-before', '.sounds'); assert.match(await p.text(), /It needs 3\d\d MB on this device\. Use Wi-Fi\./);
    await p.pretend(); await p.round('i-ee', 2); await p.gone('Your words'); assert.deepEqual([parts(), engines()], [[], []]); assert.ok(!(await p.js('caches.keys()')).includes(CACHE)); assert.equal(await p.choice(), null); assert.deepEqual(await p.tries(), []);
  });
  await step('a site without the model does not offer it', async p => {
    site.answer = (path, req, res, headers) => path === '/models/status.json' && (res.writeHead(200, { ...headers, 'content-type': 'application/json' }).end('{"available":["e5-small"],"missing":{"ipa":"x"}}'), true);
    await p.start(); await wait(1500); await p.gone('Check my sounds'); assert.ok(asked.includes('/models/status.json'));
  });
  await step('a download that breaks goes on, then two rounds, then removal', async p => {
    let broken = false; site.answer = (path, req, res, headers) => { if (broken || parts().length < 5 || !path.endsWith('.bin')) return false; broken = true; res.writeHead(200, { ...headers, 'content-length': 16e6 }); res.write(Buffer.alloc(1e5)); setTimeout(() => res.destroy(), 200); return true; };
    await p.start(); await p.says('Check my sounds'); await p.tap('Download ('); await p.says('The connection was lost', 120e3); await p.shot('settings-lost', '.sounds'); const before = parts().length; assert.equal(await p.choice(), null);
    await p.at('#/'); await p.at('#/settings'); await p.says('still missing'); assert.equal(parts().length, before, 'nothing goes on by itself'); asked.length = 0;
    await p.tap('Download the rest'); await p.says('Check after a round', 180e3); assert.ok(parts().length < 20 && !engines().length, 'the first parts are not asked for again'); await p.shot('settings-on', '.sounds'); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, stops: 0 });
    await p.pretend(); asked.length = 0; await p.js("(() => { window.made = 0; const make = window.Worker; window.Worker = class extends make { constructor(...a) { super(...a); window.made++; } }; })()");
    await p.round(); await p.says('We are checking your recordings on this device.'); await p.shot('after-busy'); await p.until('the mark', `localStorage.getItem('${BUSY}') === '1'`, 10e3); const t = Date.now(), says = await p.over(); console.log(`   ${Date.now() - t} ms, ${JSON.stringify(says)}`); await p.shot('after');
    const tries = await p.tries(); console.log(`   ${tries.map(x => `${x.word}:${x.margin}:${x.clear}`).join(' ')}`); assert.ok(tries.length >= 5 && tries.filter(x => x.margin > 0).length >= tries.length - 1, 'our own clips are right'); assert.match(says, /Nothing stood out/); assert.doesNotMatch(says, /Worth another go|may need|\d|%/);
    assert.equal(await p.busy(), null); assert.equal(await p.js('window.made'), 1); assert.deepEqual([parts(), engines()], [[], []], 'all from this device'); assert.ok(await p.js("window.mics.every(t => t.readyState === 'ended')")); assert.doesNotMatch(await p.js("localStorage.getItem('speakeasy:state')"), /blob:|wav|audio/i); assert.equal(await p.js("(async () => (await navigator.locks.query()).held.length)()"), 0);
    if (!webkit) { await p.until('the service worker', '!!navigator.serviceWorker.controller'); for (const w of H) await p.js(`fetch('./audio/general/again/emma/${w}.mp3').then(r => r.blob())`); await p.page.context().setOffline(true); }
    await p.round('h'); await p.over(); const more = await p.tries(); console.log(`   ${more.slice(tries.length).map(x => `${x.id} ${x.word}:${x.margin}:${x.clear}`).join(' ')}`); assert.ok(more.some(x => x.id.includes('h')), 'and a round without a connection'); assert.equal(await p.js('window.made'), 2, 'a new worker for each round');
    if (!webkit) await p.page.context().setOffline(false);
    await p.at('#/settings'); await p.says('What the check has noted'); await p.shot('settings-noted', '.sounds'); await p.tap('Forget my sounds'); await p.tap('Delete them'); await p.says('The numbers have been deleted.'); assert.deepEqual(await p.tries(), []); assert.ok(await p.js("JSON.parse(localStorage.getItem('speakeasy:state')).tries.forgotAt > 0"));
    await p.tap('Remove the files'); await p.shot('settings-remove', '.sounds'); await p.tap('Remove'); await p.says('The files have been removed.'); assert.ok(!(await p.js('caches.keys()')).includes(CACHE)); assert.deepEqual(await p.choice(), { on: false, got: false, no: true, stops: 0 }); await p.says('Download (');
  });
  await step('off, skipped, left, hidden: the worker ends and the recordings go', async p => {
    hostile(`onmessage = ({ data }) => { if (data.type === 'load') postMessage({ type: 'ready', heapMB: 1 }); }; postMessage(${TESTED});`); // it never answers about a word
    await p.ready(); await p.js("(() => { window.ended = 0; const end = Worker.prototype.terminate; Worker.prototype.terminate = function () { window.ended++; end.call(this); }; })()");
    const idle = async n => { await p.until('the end of the worker', `window.ended >= ${n}`, 5e3); assert.equal(await p.busy(), null); assert.deepEqual(await p.tries(), []); };
    await p.round('i-ee', 2); await p.until('the mark', `!!localStorage.getItem('${BUSY}')`); await p.tap('Skip the check'); await idle(1); await p.says('You skipped the check.');
    await p.round('i-ee', 1); await p.until('the mark', `!!localStorage.getItem('${BUSY}')`); await p.hide(); await idle(2); await p.show(); await p.says('You left the page, so the check stopped.'); await p.shot('after-left');
    await p.round('i-ee', 1); await p.until('the mark', `!!localStorage.getItem('${BUSY}')`); await p.tap('Back to Short i and long ee'); await idle(3);
    // Hidden in the middle of the round: what was said before that is gone, and the rest is checked.
    await p.at('#/practise'); await p.at(`${SOUNDS}i-ee`); await p.tap('Say the words'); let said = 0;
    for (let n = 1; n <= 10; n++) { await p.says(`${n} of 10`); if (said < 1 && await p.js("!!document.querySelector('h1.word b')")) { said++; await p.js('window.spoken = false'); await p.tap('Record'); await p.until('the clip', 'window.spoken === true', 20e3); await p.tap('Stop'); await p.tap('Next'); await p.hide(); await p.show(); } else { await p.tap('Without recording'); await p.tap('I have said it'); await p.tap('Next'); } }
    await p.says('End of the round'); await p.gone('Your words');
    await p.at('#/settings'); await p.says('Check after a round'); await p.js("[...document.querySelectorAll('.sounds .seg button')].find(b => b.textContent === 'Off').click()"); assert.equal((await p.choice()).on, false); await p.round('i-ee', 1); await p.gone('Your words'); assert.equal(await p.js('window.ended'), 3);
  });
  await step('no rating: words worth another go come back tomorrow, and one sentence at most', async p => {
    hostile(answers(-9)); await p.ready(); const known = () => p.js("JSON.parse(localStorage.getItem('speakeasy:state')).general.filter(m => m.id.startsWith('say/'))");
    await p.round('ch-sh', 1); let says = await p.over(); assert.match(says, /Worth another go/); assert.match(says, /It sounded nearer to sh, as in shop\./); assert.match(says, /It comes back tomorrow/); assert.doesNotMatch(says, /may need/, 'one try says nothing about the sound'); await p.says('Words without a recording stay as they were.');
    assert.equal((await p.tries()).length, 1); let all = await known(); assert.equal(all.length, 1, 'the other nine have no result'); assert.ok(all[0].step === 1 && all[0].missed === 1);
    await p.round('ch-sh', 8); says = await p.over(); console.log(`   ${JSON.stringify(says)}`); assert.equal(says.match(/may need practice/g).length, 1); assert.doesNotMatch(says, /\d|%|wrong\b(?<!sometimes wrong)/); await p.shot('after-again');
    const plays = () => p.js("[...document.querySelectorAll('.after .again button')].map(b => b.getAttribute('aria-label')).filter(x => x.startsWith('You')).length"); assert.equal(await plays(), 8);
    await p.js("[...document.querySelectorAll('.after .again button')].find(b => b.getAttribute('aria-label').startsWith('You')).click()"); await wait(400); await p.hide(); await p.show(); assert.equal(await plays(), 0, 'no recording outlives the visit'); await p.says('Worth another go');
    await p.tap('Practise these again now'); await p.says('1 of 8'); await p.tap('Leave').catch(() => {});
  });
  await step('nothing stood out: these move on', async p => {
    hostile(answers(3)); await p.ready(); await p.round('h', 3); const says = await p.over(); assert.match(says, /Nothing stood out/); assert.doesNotMatch(says, /come back|comes back|right|well done/i); const all = await p.js("JSON.parse(localStorage.getItem('speakeasy:state')).general"); assert.equal(all.length, 3); assert.ok(all.every(m => m.step === 0 && !m.missed));
  });
  await step('not heard well: these stay as they were', async p => {
    hostile(answers(0).replace('heard: 0', 'heard: null')); await p.ready(); await p.round('ch-sh', 3); assert.match(await p.over(), /We could not hear these well/); assert.equal((await p.js("JSON.parse(localStorage.getItem('speakeasy:state')).general")).length, 0); await p.shot('after-unclear');
  });
  await step('a topic that cannot be checked says so', async p => { await p.ready(); await p.at('#/practise'); await p.at(`${SOUNDS}th-s`); await p.says('The app cannot check this sound.'); await p.shot('cannot'); await p.round('th-s', 2); await p.gone('Your words'); assert.deepEqual(await p.tries(), []); });
  await step('a mix of all the sounds', async p => {
    hostile(answers(-9)); await p.ready(); for (let n = 0; n < 4 && !(await p.tries()).length; n++) { await p.round('', 10); if (await p.js("!!document.querySelector('.after')")) await p.over(); } // which words come is up to chance
    const says = await p.text(); console.log(`   ${JSON.stringify(says.slice(0, 600))}`); assert.match(says, /Worth another go/); assert.match(says, /What was hard/); assert.equal((await p.tries()).length, await p.js("document.querySelectorAll('.after .again li').length")); assert.ok((await p.js("JSON.parse(localStorage.getItem('speakeasy:state')).general")).length >= 9); await p.shot('after-mix'); assert.ok(await p.out());
  });
  await step('one offer, where it helps, and never again after no', async p => {
    const ask = 'Let the app check your words'; await p.start(); await p.pretend(); await p.at(`${SOUNDS}a-u`); await wait(1500); await p.gone(ask); await p.at(`${SOUNDS}i-ee`); await p.says(ask); await p.says('Turn on the check (332 MB)'); await p.shot('offer', '.offer'); assert.deepEqual([parts(), engines()], [[], []]);
    await p.round('h', 0); await p.says(ask); await p.shot('offer-end'); assert.ok(await p.out()); assert.deepEqual([parts(), engines()], [[], []]);
    await p.tap('Turn on the check (332 MB)'); await p.says('Downloading:'); await p.shot('offer-busy', '.offer'); await p.says('The check is on. It starts with your next round.', 180e3); await p.at('#/practise'); await p.at(`${SOUNDS}i-ee`); await p.says('the app shows which words are worth another go'); await p.gone(ask);
    await p.js(`localStorage.removeItem('${CHOICE}')`); await p.go('?z#/settings'); await p.at(`${SOUNDS}i-ee`); await p.says(ask); await p.tap('No, thanks'); await p.gone(ask); await p.at('#/practise'); await p.at(`${SOUNDS}h`); await wait(1500); await p.gone(ask); await p.go(`?y${SOUNDS}ch-sh`); await wait(1500); await p.gone(ask); assert.equal((await p.choice()).no, true);
  });
  for (const [what, code] of [['gives up', "postMessage({ type: 'error', message: '<img src=x onerror=alert(1)>' })"], ['fails its test', "postMessage({ type: 'tested', network: 1 })"], ['breaks', `onmessage = () => { throw new Error('boom'); }; postMessage(${TESTED})`], ['talks nonsense', `onmessage = () => postMessage({ type: 'ready', heapMB: 'much' }); postMessage(${TESTED})`], ['never answers', `onmessage = () => {}; postMessage(${TESTED})`]])
    await step(`a worker that ${what}`, async p => {
      hostile(code); await p.ready(); await p.round('i-ee', 1); const t = Date.now(); await p.says(FAILED, 90e3); console.log(`   after ${Date.now() - t} ms`); await p.shot('after-failed');
      assert.equal(await p.js("document.querySelectorAll('.after img').length"), 0); assert.equal(await p.busy(), null); assert.deepEqual(await p.tries(), []); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, stops: 0 }); await p.at('#/settings'); await p.says('Check after a round');
    });
  await step('answers that make no sense are left out, and the others count', async p => {
    const all = ["{ type: 'answer', heard: 0, margin: NaN, fit: 0, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 7, margin: 1, fit: 0, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 0, margin: 1, fit: 0, symbols: '<img src=x>', heapMB: 1 }", "{ type: 'answer', heard: 1, margin: -2, fit: -1, symbols: 's eɪ', heapMB: 1, word: 'evil' }", "{ type: 'answer', heard: null, margin: 0, fit: -9, symbols: '', heapMB: 1 }"];
    hostile(`let n = 0; const all = [${all}]; onmessage = ({ data }) => postMessage(data.type === 'load' ? { type: 'ready', heapMB: 1 } : all[n++]); postMessage(${TESTED});`);
    await p.ready(); await p.round('i-ee', 5); await p.over(); const tries = await p.tries(); assert.deepEqual(tries.map(t => [t.margin, t.clear]).sort((a, b) => a[0] - b[0]), [[-2, true], ...Array(4).fill([0, false])]); assert.ok(!JSON.stringify(tries).includes('evil'));
  });
  for (const lost of [true, false]) await step(`a policy that is ${lost ? 'lost' : 'too wide'}: nothing is checked`, async p => {
    site.headers = (path, h) => { if (!path.startsWith('/check/')) return h; const { 'content-security-policy': _, ...rest } = h; return lost ? rest : { ...rest, 'content-security-policy': "default-src 'none'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'" }; };
    await p.ready(); await p.round('i-ee', 1); await p.says(FAILED, 90e3); assert.deepEqual(await p.tries(), []);
  });
  await step('the stored app passes the worker on with its policy, or not at all', async p => {
    await p.start(); await p.until('the service worker', '!!navigator.serviceWorker.controller', 90e3);
    const rule = () => p.js(`fetch('./${plain(checker)}').then(r => r.headers.get('content-security-policy'), () => 'refused')`), app = "(await caches.keys()).find(x => x.startsWith('speakeasy:app-'))", good = `${CHECK_CSP}; frame-ancestors 'none'`;
    asked.length = 0; assert.equal(await rule(), good); assert.ok(!asked.includes(checker), 'from the device');
    await p.js(`(async () => { const c = await caches.open(${app}), k = new URL('./${plain(checker)}', document.baseURI).href, r = await c.match(k); await c.put(k, new Response(await r.text(), { headers: { 'content-type': 'text/javascript' } })); })()`);
    assert.equal(await rule(), good, 'a copy without a policy is not used'); site.headers = (path, { 'content-security-policy': _, ...h }) => ({ ...h, 'cache-control': 'no-store' }); assert.equal(await p.js(`fetch('./${plain(checker)}', { cache: 'reload' }).then(r => r.headers.get('content-security-policy') ?? 'none', () => 'refused')`), 'refused');
  });
  await step('files that are gone or damaged', async p => {
    await p.ready(); asked.length = 0; const drop = n => p.js(`(async () => { const c = await caches.open('${CACHE}'), k = (await c.keys()).filter(r => r.url.endsWith('.bin')); await c.delete(k[${n}]); })()`);
    await drop(3); await p.at('#/practise'); await p.at(`${SOUNDS}i-ee`); await p.until('the check to go off', `!JSON.parse(localStorage.getItem('${CHOICE}')).on`, 10e3); await p.round('i-ee', 1); await p.gone('Your words'); assert.deepEqual(parts(), [], 'nothing comes back by itself'); await p.at('#/settings'); await p.says('Some files are missing.'); await p.shot('settings-missing', '.sounds'); assert.deepEqual(parts(), []);
    await p.tap('Download the rest'); await p.says('Check after a round', 60e3); assert.equal(parts().length, 1);
    await p.js(`(async () => { const c = await caches.open('${CACHE}'), k = (await c.keys()).filter(r => r.url.endsWith('.bin'))[3], b = new Uint8Array(await (await c.match(k)).arrayBuffer()); b[5] ^= 1; await c.put(k, new Response(b)); })()`);
    await p.round('i-ee', 1); await p.says(FAILED, 90e3); await p.at('#/'); await p.at('#/settings'); await p.says('Some files are missing.'); await p.tap('Do without'); await p.says('The files have been removed.'); assert.ok(!(await p.js('caches.keys()')).includes(CACHE));
  });
  await step('a page that the browser closed during a check', async p => {
    hostile(answers(3)); await p.ready();
    await p.js(`localStorage.setItem('${BUSY}', '1')`); await p.round('i-ee', 1); await p.over(); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, stops: 0 }, 'once is forgiven');
    // Another tab holds the model: its mark is not taken for a crash.
    await p.js(`(async () => { localStorage.setItem('${BUSY}', '1'); await new Promise(r => navigator.locks.request('speakeasy:sound-check', () => { r(); return new Promise(x => { window.free = x; }); })); })()`);
    await p.round('i-ee', 1); await p.says(FAILED); assert.equal(await p.busy(), '1'); assert.equal((await p.choice()).stops, 0); await p.js('window.free()');
    await p.js(`localStorage.setItem('${CHOICE}', '{"on":true,"got":true,"stops":1}')`); await p.round('i-ee', 1); await p.says('Your browser closed this page twice during the check'); await p.shot('after-off'); assert.deepEqual(await p.choice(), { on: false, got: true, no: true, stops: 2 }); assert.equal(await p.busy(), null);
    await p.round('i-ee', 1); await p.gone('Your words'); await p.at('#/settings'); await p.says('so we switched it off'); await p.shot('settings-off', '.sounds'); await p.js("[...document.querySelectorAll('.sounds .seg button')].find(b => b.textContent === 'On').click()"); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, stops: 0 });
  });
  if (!webkit) await step('the process of the page is really killed', async p => {
    await p.ready(); const context = p.page.context(); await p.round('i-ee', 7); await p.until('the mark', `!!localStorage.getItem('${BUSY}')`); await wait(1500);
    const biggest = renderers().map(pid => [pid, Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0)]).sort((a, b) => b[1] - a[1])[0][0]; process.kill(biggest, 'SIGKILL'); await wait(800); p.use(await context.newPage()); // the dead one stays: closing it never ends
    await p.go('#/settings'); await p.says('Check after a round'); assert.equal(await p.busy(), '1'); await p.pretend(); await p.round('i-ee', 1); await p.over(); assert.equal(await p.busy(), null); assert.equal((await p.choice()).stops, 0);
  });
  await step('“Delete everything” takes the model, also while it is coming', async p => {
    const all = async () => { await p.tap('Delete everything'); await p.js("[...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Delete everything').click()"); await wait(1500); };
    hostile(answers(3)); await p.ready(); await p.round('i-ee', 2); await p.over(); await p.at('#/settings'); await all(); assert.ok(!(await p.js('caches.keys()')).includes(CACHE)); assert.equal(await p.choice(), null); assert.deepEqual(await p.tries(), []);
    asked.length = 0; await p.go('?again#/settings'); await p.says('Check my sounds'); site.answer = (path, req, res, headers) => path.endsWith('.bin') && parts().length > 6 && (res.writeHead(200, headers), res.write(Buffer.alloc(1e5)), true); /* the seventh hangs */ await p.tap('Download ('); await p.says('Downloading:'); await wait(2500); await p.shot('settings-downloading', '.sounds'); await all(); await wait(1000); assert.ok(!(await p.js('caches.keys()')).includes(CACHE), 'nothing is stored after that'); assert.equal(await p.choice(), null);
  });
  await step('a choice and a mark that somebody changed', async p => {
    await p.start(); await p.js(`(() => { localStorage.setItem('${CHOICE}', '{"on":"<img src=x>","got":[],"stops":1e99}'); localStorage.setItem('${BUSY}', '<img src=x>'); })()`); await p.go('?x#/settings'); await p.says('Download ('); assert.equal(await p.js("document.querySelectorAll('main img').length"), 0);
    await p.js(`localStorage.setItem('${CHOICE}', '{"on":true,"got":true}')`); await p.go('?y#/settings'); await p.says('Some files are missing.'); await p.pretend(); await p.round('i-ee', 1); await p.gone('Your words'); assert.deepEqual(parts(), []);
  });
  if (!webkit) for (const [name, w, h, scheme] of [['phone', 375, 812, 'dark'], ['tablet', 768, 1024, 'light'], ['laptop', 1280, 800, 'dark'], ['small', 320, 640, 'light']]) await step(`the layout on a ${name}`, async p => {
    hostile(answers(-9)); await p.start(); await p.says('Check my sounds'); assert.deepEqual(await layoutFaults(p.page), []); await p.download(); await p.pretend(); assert.deepEqual(await layoutFaults(p.page), []); await p.shot(`${name}-settings`, '.sounds');
    await p.js("(() => { const Real = Worker; window.Worker = class extends Real { postMessage(...a) { setTimeout(() => super.postMessage(...a), a[0].type === 'load' ? 1500 : 10); } }; })()");
    await p.round('i-ee', 7); await p.says('We are checking'); assert.ok(await p.out()); assert.deepEqual(await layoutFaults(p.page), []); await p.shot(`${name}-busy`); await p.over(); assert.ok(await p.out()); assert.deepEqual(await layoutFaults(p.page), []); await p.shot(`${name}-after`); await p.at('#/settings'); await p.says('What the check has noted'); assert.deepEqual(await layoutFaults(p.page), []);
  }, [w, h], scheme);
} finally { finish(); }
