// The examiner who hears when a turn is over, in Chromium. Usage: npm run test:hands [-- --dist dist-fx] [--only <part of a name>] [--shots <folder>] [--size phone|laptop]
// The browser's pretend microphone plays a file: a quiet room, somebody who speaks with a pause of two seconds inside, and the quiet room again. Needs ffmpeg.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, layoutFaults, option, prepare, root, serve } from './serve.mjs';

const { server, base, out } = serve(), /* not in a build with EXAMINER_ANSWERS=off */ answers = readFileSync(join(out, 'sw.js'), 'utf8').includes('examiner/listener'), tmp = mkdtempSync(join(tmpdir(), 'hands-')), wav = join(tmp, 'mic.wav'), clip = join(root, 'test/fixture/speech/question.mp3'), only = option('--only'), shots = option('--shots');
const NOISE = 'anoisesrc=c=pink:a=0.0015:r=48000:seed=3';
// 1 s of room, the first 1.5 s of the clip, 2 s of room, all of the clip, 40 s of room.
execFileSync('ffmpeg', ['-loglevel', 'error', '-i', clip, '-f', 'lavfi', '-t', '60', '-i', NOISE, '-filter_complex', '[0:a]aresample=48000,asplit[a][b];[a]atrim=0:1.5,adelay=1000[c];[b]adelay=4500[d];[c][d][1:a]amix=inputs=3:duration=longest:normalize=0,atrim=0:48', '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', wav]);
const browser = await launch(`--use-file-for-fake-audio-capture=${wav}`), problems = [], outside = [];
let failed = 0;
const step = async (name, run) => { if (only && !name.includes(only)) return; const t = Date.now(); problems.length = outside.length = 0; try { await run(); assert.deepEqual(problems, []); assert.deepEqual(outside, []); console.log(`ok ${name} (${Date.now() - t} ms)`); } catch (e) { failed++; console.error(`FAILED ${name}\n${e.stack}\n`, problems.slice(0, 5)); } };

/** Runs in the page, before the app. Notes what is on at the same time. `fast`: how many times faster the app's clock goes. */
const watch = ({ fast, way }) => {
  if (way && localStorage.getItem('speakeasy:examiner') === null) localStorage.setItem('speakeasy:examiner', way);
  if (localStorage.getItem('speakeasy:examiner:device') === null) localStorage.setItem('speakeasy:examiner:device', '{"asked":true}');
  const real = Date.now.bind(Date), t0 = real(); Date.now = () => t0 + (real() - t0) * fast;
  Object.assign(window, { mics: [], contexts: [], players: new Set(), faults: [], opens: 0, shut: 0 });
  document.addEventListener('securitypolicyviolation', e => console.error(`POLICY ${e.violatedDirective}`));
  const Real = window.AudioContext, media = navigator.mediaDevices, ask = media.getUserMedia.bind(media), play = HTMLMediaElement.prototype.play;
  window.AudioContext = class extends Real { constructor(...a) { super(...a); window.contexts.push(this); } resume() { return performance.now() < (window.gone ?? 0) ? Promise.reject(new DOMException('no', 'InvalidStateError')) : super.resume(); } };
  /** Takes the sound away for a moment, as an iPhone may when the microphone opens or closes. */
  const take = () => { if (!window.breaks) return; window.gone = performance.now() + window.breaks; for (const c of window.contexts) if (c.state === 'running') void c.suspend(); };
  /** What `window.talker` says takes the place of the file. */
  media.getUserMedia = async c => {
    window.opens++;
    const t = window.talker; if (t === 'never') return new Promise(() => {}); if (t === 'denied') throw new DOMException('no', 'NotAllowedError');
    if (window.slow) await new Promise(r => setTimeout(r, window.slow));
    let s;
    if (t) {
      const a = new Real(), to = a.createMediaStreamDestination(), b = a.createBuffer(1, 48000 * 3, 48000), d = b.getChannelData(0); if (a.state !== 'running') await a.resume();
      for (let i = 0; i < d.length; i++) d[i] = t === 'nothing' ? 0 : (Math.random() * 2 - 1) * (t === 'noise' ? 0.3 : 0.002);
      const n = a.createBufferSource(); n.buffer = b; n.loop = true; n.connect(to); n.start(); s = to.stream;
    } else s = await ask(c);
    window.mics.push(...s.getTracks()); for (const x of s.getTracks()) { const stop = x.stop.bind(x); x.stop = () => { stop(); take(); }; } setTimeout(take, 30); return s;
  };
  HTMLMediaElement.prototype.play = function () { window.players.add(this); return play.call(this); };
  const live = () => window.mics.some(t => t.readyState === 'live'), sounds = () => [...window.players].some(p => !p.paused && !p.ended && p.currentTime > 0);
  let lie = 0;
  setInterval(() => {
    const h = document.querySelector('h1')?.textContent ?? '', says = /The microphone is on|We are recording/.test(h);
    if (live() && sounds()) window.faults.push(`microphone and examiner at once: ${h}`);
    if (live() && document.hidden) window.faults.push(`microphone on in a hidden page: ${h}`);
    // Opening and closing takes a moment.
    lie = live() !== says ? lie + 1 : 0; if (lie === 40) window.faults.push(`the screen says “${h}”, but the microphone is ${live() ? 'on' : 'off'}`);
  }, 25);
};
const quiet = /404.*audio\//;
async function open({ exam = 'gese-7', way = 'listen', fast = 1, size = 'phone', dark = false } = {}) {
  const phone = size === 'phone', context = await browser.newContext({ viewport: phone ? { width: 375, height: 812 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, colorScheme: dark ? 'dark' : 'light' });
  await prepare(context, exam); await context.addInitScript(watch, { fast, way });
  context.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
  const page = await context.newPage(); page.on('pageerror', e => problems.push(String(e))); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !quiet.test(`${m.text()} ${m.location().url}`)) problems.push(m.text()); });
  page.setDefaultTimeout(40_000);
  const says = t => page.getByRole('heading', { name: t }).first().waitFor(), h1 = () => page.locator('h1').textContent();
  const p = {
    context, page, says, h1, tap: name => page.getByRole('button', { name, exact: true }).click(), at: async r => { await page.goto(`${base}#/${r}`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(200); },
    talker: t => page.evaluate(x => { window.talker = x; }, t), ear: e => page.locator(`.ear[data-ear=${e}]`).waitFor(), on: () => says('Your turn. The microphone is on.'),
    hide: hidden => page.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden),
    turns: () => page.evaluate(() => window.opens), saved: () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('speakeasy:state')).exams).flatMap(e => e.practices)),
    async micOff() { await page.waitForFunction(() => window.contexts.every(c => c.state === 'closed') && window.mics.every(t => t.readyState === 'ended')); },
    async shot(name) { assert.deepEqual(await layoutFaults(page), [], name); if (shots) { mkdirSync(shots, { recursive: true }); await page.waitForTimeout(150); await page.screenshot({ path: join(shots, `${name}-${size}${dark ? '-dark' : ''}.png`) }); } },
    /** Another page of the app, as after a tap on Back. */
    away: () => page.evaluate(() => { location.hash = '#/practise'; }).then(() => says(/^Practise$/)),
    async done() { await page.waitForTimeout(300); const f = await page.evaluate(() => window.faults); assert.deepEqual(f, []); await p.micOff(); await context.close(); },
    /** Plays a part, or all of them, without a tap but for the tiles. Counts those. */
    async alone(end, ms = 600_000) {
      let tiles = 0; const seen = new Set();
      for (const till = Date.now() + ms; ;) {
        const now = await page.evaluate(() => ({ h: document.querySelector('h1')?.textContent ?? '', step: document.querySelector('.turn')?.dataset.step, part: document.querySelector('.part')?.textContent ?? '' })); if (now.part) seen.add(now.part);
        if (end.test(now.h)) return { tiles, seen: [...seen] }; if (Date.now() > till) throw new Error(`Never came to ${end}: ${JSON.stringify(now)}`);
        assert.doesNotMatch(now.h, /stopped|What next/); if (now.step === 'tap') await page.evaluate(() => document.querySelector('.taps button').click()); if (now.step === 'choose') { tiles++; await page.evaluate(n => { const b = [...document.querySelectorAll('.tiles button, .ideas button')]; (b[n % b.length] ?? document.querySelector('.session-actions button')).click(); }, tiles); }
        await page.waitForTimeout(150);
      }
    },
  };
  return p;
}

for (const size of ['phone', 'laptop'].filter(s => !option('--size') || option('--size') === s)) await step(`${size}: the choice, and the offer`, async () => {
  const p = await open({ way: null, size }), { page, tap } = p;
  await p.at('settings'); const card = page.locator('.examiners'); await card.waitFor(); const ways = await card.getByRole('radio').count(); assert.equal(ways, answers ? 3 : 2); assert.ok(await card.getByRole('radio', { name: /^You tap/ }).isChecked()); if (!answers) assert.doesNotMatch(await card.innerText(), /Experimental|download/i); assert.equal(await card.getByRole('checkbox').count(), 0);
  await page.evaluate(() => localStorage.setItem('speakeasy:examiner:device', '{}')); await p.at('practise/conversation'); await page.getByText('Fewer taps?').waitFor(); await page.locator('.offer').scrollIntoViewIfNeeded(); await p.shot('offer'); assert.equal(await page.locator('.which').count(), 0); await tap('No, thanks'); assert.equal(await page.locator('.offer').count(), 0);
  for (const r of ['practise/topic', 'practise/mock', 'practise/conversation']) { await p.at(r); assert.equal(await page.locator('.offer').count(), 0, r); }
  await p.at('settings'); await card.getByText('The examiner hears when you stop').click(); await card.getByText('Give me more time').click(); await card.scrollIntoViewIfNeeded(); await p.shot('settings');
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem('speakeasy:examiner'), localStorage.getItem('speakeasy:examiner:device'), /examiner"|listen/.test(localStorage.getItem('speakeasy:state'))]), ['listen', '{"more":true,"asked":true}', false]);
  await p.at('practise/conversation'); await page.locator('.which').scrollIntoViewIfNeeded(); await p.shot('setup'); await p.at('practise/mock'); assert.match(await page.locator('main').innerText(), /The app hears when you stop, but it cannot understand you/);
  await page.evaluate(() => { localStorage.setItem('speakeasy:examiner:device', '{}'); localStorage.setItem('speakeasy:examiner', 'tap'); }); await page.reload(); await page.getByText('Fewer taps?').waitFor(); await tap('Try it'); await page.getByText('The examiner now hears when you stop.').waitFor(); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:examiner')), 'listen');
  await p.at('settings'); await tap('Delete everything'); await page.locator('dialog').getByRole('button', { name: 'Delete everything' }).click(); await page.getByText('Everything has been deleted.').waitFor(); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:examiner')), null); await p.context.close();
});

const PHASES = { 'gese-7': ['topic', 'interactive', 'conversation'], 'gese-5': ['topic', 'conversation'], 'gese-2': ['personal', 'show', 'look', 'question'], 'gese-3': ['personal', 'show', 'look', 'question'], 'languagecert-b1': ['personal', 'roleplay', 'decide', 'listening', 'talk'], 'ielts-life-b1': ['personal', 'talk', 'ask', 'recordings', 'decide', 'discuss'], 'languagecert-general': ['personal', 'roleplay', 'aloud', 'talk'], ...(readFileSync(join(out, 'index.html'), 'utf8').includes('LanguageCert Academic') && { 'languagecert-academic': ['personal', 'roleplay', 'aloud', 'talk'] }), ...(readFileSync(join(out, 'index.html'), 'utf8').includes('IELTS for UKVI') && { 'ielts-ukvi': ['personal', 'talk', 'conversation'] }), 'ise-2': null };
for (const exam of Object.keys(PHASES)) await step(`a whole mock exam without a tap: ${exam}`, async () => {
  const p = await open({ exam, fast: 4 }), { page, tap } = p; await p.at('practise/mock'); await tap('Check sound and microphone'); await page.waitForFunction(() => [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)); await tap('Start and record');
  const { tiles, seen } = await p.alone(/That was (the whole exam|all of the speaking)/); console.log(`   ${await p.turns()} turns, ${tiles} tiles, ${seen.join('; ')}`); await page.waitForTimeout(5500); await p.micOff(); const saved = await p.saved(), phases = saved.map(x => x.phase); if (PHASES[exam]) assert.deepEqual(phases, PHASES[exam]); else console.log(`   ${phases}`); assert.ok(saved.every(x => x.secs > (['gese-2', 'gese-3'].includes(exam) ? 1 : 5))); assert.equal(phases.length, new Set(phases).size, 'each part is saved once');
  await tap('Look back at it'); await p.says('Your exam'); await p.done();
});
for (const [exam, part] of [['gese-7', 'topic'], ['gese-7', 'interactive'], ['gese-7', 'conversation'], ['gese-5', 'topic'], ['ise-2', 'topic'], ['ielts-ukvi', 'talk'], ['ielts-ukvi', 'conversation']].filter(([exam]) => exam !== 'ielts-ukvi' || readFileSync(join(out, 'index.html'), 'utf8').includes('IELTS for UKVI'))) await step(`a whole practice without a tap: ${exam} ${part}`, async () => {
  const p = await open({ exam, fast: 2 }); await p.at(`practise/${part}`); await p.tap('Start and record'); const { tiles } = await p.alone(/Time is up|That was the last (question|turn)|How did it go/); console.log(`   ${await p.turns()} turns, ${tiles} tiles`); assert.ok(await p.turns() > 3); if (part !== 'interactive') assert.ok(tiles <= 2, String(tiles)); await p.micOff();
  if (await p.page.getByRole('button', { name: 'See how it went' }).count()) await p.tap('See how it went'); await p.says('How did it go?'); await p.done(); 
});
for (const size of ['phone', 'laptop'].filter(s => !option('--size') || option('--size') === s)) await step(`${size}: what the screen shows, in a practice`, async () => {
  const p = await open({ size }), { page, tap } = p; await p.at('practise/conversation'); await tap('Start and record'); await p.says('Listen'); await p.shot('listen'); await p.on(); await p.ear('waiting'); await p.shot('waiting'); assert.equal(await page.getByRole('button', { name: 'Listen again' }).count(), 1); await p.ear('speaking'); await p.shot('speaking'); assert.equal(await page.getByRole('button', { name: 'Listen again' }).count(), 0);
  await p.ear('soon'); await p.ear('speaking'); await p.ear('soon'); await page.waitForTimeout(500); await p.shot('soon'); await page.getByRole('button', { name: 'I had not finished' }).waitFor(); await p.says('Listen'); await p.shot('not-finished');
  // The same question again. What was said is kept.
  const asked = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent === 'I had not finished'); b.click(); b.click(); return document.querySelectorAll('.turn').length; }); assert.equal(asked, 1); await p.on(); assert.equal(await p.turns(), 2); await p.ear('soon'); await page.getByRole('button', { name: 'I had not finished' }).waitFor();
  await p.on(); await tap('Show the words'); await p.ear('speaking'); await tap('I asked a question'); await p.says('Listen'); assert.equal(await page.getByRole('button', { name: 'I had not finished' }).count(), 0); await p.on(); await tap('Listen again'); await p.says('Listen'); await p.on(); await tap('Finish the practice'); await p.says('How did it go?'); await p.micOff();
  const rows = await page.locator('.turns li, .turns > *').allInnerTexts(); console.log(`   ${rows.map(r => r.replace(/\s+/g, ' ').slice(0, 40)).join(' | ')}`); await p.done();
});
await step('what the screen shows, in an exam', async () => {
  for (const [size, dark] of [['phone', false], ['laptop', false], ['phone', true]]) { const p = await open({ size, dark, exam: 'languagecert-b1' }), { page, tap } = p; await p.at('practise/mock'); await tap('Check sound and microphone'); await page.waitForFunction(() => [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)); await tap('Start and record'); await p.on(); await p.ear('speaking'); await p.shot('exam-speaking'); await p.ear('soon'); await page.getByRole('button', { name: 'I had not finished' }).waitFor(); await p.shot('exam-not-finished'); await p.on(); await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'End the exam' }).click(); await p.says('Your exam'); await p.done(); }
});
await step('“I had not finished” at the end of a part, at the last moment', async () => {
  const p = await open({ exam: 'languagecert-b1' }), { page, tap } = p; await p.at('practise/roleplay'); await page.getByText('Choose one situation').click(); await page.locator('.choice label', { hasText: 'Fake scene 1' }).click(); await tap('Start and record'); await p.on(); await p.says('Listen'); await p.on();
  await p.says('That was the last turn'); await p.shot('last-turn'); await page.waitForTimeout(4300); await tap('I had not finished'); await p.on(); assert.equal(await p.turns(), 3); await p.says('That was the last turn'); await p.says('How did it go?'); await p.micOff(); assert.equal((await p.saved()).length, 1); assert.equal(await page.locator('.turns').getByText(/^You/).count(), 3); await p.done();
  // Too late: the next answer has begun, so there is nothing to take back.
  const q = await open(); await q.at('practise/conversation'); await q.tap('Start and record'); await q.on(); await q.ear('soon'); await q.ear('speaking'); await q.ear('soon'); await q.says('Listen'); await q.on(); await q.ear('speaking'); assert.equal(await q.page.getByRole('button', { name: 'I had not finished' }).count(), 0); await q.tap('Leave'); await q.page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await q.says(/^Practise$/); await q.done();
});
for (const [name, exam, route] of [['a practice', 'gese-7', 'practise/conversation'], ['a scripted part', 'languagecert-b1', 'practise/personal']]) {
  await step(`nobody speaks: ${name}`, async () => {
    const p = await open({ exam }), { page, tap } = p; await p.at(route); await p.talker('quiet'); await tap('Start and record'); await p.on(); await p.ear('still'); await p.shot('still'); await page.getByText('We did not hear you, so the microphone is off.').waitFor(); await p.shot('off'); await p.micOffNow?.(); assert.ok(await page.evaluate(() => window.mics.every(t => t.readyState === 'ended'))); const n = await p.turns(); await page.waitForTimeout(1500); assert.equal(await p.turns(), n, 'it does not open by itself again');
    await p.talker(null); await tap('Start speaking'); await p.on(); await p.ear('speaking'); await p.ear('soon'); await p.says('Listen'); await p.on(); await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await p.says(/^Practise$/); await p.done();
  });
  await step(`a noisy room: ${name}`, async () => {
    const p = await open({ exam }), { page, tap } = p; await p.at(route); await p.talker('noise'); await tap('Start and record'); await p.on(); await p.ear('noisy'); await p.shot('noisy'); await page.waitForTimeout(3000); await tap('I have finished'); await p.says('Listen'); await p.on(); await p.ear('noisy'); await tap('I have finished'); await p.on(); await p.away(); await p.done();
  });
  await step(`the microphone is refused, or gives nothing: ${name}`, async () => {
    const p = await open({ exam }), { page, tap } = p; await p.at(route); await p.talker('denied'); await tap('Start and record'); await page.getByText('This part goes on with taps.').waitFor(); await p.shot('refused'); assert.equal(await p.turns(), 1); await tap('Start speaking'); await p.says('Your turn').catch(() => {}); await page.getByText(/without recording: speak aloud/).waitFor(); await tap('Start speaking'); await p.says('Speak aloud now'); await tap('I have finished speaking'); await page.waitForTimeout(500); await p.away(); await p.done();
    const q = await open({ exam }); await q.at(route); await q.talker('nothing'); await q.tap('Start and record'); await q.page.getByText('We could not hear anything. Check that your microphone is on. This part goes on with taps.').waitFor(); await q.talker(null); await q.tap('Start speaking'); await q.says('Speak now. We are recording.'); await q.page.waitForTimeout(2000); await q.tap('I have finished speaking'); await q.page.waitForTimeout(500); await q.away(); await q.done();
  });
  await step(`permission is asked again: ${name}`, async () => {
    const p = await open({ exam }), { page, tap } = p; await p.at(route); await tap('Start and record'); await p.on(); await p.says('Listen'); await page.evaluate(() => { window.slow = 3000; }); await p.on(); await p.ear('speaking'); await p.says('Listen'); assert.equal(await page.getByText('Your browser may ask you each time').count(), 0, 'once can be a headset'); await p.on(); await p.ear('speaking'); await page.getByText('Your browser may ask you each time').waitFor(); await page.getByRole('button', { name: 'Start speaking', disabled: false }).waitFor(); const n = await p.turns(); await page.waitForTimeout(1000); assert.equal(await p.turns(), n); await p.away(); await p.done();
  });
  await step(`the browser never answers: ${name}`, async () => {
    const p = await open({ exam }), { page, tap } = p; await p.at(route); await p.talker('never'); await tap('Start and record'); await p.says('Your turn'); await page.waitForFunction(() => window.opens === 1); await p.talker(null); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent === 'Tap instead'); b.click(); b.click(); });
    await tap('Start speaking'); await p.says('Speak now. We are recording.'); await page.waitForTimeout(1500); await tap('I have finished speaking'); assert.equal(await p.turns(), 2); await page.waitForTimeout(300); await p.away(); await p.done();
  });
  await step(`“I had not finished” while the next turn's microphone opens: ${name}`, async () => {
    for (const slow of [1000, 3000]) { const p = await open({ exam }), { page, tap } = p; await p.at(route); await tap('Start and record'); await p.on(); await p.ear('speaking'); await page.evaluate(x => { window.slow = x; }, slow); await page.waitForFunction(() => window.opens === 2, null, { polling: 20 }); await tap('I had not finished'); await page.waitForFunction(() => window.opens === 3); await p.on(); await p.ear('speaking'); await p.says('Listen'); await p.away(); await p.done(); }
  });
  await step(`the page is hidden while the browser asks: ${name}`, async () => {
    const p = await open({ exam }), { page, tap } = p; await p.at(route); await page.evaluate(() => { window.slow = 4000; }); await tap('Start and record'); await page.waitForFunction(() => window.opens === 1); await p.hide(true); await page.waitForTimeout(1000); await p.hide(false); await page.evaluate(() => { window.slow = 0; }); await page.waitForTimeout(4000); assert.equal(await page.getByText('This part goes on with taps.').count(), 0);
    const go = page.getByRole('button', { name: /^(Go on|Start speaking)$/, disabled: false }); if (await go.count()) await go.first().click(); await p.on(); await p.ear('speaking'); await p.away(); await p.done();
  });
  await step(`the sound goes away for a moment each time the microphone opens or closes: ${name}`, async () => {
    for (const ms of [100, 500]) { const p = await open({ exam }), { page, tap } = p; await p.at(route); await page.evaluate(x => { window.breaks = x; }, ms); await tap('Start and record'); for (let i = 0; i < 2; i++) { await p.on(); await p.ear('speaking'); await p.says('Listen'); assert.equal(await page.getByText(/switched off|goes on with taps/).count(), 0); } await p.away(); await p.done(); }
  });
  await step(`the page is hidden: ${name}`, async () => {
    for (const when of ['waiting', 'speaking', 'listen']) { const p = await open({ exam }), { page, tap } = p; await p.at(route); await tap('Start and record'); if (when === 'listen') await p.says('Listen'); else { await p.on(); await p.ear(when); }
      await p.hide(true); await page.waitForTimeout(3000); await p.micOff(); const n = await p.turns(); await p.hide(false); await page.waitForTimeout(1000); assert.equal(await p.turns(), n, `${when}: it does not open by itself when the page comes back`); await p.shot(`hidden-${when}`);
      const go = page.getByRole('button', { name: /^(Go on|Start speaking|Next question)$/, disabled: false }).first(); await go.click(); await p.on(); await p.ear('speaking'); await p.away(); await p.done(); }
  });
  await step(`“Tap instead”: ${name}`, async () => {
    for (const when of ['listen', 'waiting', 'speaking']) { const p = await open({ exam }), { page, tap } = p; await p.at(route); await tap('Start and record'); if (when === 'listen') await p.says('Listen'); else { await p.on(); await p.ear(when); } await tap('Tap instead');
      if (when === 'speaking') { await p.says('Speak now. We are recording.'); await page.waitForTimeout(12_000); assert.match(await p.h1(), /Speak now/); assert.equal(await p.turns(), 1, 'the same recording goes on'); await tap('I have finished speaking'); } else { await page.getByRole('button', { name: 'Start speaking', disabled: false }).waitFor(); await page.waitForTimeout(when === 'listen' ? 2500 : 800); assert.equal(await p.turns(), when === 'listen' ? 0 : 1); await tap('Start speaking'); await p.says('Speak now. We are recording.'); await page.waitForTimeout(10_000); assert.match(await p.h1(), /Speak now/); }
      await page.waitForTimeout(300); await p.away(); await p.done(); }
  });
}
await step('without recording, and with “You tap”, nothing opens by itself', async () => {
  for (const [way, button] of [['listen', 'Start without recording'], ['tap', 'Start and record']]) { const p = await open({ way }); await p.at('practise/conversation'); await p.tap(button); await p.says('Your turn: answer'); await p.page.waitForTimeout(1500); assert.equal(await p.turns(), 0); assert.equal(await p.page.getByRole('button', { name: 'Tap instead' }).count(), 0); await p.away(); await p.done(); }
});
await browser.close(); server.close(); rmSync(tmp, { recursive: true, force: true }); process.exit(failed ? 1 : 0);
