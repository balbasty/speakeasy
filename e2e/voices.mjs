// Tries the voices of other people as the examiner: choosing one, somebody new each time, without a connection, and after an update. Usage: npm run test:voices [-- --shots <folder>] [--dist <build made with --mode fixture>] [--only <part of a name>]
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { joined } from '../scripts/bundles.ts';
import { cutter } from '../src/app/lib/bundle.js';
import { blank, launch, layoutFaults, option, prepare, root, serve, until } from './serve.mjs';

const { server, site, asked, out, ukvi, base } = serve(), browser = await launch(), shots = option('--shots'), only = option('--only'), small = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true };
const VOICE = 'speakeasy:voice', EXAM = 'gese-5', OF = /\/audio\/people\/(\w+)\/([\w-]+)\/([\w-]+)\.mp3/, USUAL = /\/audio\/(gese-5|ielts-ukvi)\/([\w-]+)\.mp3/, SECOND = 'audio/people/callum/gese-5/';
const OFFLINE = /ERR_INTERNET_DISCONNECTED|ERR_FAILED .*\.bin$/; // the second: the worker says so of a bundle
const done = [], problems = [];
async function open(exam = EXAM, quiet = /(?!)/, options = {}) {
  const context = await browser.newContext({ ...small, ...options }); await prepare(context, exam);
  await context.addInitScript(() => { window.draw = 0; Math.random = () => Number(sessionStorage.getItem('draw') ?? 0); });
  const page = await context.newPage(), heard = [];
  page.on('pageerror', e => problems.push(String(e))); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !quiet.test(`${m.text()} ${m.location().url}`)) problems.push(`${m.text()} ${m.location().url}`); });
  page.on('request', r => { const p = OF.exec(r.url()), u = USUAL.exec(r.url()); if (p || u) heard.push(p ? { who: p[1], id: p[3] } : { who: u[1] === 'ielts-ukvi' ? 'george' : 'emma', id: u[2] }); });
  const at = async route => { await page.goto(`${base}#/${route}`); await page.locator('h1').first().waitFor(); }, tap = name => page.getByRole('button', { name, exact: true }).click();
  const stored = () => page.evaluate(async () => (await (await caches.open('speakeasy:sounds')).keys()).map(r => new URL(r.url).pathname + new URL(r.url).search));
  const usual = async () => { await at('settings'); await page.getByText('Everything for the exam exercises is stored on this device').waitFor({ timeout: 30000 }); }, draw = x => page.evaluate(y => sessionStorage.setItem('draw', y), x);
  const pick = name => page.getByRole('radio', { name: new RegExp(`^${name}`) }).check(), drawn = () => heard.find(h => h.who !== 'emma')?.who ?? 'emma' /* her sounds are ready before the tap */;
  const start = async (route = 'practise/conversation') => { await at(route); await tap('Start without recording'); await page.getByRole('button', { name: 'Start speaking' }).waitFor({ timeout: 20000 }); };
  const quit = async () => { await page.getByRole('button', { name: 'Leave' }).first().click(); const sure = page.getByRole('dialog').getByRole('button', { name: 'Leave' }); await page.waitForTimeout(150); if (await sure.count()) await sure.click(); await page.getByRole('heading', { name: 'Practise', level: 1 }).waitFor(); };
  return { context, page, heard, at, tap, stored, usual, draw, pick, drawn, start, quit };
}
const step = async (name, run) => { if (only && !name.includes(only)) return; const t = Date.now(); site.answer = site.edit = site.swap = undefined; site.edition = 1; site.dir = out; try { await run(); } catch (e) { console.error(`FAILED ${name}`, problems); throw e; } assert.deepEqual(problems, [], name); done.push(name); console.log(`ok ${name} (${Date.now() - t} ms)`); };
const whose = heard => [...new Set(heard.map(h => h.who))].sort(), people = () => asked.filter(a => a.startsWith('/audio/people/'));
const shot = async (page, name) => { assert.deepEqual(await layoutFaults(page), [], name); if (!shots) return; mkdirSync(shots, { recursive: true }); await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/${name}.png` }); };

await step('an exam with one voice has no choice', async () => {
  const p = await open('gese-7'); await p.at('settings'); await p.page.getByRole('heading', { name: 'The examiner', exact: true }).waitFor(); assert.equal(await p.page.getByRole('heading', { name: 'The examiner’s voice' }).count(), 0);
  await p.page.evaluate(k => localStorage.setItem(k, 'callum'), VOICE); await p.page.reload(); await p.at('practise/conversation'); assert.equal(await p.page.getByRole('heading', { name: 'The examiner’s voice' }).count(), 0); await p.page.waitForTimeout(300); assert.deepEqual(people(), []); await p.context.close();
});
await step('nobody who has chosen nothing downloads more', async () => {
  const p = await open(); await p.usual(); await p.start(); await p.page.waitForTimeout(500); assert.deepEqual(whose(p.heard), ['emma']); assert.deepEqual(people(), []); assert.ok(!(await p.stored()).some(s => s.includes('people') || s.includes('wanted'))); await p.context.close();
});
await step('listening to a person, and choosing one', async () => {
  const p = await open(), { page } = p; await p.usual(); const card = page.locator('.voices'); await card.scrollIntoViewIfNeeded(); await shot(page, 'voices-settings');
  p.heard.length = 0; await p.tap('Listen to George'); await page.waitForTimeout(600); assert.deepEqual(p.heard, [{ who: 'george', id: p.heard[0].id }]); assert.equal(people().length, 1, 'one bundle, and not all of them');
  await p.pick('Callum'); await card.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); assert.equal(await page.evaluate(k => localStorage.getItem(k), VOICE), 'callum'); const kept = await p.stored(); assert.ok(kept.some(s => s.endsWith('/wanted/gese-5/callum'))); assert.equal(kept.filter(s => s.includes(SECOND)).length, kept.filter(s => s.includes('/audio/gese-5/')).length); assert.ok(!people().some(a => a.includes('megan')));
  await shot(page, 'voices-chosen');
  // It is no part of the progress, so nothing syncs it, and an older version reads what is saved.
  assert.ok(!JSON.stringify(await page.evaluate(() => JSON.parse(localStorage.getItem('speakeasy:state')))).includes('callum'));
  await p.context.setOffline(true); await page.reload(); await p.at('home'); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['callum']); await p.context.setOffline(false); await p.quit(); await p.context.close();
});
await step('a sound that is missing is heard in the usual voice', async () => {
  const p = await open(), { page } = p; site.swap = (file, body) => { if (!file.startsWith('/audio/people/callum/')) return body; const all = {}; cutter((id, sound) => { all[id] = sound; })(body); return joined(Object.keys(all).filter(id => !id.endsWith('-intro')), id => all[id]); };
  await p.usual(); await p.pick('Callum'); await page.getByText('Callum’s voice is not all on this device yet').waitFor({ timeout: 30000 }); await page.getByText(/The app was being updated/).waitFor(); p.heard.length = 0; await p.start(); const intro = p.heard.filter(h => h.id.endsWith('-intro'));
  assert.deepEqual(whose(intro), ['callum', 'emma']); assert.deepEqual(whose(p.heard.filter(h => !h.id.endsWith('-intro'))), ['callum']); assert.equal(await page.getByText('The sound is missing').count(), 0); await p.context.close();
});
await step('a bundle that is broken, cut short or gone is no silence: the usual voice speaks', async () => {
  const p = await open(EXAM, /404/), { page } = p; await p.usual(); await p.pick('Callum'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); await p.pick('George'); await page.getByText('George’s voice is on this device').waitFor({ timeout: 30000 });
  const kinds = [b => b.subarray(0, 12), b => Buffer.concat([Buffer.from('<'), b]), null];
  for (const change of kinds) {
    site.answer = (path, _, res, headers) => { if (!path.startsWith('/audio/people/megan/')) return false; if (!change) res.writeHead(404, headers).end(); else res.writeHead(200, { ...headers, 'content-type': 'application/octet-stream' }).end(change(readFileSync(join(out, path)))); return true; };
    await p.at('settings'); await p.pick('George'); await p.pick('Megan'); await page.getByText('Megan’s voice is not all on this device yet').waitFor({ timeout: 30000 }); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['emma', 'megan']); assert.equal(await page.getByText('The sound is missing').count(), 0); await p.quit(); assert.ok(!(await p.stored()).some(s => s.includes('/people/megan/')));
  }
  site.answer = undefined; await page.reload(); await p.at('settings'); await page.getByText('Megan’s voice is on this device').waitFor({ timeout: 30000 }); await p.context.close();
});
await step('without a service worker, somebody else is heard all the same, and each bundle comes once', async () => {
  const p = await open(EXAM, /blocked by Playwright/, { serviceWorkers: 'block' }), { page } = p; await p.at('settings'); await p.pick('Callum'); const mark = asked.length; p.heard.length = 0; await p.start(); await page.waitForTimeout(500); const got = asked.slice(mark).filter(a => a.startsWith('/audio/')); assert.deepEqual(p.heard, [], 'no single sound of anybody'); assert.ok(got.length >= 2 && got.every(a => a.startsWith('/audio/people/callum/gese-5/') && a.endsWith('.bin')), got.join()); assert.equal(new Set(got).size, got.length);
  assert.equal(await page.getByText('The sound is missing').count(), 0); await p.quit(); await p.at('practise/mock'); await p.tap('Check sound and microphone'); await page.getByText('The examiner’s voice is ready').waitFor({ timeout: 20000 }); const all = asked.slice(mark + got.length).filter(a => a.startsWith('/audio/')); assert.ok(all.every(a => a.includes('/callum/'))); assert.equal(new Set(all.slice(-3)).size, 3); await p.context.close();
});
await step('somebody new each time, also after a reload', async () => {
  const p = await open(), { page } = p, again = async (x, run) => { await p.draw(x); p.heard.length = 0; await run(); return p.drawn(); }; await p.usual(); await p.pick('Surprise me'); await page.getByText('only Emma can come').waitFor();
  assert.equal(await again(.99, p.start), 'megan'); await page.reload(); assert.equal(await again(.3, p.start), 'george', 'the practice before is gone, and so is its person'); assert.ok(!whose(p.heard).includes('megan')); await p.quit();
  assert.equal(await again(.99, p.start), 'megan', 'somebody else'); await p.quit();
  // The mock exam: one person from the check of the sound on, whatever chance says then.
  const check = async () => { await p.at('practise/mock'); await p.tap('Check sound and microphone'); await page.getByText('The examiner’s voice is ready').waitFor({ timeout: 20000 }); };
  assert.equal(await again(.3, check), 'george'); await p.draw(.99); await page.getByRole('button', { name: /^Start/ }).first().click(); await page.waitForTimeout(800); assert.ok(!whose(p.heard).includes('megan')); await page.reload(); assert.equal(await again(.99, check), 'megan'); assert.ok(!whose(p.heard).includes('george'));
  // A practice with somebody whose sounds are not here, then no connection: only somebody who is here can come.
  await p.context.close(); const q = await open(EXAM, OFFLINE); await q.usual(); await q.pick('Surprise me'); await q.draw(.99); await q.start(); assert.equal(q.drawn(), 'megan'); await q.context.setOffline(true); await q.page.reload(); q.heard.length = 0; await q.start(); assert.deepEqual(whose(q.heard), ['emma']); await q.context.close();
});
await step('without a connection, only somebody who is here', async () => {
  const p = await open(EXAM, OFFLINE), { page } = p; await p.usual(); await p.pick('Megan'); await page.getByText('Megan’s voice is on this device').waitFor({ timeout: 30000 }); await p.pick('Surprise me'); await page.getByText('only Emma and Megan can come').waitFor();
  await p.context.setOffline(true); await page.reload(); await p.at('home'); const drew = [];
  for (const x of [0, .4, .6, .99]) { await p.draw(x); await p.at('practise/conversation'); await page.waitForTimeout(300); p.heard.length = 0; await p.tap('Start without recording'); await page.getByRole('button', { name: 'Start speaking' }).waitFor(); drew.push(p.drawn()); assert.ok(whose(p.heard).every(w => ['emma', 'megan'].includes(w))); await p.quit(); }
  assert.deepEqual(drew, ['emma', 'emma', 'megan', 'megan']); await p.context.close();
});
await step('an update keeps the voices, and brings what has changed', async () => {
  const p = await open(), { page } = p; await p.usual(); await p.pick('Callum'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); const before = (await p.stored()).filter(s => s.includes(SECOND)).length, mark = people().length;
  // One sound is not what the new version expects. Only that one comes again.
  const other = '00000000'; site.edition = 2; site.edit = (file, body) => (file === '/sw.js' ? String(body).replace(/("gese-5\/callum":\{"size":\d+,"prints":")\w{8}/, `$1${other}`) : body);
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await until(page, async () => (await caches.keys()).some(k => k.endsWith('e2'))); await page.waitForTimeout(500); await page.reload(); await p.at('settings');
  await page.getByText('Callum’s voice is not all on this device yet').waitFor({ timeout: 30000 }); const again = people().slice(mark); assert.equal(new Set(again).size, 1, 'only the bundle of the sound that has changed'); await until(page, async n => (await (await caches.open('speakeasy:sounds')).keys()).filter(r => r.url.includes('/people/callum/')).length >= n, before - 1); await p.context.close();
});
if (ukvi) await step('IELTS for UKVI has George as its usual voice, and Emma as another', async () => {
  const p = await open('ielts-ukvi'), { page } = p, key = () => page.evaluate(k => localStorage.getItem(k), VOICE); await p.usual(); await page.locator('.voices label').filter({ hasText: 'George' }).getByText('The usual voice').waitFor(); assert.ok(await page.getByRole('radio', { name: /^George/ }).isChecked()); assert.equal(await page.locator('.voices label').filter({ hasText: 'The usual voice' }).count(), 1); assert.deepEqual(people(), people().filter(a => !a.includes('/ielts-ukvi/')));
  await p.start(); assert.deepEqual(whose(p.heard), ['george']); await p.quit(); await p.at('settings'); p.heard.length = 0; await p.tap('Listen to Emma'); await page.waitForTimeout(600); assert.deepEqual(whose(p.heard), ['emma']); assert.ok(people().some(a => a.startsWith('/audio/people/emma/ielts-ukvi/')));
  await p.pick('Emma'); await page.getByText('Emma’s voice is on this device').waitFor({ timeout: 30000 }); assert.equal(await key(), 'emma'); await shot(page, 'voices-ukvi'); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['emma']); await p.quit();
  // The same choice in another exam, where Emma is the usual one, and back.
  const change = async exam => { await page.evaluate(s => localStorage.setItem('speakeasy:state', JSON.stringify(s)), blank(exam)); await page.reload(); await p.at('settings'); }, checked = name => page.getByRole('radio', { name: new RegExp(`^${name}`) }).isChecked();
  await change(EXAM); await page.locator('.voices').waitFor(); assert.ok(await checked('Emma')); await change('ielts-ukvi'); await page.locator('.voices').waitFor(); assert.ok(await checked('Emma')); await p.pick('George'); assert.equal(await key(), null); assert.ok(await checked('George')); await change(EXAM); await page.locator('.voices').waitFor(); assert.ok(await checked('Emma'));
  await p.pick('Callum'); await change('ielts-ukvi'); await page.locator('.voices').waitFor(); assert.ok(await checked('Callum')); await p.context.close();
});
await step('a version without somebody’s sounds loses neither what is stored nor the choice', async () => {
  const without = join(root, `dist-e2e/${process.pid}-away`); execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'fixture', '--outDir', without, '--emptyOutDir'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production', PACKS_AWAY: 'gese-5/callum' } });
  try {
    const p = await open(), { page } = p, mine = async () => (await p.stored()).filter(s => s.includes(SECOND)).length, turn = async dir => { // until the worker of this build is the one in charge: the files of the other one can still be there
      const version = readFileSync(join(dir, 'index.html'), 'utf8').match(/<meta name="version" content="(\w+)"/)[1]; site.dir = dir; await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
      await until(page, version => new Promise(done => { const hear = e => { if (!e.data?.app) return; navigator.serviceWorker.removeEventListener('message', hear); done(e.data.app.version === version); }; navigator.serviceWorker.addEventListener('message', hear); navigator.serviceWorker.controller.postMessage({ app: 'which' }); setTimeout(done, 1000, false); }), version);
    };
    await p.usual(); await p.pick('Callum'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); const all = await mine(); assert.ok(all > 5);
    // The page of before goes on with what is stored. The next one does not offer him, so the usual voice speaks, and nothing is fetched or deleted.
    const mark = people().length; await turn(without); await page.waitForTimeout(3000); assert.equal(await mine(), all); await page.reload(); await p.at('settings'); await page.locator('.voices').waitFor(); assert.equal(await page.getByRole('radio', { name: /^Callum/ }).count(), 0); assert.ok(await page.getByRole('radio', { name: /^Emma/ }).isChecked()); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['emma']); await p.quit();
    await page.reload(); await p.at('home'); await page.waitForTimeout(3000); assert.equal(await mine(), all, 'also after the tidying up'); assert.equal(await page.evaluate(k => localStorage.getItem(k), VOICE), 'callum'); assert.equal(people().length, mark);
    // And with his sounds again he is the examiner as before, without a download.
    await turn(out); await page.reload(); await p.at('settings'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); assert.ok(await page.getByRole('radio', { name: /^Callum/ }).isChecked()); assert.equal(people().length, mark); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['callum']); await p.context.close();
  } finally { rmSync(without, { recursive: true, force: true }); }
});
await step('“Delete everything” takes the voices of other people, and keeps what the app needs without a connection', async () => {
  const p = await open(EXAM, OFFLINE), { page } = p, others = async () => (await p.stored()).filter(s => /people|wanted/.test(s)), own = async () => (await p.stored()).filter(s => s.includes('/audio/gese-5/')).length;
  await p.usual(); await p.pick('Callum'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); const usual = await own(); assert.ok((await others()).length > 5);
  const wipe = async () => { await p.at('settings'); await p.tap('Delete everything'); await page.getByRole('dialog').getByText('the voice of somebody else').waitFor(); await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click(); await page.getByText('Everything has been deleted').waitFor(); };
  await wipe(); await page.waitForTimeout(500); assert.deepEqual(await others(), []); assert.equal(await own(), usual); assert.equal(await page.evaluate(k => localStorage.getItem(k), VOICE), null);
  // Also while they are being stored: they do not come back.
  await page.evaluate(s => localStorage.setItem('speakeasy:state', JSON.stringify(s)), blank(EXAM)); await page.reload(); await p.at('settings'); await page.locator('.voices').waitFor(); site.answer = (path, _, res) => { if (!path.startsWith('/audio/people/')) return false; setTimeout(() => { res.writeHead(200, { 'content-type': 'application/octet-stream' }); res.end(readFileSync(join(out, path))); }, 300); return true; };
  await p.pick('Megan'); await page.waitForTimeout(600); assert.ok((await others()).length > 0, 'it has begun'); await wipe(); site.answer = undefined; await page.waitForTimeout(4000); assert.deepEqual(await others(), []);
  await page.reload(); await page.waitForTimeout(3000); assert.deepEqual(await others(), []); await page.context().setOffline(true); await page.evaluate(s => localStorage.setItem('speakeasy:state', JSON.stringify(s)), blank(EXAM)); await page.reload(); await p.start(); await p.context.close();
});
// To be removed after one release. 2122348 is the last version with a file for each sound of other people.
await step('the version before, which had a file for each sound, goes over to this one', async () => {
  const before = join(root, `dist-e2e/${process.pid}-before`), code = `${before}-code`, old = join(before, 'site'); mkdirSync(code, { recursive: true });
  try {
    execFileSync('sh', ['-c', `git archive 2122348b2b79cf3be48c6d9ed262c3aec1a244d5 . ':!public/audio' | tar -x -C '${code}'`], { cwd: root }); symlinkSync(join(root, 'node_modules'), join(code, 'node_modules')); symlinkSync(join(root, 'public/audio'), join(code, 'public/audio'));
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'fixture', '--outDir', old, '--emptyOutDir'], { cwd: code, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } });
    site.dir = old; const p = await open(EXAM, /404/), { page } = p, one = /^\/audio\/people\/\w+\/[\w-]+\/[\w-]+\.mp3$/, script = () => page.evaluate(() => document.querySelector('script[type=module]').src), came = mark => asked.slice(mark).filter(a => a.startsWith('/audio/people/'));
    await p.usual(); await p.pick('Callum'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); assert.ok(people().some(a => one.test(a)), 'that version has single sounds'); const was = await script(), kept = (await p.stored()).filter(s => s.includes(SECOND)).sort(); assert.ok(kept.length > 5);
    // The page and the worker of before, and only bundles on the site. Who is stored speaks. Of the others nothing comes, so the usual voice speaks.
    site.dir = out; site.edit = (file, body) => (file === '/sw.js' ? readFileSync(join(old, 'sw.js')) : body); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['callum']); await p.quit();
    await p.at('settings'); await p.pick('George'); await page.getByText(/The app was being updated/).waitFor({ timeout: 30000 }); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['emma', 'george']); assert.equal(await page.getByText('The sound is missing').count(), 0); await p.quit(); assert.equal(await script(), was);
    // The new page with the worker of before: who is stored comes from there, and the others out of bundles, straight from the site.
    await page.reload(); await p.at('home'); await page.waitForTimeout(500); await page.reload(); await p.at('settings'); assert.notEqual(await script(), was); let mark = asked.length; await p.pick('Megan'); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['megan']); assert.ok(came(mark).some(a => a.endsWith('.bin'))); await p.quit();
    mark = asked.length; await p.at('settings'); await p.pick('Callum'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); p.heard.length = 0; await p.start(); assert.deepEqual(whose(p.heard), ['callum']); await p.quit(); assert.deepEqual(came(mark).filter(a => a.includes('callum')), []);
    await p.context.close();
    // The page of before, still open, with the new worker. Then the new page. What was stored stays, under the same names, and nothing of it comes again.
    site.dir = old; site.edit = undefined; const q = await open(EXAM, /404/); await q.usual(); await q.pick('Callum'); await q.page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); site.dir = out; mark = asked.length;
    await q.page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); const version = readFileSync(join(out, 'index.html'), 'utf8').match(/<meta name="version" content="(\w+)"/)[1]; await until(q.page, v => caches.keys().then(all => all.includes(`speakeasy:app-${v}`)), version); await q.page.waitForTimeout(1500); q.heard.length = 0; await q.start(); assert.deepEqual(whose(q.heard), ['callum']); await q.quit(); assert.deepEqual(came(mark), []);
    site.answer = (path, _, res) => { if (!path.endsWith('.bin')) return false; setTimeout(() => { res.writeHead(200, { 'content-type': 'application/octet-stream' }); res.end(readFileSync(join(out, path))); }, 1500); return true; }; await q.at('settings'); await q.pick('Megan'); q.heard.length = 0; await q.start(); assert.ok(whose(q.heard).includes('emma'), 'the usual voice, while hers is on its way'); await q.quit(); await q.at('settings'); await q.page.getByText('Megan’s voice is on this device').waitFor({ timeout: 30000 }); site.answer = undefined;
    mark = asked.length; await q.page.reload(); await q.at('settings'); await q.pick('Callum'); await q.page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); assert.deepEqual((await q.stored()).filter(s => s.includes(SECOND)).sort(), kept); await q.context.setOffline(true); q.heard.length = 0; await q.start(); assert.deepEqual(whose(q.heard), ['callum']); assert.deepEqual(came(mark), []); await q.context.close();
  } finally { rmSync(before, { recursive: true, force: true }); rmSync(code, { recursive: true, force: true }); }
});
await step('letting the voices go again', async () => {
  const p = await open(), { page } = p; await p.usual(); await p.pick('Callum'); await page.getByText('Callum’s voice is on this device').waitFor({ timeout: 30000 }); await page.getByRole('button', { name: /^Remove the extra voice / }).click(); await page.getByText('Remove Callum from this device? Then Emma is the examiner again.').waitFor(); await p.tap('Remove');
  await until(page, async () => !(await (await caches.open('speakeasy:sounds')).keys()).some(r => /people|wanted/.test(r.url))); assert.ok(await page.getByRole('radio', { name: /^Emma/ }).isChecked()); assert.equal(await page.evaluate(k => localStorage.getItem(k), VOICE), null); assert.ok((await p.stored()).some(s => s.includes('/audio/gese-5/')), 'the usual voice stays');
  // Chosen on the page before a part, and gone with everything else.
  await p.at('practise/conversation'); await page.getByText('Choose another voice').click(); await p.pick('George'); await page.locator('.voices p').filter({ hasText: 'George: a man' }).waitFor(); await page.getByText('George’s voice is on this device').waitFor({ timeout: 30000 }); await page.locator('.voices').scrollIntoViewIfNeeded(); await shot(page, 'voices-before-a-part');
  await p.at('settings'); await p.tap('Delete everything'); await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click(); await page.getByText('Everything has been deleted').waitFor(); assert.equal(await page.evaluate(k => localStorage.getItem(k), VOICE), null); await p.context.close();
});
console.log(`${done.length} steps passed.`);
await browser.close(); server.close();
