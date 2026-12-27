// Tries the examiner trial with the real models and synthetic speech: npm run build, then npm run test:examiner [-- --dist <folder>] [--only <part of a name>] [--shots <folder>]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { headersFor, EXAMINER_CSP, PAGE_CSP } from '../scripts/headers.ts';
import { breaks } from './breaks.mjs';
import { launch, layoutFaults, option, root, serve, until } from './serve.mjs';

if (!option('--dist')) process.argv.push('--dist', 'dist');
const { server, site, out, base } = serve(), browser = await launch(), only = option('--only'), shots = option('--shots');
const speech = Object.fromEntries(['question', 'answer', 'unsure'].map(n => [n, readFileSync(join(root, `test/fixture/speech/${n}.mp3`)).toString('base64')]));
const problems = [], outside = [];
let quiet = false; // while things are broken on purpose, the browser's own complaints are expected
const step = async (name, run) => {
  if (only && !name.includes(only)) return;
  const t = Date.now();
  try { await run(); } catch (e) { console.error(`FAILED ${name}`, problems, outside); throw e; }
  assert.deepEqual(problems, [], name); assert.deepEqual(outside, [], name);
  console.log(`ok ${name} (${Date.now() - t} ms)`);
};

/** The microphone gives the clip in `window.clip`, then silence. Everything opened is noted. */
const pretend = () => {
  window.mics = []; window.contexts = []; window.wants = [];
  document.addEventListener('securitypolicyviolation', e => console.error(`POLICY ${e.violatedDirective} ${e.blockedURI}`));
  const Real = window.AudioContext;
  navigator.mediaDevices.getUserMedia = async () => {
    const audio = new Real(), source = audio.createBufferSource(), to = audio.createMediaStreamDestination();
    source.buffer = await audio.decodeAudioData(Uint8Array.from(atob(window.clip), c => c.charCodeAt(0)).buffer);
    source.connect(to); source.start(audio.currentTime + 0.4);
    window.spoken = new Promise(r => { source.onended = r; });
    window.mics.push(...to.stream.getTracks());
    return to.stream;
  };
  window.AudioContext = class extends Real { constructor(...a) { super(...a); window.contexts.push(this); } };
};
async function open(options = {}) {
  const context = await browser.newContext(options);
  await context.addInitScript(pretend);
  context.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
  const page = await context.newPage();
  page.on('pageerror', e => problems.push(String(e))); page.on('dialog', d => d.accept());
  page.on('console', m => { if (!quiet && ['error', 'warning'].includes(m.type())) problems.push(m.text()); });
  await page.goto(`${base}trial-examiner`);
  const tap = name => page.getByRole('button', { name, exact: true }).click();
  const micOff = async () => { await page.waitForFunction(() => window.contexts.every(c => c.state === 'closed')); assert.ok(await page.evaluate(() => window.mics.length && window.mics.every(t => t.readyState === 'ended')), 'microphone off'); };
  const results = () => page.evaluate(() => JSON.parse(localStorage.getItem('speakeasy:trial-examiner:results')));
  return {
    context, page, tap, micOff, results, last: async () => (await results()).attempts.at(-1),
    marker: () => page.evaluate(() => JSON.parse(localStorage.getItem('speakeasy:trial-examiner:busy'))),
    async load(speechModel, together) {
      await page.getByRole('radio', { name: new RegExp(speechModel) }).check(); await page.getByRole('checkbox', { name: 'Keep both models loaded' }).setChecked(together);
      await page.getByRole('button', { name: /^Load \(/ }).click(); await page.getByText('Ready', { exact: true }).waitFor({ timeout: 180e3 });
    },
    async say(clip) {
      await page.evaluate(c => { window.clip = c; }, speech[clip]);
      await tap('Record'); await page.getByText('Speak now.').waitFor(); await page.evaluate(() => window.spoken); await tap('Stop');
      await page.locator('[data-kind]').waitFor({ timeout: 120e3 }); await micOff();
    },
  };
}

for (const model of ['Moonshine tiny', 'Moonshine base']) for (const together of [true, false]) await step(`${model}, ${together ? 'both loaded' : 'one at a time'}`, async () => {
  const p = await open({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }), { page, tap } = p;
  assert.equal(await page.evaluate(() => crossOriginIsolated), true);
  await p.load(model, together); assert.deepEqual((await p.results()).starts.map(s => [s.threads, s.works]), Array(together ? 1 : 2).fill([2, true]), 'several threads, at the first try');
  await page.getByRole('combobox', { name: 'Situation' }).selectOption('The rescue dog'); await tap('Start'); await page.getByText('adopt a dog').waitFor();
  await page.getByRole('button', { name: 'Play again' }).waitFor(); assert.equal(await page.getByText(/sound could not|stopped the sound/).count(), 0, 'the examiner is heard');
  assert.deepEqual(await layoutFaults(page), []);
  await p.say('question'); await page.getByText('I leave at eight').waitFor();
  let a = await p.last(); assert.deepEqual([a.kind, a.chose, a.where], ['reply', ['your working hours'], 'dog']); assert.match(a.heard, /on its own/i); assert.ok(a.share >= 0.4 && a.times.hear > 0 && a.times.match > 0 && a.ms >= a.times.hear, JSON.stringify(a)); assert.equal('load' in a.times, !together, 'the models are swapped only when they have to be');
  assert.equal((await p.marker())?.step ?? 'idle', (await p.marker())?.step === 'load' ? 'load' : 'idle');
  await tap('No'); assert.deepEqual(await layoutFaults(page), []); if (shots) await page.screenshot({ path: `${shots}/examiner-${model.slice(10)}-${together}.png`, fullPage: true });
  await tap('The cost'); a = await p.last(); assert.deepEqual([a.good, a.right], [false, 'the cost']);
  await p.say('unsure'); a = await p.last(); console.log(`   “${a.heard}”: ${a.kind} ${a.chose.join(', ')} ${a.share?.toFixed(2)}, ${JSON.stringify(a.times)}`);
  if (a.kind === 'unsure') { assert.ok(a.chose.length <= 3); await tap('Something else'); assert.equal((await p.last()).tapped, null); }
  await tap('Yes'); assert.equal((await p.last()).good, true);

  await page.getByRole('radio', { name: /Conversation/ }).check(); await page.getByRole('combobox', { name: 'Question' }).selectOption('education-1'); await tap('Start');
  await p.say('answer'); a = await p.last(); assert.deepEqual([a.kind, a.askedBack, a.chose.length], ['question', true, 2], JSON.stringify(a)); await page.getByText('For me it was geography').waitFor(); await tap('Yes');
  await p.say('answer'); assert.equal((await p.last()).chose.length, 1); await tap('Yes');
  await p.say('answer'); assert.equal((await p.last()).kind, 'end'); await page.getByText('That was the last question.').waitFor();

  await tap('Share results'); const text = page.getByLabel('Results to share'); assert.doesNotMatch(await text.innerText(), /on its own|"heard"/i);
  await page.getByRole('checkbox', { name: 'Include the words the model wrote down' }).check(); assert.match(await text.innerText(), /on its own/i); assert.deepEqual(await layoutFaults(page), []);
  const saved = await p.results(); console.log(`   ${JSON.stringify(saved.loads[0])}; turns: ${saved.attempts.map(x => `${Math.round(x.ms)} ms`).join(', ')}`);
  await tap('Stop the models'); assert.equal(await p.marker(), null);
  await p.context.close();
});

for (const [how, stage] of [['fails', 'engine'], ['hangs', 'model']]) await step(`a helper thread ${how} at the start: the engine starts again without`, async () => {
  const p = await open(), { page } = p; quiet = true;
  site.edit = breaks(how);
  await page.getByRole('radio', { name: /tiny/ }).check(); await page.getByRole('button', { name: /^Load \(/ }).click(); await page.getByText('Starting again in a simpler mode').waitFor({ timeout: 120e3 }); await page.getByText('Ready', { exact: true }).waitFor({ timeout: 180e3 });
  let { starts } = await p.results(); console.log(`   ${JSON.stringify(starts)}`);
  assert.deepEqual(starts.map(s => [s.n, s.threads, s.together, s.works, s.failed?.stage, s.failed?.next, s.failed?.recovered]), [[1, 2, true, undefined, stage, 'one thread', true], [2, 1, true, true, undefined, undefined, undefined]]); assert.equal(await page.getByRole('alert').count(), 0);
  if (how === 'fails') assert.match(starts[0].failed.message, /helper is broken.*ort-wasm-simd-threaded\.mjs, line/);
  await p.tap('Stop the models'); await page.getByRole('button', { name: /^Load \(/ }).click(); await page.getByText('Ready', { exact: true }).waitFor({ timeout: 180e3 }); ({ starts } = await p.results()); assert.deepEqual([starts.length, starts.at(-1).threads, starts.at(-1).works], [3, 1, true], 'remembered');
  await p.tap('Clear results only'); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:trial-examiner:one-thread')), null);
  site.edit = null; quiet = false; problems.length = 0; await p.context.close();
});

await step('a helper thread dies during a turn: the same recording is used again', async () => {
  const p = await open(), { page, tap } = p; quiet = true;
  site.edit = breaks('dies'); await p.load('Moonshine tiny', true); assert.equal((await p.results()).starts[0].threads, 2);
  await tap('Start'); await page.getByText('adopt a dog').waitFor();
  await page.evaluate(() => { new BroadcastChannel('break').postMessage('at the next recording'); }); await page.waitForTimeout(300);
  await page.evaluate(c => { window.clip = c; }, speech.question); await tap('Record'); await page.getByText('Speak now.').waitFor(); await page.evaluate(() => window.spoken); await tap('Stop');
  await page.getByText('What you said is not lost.').waitFor({ timeout: 60e3 }); await page.getByText('I leave at eight').waitFor({ timeout: 120e3 }); await p.micOff();
  const { starts, attempts } = await p.results(); console.log(`   ${JSON.stringify(starts)}`); assert.deepEqual(starts.map(s => s.threads), [2, 1]); assert.ok(starts[0].failed.secs > 3 && starts[0].failed.recovered); assert.deepEqual([attempts.length, attempts[0].kind, attempts[0].problem], [1, 'reply', undefined]);
  site.edit = null; quiet = false; problems.length = 0; await p.context.close();
});

await step('when nothing helps, the reader is told why and can share it', async () => {
  const p = await open(), { page } = p; quiet = true;
  site.edit = breaks('never'); await page.getByRole('radio', { name: /tiny/ }).check(); await page.getByRole('button', { name: /^Load \(/ }).click(); await page.getByRole('alert').waitFor({ timeout: 120e3 });
  const says = await page.getByRole('alert').innerText(); console.log(`   ${says}`); assert.match(says, /^The models could not be loaded\. Starting the .*engine is broken/); assert.doesNotMatch(says, /\[object|https?:/);
  assert.deepEqual((await p.results()).starts.map(s => [s.threads, s.together, s.failed.next]), [[2, true, 'one thread'], [1, true, 'one model at a time'], [1, false, null]]);
  await p.tap('Share results'); const shared = JSON.parse(await page.getByLabel('Results to share').innerText()); assert.equal(shared.failures.length, 3); assert.equal(shared.device.crossOriginIsolated, true);
  site.edit = null; quiet = false; problems.length = 0; await p.context.close();
});

await step('an iPhone starts with the smallest model and without helper threads', async () => {
  const p = await open({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6.1 Mobile/15E148 Safari/604.1' }), { page } = p;
  assert.equal(await page.getByRole('radio', { name: /tiny/ }).isChecked(), true); await page.getByRole('button', { name: /^Load \(/ }).click(); await page.getByText('Ready', { exact: true }).waitFor({ timeout: 180e3 });
  assert.deepEqual((await p.results()).starts.map(s => [s.speech, s.threads, s.works]), [['moonshine-tiny', 1, true]]); await p.context.close();
});

await step('a page from before an update says so', async () => {
  const p = await open(), { page } = p; quiet = true;
  await page.route(/assets\/worker-/, r => r.fulfill({ status: 404, body: 'gone' })); await page.getByRole('button', { name: /^Load \(/ }).click(); await page.getByText('This page has been updated. Reload it.').waitFor(); assert.equal((await p.results()).starts.length, 1, 'no second try');
  quiet = false; problems.length = 0; await p.context.close();
});

await step('only the models that the site has are offered', async () => {
  const p = await open({ viewport: { width: 375, height: 812 } }), { page } = p, button = page.getByRole('button', { name: /^Load \(/ });
  const offer = async (...available) => { await page.unroute('**/models/status.json').catch(() => {}); await page.route('**/models/status.json', r => r.fulfill(available[0] === null ? { status: 200, contentType: 'text/html', body: '<html>' } : { json: { available, missing: {} } })); await page.reload(); await page.getByText('Checking which models').waitFor({ state: 'detached' }); };
  await offer('moonshine-tiny', 'e5-small'); await button.waitFor(); assert.equal(await page.getByRole('radio').count(), 1); assert.ok(await page.getByRole('radio', { name: /tiny/ }).isChecked()); await page.getByText('Moonshine base is not available at the moment.').waitFor();
  await button.click(); await page.getByText('Ready', { exact: true }).waitFor({ timeout: 180e3 }); assert.equal((await p.results()).loads[0].speech, 'moonshine-tiny'); await p.tap('Stop the models');
  for (const none of [['moonshine-base', 'moonshine-tiny'], ['e5-small'], [], [null]]) { await offer(...none); await page.getByText('The models are not available at the moment, so').waitFor(); assert.equal(await button.count(), 0); assert.equal(await page.getByRole('radio').count(), 0); assert.deepEqual(await layoutFaults(page), []); await page.getByRole('button', { name: 'Clear everything' }).waitFor(); }
  await p.context.close();
});

await step('a crash is noted, and nothing loads by itself', async () => {
  const p = await open(), { page } = p;
  await page.evaluate(() => localStorage.setItem('speakeasy:trial-examiner:busy', JSON.stringify({ speech: 'moonshine-base', together: true, step: 'hear', models: ['hear', 'match'], hidden: false })));
  // Reloading would look like leaving the page, so a new one is opened, as after a crash.
  const next = await p.context.newPage(); await next.goto(`${base}trial-examiner`); await next.getByText('crashed last time, while it was writing down your words').waitFor();
  assert.deepEqual((await p.results()).crashes.length, 1); await next.getByRole('button', { name: /^Load \(/ }).waitFor(); assert.equal(await p.marker(), null);
  await p.context.close();
});

await step('the way back ends the models and the microphone cleanly', async () => {
  const p = await open(), { page } = p, back = () => page.getByRole('link', { name: 'Back to Settings' }).click(), clean = async () => { await page.waitForURL(`${base}#/settings`); await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor(); assert.equal(await p.marker(), null); { const from = Date.now(); await until(page, async () => !(await navigator.locks.query()).held.some(l => /model-/.test(l.name)), null, 10000); console.log(`   the model was gone after ${Date.now() - from} ms`); } await page.goto(`${base}trial-examiner`); await page.getByRole('heading', { name: '1. Load the models' }).waitFor(); assert.equal(await page.getByText('crashed last time').count(), 0); };
  await page.getByRole('radio', { name: /tiny/ }).check(); await page.getByRole('button', { name: /^Load \(/ }).click(); await page.getByRole('button', { name: 'Stop', exact: true }).waitFor(); await back(); await clean(); // while it loads
  await p.load('tiny', true); await p.tap('Start'); await page.evaluate(c => { window.clip = c; }, speech.answer); await p.tap('Record'); await page.getByText('Speak now.').waitFor(); await back(); await clean(); // while it records
  assert.equal((await p.results()).attempts.length, 0); assert.equal((await p.results()).crashes.length, 0); await p.context.close();
});

await step('everything can be deleted, here and in the app', async () => {
  const p = await open(), { page, tap } = p, left = () => page.evaluate(async () => [Object.keys(localStorage).filter(k => k.includes('examiner')), (await caches.keys()).filter(k => k === 'speakeasy:models')]);
  await p.load('Moonshine tiny', true); assert.deepEqual((await left()).map(x => x.length), [3, 1], 'choice, results, marker and models');
  await tap('Clear everything'); await page.getByText('has been deleted').waitFor(); assert.deepEqual(await left(), [[], []]);
  await p.load('Moonshine tiny', true); assert.ok((await p.results()).loads[0].downloaded > 60e6); await tap('Stop the models');
  await p.load('Moonshine tiny', true); assert.equal((await p.results()).loads[1].downloaded, 0, 'from the device'); await tap('Stop the models');
  await page.goto(`${base}#/settings`); await tap('Delete everything'); await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click();
  await until(page, async () => !(await caches.keys()).includes('speakeasy:models')); assert.deepEqual(await left(), [[], []]);
  await p.context.close();
});

await step('the policies are as intended', async () => {
  const p = await open(), { page } = p, policy = async path => (await page.request.get(base + path)).headers()['content-security-policy'];
  assert.equal(await policy(''), `${PAGE_CSP}; frame-ancestors 'none'`); assert.equal(await policy('trial-examiner'), `${EXAMINER_CSP}; frame-ancestors 'none'`);
  for (const [f, csp] of [['index.html', PAGE_CSP], ['trial-examiner.html', EXAMINER_CSP]]) assert.ok(readFileSync(join(out, f), 'utf8').includes(`content="${csp}"`), f);
  assert.doesNotMatch(readFileSync(join(out, 'sw.js'), 'utf8'), /assets\/examiner|models\//, 'the app does not store this page'); assert.doesNotMatch(readFileSync(join(out, 'trial-examiner.html'), 'utf8'), /<script(?![^>]*\bsrc=)|<style|\sstyle=|\son\w+=/i);
  assert.match(readFileSync(join(out, 'trial-examiner.html'), 'utf8'), /name="robots" content="noindex"/); assert.equal(headersFor(readFileSync(join(out, '_headers'), 'utf8'), '/trial-examiner')['cross-origin-embedder-policy'], 'require-corp');
  await page.goto(`${base}trial-chat`); await page.getByRole('link', { name: 'The listening examiner' }).click(); await page.waitForURL(`${base}trial-examiner`);
  const blocked = await page.evaluate(() => fetch('https://huggingface.co/').then(() => 'reached', () => 'blocked')); assert.equal(blocked, 'blocked');
  await page.waitForTimeout(300); assert.match(problems.join(), /violates.*Content Security Policy/); assert.ok(problems.splice(0).every(t => /huggingface\.co\/|connect-src|No available adapters/.test(t))); assert.ok(outside.splice(0).every(u => u === 'https://huggingface.co/')); // the browser and the page both note it
  await page.goto(`${base}trial-examiner.html`); assert.equal(page.url(), `${base}trial-examiner`);
  assert.match(await (await page.request.get(`${base}third-party.txt`)).text(), /moonshine-tiny-ONNX[^]*moonshine-base[^]*e5-small-v2/);
  await p.context.close();
});
await browser.close(); server.close();
