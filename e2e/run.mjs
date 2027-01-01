// Runs the built site in a browser. Usage: npm run test:e2e [-- --shots <folder>] [--size phone|tablet|laptop] [--only <part of a name>] [--dist <build made with --mode fixture>]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_CSP, headersFor } from '../scripts/headers.ts';
import { STUDIES, TIERS } from '../src/app/lib/types.ts';
import { generalAt, generalOnce } from './general.mjs';
import { beginnerAt } from './beginner.mjs';
import { easyAt } from './home-easy.mjs';
import { homeMockAt } from './home-mock.mjs';
import { homeAt } from './pte-home.mjs';
import { itemsAt } from './items.mjs';
import { timedAt } from './timed.mjs';
import { earAt } from './ear.mjs';
import { mockAt, mockOnce } from './mock.mjs';
import { listenAt } from './listen.mjs';
import { scholarListenAt } from './scholar-listen.mjs';
import { readAt } from './read.mjs';
import { writeAt } from './write.mjs';
import { mixAt } from './mix.mjs';
import { examsAt } from './exams.mjs';
import { aloudAt } from './aloud.mjs';
import { cardsAt } from './cards.mjs';
import { computerAt } from './computer.mjs';
import { tiersAt } from './tiers.mjs';
import { levelsAt } from './levels.mjs';
import { twiceAt } from './twice.mjs';
import { listsAt } from './lists.mjs';
import { lettersAt } from './letters.mjs';
import { onceAt } from './once.mjs';
import { academicAt } from './academic.mjs';
import { scholarAt } from './scholar.mjs';
import { sectionsAt } from './sections.mjs';
import { partnerAt } from './partner.mjs';
import { scriptedAt } from './scripted.mjs';
import { skillsAt } from './skills.mjs';
import { figuresAt } from './figures.mjs';
import { wholeAt } from './whole.mjs';
import { DOOR, g7, launch, layoutFaults, option, prepare, saying, serve, tapFaults, tapsNoted, until, wordFaults } from './serve.mjs';

const { server, site, asked, out, checks, heard, reads, writes, ukvi, academic, pte, home, easy, lower, base } = serve(), W = saying(checks), browser = await launch(), shots = option('--shots'), KEY = 'speakeasy:state';
const SIZES = [['phone', 375, 812], ['tablet', 768, 1024], ['laptop', 1280, 800]].filter(([n]) => !option('--size') || option('--size') === n);
const problems = [], outside = [], done = [];
const only = option('--only');
const step = async (name, run) => { if (only && !name.includes(only)) return; const t = Date.now(); try { await run(); } catch (e) { console.error(`FAILED ${name}`, problems, outside); throw e; } assert.deepEqual(problems, [], name); assert.deepEqual(outside, [], name); done.push(name); console.log(`ok ${name} (${Date.now() - t} ms)`); };

/** Notes every policy violation, microphone and audio context of a page. */
const watch = () => {
  window.mics = []; window.contexts = [];
  document.addEventListener('securitypolicyviolation', e => console.error(`POLICY ${e.violatedDirective} ${e.blockedURI}`));
  // When the last tap or key came, and when the entrance began to fade: a busy machine is slow to answer, so the page keeps the time.
  for (const type of ['click', 'keydown']) addEventListener(type, () => { window.used = performance.now(); }, true);
  new MutationObserver(() => { if (window.faded === undefined && document.querySelector('.entrance[data-step=fade]')) window.faded = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-step'] });
  const media = navigator.mediaDevices, ask = media.getUserMedia.bind(media), Real = window.AudioContext;
  media.getUserMedia = async c => { const s = await ask(c); window.mics.push(...s.getTracks()); return s; };
  window.AudioContext = class extends Real { constructor(...a) { super(...a); window.contexts.push(this); } };
};
/** `exam`: the one that has been chosen, null for a first visit. */
async function open({ exam = 'gese-7', ...options } = {}, quiet = /(?!)/) {
  const context = await browser.newContext({ acceptDownloads: true, ...options });
  if (exam) await prepare(context, exam);
  await context.addInitScript(watch);
  context.on('request', r => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
  const page = await context.newPage();
  page.on('pageerror', e => problems.push(String(e)));
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !quiet.test(`${m.text()} ${m.location().url}`)) problems.push(`${m.text()} ${m.location().url}`); });
  const tap = name => page.getByRole('button', { name, exact: true }).click();
/** The first time on the home page, this goes in through the door, as a person would. */
  const at = async route => { await page.goto(`${base}#/${route}`); await page.locator('h1').first().waitFor(); const door = page.locator(DOOR); if (await door.count()) { await tap('Open'); await door.click({ position: { x: 5, y: 5 } }); await door.waitFor({ state: 'detached' }); } };
  /** The clock of a practice starts a moment after the page. Moving the time before that would move nothing. */
  const running = () => page.waitForFunction(() => { const t = document.querySelector('.timer span')?.textContent; return t && !/^[54]:00$/.test(t); });
  const state = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const micOff = async () => { await page.waitForFunction(() => window.contexts.every(c => c.state === 'closed')); assert.ok(await page.evaluate(() => window.mics.every(t => t.readyState === 'ended')), 'microphone off'); };
  const hide = hidden => page.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  /** The way out at the end of an exercise, among the actions. The bar at the top has another. */
  const leave = name => page.locator('.session-actions').getByRole('button', { name: `Back to ${name}`, exact: true }).click();
  return { context, page, tap, leave, at, running, state, micOff, hide, says: t => page.getByRole('heading', { name: t }).waitFor() };
}
// The made-up content leaves some sounds out on purpose. The browser notes each as a 404.
const NO_SOUND = /404.*audio\/gese-7\/(stop-2|task-2-prompt|\w+-1-back)\.mp3/;

for (const [size, width, height] of SIZES) {
  const viewport = { width, height }, phone = size === 'phone';
  const fits = async (page, name, long = false) => {
    assert.deepEqual(await layoutFaults(page), [], `${size} ${name}`);
    if (!shots) return;
    mkdirSync(shots, { recursive: true });
    for (const t of ['light', 'dark']) { await page.evaluate(x => { document.documentElement.dataset.theme = x; }, t); await page.waitForTimeout(200); await page.screenshot({ path: `${shots}/${name}-${size}-${t}.png`, fullPage: long }); }
  };
  const speak = async (p, ms = 2600) => { await p.tap('Start speaking'); await p.says('Speak now. We are recording.'); await p.page.waitForTimeout(ms); };

  await step(`${size}: pages`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND);
    for (const r of ['home', 'exam', 'practise', 'my-topic', 'progress', 'settings', 'privacy', 'credits', 'practise/topic', 'practise/interactive', 'practise/conversation', 'practise/mock', 'practise/mock/x', 'nothing', 'practise/nothing', 'constructor']) { await p.at(r); await fits(p.page, r.replace('/', '-'), true); }
    await p.page.getByText('Page not found').first().waitFor();
    for (const t of ['Large', 'Larger']) { await p.at('settings'); await p.tap(t); for (const r of ['home', 'settings', 'practise/interactive', 'progress', 'my-topic']) { await p.at(r); assert.deepEqual(await layoutFaults(p.page), [], `${size} ${r} ${t}`); } }
    if (phone) { await p.page.setViewportSize({ width: 360, height: 640 }); for (const r of ['home', 'settings', 'exam', 'practise/conversation']) { await p.at(r); assert.deepEqual(await layoutFaults(p.page), [], `360 ${r}`); } }
    await p.context.close();
  });

  if (phone) await step(`${size}: no word is broken, and no full stop stands alone`, async () => {
    const DESKS = { 'languagecert-general': reads ? ['words', 'missing', 'texts', 'reading'] : [], 'ielts-ukvi': ukvi?.includes('reading') ? ['everyday', 'workplace', 'article', 'factual', 'research', 'argued'] : [], 'ise-2': ['reading', 'texts', 'sources', 'writing'], 'skills-b1': [...TIERS, 'sources', 'writing'], 'skills-b2': [...TIERS, 'sources', 'writing'] };
    for (const exam of ['gese-7', 'gese-5', 'gese-2', 'gese-3', 'ise-2', 'languagecert-b1', 'ielts-life-b1', 'languagecert-general', ...(academic ? ['languagecert-academic'] : []), ...(ukvi ? ['ielts-ukvi'] : []), ...(pte ? ['pte-academic'] : []), ...easy, ...(home ? ['pte-home-b1'] : []), ...(lower ? ['skills-b1'] : []), 'skills-b2']) {
      const p = await open({ viewport, hasTouch: true, isMobile: true, exam }, NO_SOUND), { page, tap } = p, sound = async (name, at) => { assert.deepEqual(await wordFaults(page), [], `${exam} ${at} ${name}`); assert.deepEqual(await layoutFaults(page), [], `${exam} ${at} ${name}`); }; let study = false;
      for (const text of ['Normal', 'Large', 'Larger']) { await page.setViewportSize(viewport); await p.at('settings'); await tap(text); for (const w of [320, 360, 375, 390]) { await page.setViewportSize({ width: w, height: 640 }); for (const r of ['home', 'practise', 'exam', 'choose']) { await p.at(r); await page.locator(r === 'home' ? '.card' : r === 'practise' ? '.doors' : 'h2, .topics').first().waitFor(); await sound(r, `${text} ${w}`); } } }
      await page.setViewportSize({ width: 320, height: 568 });
      for (const part of DESKS[exam] ?? []) {
        if (exam === 'ielts-ukvi' && study !== STUDIES.includes(part)) { await p.at('practise'); study = STUDIES.includes(part); const choice = page.getByRole('group', { name: 'Which reading' }).getByRole('button', { name: study ? 'Academic' : 'General Training' }); if (!await choice.count()) break; await choice.click(); }
        await p.at(`practise/${part}`); await tap('Start'); await page.locator('.desk').waitFor(); await sound(part, 'the text'); const other = page.locator('.sides button').last(); if (await other.count()) { await other.click(); await sound(part, 'the questions'); }
        await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await page.locator('.desk').waitFor({ state: 'detached' });
      }
      await p.context.close();
    }
  });

  // An address opened again takes a new entry in the browser's history, without a word to the page. A link to the page itself may do the same.
  await step(`${size}: the same address opened again`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone, exam: 'ise-2' }), { page, tap, says } = p, field = page.locator('.pad textarea'), hash = h => page.waitForFunction(h => location.hash === h, h), at = () => page.evaluate(() => history.state?.at);
    const again = async () => { const many = await page.evaluate(() => history.length); await page.goto(page.url()); assert.equal(await page.evaluate(() => history.length), many + 1); }, write = () => page.locator('main a[href="#/practise/writing"]').first().click(), here = () => page.getByRole('heading', { name: 'Writing', exact: true, level: 1 }).waitFor(), asks = () => page.getByRole('dialog', { name: 'Leave this practice?' });
    // Back from a text asks first, wherever the address was opened again: on the page above, or on this one.
    for (const [above, own] of [[1, 0], [0, 1], [2, 2]]) {
      await p.at('home'); await p.at('practise'); await says(/^Practise$/); const place = await at(); for (let i = 0; i < above; i++) { await again(); assert.equal(await at(), place); }
      await write(); await here(); for (let i = 0; i < own; i++) await again(); await tap('Start'); await field.fill('one two three'); assert.equal(await at(), place + 1);
      for (let i = 0; i < own; i++) await page.goBack(); await page.goBack(); await asks().waitFor(); await hash('#/practise/writing'); await tap('Stay'); assert.equal(await field.inputValue(), 'one two three');
      await page.goBack(); await asks().waitFor(); await hash('#/practise/writing'); await asks().getByRole('button', { name: 'Leave' }).click(); await hash('#/practise'); await says(/^Practise$/); assert.equal(await field.count(), 0);
    }
    // The way up goes past the second entry too, and works again afterwards.
    await p.at('home'); await p.at('practise'); await write(); await here(); await again(); await page.locator('nav.up a, .session-top button').first().click(); await hash('#/practise'); await says(/^Practise$/); await write(); await here(); await page.locator('nav.up a, .session-top button').first().click(); await hash('#/practise'); await says(/^Practise$/);
    // Where the entry is the same one and has only lost its note, it gets it back.
    const note = await page.evaluate(() => history.state); await page.evaluate(() => { history.replaceState(null, ''); dispatchEvent(new PopStateEvent('popstate')); }); assert.deepEqual(await page.evaluate(() => history.state), note);
    await p.context.close();
  });

  await step(`${size}: the credits`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }), { page } = p, scripts = [];
    page.on('request', r => scripts.push(r.url()));
    await p.at('settings'); assert.ok(!scripts.some(u => u.includes('CreditTabs')), 'the licences load only with their page');
    await page.getByRole('link', { name: 'Software, font and voice credits' }).click();
    const tab = name => page.getByRole('tab', { name, exact: true }), text = page.getByRole('region', { name: 'Licence text' }), tabs = page.getByRole('tab');
    const is = async (name, id) => {
      await page.locator('[role=tab][aria-selected=true]').filter({ hasText: name }).waitFor(); await page.getByRole('tabpanel', { name, exact: true }).getByRole('heading', { name, exact: true }).waitFor();
      if (id) assert.equal(new URL(page.url()).hash, `#/credits/${id}`);
      assert.equal(await page.locator('[role=tab][tabindex="0"]').count(), 1); assert.deepEqual(await layoutFaults(page), [], `${size} ${name}`);
      const [r, w] = await tab(name).evaluate(e => { const b = e.getBoundingClientRect(); return [[b.left, b.right], innerWidth]; }); assert.ok(r[0] >= 0 && r[1] <= w, `the tab ${name} is in view`);
    };
    await is('Preact'); await text.getByText('Jason Miller').waitFor();
    assert.ok(await page.locator('.nav a[aria-current]').filter({ hasText: 'Settings' }).count());
    // Each tab opens by tap, with its own text, and the page never scrolls sideways.
    const count = await tabs.count(); assert.ok(count >= 13);
    for (let i = 0; i < count; i++) { const name = await tabs.nth(i).textContent(); await (phone ? tabs.nth(i).tap() : tabs.nth(i).click()); await is(name); assert.equal(await text.count(), i < count - 1 ? 1 : 0); }
    // By keyboard: arrows go round, Home and End jump, Tab goes on to the page and into the licence.
    const [next, last] = phone ? ['ArrowRight', 'ArrowLeft'] : ['ArrowDown', 'ArrowUp'], focused = name => page.waitForFunction(n => document.activeElement?.role === 'tab' && document.activeElement.textContent === n, name);
    await page.keyboard.press(next); await is('Preact', 'preact'); await focused('Preact'); await page.keyboard.press(last); await is('Tools', 'tools');
    await page.keyboard.press('Home'); await is('Preact', 'preact'); await page.keyboard.press(next); await is('Young Serif', 'young-serif'); await focused('Young Serif'); await page.keyboard.press('End'); await is('Tools', 'tools'); await page.keyboard.press('Home'); await is('Preact', 'preact');
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.className), 'licence');
    await tab('ONNX Runtime').click(); await is('ONNX Runtime', 'onnxruntime'); await text.focus(); await page.keyboard.press('PageDown'); await page.waitForFunction(() => document.querySelector('.licence').scrollTop > 100);
    // Back leaves the page at once. An address opens its tab, and an unknown one the first.
    await page.goBack(); await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor();
    await p.at('credits/e5'); await is('E5 small', 'e5'); await p.at('credits/constructor'); await is('Preact');
    for (const t of ['Large', 'Larger']) { await p.at('settings'); await p.tap(t); await p.at('credits/onnxruntime'); await is('ONNX Runtime'); }
    await p.at('settings'); await p.tap('Normal');
    await p.at('credits/kokoro'); await is('Kokoro'); await fits(page, 'credits');
    await p.at('credits/tools'); await is('Tools'); await fits(page, 'credits-tools', true);
    // Without a connection, in a page that has never shown them.
    await page.evaluate(() => navigator.serviceWorker.ready); await p.context.setOffline(true); await page.goto(`${base}#/home`); await page.reload(); await p.at('credits/moonshine'); await is('Moonshine'); await text.getByText('Useful Sensors').waitFor();
    await p.context.close();
  });

  await step(`${size}: the colours`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone, colorScheme: 'light', exam: null }, NO_SOUND), { page, tap } = p;
    const look = () => page.evaluate(() => { const d = document.documentElement.dataset; return [d.theme, document.querySelector('meta[name=theme-color]').content, getComputedStyle(document.body).backgroundColor].join(' '); });
    const is = { dark: '#20142c rgb(32, 20, 44)', light: '#f8eff0 rgb(248, 239, 240)' }, now = async v => { await page.waitForFunction(v => document.documentElement.dataset.theme === v, v); assert.equal(await look(), `${v} ${is[v]}`); };
    // Until something is chosen, light or dark comes from the device, also when it changes while the app is open.
    await p.at('settings'); await now('light'); await page.emulateMedia({ colorScheme: 'dark' }); await now('dark'); assert.equal(await p.state(), null);
    await page.emulateMedia({ colorScheme: 'light' }); await now('light'); await tap('Dark'); await now('dark'); await page.reload(); await now('dark'); await fits(page, 'settings-dark', true); await tap('Same as this device'); await now('light');
    assert.equal(await page.getByText(/Purple and amber|Blue-green/).count(), 0); await tap('Light'); await page.emulateMedia({ colorScheme: 'dark' }); await now('light');
    // The right colours from the very first moment, before the app itself has loaded. Settings that still name a set of colours count too, and the name does nothing.
    for (const [settings, v] of [[{ palette: 'b', theme: 'light' }, 'light'], [{ theme: 'light' }, 'light'], [{ theme: 'system' }, 'dark'], [{ palette: 'b', theme: 'system' }, 'dark']]) {
      const old = await p.state(), q = await open({ viewport, colorScheme: 'dark' }, NO_SOUND), early = q.page; let go; const held = new Promise(r => { go = r; });
      await q.context.addInitScript(([k, x]) => localStorage.setItem(k, JSON.stringify(x)), [KEY, { ...old, settings: { examDate: null, text: 'normal', ...settings } }]); await early.route(/assets\/index-[^/]*\.js$/, async x => { await held; await x.continue(); }); await early.goto(`${base}#/settings`, { waitUntil: 'commit' });
      await early.waitForFunction(() => document.body && document.styleSheets.length && getComputedStyle(document.body).backgroundColor !== 'rgba(0, 0, 0, 0)'); assert.equal(await early.locator('h1').count(), 0, 'the app has not started');
      assert.equal(await early.evaluate(() => { const d = document.documentElement.dataset; return [d.theme, document.querySelector('meta[name=theme-color]').content, getComputedStyle(document.body).backgroundColor].join(' '); }), `${v} ${is[v]}`); go(); await early.locator('h1').waitFor(); await q.context.close();
    }
    await p.context.close();
  });

  await step(`${size}: the entrance`, async () => {
    const door = page => page.locator(DOOR), gone = (page, timeout = 5000) => page.waitForFunction(() => !document.querySelector('.entrance'), null, { timeout }), skipped = async page => { await gone(page); const ms = await page.evaluate(() => window.faded - window.used); assert.ok(ms >= 0 && ms < 250, `skipped after ${ms} ms`); }, focus = page => page.evaluate(() => document.activeElement?.closest('main') ? document.activeElement.tagName : null);
    const flags = page => page.evaluate(() => [localStorage.getItem('speakeasy:been'), sessionStorage.getItem('speakeasy:in')]);
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, tap } = p;
    // The first visit: it waits for a tap. The page is there already, and a screen reader starts on it.
    await page.goto(base); await page.getByRole('button', { name: 'Open', exact: true }).waitFor(); await page.waitForTimeout(400); assert.deepEqual(await layoutFaults(page), []); if (shots) await page.screenshot({ path: `${shots}/entrance-${size}.png` });
    assert.equal(await focus(page), 'H1'); assert.equal(await page.getByRole('heading', { name: 'Speakeasy' }).count(), 1); assert.deepEqual(await flags(page), [null, null]); await page.reload(); await tap('Open'); await page.locator('.entrance[data-step=open]').waitFor();
    await gone(page); assert.deepEqual(await flags(page), ['1', '1']); assert.ok(await page.evaluate(() => !document.documentElement.classList.contains('outside'))); await page.getByRole('link', { name: 'Choose my topic' }).click(); await p.says('My topic');
    await p.page.goto(base); await p.says('Speakeasy'); await page.reload(); await p.says('Speakeasy'); assert.equal(await door(page).count(), 0, 'once for each visit');
    // A later visit: short, by itself, and gone with a tap.
    const later = await p.context.newPage(); await later.goto(base); await door(later).waitFor({ timeout: 2000 }); assert.equal(await later.getByRole('button', { name: 'Open', exact: true }).count(), 0); await gone(later); await later.close();
    const hasty = await p.context.newPage(); await hasty.goto(base, { waitUntil: 'commit' }); await door(hasty).waitFor({ timeout: 5000 }); await hasty.mouse.click(20, 20); await skipped(hasty); await hasty.close();
    // Straight to somewhere else: no entrance, not even when the home page comes later.
    const deep = await open({ viewport }, NO_SOUND); await deep.page.goto(`${base}#/practise/topic`); await deep.says(/^Topic$/); assert.equal(await door(deep.page).count(), 0); await deep.page.getByRole('link', { name: 'Home' }).first().click(); await deep.says('Speakeasy'); assert.equal(await door(deep.page).count(), 0); await deep.context.close();
    // A second tap skips the rest. So does every key: Enter opens, the others go straight to the page.
    for (const how of ['tap', 'Tab', 'Escape', 'Enter']) {
      const q = await open({ viewport }, NO_SOUND); await q.page.goto(base); await q.page.getByRole('button', { name: 'Open', exact: true }).waitFor(); const { keyboard } = q.page;
      if (how === 'tap') { await q.tap('Open'); await q.page.mouse.click(10, 10); await skipped(q.page); }
      else { await keyboard.press(how); if (how === 'Enter') { await q.page.locator('.entrance:not([data-step=shut])').waitFor(); await keyboard.press('Escape'); } await skipped(q.page); if (how === 'Tab') assert.equal(await q.page.evaluate(() => document.activeElement.closest('.frame') !== null && document.activeElement.tagName), 'A'); else assert.equal(await focus(q.page), 'H1'); }
      await q.context.close();
    }
    // Less movement: a still picture, gone at once with a tap. Later visits show it already open, for a moment.
    const still = await open({ viewport, reducedMotion: 'reduce' }, NO_SOUND), moves = page => page.evaluate(() => document.querySelector('.entrance').getAnimations({ subtree: true }).map(a => a.animationName).filter(n => n !== 'leave')); await still.page.goto(base); await still.page.getByRole('button', { name: 'Open', exact: true }).waitFor(); assert.deepEqual(await moves(still.page), []); await still.tap('Open'); await skipped(still.page);
    const next = await still.context.newPage(); await next.goto(base); await next.locator('.entrance.opened').waitFor(); assert.deepEqual(await moves(next), []); await gone(next, 2500); await still.context.close();
    await p.context.close();
  });

  await step(`${size}: the opening as chosen`, async () => {
    const kinds = () => { window.kinds = []; new MutationObserver(() => { const c = document.querySelector('.entrance')?.classList; for (const k of ['first', 'again']) if (c?.contains(k) && !window.kinds.includes(k)) window.kinds.push(k); }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); };
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, context } = p, door = q => q.locator(DOOR), button = q => q.getByRole('button', { name: 'Open', exact: true }), pressed = v => page.locator('.setting', { hasText: 'Opening animation' }).getByRole('button', { name: v, exact: true });
    await context.addInitScript(kinds); await p.at('settings'); assert.equal(await pressed('Short').getAttribute('aria-pressed'), 'true');
    // In full: like a first visit in each new tab, but neither again nor after a reload in this one.
    await pressed('Full').click(); assert.equal((await p.state()).settings.opening, 'full'); await page.reload(); await p.says('Settings'); assert.equal(await pressed('Full').getAttribute('aria-pressed'), 'true'); await pressed('Full').scrollIntoViewIfNeeded(); await fits(page, 'settings-opening', true);
    let been = null; for (const reducedMotion of ['no-preference', 'no-preference', 'reduce']) {
      const q = await context.newPage(); await q.emulateMedia({ reducedMotion }); await q.goto(base); await button(q).waitFor(); assert.deepEqual(await q.evaluate(() => [localStorage.getItem('speakeasy:been'), sessionStorage.getItem('speakeasy:in')]), [been, null]); been = '1';
      if (reducedMotion === 'reduce') assert.equal(await door(q).evaluate(e => e.getAnimations({ subtree: true }).length), 0); await button(q).click(); await door(q).waitFor({ state: 'detached' }); assert.deepEqual(await q.evaluate(() => window.kinds), ['first'], 'never the short one, not even for a moment');
      await q.reload(); await q.locator('h1').waitFor(); assert.equal(await door(q).count(), 0); await q.getByRole('link', { name: 'Choose my topic' }).click(); await q.getByRole('link', { name: 'Home' }).first().click(); await q.getByRole('heading', { name: 'Speakeasy' }).waitFor(); assert.equal(await door(q).count(), 0); await q.close();
    }
    // Off: nothing at all, and no drawing is loaded for it.
    await pressed('Off').click(); { const q = await context.newPage(); await q.goto(base); await q.getByRole('heading', { name: 'Speakeasy' }).waitFor(); assert.deepEqual(await q.evaluate(() => [window.kinds, document.documentElement.dataset.entrance ?? null, document.querySelector('meta[name=entrances]').content.split(' ').map(w => w.split(':')[1]).filter(f => performance.getEntriesByType('resource').some(r => r.name.endsWith(f))).length]), [[], null, 0]); await q.close(); }
    // Back to the usual: short on a later visit. Deleting everything makes it a first visit again.
    await pressed('Full').click(); await p.tap('Delete everything'); await page.locator('dialog').getByRole('button', { name: 'Delete everything' }).click(); await page.getByText('Everything has been deleted.').waitFor(); assert.equal(await pressed('Short').getAttribute('aria-pressed'), 'true'); assert.equal((await p.state()).settings.opening, 'short');
    for (const kind of ['first', 'again']) { const q = await context.newPage(); await q.goto(base); await door(q).waitFor(); if (kind === 'first') await button(q).click(); await door(q).waitFor({ state: 'detached' }); assert.deepEqual(await q.evaluate(() => window.kinds), [kind]); await q.close(); }
    await context.close();
  });

  await step(`${size}: every entrance`, async () => {
    const ways = readFileSync(join(out, 'index.html'), 'utf8').match(/name="entrances" content="([^"]+)"/)[1].split(' ').map(w => w.split(':')), early = ways.map(([, f]) => `/${f}`);
    for (const [i, [name]] of ways.entries()) for (const how of ['tap', 'keyboard']) {
      const loaded = new Set(), p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, context } = p, note = () => page.evaluate(() => localStorage.getItem('speakeasy:entrance'));
      page.on('request', r => { const f = new URL(r.url()).pathname; if (early.includes(f)) loaded.add(f); }); // the service worker stores the others later
      await context.addInitScript(r => { Math.random = () => r; }, (i + 0.5) / ways.length); await page.goto(base); await page.locator(`.entrance.${name} .guest`).waitFor({ state: 'attached' }); assert.equal(await note(), name);
      assert.deepEqual([...loaded], [early[i]], 'only this drawing is loaded'); if (shots && how === 'tap') { await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/entrance-${name}-${size}.png` }); }
      // It ends with the bar in the street exactly over the bar of the page: the same picture, so nothing jumps.
      await page.evaluate(() => { const real = setTimeout; window.setTimeout = (f, t, ...a) => real(f, t === 1480 ? 6000 : t, ...a); }); if (how === 'tap') await p.tap('Open'); else await page.keyboard.press('Enter'); await page.locator('.entrance.go').waitFor(); await page.waitForFunction(() => { const a = document.querySelector('.entrance .walk').getAnimations(); return a.length && a.every(x => x.playState === 'finished'); });
      const [street, home] = await page.evaluate(() => ['.entrance .inside', '.scene'].map(s => [...document.querySelectorAll(`${s} .sitter path`)].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }).flat())); assert.ok(street.length === home.length && street.every((v, i) => Math.abs(v - home[i]) < 1.5), `${name} ${street} ${home}`);
      await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.entrance')); await page.getByRole('link', { name: 'Choose my topic' }).click(); await p.says('My topic');
      // The next visit hides the bar in something else, whatever chance says.
      if (how === 'tap') { const again = await context.newPage(); await again.goto(base); await again.locator(`${DOOR}.again`).waitFor(); assert.ok(!(await again.locator(DOOR).getAttribute('class')).split(' ').includes(name)); await again.waitForFunction(() => !document.querySelector('.entrance')); }
      await context.close();
    }
    // A drawing that does not come holds nobody up.
    const lost = await open({ viewport }, /Failed to load resource|preload/i); await lost.page.route(u => early.some(f => u.pathname === f), r => r.abort()); await lost.page.goto(base); await lost.page.waitForFunction(() => !document.querySelector('.entrance')); await lost.page.getByRole('link', { name: 'Choose my topic' }).click(); await lost.says('My topic'); await lost.context.close();
  });

  await step(`${size}: a tap on the cat`, async () => {
    const boxes = () => { const r = [...document.querySelectorAll('.scene .a-cat')].map(e => e.getBoundingClientRect()), side = (f, k) => f(...r.map(b => b[k])); return { x: (side(Math.min, 'left') + side(Math.max, 'right')) / 2, y: (side(Math.min, 'top') + side(Math.max, 'bottom')) / 2, w: side(Math.max, 'right') - side(Math.min, 'left') }; };
    const kept = () => [location.hash, scrollY, history.length, document.querySelector('.frame') === window.frame, JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), document.documentElement.className];
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, context } = p, door = page.locator('.entrance'), gone = () => door.waitFor({ state: 'detached' }), cat = () => page.evaluate(boxes), press = async (dx = 0) => { const c = await cat(); await (phone ? page.touchscreen.tap(c.x + dx, c.y) : page.mouse.click(c.x + dx, c.y)); }, note = () => page.evaluate(() => { window.frame = document.querySelector('.frame'); });
    await context.addInitScript(() => { const real = setTimeout; window.setTimeout = (f, t, ...a) => real(f, t === 1480 ? window.long ?? t : t, ...a); });
    let before = '';
    for (const [route, scroll] of [['home', 30], ['my-topic', 20], ['exam', 25], ['progress', 0], ['privacy', 15], ['nothing-here', 0]]) {
      await p.at(route); await page.locator('.scene .a-cat').first().waitFor({ state: 'attached' }); if (route === 'my-topic') { await page.getByLabel('Topic', { exact: true }).fill('Fake topic'); await page.waitForTimeout(700); }
      await page.evaluate(y => { scrollTo(0, y); window.long = 60000; }, scroll); await note(); const was = await page.evaluate(kept), page_ = await page.locator('.scene').ariaSnapshot(); assert.equal(page_.trim(), '', 'nothing to hear about it');
      // It ends with the whole drawing exactly where the page has it, both behind the disguise and close by.
      await press(); await page.locator('.encore.go').waitFor(); await page.waitForFunction(() => { const a = ['.walk', '.close'].flatMap(s => document.querySelector(`.encore ${s}`).getAnimations()); return a.length > 1 && a.every(x => x.playState === 'finished'); });
      const off = await page.evaluate(() => { const at = s => [...document.querySelectorAll(`${s} :is(path, circle, ellipse, use)`)].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), own = at('.frame .scene'); return ['.close', '.inside .art'].map(s => { const c = at(s); return c.length < own.length ? 999 : Math.max(...own.flatMap((r, i) => r.map((v, k) => Math.abs(v - c[i][k])))); }); });
      assert.ok(off.every(d => d < 1), `${route} ${off}`); assert.equal(await door.getAttribute('aria-hidden'), 'true'); assert.equal(await door.locator('button, a, [tabindex]').count(), 0);
      const name = (await door.getAttribute('class')).split(' ')[3]; assert.notEqual(name, before); before = name;
      await page.keyboard.press('Escape'); await gone(); assert.deepEqual(await page.evaluate(kept), was, route); if (route === 'my-topic') assert.equal(await page.getByLabel('Topic', { exact: true }).inputValue(), 'Fake topic');
    }
    // By itself it is over soon. A double tap plays it once, and a later tap skips it. The page stays where it is meanwhile.
    await p.at('home'); await page.evaluate(() => { window.long = undefined; window.plays = 0; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.querySelector?.('.encore')) window.plays++; }).observe(document.body, { childList: true }); }); await note(); const was = await page.evaluate(kept);
    await press(); await press(); await page.locator('.encore.go').waitFor(); if (!phone) await page.mouse.wheel(0, 300); await gone(); assert.equal(await page.evaluate(() => window.plays), 1); assert.deepEqual(await page.evaluate(kept), was);
    await page.evaluate(() => { window.long = 60000; }); await press(); await page.locator('.encore.go').waitFor(); await page.waitForTimeout(450); await page.mouse.click(5, 5); await gone();
    // The cat only, and a finger's width around a small one.
    const { w } = await cat(); await press(Math.max(w, 64) / 2 + 4); await page.waitForTimeout(500); assert.equal(await door.count(), 0); await press(Math.max(w, 64) / 2 - 2); await page.locator('.encore').waitFor(); await page.evaluate(() => { location.hash = '#/progress'; }); await gone(); await p.says('Progress');
    // Nothing in a practice.
    await p.at('practise/interactive'); await page.getByLabel(/Fake situation 1/).check(); await p.tap('Start without recording'); await page.locator('.session .scene .a-cat').first().waitFor({ state: 'attached' }); await press(); await page.waitForTimeout(500); assert.equal(await door.count(), 0); await context.close();
    // Less movement: a still picture for a moment. The setting for the opening has no say.
    const still = await open({ viewport, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce' }, NO_SOUND); await still.at('progress'); const c = await still.page.evaluate(boxes); await still.page.mouse.click(c.x, c.y); await still.page.locator('.encore.opened[data-step=open]').waitFor();
    assert.deepEqual(await still.page.evaluate(() => document.querySelector('.encore').getAnimations({ subtree: true }).map(a => a.animationName).filter(n => n !== 'leave' && n !== 'show')), []); await still.page.locator('.entrance').waitFor({ state: 'detached' }); await still.context.close();
    // A drawing that does not come: nothing happens, now and at the next tap.
    const lost = await open({ viewport }, /Failed to load resource|preload/i); await lost.at('progress'); const files = readFileSync(join(out, 'index.html'), 'utf8').match(/name="entrances" content="([^"]+)"/)[1].split(' ').map(x => `/${x.split(':')[1]}`); await lost.context.route(u => files.includes(u.pathname), r => r.abort()); const at = await lost.page.evaluate(boxes);
    for (let i = 0; i < 2; i++) { await lost.page.mouse.click(at.x, at.y); await lost.page.waitForTimeout(400); assert.equal(await lost.page.locator('.entrance').count(), 0); } await lost.page.getByRole('link', { name: 'Settings' }).first().click(); await lost.says('Settings'); await lost.context.close();
  });

  await step(`${size}: many taps on the cat`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, context } = p, where = () => page.evaluate(() => { const r = document.querySelector('.frame > .scene .a-cat').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await context.addInitScript(tapsNoted); let seed = 7; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const route of ['home', 'my-topic', 'progress', 'exam', 'privacy']) {
      await p.at(route); await page.waitForTimeout(500); await page.evaluate(() => { scrollTo(0, 10); window.taps.length = 0; }); const at = await where();
      for (let i = 0; i < 14; i++) { const [x, y] = [at[0] + dice() * 30 - 15, at[1] + dice() * 30 - 15]; await (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)); await page.waitForTimeout([60, 300, 700, 1300, 1600, 1750, 1900, 2300][Math.floor(dice() * 8)] + dice() * 100); }
      await page.locator('.entrance').waitFor({ state: 'detached' }); const taps = await page.evaluate(() => window.taps.splice(0)); assert.equal(taps.length, 14); assert.deepEqual(tapFaults(taps), [], route); assert.ok(taps.some(t => t.want === 'play')); assert.equal(await page.evaluate(() => location.hash), `#/${route}`);
    }
    // The toolbar of a phone changes the height only, and the drawing stays where it is: it plays on. Another width ends it.
    await p.at('progress'); await page.setViewportSize({ width, height: height + 60 }); const at = await where(), encore = page.locator('.encore'), click = () => page.mouse.click(...at); await page.waitForTimeout(300); await click(); await page.locator('.encore.go').waitFor(); await page.setViewportSize({ width, height }); await page.waitForTimeout(150); assert.equal(await encore.count(), 1); await encore.waitFor({ state: 'detached' });
    await click(); await page.locator('.encore.go').waitFor(); await page.setViewportSize({ width: width - 40, height }); await page.waitForTimeout(150); assert.equal(await encore.count(), 0); await page.setViewportSize({ width, height });
    // A tap that skips it does not reach what lies below it. A tap on the page while it fades does.
    await p.at('home'); const link = await page.getByRole('link', { name: 'Choose my topic' }).boundingBox(), spot = await where(), [lx, ly] = [link.x + link.width / 2, link.y + link.height / 2], on = (x, y) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    await on(...spot); await page.locator('.encore.go').waitFor(); await page.waitForTimeout(450); await on(lx, ly); await encore.waitFor({ state: 'detached' }); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => location.hash), '#/home');
    await on(...spot); await page.evaluate(() => new Promise(r => { const o = new MutationObserver(() => { if (document.querySelector('.encore.over')) { o.disconnect(); r(); } }); o.observe(document, { subtree: true, childList: true, attributes: true }); })); await on(lx, ly); await p.says('My topic'); await context.close();
    // The pictures hang, then fail, then come: the cat is not dead for good.
    const files = readFileSync(join(out, 'index.html'), 'utf8').match(/name="entrances" content="([^"]+)"/)[1].split(' ').map(x => `/${x.split(':')[1]}`), q = await open({ viewport, serviceWorkers: 'block' }, /Failed to load resource|preload|Service Worker registration blocked/i); let how = 'hang'; await q.context.route(u => files.includes(u.pathname), r => (how === 'hang' ? undefined : how === 'fail' ? r.abort() : r.continue()));
    await q.at('progress'); const cat = await q.page.evaluate(() => { const r = document.querySelector('.scene .a-cat').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), plays = async () => { await q.page.mouse.click(...cat); return q.page.locator('.encore').waitFor({ timeout: 1800 }).then(() => true, () => false); };
    for (how of ['hang', 'fail']) for (let i = 0; i < 2; i++) assert.equal(await plays(), false, how); how = 'come'; await q.page.waitForTimeout(5000); for (let i = 0; i < 4; i++) { assert.ok(await plays(), `tap ${i} after it came back`); await q.page.locator('.encore').waitFor({ state: 'detached' }); } await q.context.close();
  });

  await step(`${size}: the lamp turns to whoever speaks`, async () => {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const p = await open({ viewport, hasTouch: phone, isMobile: phone, reducedMotion }, NO_SOUND), { page, tap } = p, lean = () => page.evaluate(() => Number(document.querySelector('.table g[transform^=rotate]').getAttribute('transform').match(/-?[\d.]+/)[0]));
      await p.at('practise/interactive'); await page.getByLabel(/Fake situation 1/).check(); await page.waitForTimeout(300); await tap('Start without recording'); await page.getByText('Examiner is speaking').waitFor(); assert.equal(await lean(), 12.5);
      await page.evaluate(() => { window.leans = []; const g = document.querySelector('.table g[transform^=rotate]'); new MutationObserver(() => window.leans.push(Number(g.getAttribute('transform').match(/-?[\d.]+/)[0]))).observe(g, { attributes: true, attributeFilter: ['transform'] }); });
      await tap('Start speaking'); await page.waitForFunction(() => window.leans.at(-1) === -12.5); const steps = await page.evaluate(() => window.leans); if (reducedMotion === 'reduce') assert.equal(steps.length, 1, 'no movement'); else assert.ok(steps.length > 3 && steps.every(x => Math.abs(x) < 15), `it swings: ${steps}`);
      await p.context.close();
    }
  });

  await step(`${size}: topic, with a microphone`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, tap } = p;
    await p.at('home'); await page.getByRole('link', { name: 'Choose my topic' }).click(); await p.says('My topic');
    await page.getByLabel('Topic', { exact: true }).fill('My old school'); await page.getByText('This may belong to “Education”').waitFor(); await page.getByLabel('Topic', { exact: true }).fill('Keeping bees');
    await page.getByLabel('Point 1', { exact: true }).fill('I started to keep bees when I was twelve years old with my grandfather'); await page.getByText('This looks like a full sentence').waitFor(); await fits(page, 'my-topic-hints', true);
    await page.getByLabel('Point 1', { exact: true }).fill('first hive, age 12'); await page.getByLabel('Point 1', { exact: true }).press('Enter'); await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Point 2'); await page.keyboard.type('honey');
    assert.deepEqual(g7(await p.state()).topic.points, ['first hive, age 12', 'honey']); await page.reload(); assert.equal(await page.getByLabel('Point 2', { exact: true }).inputValue(), 'honey');
    await page.getByRole('link', { name: 'Practise my topic' }).click(); assert.ok(await page.getByLabel(/Keeping bees/).isChecked()); assert.equal(await page.evaluate(() => window.mics.length), 0, 'nothing is recorded before a tap');
    await tap('Start and record'); await p.says('Talk about your topic'); await page.getByText('first hive, age 12').waitFor(); assert.equal(await page.evaluate(() => window.mics.length), 0); await fits(page, 'topic-ready');
    await speak(p); assert.ok(await page.locator('meter').evaluate(m => m.isConnected)); await fits(page, 'topic-speaking'); assert.ok(await page.evaluate(() => window.mics.at(-1).readyState === 'live'));
    await tap('Stop for a question'); await p.says('Talk about your topic'); await p.micOff(); await page.locator('.examiner').waitFor();
    // One line has no sound: its words are shown instead. The others hide theirs until asked.
    for (let i = 0; i < 3; i++) { await speak(p, 1500); await tap('Stop for a question'); await p.says('Talk about your topic'); await p.micOff(); await page.waitForTimeout(150); const words = await page.locator('.examiner .says').count(), none = await page.getByText('The sound is not available').count(); assert.equal(words, none); if (!none) { await tap('Show the words'); assert.match(await page.locator('.says').textContent(), /Fake examiner line stop-[13]/); await tap('Hide the words'); assert.equal(await page.locator('.says').count(), 0); await tap('Listen again'); } else { assert.match(await page.locator('.says').textContent(), /stop-2/); await fits(page, 'sound-missing'); } }
    await speak(p, 1500); await tap('Finish'); await p.says('How did it go?'); await p.micOff();
    assert.equal(await page.locator('audio').count(), 5); assert.ok(await page.locator('audio').first().evaluate(async a => { if (a.readyState < 1) await new Promise(r => a.addEventListener('loadedmetadata', r, { once: true })); return a.duration > 2 && a.duration < 5; }), 'the recording has its length');
    assert.ok(await page.locator('audio').first().evaluate(async a => { a.muted = true; await a.play(); await new Promise(r => setTimeout(r, 300)); const ok = a.currentTime > 0; a.pause(); return ok; }), 'and plays');
    assert.equal(await page.getByText('Fake model answer').count(), 0, 'the model comes after the checklist'); await page.getByLabel('Fake topic check 1').check(); await fits(page, 'review-topic');
    const one = g7(await p.state()).practices[0]; assert.equal(one.turns, 5); assert.ok(one.secs > 6 && one.secs < 25); await tap('Save and see a model answer'); await page.getByText('Fake model answer for the topic.').waitFor(); await page.getByText('Fake topic phrase 1').waitFor(); await fits(page, 'review-topic-model');
    const two = g7(await p.state()).practices[0]; assert.equal(two.ticked.length, 1); assert.equal(two.missed.length, 3); assert.doesNotMatch(JSON.stringify(await p.state()), /blob:|wav|audio/i);
    const loads = u => new Promise(r => { const a = new Audio(u); a.onloadedmetadata = () => r(true); a.onerror = () => r(false); }), url = await page.locator('audio').first().getAttribute('src'); assert.equal(await page.evaluate(loads, url), true); await p.leave('Practise'); await p.says('Practise'); for (let i = 0; i < 20 && await page.evaluate(loads, url); i++) await page.waitForTimeout(50); /* it goes a frame after the new page is there */ assert.equal(await page.evaluate(loads, url), false, 'the recording is gone'); assert.ok(problems.splice(0).every(x => x.includes('ERR_FILE_NOT_FOUND'))); // the failed look for it is noted as an error
    await page.goBack(); await p.says(/^Topic$/); assert.equal(await page.locator('audio').count(), 0);
    await p.context.close();
  });

  await step(`${size}: interactive, with a microphone`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, tap } = p;
    await p.at('practise/interactive'); await page.getByLabel(/Fake situation 1/).check(); await page.waitForTimeout(300); await tap('Start and record'); await p.says('Listen'); await page.getByText('Examiner is speaking').waitFor(); assert.equal(await page.locator('.says').count(), 0, 'the words are hidden'); await fits(page, 'interactive-listen');
    await tap('Show the words'); await page.getByText('Fake prompt 1.').waitFor(); await fits(page, 'interactive-words'); await speak(p); await tap('I have finished speaking'); await p.says('What did you ask about?'); await p.micOff(); await fits(page, 'interactive-choose');
    await tap('fake thing 2'); await p.says('Listen'); await page.getByText('is speaking').waitFor(); await tap('Show the words'); await page.getByText('Fake examiner line task-1-reply-2.').waitFor();
    await speak(p, 1500); await tap('I have finished speaking'); await page.getByRole('button', { name: 'fake thing 2 (already asked)' }).click(); await tap('Show the words'); await page.getByText(/Fake examiner line task-1-other-[12]/).waitFor();
    await speak(p, 1500); await tap('I have finished speaking'); await tap('Something else'); await tap('Show the words'); await page.getByText(/task-1-other-[12]/).waitFor(); await tap('Finish'); await p.says('How did it go?');
    await tap('Save and see a model answer'); await page.getByText('Fake question 6?').waitFor(); await page.getByText('Fake turn 8.').waitFor(); await fits(page, 'review-interactive'); assert.deepEqual(g7(await p.state()).practices[0].about, ['task-1']); await tap('Practise again'); await p.says(/^Interactive$/);
    await p.context.close();
  });

  await step(`${size}: conversation, without a microphone`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, tap } = p;
    const aloud = async (ms = 1500) => { await tap('Start speaking'); await p.says('Speak aloud now'); await page.waitForTimeout(ms); await tap('I have finished speaking'); await p.says('What next?'); };
    await p.at('practise/conversation'); await tap('Start without recording'); await p.says('Your turn: answer'); await aloud(4000); await fits(page, 'conversation-next'); await tap('I asked a question back'); await aloud(); assert.equal(await page.getByRole('button', { name: 'I asked a question back' }).count(), 0, 'once for each question');
    for (let i = 0; i < 3; i++) { await tap('Next question'); await aloud(200); } await page.getByRole('button', { name: 'I asked a question back' }).waitFor(); await tap('Finish'); await p.says('How did it go?'); assert.equal(await page.locator('audio').count(), 0); await page.getByText('Not recorded').first().waitFor();
    await tap('Save and see a model answer'); await page.getByText(/^Fake model answer for/).first().waitFor(); assert.equal(await page.evaluate(() => window.mics.length + window.contexts.length), 0, 'the microphone was never asked for'); await fits(page, 'review-conversation', true);
    const about = g7(await p.state()).practices[0].about; assert.equal(about.filter(a => !/-\d$/.test(a)).length, 1); assert.equal(about.filter(a => /-\d$/.test(a)).length, 2);
    await p.leave('Practise'); await p.at('progress'); await page.getByText('of speaking in 1 practice').waitFor(); await fits(page, 'progress-used', true); await p.at('home'); await page.locator('.install').waitFor(); await fits(page, 'home-used', true); await p.context.close();
  });
  await examsAt({ step, open, fits, size, viewport, phone, heard, reads, writes, ukvi, academic, pte, home, easy, lower });
  if (pte) { await itemsAt({ step, open, fits, size, viewport, phone }); await timedAt({ step, open, fits, size, viewport, phone, out }); await earAt({ step, open, fits, size, viewport, phone, site, asked, out }); }
  if (home) { await homeAt({ step, open, fits, size, viewport, phone }); await homeMockAt({ step, open, fits, size, viewport, phone }); }
  if (easy.length && home) await easyAt({ step, open, fits, size, viewport, phone, levels: easy });
  await scriptedAt({ step, open, fits, size, viewport, phone });
  for (const exam of ['gese-2', 'gese-3']) await beginnerAt({ step, open, fits, size, viewport, phone, exam });
  await partnerAt({ step, open, fits, size, viewport, phone });
  await aloudAt({ step, open, fits, size, viewport, phone, heard, reads, writes });
  if (ukvi) await cardsAt({ step, open, fits, size, viewport, phone, pens: ukvi.includes('writing'), hears: ukvi.includes('listening'), reads: ukvi.includes('reading') });
  await computerAt({ step, open, fits, size, viewport, phone });
  await tiersAt({ step, open, fits, size, viewport, phone });
  if (lower) await levelsAt({ step, open, fits, size, viewport, phone });
  await twiceAt({ step, open, fits, size, viewport, phone });
  if (lower) await listsAt({ step, open, fits, size, viewport, phone });
  if (ukvi) await lettersAt({ step, open, fits, size, viewport, phone, pens: ukvi.includes('writing'), hears: ukvi.includes('listening'), reads: ukvi.includes('reading') });
  if (ukvi?.includes('listening')) await onceAt({ step, open, fits, size, viewport, phone, reads: ukvi.includes('reading') });
  if (ukvi?.includes('reading')) await sectionsAt({ step, site, open, fits, size, viewport, phone, pens: ukvi.includes('writing'), hears: ukvi.includes('listening') });
  await scholarAt({ step, open, fits, size, viewport, phone, academic });
  if (ukvi?.includes('reading')) await academicAt({ step, open, fits, size, viewport, phone, pens: ukvi.includes('writing') });
  await skillsAt({ step, open, fits, size, viewport, phone });
  if (heard) await listenAt({ step, open, fits, size, viewport, phone, reads, writes });
  if (academic?.includes('listening')) await scholarListenAt({ step, open, fits, size, viewport, phone });
  await readAt({ step, open, fits, size, viewport, phone, reads, writes });
  await figuresAt({ step, open, fits, size, viewport, phone, writes, whole: writes && heard && reads });
  if (writes && heard && ['listening', 'reading', 'writing'].every(x => ukvi?.includes(x))) await wholeAt({ step, open, fits, size, viewport, phone });
  if (reads) await writeAt({ step, open, fits, size, viewport, phone, writes });
  await mockAt({ step, open, fits, size, viewport, phone });
  await generalAt({ step, open, fits, size, viewport, phone, asked, W });
  await mixAt({ step, open, fits, size, viewport, phone, W });
}

const small = { viewport: { width: 375, height: 812 } };
await generalOnce({ step, open, small, site, asked, W, checks, base });
await mockOnce({ step, open, small, shots });
await step('time runs out, with and without a recording', async () => {
  const p = await open(small, NO_SOUND), { page, tap } = p; await page.clock.install();
  await p.at('practise/topic'); await tap('Start without recording'); await p.says('Talk about your topic'); await p.running(); await page.clock.fastForward(241_000); await page.getByText('One minute left.').waitFor(); await tap('Start speaking'); await p.says('Speak aloud now'); await page.clock.fastForward(60_000); await page.getByText('Time is up. Finish your sentence.').waitFor(); if (shots) await page.screenshot({ path: `${shots}/time-late.png` });
  await page.clock.fastForward(16_000); await p.says('Time is up'); await tap('See how it went'); await p.says('How did it go?'); assert.ok(Math.abs(g7(await p.state()).practices[0].secs - 76) < 4);
  await p.at('practise/interactive'); await tap('Start and record'); await page.locator('.turn').waitFor(); await p.running(); await page.clock.fastForward(237_500); await tap('Start speaking'); await p.says('Speak now'); await p.says('Time is up'); await p.micOff(); await tap('See how it went'); const { secs } = g7(await p.state()).practices[1]; assert.ok(secs > 14 && secs < 17, `stops by itself after ${secs}`);
  await p.context.close();
});
await step('the microphone goes off when the page is hidden, left or fails', async () => {
  const p = await open(small, NO_SOUND), { page, tap } = p;
  await p.at('practise/interactive'); await tap('Start and record'); await tap('Start speaking'); await p.says('Speak now'); await page.waitForTimeout(1200); await p.hide(true); await p.micOff(); const clock = await page.locator('.timer').textContent(); await page.waitForTimeout(1500); await p.hide(false); await page.getByText('Recording stopped because you left the page.').waitFor(); assert.equal(await page.locator('.timer').textContent(), clock, 'the time stood still');
  await tap('Something else'); await tap('Start speaking'); await p.says('Speak now'); await tap('Leave'); await page.getByText('Your recordings will be deleted').waitFor(); if (shots) await page.screenshot({ path: `${shots}/leave.png` }); await tap('Stay'); await p.says('Speak now'); await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await p.says('Practise'); await p.micOff(); assert.deepEqual((await p.state()).exams, {}, 'nothing is counted');
  await p.at('practise/interactive'); await tap('Start and record'); await tap('Start speaking'); await p.says('Speak now'); await page.goBack(); await p.micOff();
  // Left while the browser is still asking: the microphone must not stay on.
  await page.evaluate(() => { const m = navigator.mediaDevices, was = m.getUserMedia; m.getUserMedia = async c => { await new Promise(r => { window.allow = r; }); return was(c); }; });
  await p.at('practise/interactive'); await tap('Start and record'); await tap('Start speaking'); await p.says('Starting the microphone'); await page.waitForFunction(() => window.allow); await page.evaluate(() => { location.hash = '#/home'; }); const n = await page.evaluate(() => window.mics.length); await page.evaluate(() => window.allow()); await page.waitForFunction(n => window.mics.length > n, n); await p.micOff();
  await p.context.close();
  for (const [name, says] of [['NotAllowedError', 'The microphone is blocked.'], ['NotFoundError', 'No microphone was found.'], ['NotReadableError', 'The microphone could not start.']]) {
    const q = await open(small, NO_SOUND); await q.context.addInitScript(n => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', n)); }, name);
    await q.at('practise/conversation'); await q.tap('Start and record'); await q.tap('Start speaking'); await q.page.getByText(says).waitFor(); await q.micOff(); if (shots && name === 'NotAllowedError') await q.page.screenshot({ path: `${shots}/mic-blocked.png` });
    await q.tap('Start speaking'); await q.says('Speak aloud now'); await q.tap('I have finished speaking'); await q.says('What next?'); await q.context.close();
  }
});
await step('offline after one visit', async () => {
  const p = await open(small, /ERR_INTERNET_DISCONNECTED|404/), { page, tap } = p; await p.at('settings'); await page.getByText('Everything for the exam exercises is stored on this device').waitFor({ timeout: 20000 }); await page.locator('.offline').scrollIntoViewIfNeeded(); if (shots) await page.screenshot({ path: `${shots}/offline.png` });
  const names = await page.evaluate(() => caches.keys()); assert.deepEqual(names.map(n => n.replace(/-\w+$/, '')).sort(), ['speakeasy:app', 'speakeasy:sounds']); const kept = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async n => (await (await caches.open(n)).keys()).map(r => r.url)))).flat()); assert.ok(!kept.some(u => /trial|worker|\/engine\/|ort|transformers/.test(u)), 'nothing of the experimental pages');
  await p.context.setOffline(true); await page.goto(base); await p.says('Speakeasy'); await page.reload(); await p.at('practise/interactive'); await page.getByLabel(/Fake situation 1/).check(); await page.waitForTimeout(300); await tap('Start and record'); await page.getByText('Examiner is speaking').waitFor(); await tap('Start speaking'); await p.says('Speak now'); await page.waitForTimeout(1000); await tap('I have finished speaking'); await tap('fake thing 1'); await page.getByText('Examiner is speaking').waitFor(); assert.ok(await page.evaluate(() => document.fonts.check('20px Young Serif')));
  await p.context.close();
});
await step('export, import and delete', async () => {
  const p = await open(small, NO_SOUND), { page, tap } = p, practice = (id, at) => ({ id, at, phase: 'topic', about: [], secs: 90, turns: 2, ticked: [], missed: [], markedAt: 0 });
  await p.at('my-topic'); await page.getByLabel('Topic', { exact: true }).fill('Keeping bees'); await page.evaluate(([k, x]) => { const s = JSON.parse(localStorage.getItem(k)); s.exams['gese-7'].practices = [x]; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, practice('one', 1.7e12)]); await page.reload(); await p.at('settings');
  const [file] = await Promise.all([page.waitForEvent('download'), tap('Save a copy')]); assert.match(file.suggestedFilename(), /^speakeasy-progress-\d{4}-\d\d-\d\d\.json$/); const text = readFileSync(await file.path(), 'utf8'), saved = JSON.parse(text); assert.equal(g7(saved.state).topic.title, 'Keeping bees');
  const load = body => page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(body) });
  for (const bad of ['hello', '{"app":"other"}', text.replace('"secs":90', '"secs":"<img src=x onerror=alert(1)>"')]) { await load(bad); await page.locator('.data .msg.bad').waitFor(); assert.equal(g7(await p.state()).practices.length, 1); await load(text); await page.locator('.preview').waitFor(); await tap('Cancel'); }
  g7(saved.state).practices.push(practice('two', 1.71e12)); g7(saved.state).topic = { title: '<b>Boats</b>', points: ['sails'], at: Date.now() + 1e6 }; await load(JSON.stringify(saved)); await page.locator('.preview').waitFor(); assert.deepEqual(await layoutFaults(page), []); if (shots) { await page.locator('.preview').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/import.png` }); } await tap('Combine'); await page.getByText('Both are now combined.').waitFor(); assert.deepEqual(g7(await p.state()).practices.map(x => x.id), ['one', 'two']);
  await p.at('practise/topic'); await page.getByRole('heading', { name: '<b>Boats</b>' }).waitFor(); await p.at('settings');
  await page.evaluate(async () => { localStorage.setItem('speakeasy-trial:results', '{}'); localStorage.setItem('other-app:x', 'keep'); await (await caches.open('speakeasy-trial:models')).put('/x', new Response('x')); await (await caches.open('other-app')).put('/x', new Response('x')); });
  await tap('Delete everything'); await page.getByText('You cannot undo it').waitFor(); assert.deepEqual(await layoutFaults(page), []); if (shots) await page.screenshot({ path: `${shots}/delete.png` }); await tap('Keep it'); assert.equal(g7(await p.state()).practices.length, 2); await tap('Delete everything'); await page.locator('dialog').getByRole('button', { name: 'Delete everything' }).click(); await page.getByText('Everything has been deleted.').waitFor();
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).sort()), ['other-app:x', KEY]); const s = await p.state(); assert.deepEqual([s.exams, s.exam], [{}, null]); assert.ok(s.resetAt > 0); const caches = await page.evaluate(() => window.caches.keys()); assert.ok(caches.includes('other-app') && !caches.some(c => c.startsWith('speakeasy-trial')));
  await load(text); await tap('Load it'); await page.getByText('Your progress has been loaded.').waitFor(); assert.equal(g7(await p.state()).practices.length, 1);
  // Times that have not come yet are taken as now, in every part of the file.
  const end = Date.UTC(2100, 0, 1); saved.state = { ...saved.state, updatedAt: 8e15, examAt: end, resetAt: end, exams: { 'gese-7': { practices: [practice('late', 8e15)], topic: { title: 'Late', points: [], at: end }, examDate: '2099-01-01', dateAt: end } }, general: [{ id: 'say/ship', at: end - 86400e3, times: 1, missed: 1, step: 1, due: end }] };
  await load(JSON.stringify(saved)); await page.locator('.preview').waitFor(); await tap('Combine'); await page.getByText('Both are now combined.').waitFor(); const t = await p.state(), soon = Date.now() + 1000; assert.equal(g7(t).practices.length, 2); assert.ok([...g7(t).practices.map(x => x.at), g7(t).topic.at, g7(t).dateAt, t.examAt, t.resetAt, t.updatedAt, t.general[0].at].every(x => x <= soon), JSON.stringify(t)); assert.ok(t.general[0].due < soon + 2 * 86400e3);
  await p.context.close();
});
await step('a new version waits for a practice to end', async () => {
  const p = await open(small, NO_SOUND), { page, tap } = p; let loads = 0; page.on('load', () => loads++);
  await p.at('settings'); await page.waitForFunction(() => navigator.serviceWorker.controller); await page.getByText('Up to date.').waitFor({ timeout: 15000 }); await p.at('practise/topic'); await tap('Start without recording'); await tap('Start speaking'); site.edition = 2;
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await until(page, async () => (await caches.keys()).some(k => k.endsWith('e2'))); await page.waitForTimeout(2500); assert.equal(loads, 1, 'no reload during a practice'); await p.says('Speak aloud now');
  await tap('Finish'); await tap('Back to Practise'); await page.locator('.strip.update').waitFor(); assert.deepEqual(await layoutFaults(page), []); if (shots) await page.screenshot({ path: `${shots}/update.png` }); await Promise.all([page.waitForEvent('load'), tap('Update')]); await page.waitForFunction(() => document.querySelector('script[type=module]').src.includes('.e2.js')); site.edition = 1; await p.context.close();
});
for (const [size, width, height] of SIZES) await step(`${size}: the experimental pages, and the way back`, async () => {
  const p = await open({ viewport: { width, height }, colorScheme: 'dark', ...(size === 'phone' && { isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1' }) }, /No available adapters/), { page } = p, back = page.getByRole('link', { name: 'Back to Settings' });
  const shown = () => page.evaluate(() => ({ ...document.documentElement.dataset, ground: getComputedStyle(document.body).backgroundColor, bar: document.querySelector('meta[name=theme-color]').content, button: getComputedStyle(document.querySelector('button, .back')).fontFamily.split(',')[0] }));
  const DARK = 'rgb(32, 20, 44)', LIGHT = 'rgb(248, 239, 240)', picture = async name => { if (shots) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/${name}-${size}.png` }); } };
  for (const [name, address, first] of [['The listening examiner', 'trial-examiner', '1. Load the models'], ['Free conversation', 'trial-chat', null]]) {
    await p.at('settings'); const card = page.locator('.card', { has: page.getByRole('heading', { name: 'Try something new' }) }); await card.scrollIntoViewIfNeeded(); assert.equal(await card.locator('.level').count(), 2); assert.deepEqual(await layoutFaults(page), []); await picture('try-card');
    await card.getByRole('link', { name }).click(); await page.waitForURL(`${base}${address}`); await p.says(name); assert.equal(await page.title(), `${name} · Speakeasy`); if (first) await p.says(first);
    assert.doesNotMatch(await page.locator('body').innerText(), /\btrial\b/i); if (!first) await page.locator(`[data-no=${size === 'phone' ? 'phone' : 'graphics'}]`).waitFor(); // no graphics chip here either
    for (const [theme, device, look] of [['system', 'dark', 'dark'], ['system', 'light', 'light'], ['dark', 'light', 'dark'], ['light', 'dark', 'light']]) {
      await page.emulateMedia({ colorScheme: device }); await page.evaluate(([k, t]) => { const s = JSON.parse(localStorage.getItem(k)); s.settings.theme = t; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, theme]); await page.reload(); await p.says(name);
      const s = await shown(); assert.deepEqual([s.theme, s.ground, s.bar, s.button], [look, look === 'dark' ? DARK : LIGHT, look === 'dark' ? '#20142c' : '#f8eff0', '"Cabin Variable"'], `${theme} on a ${device} device`); assert.deepEqual(await layoutFaults(page), [], `${name} ${size}`); await picture(`${address}-${look}`);
    }
    // While it is open it follows the device, and the settings in another tab.
    await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.settings.theme = 'system'; s.settings.text = 'larger'; localStorage.setItem(k, JSON.stringify(s)); }, KEY); for (const device of ['light', 'dark']) { await page.emulateMedia({ colorScheme: device }); await page.waitForFunction(d => document.documentElement.dataset.theme === d && document.documentElement.dataset.text === 'larger', device); } assert.deepEqual(await layoutFaults(page), [], `${name} ${size}, larger text`);
    const tab = await p.context.newPage(); await tab.goto(`${base}terms`); await tab.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.settings.theme = 'light'; localStorage.setItem(k, JSON.stringify(s)); }, KEY); await page.waitForFunction(() => document.documentElement.dataset.theme === 'light'); await tab.close();
    // Always in reach, also at the end of the page, and large enough for a finger.
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(200); const box = await back.boundingBox(); assert.ok(box.y >= 0 && box.y < 10 && box.height >= 44, JSON.stringify(box));
    await back.click(); await page.waitForURL(`${base}#/settings`); await p.says('Settings'); assert.equal(await page.locator(DOOR).count(), 0, 'no entrance on the way back');
    await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.settings.text = 'normal'; localStorage.setItem(k, JSON.stringify(s)); }, KEY); await page.reload();
  }
  await p.context.close();
});
await step('the addresses of the trials that are gone lead to the app, with and without the service worker', async () => {
  for (const worker of [false, true]) {
    const p = await open(small, NO_SOUND), { page } = p; if (worker) { await p.at('home'); await page.waitForFunction(() => navigator.serviceWorker.controller); }
    for (const old of ['trial', 'trial.html', 'trial/', 'trial-check', 'trial-check.html', 'trial-check/']) { await page.goto(base + old); assert.equal(page.url(), base, old); await p.says('Speakeasy'); }
    await p.context.close();
  }
  for (const f of ['trial.html', 'trial-check.html', 'recorder-worklet.js']) assert.ok(!existsSync(join(out, f)), f);
});
await step('the policies hold: only Free conversation may reach another site, and only one', async () => {
  const p = await open(small, /POLICY|Content Security Policy|violates|ERR_NAME_NOT_RESOLVED|Failed to load|Fetch API|No available adapters/), { page } = p, seen = []; page.on('console', m => { if (m.text().startsWith('POLICY')) seen.push(m.text()); });
  const reach = url => page.evaluate(u => fetch(u, { mode: 'no-cors' }).then(() => 'reached', () => 'failed'), url), HF = 'https://huggingface.co/x';
  await p.at('home'); await reach(HF); await reach('https://example.com/'); await page.waitForTimeout(100); assert.equal(seen.filter(s => s.includes('connect-src')).length, 4, 'both the header and the page itself block both'); assert.deepEqual(outside, []);
  await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.bad = 1'; document.head.append(s); }); assert.equal(await page.evaluate(() => window.bad), undefined, 'no inline script');
  seen.length = 0; await page.goto(`${base}trial-examiner`); await p.says('The listening examiner'); assert.equal(await page.evaluate(() => crossOriginIsolated), true); await reach(HF); await page.waitForTimeout(100); assert.equal(seen.length, 2, 'The listening examiner reaches no other site'); assert.deepEqual(outside, []);
  seen.length = 0; await page.goto(`${base}trial-chat`); await p.says('Free conversation'); assert.equal(await page.evaluate(() => crossOriginIsolated), true);
  await reach(HF); await page.waitForTimeout(100); assert.deepEqual(seen, [], 'Free conversation may try'); assert.ok(outside.splice(0).every(u => u === HF)); await reach('https://example.com/'); await page.waitForTimeout(100); assert.equal(seen.length, 2, 'but nowhere else'); outside.length = 0;
  await page.goto(`${base}trial-chat.html`); assert.equal(page.url(), `${base}trial-chat`); await page.reload(); await p.says('Free conversation'); // also with the service worker in charge
  assert.equal((await page.goto(`${base}nothing/here`)).status(), 404); await page.getByRole('link', { name: 'Open Speakeasy' }).click(); await p.says('Speakeasy'); await p.context.close();
});
await step('every file is small enough for Cloudflare, and none holds inline code', async () => {
  for (const f of readdirSync(out, { recursive: true })) { const s = statSync(join(out, f)); assert.ok(s.size <= 25 * 1024 * 1024, f); }
  for (const f of ['index.html', 'trial-examiner.html', 'trial-chat.html', '404.html']) assert.doesNotMatch(readFileSync(join(out, f), 'utf8'), /<script(?![^>]*\bsrc=)|<style|\sstyle=|\son\w+=/i, f);
  const app = readFileSync(join(out, 'sw.js'), 'utf8').match(/FILES = (\[.*?\])/)[1]; assert.doesNotMatch(app, /engine\/|models\/|\.wasm|chat|trial/, 'the app keeps no engine and no model'); for (const f of JSON.parse(app).filter(x => x.endsWith('.js'))) assert.doesNotMatch(readFileSync(join(out, f), 'utf8'), f.startsWith('assets/CreditTabs-') ? /innerHTML|eval\(|fetch\(|XMLHttpRequest|import\(/ : f.startsWith('examiner/') ? /eval\(/ : /huggingface|hf\.co|innerHTML\s*=\s*[^=]*location|eval\(/, f); // the credits name Hugging Face, and only show text
  // The library in the examiner's worker knows the address of Hugging Face. So it is the policy that keeps this worker, like that of the check, from every network.
  const closed = JSON.parse(app).filter(f => /^(?:check|examiner)\//.test(f)); assert.equal(closed.length, Number(checks) + Number(app.includes('examiner/'))); for (const f of closed) assert.equal(headersFor(readFileSync(join(out, '_headers'), 'utf8'), `/${f}`)['content-security-policy'], `${CHECK_CSP}; frame-ancestors 'none'`, f);
});
await browser.close(); server.close();
console.log(`\n${done.length} checks passed. The site answered ${asked.length} requests, and the app tried to reach no other.`);
