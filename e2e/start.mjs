// How the app opens: the panel while it loads, the stored version, a new release, and what happens when something does not arrive.
// Usage: node e2e/start.mjs [--dist <build made with --mode fixture>] [--before <builds of earlier versions, with commas between them>] [--only <part of a name>] [--shots <folder>]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { blank, launch, layoutFaults, option, serve, until } from './serve.mjs';

const { server, site, asked, out, base } = serve(), browser = await launch(), only = option('--only'), shots = option('--shots'), done = [];
const step = async (name, run) => {
  if (only && !name.includes(only)) return;
  const t = Date.now(); try { await run(); } catch (e) { console.error(`FAILED ${name}`); throw e; } finally { site.edition = 1; site.dir = out; site.answer = site.edit = undefined; }
  done.push(name); console.log(`ok ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
};
const phone = { viewport: { width: 375, height: 629 }, isMobile: true, hasTouch: true };
/** Somebody who has been here before, unless `been` is false. */
async function visitor({ opening = 'short', been = true, exam = 'gese-7', ...options } = {}) {
  const context = await browser.newContext({ ...phone, ...options }), loads = [];
  await context.addInitScript(([s, b]) => {
    if (localStorage.getItem('speakeasy:state') === null) localStorage.setItem('speakeasy:state', s);
    if (b) localStorage.setItem('speakeasy:been', '1');
    document.addEventListener('securitypolicyviolation', e => console.error(`POLICY ${e.violatedDirective}`));
    window.moves = []; new PerformanceObserver(l => window.moves.push(...l.getEntries().map(e => e.value))).observe({ type: 'layout-shift', buffered: true });
  }, [JSON.stringify({ ...blank(exam), settings: { theme: 'system', text: 'normal', opening } }), been]);
  const bad = []; context.on('page', p => { p.on('console', m => { if (m.text().startsWith('POLICY')) bad.push(m.text()); }); p.on('load', () => loads.push(p.url())); });
  /** Opens the app as from the home screen: a page of its own. */
  const open = async (route = '') => { const page = await context.newPage(); await page.goto(`${base}${route}`, { waitUntil: 'commit' }); return page; };
  const close = async () => { assert.deepEqual(bad, []); await context.close(); };
  return { context, open, close, loads };
}
const ready = page => page.locator('.frame h1').first().waitFor(), gone = page => page.locator('#early, .entrance').first().waitFor({ state: 'detached' });
/** The edition whose main script the page runs. */
const edition = page => page.evaluate(() => Number(/\.e(\d+)\.js$/.exec(document.querySelector('script[type=module]').src)?.[1] ?? 1));
const stored = page => page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('speakeasy:app-')));
/** The worker is there, in charge, and has stored its version whole. */
const settled = page => until(page, async () => { const r = await navigator.serviceWorker.getRegistration(); return r?.active?.state === 'activated' && !r.installing && !r.waiting && !!navigator.serviceWorker.controller; });
const picture = async (page, name) => { if (shots) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/${name}.png` }); } };
const main = p => /^\/assets\/index-[\w-]+(\.e\d+)?\.js$/.test(p);
/** Holds back what matches until it is let go. */
function hold(matches) { const waiting = []; let open = false; site.answer = (path, _, res, headers) => { if (open || !matches(path)) return false; waiting.push([res, path, headers]); return true; }; return () => { open = true; for (const [res, path] of waiting) res.writeHead(307, { location: `${path}?again` }).end(); }; }

await step('the panel is there before the app, says how far it is, and makes way without a jump', async () => {
  for (const [name, options, been] of [['first', { colorScheme: 'dark' }, false], ['again', { colorScheme: 'light' }, true]]) {
    const v = await visitor({ ...options, been }), go = hold(p => main(p) || p === '/assets/none'), page = await v.open();
    await page.locator('#early.entrance svg.street').waitFor(); assert.equal(await page.locator('#app > *').count(), 0, 'the app is not there yet');
    const bar = page.getByRole('progressbar', { name: 'Loading' }); await bar.waitFor(); await page.waitForFunction(() => { const b = document.querySelector('#early progress'); return b.value > 0 && b.value < b.max; });
    assert.ok(await page.locator('#early').evaluate((e, n) => e.classList.contains(n), name)); assert.deepEqual(await layoutFaults(page), []); await picture(page, `panel-${name}`);
    const drawn = await page.locator('#early svg.street').evaluate(e => [e.querySelectorAll('*').length, ...Object.values(e.getBoundingClientRect().toJSON())]);
    // The drawing of the app is the same picture in the same place: the moment it is there, the panel goes.
    await page.evaluate(() => { window.pair = null; new MutationObserver(() => { const s = document.querySelector('.entrance:not(#early) svg.street'); if (s && !window.pair && !document.querySelector('#early')) window.pair = [s.querySelectorAll('*').length, ...Object.values(s.getBoundingClientRect().toJSON())]; }).observe(document, { childList: true, subtree: true }); });
    go();
    if (name === 'first') { await page.getByRole('button', { name: 'Open', exact: true }).waitFor(); assert.equal(await page.locator('#early').count(), 0); assert.deepEqual(await page.evaluate(() => window.pair), drawn); await page.getByRole('button', { name: 'Open', exact: true }).click(); }
    else await page.waitForFunction(() => !!window.pair);
    await gone(page); await ready(page); assert.deepEqual((await page.evaluate(() => window.moves)).filter(m => m > 0.02), [], 'nothing jumps'); await v.close();
  }
});
await step('no opening, or less movement: a plain panel, and only when it takes a moment', async () => {
  for (const [name, options] of [['off', { opening: 'off' }], ['still', { reducedMotion: 'reduce' }]]) {
    const v = await visitor(options), go = hold(main), page = await v.open();
    await page.locator('#early').waitFor({ state: 'attached' }); assert.equal(await page.locator('#early.entrance').count(), 0);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#early')).opacity === '1'); await page.getByRole('progressbar', { name: 'Loading' }).waitFor(); await picture(page, `panel-${name}`);
    go(); await ready(page); await page.locator('#early').waitFor({ state: 'detached' }); await v.close();
  }
  const v = await visitor({ opening: 'off' }), page = await v.context.newPage(); await page.addInitScript(() => { window.most = 0; const look = () => { const e = document.querySelector('#early'); if (e) window.most = Math.max(window.most, Number(getComputedStyle(e).opacity)); requestAnimationFrame(look); }; look(); });
  await page.goto(base); await ready(page); await settled(page); await page.reload(); await ready(page); assert.equal(await page.evaluate(() => window.most), 0, 'a quick opening shows no panel'); await v.close();
});
await step('a tap on the panel goes straight in', async () => { const v = await visitor(), go = hold(main), page = await v.open(); await page.locator('#early.entrance').waitFor(); await page.locator('#early').click({ position: { x: 20, y: 20 } }); go(); await ready(page); await gone(page); assert.equal(await page.locator('.entrance').count(), 0); await v.close(); });
await step('slow: it says so, offers to try again, and still opens when the app arrives', async () => {
  const v = await visitor(), go = hold(main), page = await v.open(); await page.getByText('This is taking longer than usual.').waitFor({ timeout: 12000 }); await page.getByRole('link', { name: 'Try again' }).waitFor(); assert.deepEqual(await layoutFaults(page), []); await picture(page, 'panel-slow');
  go(); await ready(page); await gone(page); await v.close();
});
await step('a file that does not come: plain words, and trying again works', async () => {
  for (const [name, matches] of [['main', main], ['exam', p => /^\/assets\/gese-7-/.test(p)]]) {
    const v = await visitor(); site.answer = (p, _, res) => (matches(p) ? (res.writeHead(503).end(), true) : false);
    const page = await v.open(); if (name === 'main') { await page.getByText('Speakeasy could not be loaded. Check your connection, then try again.').waitFor(); assert.deepEqual(await layoutFaults(page), []); await picture(page, 'panel-lost'); }
    else { await gone(page); await page.getByRole('heading', { name: 'The exercises are not here' }).waitFor(); } // the rest of the app works without them
    site.answer = undefined; await page.getByRole(name === 'main' ? 'link' : 'button', { name: 'Try again', exact: true }).click(); await page.getByRole('link', { name: 'Choose my topic' }).waitFor(); await v.close();
  }
});

await step('coming back: the stored version at once, with a hanging network and with none', async () => {
  const v = await visitor({ opening: 'off' }); let page = await v.open(); await ready(page); await settled(page); await page.close();
  site.answer = () => true; page = await v.open(); await ready(page); assert.ok(await page.evaluate(() => performance.now()) < 3000, 'it does not wait for the network'); await page.goto(`${base}#/practise`); await ready(page); await page.close(); site.answer = undefined;
  await v.context.setOffline(true); page = await v.open(); await ready(page); for (const r of ['practise', 'progress', 'settings', 'credits', 'privacy']) { await page.goto(`${base}#/${r}`); await ready(page); assert.equal(await page.getByText('did not load').count(), 0, r); } await page.close();
  await v.close();
});
await step('a tap on the cat without a connection: one more entrance if it is stored, and otherwise nothing', async () => {
  const meow = page => page.evaluate(() => { const c = document.querySelector('.scene .a-cat'), r = c.getBoundingClientRect(); at = { bubbles: true, isPrimary: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }; for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, at)); });
  const v = await visitor({ opening: 'off' }); let page = await v.open(); await ready(page); await settled(page); await page.close(); await v.context.setOffline(true); page = await v.open(); await ready(page); await page.waitForTimeout(500); await meow(page); await page.locator('.encore.go').waitFor(); await gone(page); await v.close();
  const w = await visitor({ opening: 'off', serviceWorkers: 'block' }), errors = []; page = await w.open(); page.on('pageerror', e => errors.push(String(e))); await ready(page); await page.waitForTimeout(1000); await w.context.setOffline(true); await meow(page); await page.waitForTimeout(600); assert.equal(await page.locator('.entrance').count(), 0); assert.deepEqual(errors, []); await w.close();
});
await step('an exam with reading and writing: its pages load when they are opened, and without a connection too', async () => {
  const v = await visitor({ opening: 'off', exam: 'ise-2' }); let page = await v.open(); await ready(page); await page.waitForTimeout(1500); // what the page itself has fetched, and not the worker
  const got = await page.evaluate(() => performance.getEntriesByType('resource').map(r => new URL(r.name).pathname.split('/').pop())), has = p => got.some(f => f.startsWith(p)); assert.ok(has('ise-2-') && has('rest-')); assert.ok(!has('gese-7-') && !has('Paper-'), 'only the chosen exam, and not yet the pages on paper'); await settled(page); await page.close(); asked.length = 0;
  await v.context.setOffline(true); page = await v.open(); await ready(page); for (const [r, name] of [['reading', 'Long reading'], ['texts', 'Fake name for texts'], ['sources', 'Writing from texts'], ['writing', 'Writing'], ['report', 'Listening report'], ['paper', 'Full mock exam: reading and writing'], ['mock', 'Full mock exam: speaking and listening']]) { await page.goto(`${base}#/practise/${r}`); await page.getByRole('heading', { name, exact: true }).first().waitFor(); }
  await page.close(); page = await v.open('#/practise/paper'); await page.getByRole('heading', { name: 'Full mock exam: reading and writing', exact: true }).waitFor(); assert.deepEqual(asked.filter(p => p !== '/sw.js'), [], 'the browser looks for a new worker by a way of its own, and nothing else goes out'); await v.close();
});
await step('a release: this opening shows the stored version, the next one the new one, and only what has changed is fetched', async () => {
  const v = await visitor(); let page = await v.open(); await ready(page); await settled(page); await page.close(); site.edition = 2; asked.length = 0;
  page = await v.open(); await ready(page); await gone(page); await until(page, async () => (await caches.keys()).some(k => k.endsWith('e2'))); await settled(page); await page.waitForTimeout(3500);
  assert.equal(await edition(page), 1); assert.equal(v.loads.length, 2, 'the page that has just opened stays as it is');
  const files = asked.filter(p => p.startsWith('/assets/')); assert.ok(files.some(main)); assert.deepEqual(files.filter(p => !/\.e2\.js$/.test(p)), [], 'unchanged files are not fetched again'); assert.equal(asked.filter(p => /woff2|icon/.test(p)).length, 0);
  await page.close(); page = await v.open(); await ready(page); assert.equal(await edition(page), 2); assert.equal((await stored(page)).length, 2);
  await until(page, async () => (await caches.keys()).filter(k => k.startsWith('speakeasy:app-')).length === 1, null, 25000); assert.match((await stored(page))[0], /e2$/); await v.context.setOffline(true); await page.reload(); await ready(page); assert.equal(await edition(page), 2); await v.close();
});
await step('a release while the app is in the background: it is there on coming back, and not while somebody types', async () => {
  const v = await visitor({ opening: 'off' }), page = await v.open(); await ready(page); await settled(page);
  const see = on => page.evaluate(x => { Object.defineProperty(document, 'visibilityState', { value: x ? 'visible' : 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  await see(false); site.edition = 2; await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await until(page, async () => (await caches.keys()).some(k => k.endsWith('e2'))); await settled(page); await page.waitForTimeout(1500); assert.equal(await edition(page), 1);
  await Promise.all([page.waitForEvent('load'), see(true)]); await ready(page); assert.equal(await edition(page), 2);
  await page.goto(`${base}#/my-topic`); await ready(page); await page.locator('main input[type=text], main input:not([type]), main textarea').first().fill('My garden'); await see(false); site.edition = 3; await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await until(page, async () => (await caches.keys()).some(k => k.endsWith('e3'))); await settled(page);
  await see(true); await page.waitForTimeout(3000); assert.equal(await edition(page), 2, 'no reload over a text that is being written'); await v.close();
});
await step('a release while a practice is open: it goes on, and its own files still answer', async () => {
  const v = await visitor({ opening: 'off' }), page = await v.open('#/practise/topic'), tap = name => page.getByRole('button', { name, exact: true }).click(); await page.locator('h1').first().waitFor(); await settled(page); await tap('Start without recording'); await tap('Start speaking');
  site.edition = 2; site.answer = (p, _, res) => (/^\/assets\/.*\.js$/.test(p) && !/\.e2\.js$/.test(p) && main(p) ? (res.writeHead(404).end(), true) : false); // the site has the old files no more
  const n = v.loads.length; await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await until(page, async () => (await caches.keys()).some(k => k.endsWith('e2'))); await settled(page); await page.waitForTimeout(3000); assert.equal(v.loads.length, n);
  await page.getByRole('heading', { name: 'Speak aloud now' }).waitFor(); const other = await v.open(); await ready(other); assert.equal(await edition(other), 2); await other.waitForTimeout(16500); assert.equal((await stored(other)).length, 2, 'the old version stays for the page that still needs it');
  const [src, first] = await page.evaluate(async () => { const s = document.querySelector('script[type=module]').src, r = await fetch(s); return [s, r.status]; }); assert.equal(first, 200, src);
  await v.context.setOffline(true); await tap('Finish'); await tap('Back to Practise'); await page.goto(`${base}#/credits`); await ready(page); await page.getByRole('tab').first().waitFor(); assert.equal(await edition(page), 1); await v.close();
});
await step('a new version that cannot be stored: the next opening gets it from the site, and a hanging site holds nobody up', async () => {
  const v = await visitor({ opening: 'off' }); let page = await v.open(); await ready(page); await settled(page); await page.close(); site.edition = 2; site.edit = (f, body) => (f === '/sw.js' ? String(body).replace(/("icon\.svg":")\w+/, '$10000') : body);
  page = await v.open(); await ready(page); assert.equal(await edition(page), 1); await until(page, async () => (await caches.match(new URL('newest', location.href).href)) === undefined); await page.waitForTimeout(1500); await page.close();
  page = await v.open(); await ready(page); assert.equal(await edition(page), 2, 'never two openings on the old version'); await page.close();
  site.answer = () => true; page = await v.open(); await ready(page); assert.equal(await edition(page), 1); assert.ok(await page.evaluate(() => performance.now()) < 6000); site.answer = undefined; await v.close();
});
await step('a stored version that does not work any more: trying again brings the app back, and the progress stays', async () => {
  const v = await visitor({ opening: 'off' }); let page = await v.open(); await ready(page); await settled(page); const before = await page.evaluate(() => localStorage.getItem('speakeasy:state'));
  await page.evaluate(async () => { const c = await caches.open((await caches.keys()).find(k => k.startsWith('speakeasy:app-'))), s = document.querySelector('script[type=module]').src; await c.put(s, new Response('throw new Error("broken")', { headers: { 'content-type': 'text/javascript' } })); await (await caches.open('speakeasy:sounds')).put('/kept', new Response('x')); });
  await page.close(); page = await v.open(); await page.getByText('Speakeasy could not be loaded.').waitFor();
  // Without a connection the stored version is all there is, so it stays.
  await v.context.setOffline(true); await page.getByRole('link', { name: 'Try again' }).click(); await page.waitForEvent('load'); await page.getByText('Speakeasy could not be loaded.').waitFor(); assert.equal((await stored(page)).length, 1);
  await v.context.setOffline(false); await page.getByRole('link', { name: 'Try again' }).click(); await ready(page); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:state')), before); assert.ok(await page.evaluate(() => caches.match('/kept').then(r => !!r))); await settled(page); await v.close();
});
// The browser's storage is broken for the worker, but the site answers: everything opens as if there were no worker.
await step('storage that fails: the app still opens from the site, and once it works again, without a connection too', async () => {
  const v = await visitor({ opening: 'off' }), FAULT = "{ const no = async () => { throw new DOMException('broken', 'UnknownError'); }; for (const k of ['match', 'open', 'keys', 'has', 'delete']) { const was = caches[k].bind(caches); caches[k] = (...a) => (self.faulty ? no() : was(...a)); } self.addEventListener('message', e => { if ('faulty' in (e.data ?? {})) { self.faulty = e.data.faulty; e.ports[0]?.postMessage(1); } }); }\n";
  site.edit = (f, body) => (f === '/sw.js' ? FAULT + body : body); const faulty = (page, on) => page.evaluate(on => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = done; navigator.serviceWorker.controller.postMessage({ faulty: on }, [c.port2]); }), on);
  let page = await v.open(); await ready(page); await settled(page); await faulty(page, true); asked.length = 0;
  for (const to of ['', '#/practise/topic', '#/settings']) { await page.goto('about:blank'); await page.goto(`${base}${to}`); await ready(page); } assert.ok(asked.some(main), 'it came from the site'); assert.equal((await page.evaluate(() => navigator.serviceWorker.controller !== null)), true);
  // Storage works again, but this version's page is lost from it. It is stored again meanwhile.
  await faulty(page, false); await page.evaluate(async () => { for (const k of (await caches.keys()).filter(k => k.startsWith('speakeasy:app-'))) await (await caches.open(k)).delete(new URL('./', location.href).href); });
  await page.close(); page = await v.open(); await ready(page); await until(page, async () => !!(await caches.match(new URL('./', location.href).href))); await v.context.setOffline(true); await page.close(); page = await v.open(); await ready(page); await v.close();
});
for (const dir of option('--before')?.split(',') ?? []) await step(`from an earlier version and back again: ${dir.split('/').at(-1)}`, async () => {
  const v = await visitor({ opening: 'off' }), entry = d => /type="module"[^>]* src="\.\/([^"]+)"/.exec(readFileSync(`${d}/index.html`, 'utf8'))[1], /* this version, or the earlier one: nothing else */ here = async page => { const src = await page.evaluate(() => document.querySelector('script[type=module]').getAttribute('src').slice(2)); assert.ok([entry(dir), entry(out)].includes(src), src); return src === entry(out); }; assert.notEqual(entry(dir), entry(out)); site.dir = dir; let page = await v.open('#/practise/topic'); await page.locator('h1').first().waitFor(); await settled(page); assert.equal(await here(page), false);
  await page.getByRole('button', { name: 'Start without recording', exact: true }).click(); await page.getByRole('button', { name: 'Start speaking', exact: true }).click(); const old = await stored(page), n = v.loads.length; site.dir = out;
  // A practice is open in the old version while this one takes charge.
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await until(page, async ([k]) => (await caches.keys()).filter(x => x.startsWith('speakeasy:app-')).some(x => x !== k), old); await settled(page); await page.waitForTimeout(3000); assert.equal(v.loads.length, n); await page.getByRole('heading', { name: 'Speak aloud now' }).waitFor();
  await page.close(); page = await v.open(); await ready(page); assert.equal(await here(page), true); await v.context.setOffline(true); await page.reload(); await ready(page); assert.equal(await here(page), true); await v.context.setOffline(false); await page.close();
  // The other way: whoever comes with only the earlier worker gets this version at the first opening. And should this version be taken back, that works too.
  site.dir = dir; page = await v.open(); await ready(page); await until(page, async () => (await caches.match(new URL('newest', location.href).href)) === undefined || !(await navigator.serviceWorker.getRegistration()).installing); await page.waitForTimeout(4000); await page.close(); page = await v.open(); await ready(page); assert.equal(await here(page), false); await v.close();
});
await browser.close(); server.close(); console.log(`${done.length} steps passed.`);
