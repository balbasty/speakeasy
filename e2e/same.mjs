// The pages of the listening of LanguageCert General, compared with those of commit a9a0578, which has no listening of IELTS yet. Usage: node e2e/same.mjs [--dist <build made with --mode fixture>] [--keep <folder>] [--write yes]
// The repository has a print of each page. `--keep` writes the pages themselves, and a picture of each, so that two builds can be compared. `--write` makes the prints anew: only for a change that is wanted.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, option, prepare, root, serve } from './serve.mjs';

const EXAM = 'languagecert-general', FILE = join(root, 'test/fixture/heard-pages.json'), keep = option('--keep'), pages = {};
const { server, base } = serve(), browser = await launch(); if (keep) mkdirSync(keep, { recursive: true });
/** The page as text, with what is chosen and typed. The names of files, all that runs with the clock, and the empty styles that a picture leaves behind are left out. */
const read = page => page.evaluate(() => {
  const all = document.body.cloneNode(true), here = [...document.body.querySelectorAll('input, textarea, select, button')]; [...all.querySelectorAll('input, textarea, select, button')].forEach((e, i) => { const { checked, value, disabled } = here[i]; e.setAttribute('data-is', JSON.stringify([checked, value, disabled])); });
  for (const e of all.querySelectorAll('script, style, link, .entrance, #early')) e.remove();
  return all.innerHTML.replace(/ style=""/g, '').replace(/(assets\/[\w-]+?)-[\w-]{8}\./g, '$1.').replace(/\d+:\d\d/g, '0:00').replace(/It took [^.<]*/g, 'It took some time').replace(/>\s*</g, '>\n<');
});
async function open(path) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', colorScheme: 'light' }); await prepare(context, EXAM); await context.addInitScript(() => { sessionStorage.setItem('speakeasy:in', '1'); });
  await context.addInitScript(() => { Math.random = () => 0.3; }); const page = await context.newPage(); await page.clock.install(); await page.goto(`${base}#/${path}`); await page.locator('h1').first().waitFor();
  const bar = page.locator('.soundbar p'), tap = name => page.getByRole('button', { name, exact: true }).click(), says = name => page.getByRole('heading', { name, level: 1 }).waitFor();
  const shot = async name => { const text = await read(page); assert.ok(!(name in pages)); pages[name] = createHash('sha256').update(text).digest('hex').slice(0, 16); if (keep) { writeFileSync(join(keep, `${name}.html`), text); await page.screenshot({ path: join(keep, `${name}.png`), fullPage: true, animations: 'disabled', mask: [page.locator('.soundbar .count')] }); } };
  return { context, page, tap, says, shot, now: text => bar.filter({ hasText: text }).waitFor() };
}
try {
  for (const path of ['home', 'exam', 'practise', 'progress']) { const p = await open(path); await p.page.locator('main .card, main .group').first().waitFor(); await p.page.waitForTimeout(500); await p.shot(`page-${path}`); await p.context.close(); }
  for (const part of ['finish', 'dialogues', 'notes', 'debate']) {
    const p = await open(`practise/${part}`), { page, tap, shot, now } = p; await page.getByText('How it works').waitFor(); await shot(`${part}-1-before`); await tap('Start'); await now('Time to read'); await shot(`${part}-2-read`);
    for (const l of await page.locator('.one-of').all()) await l.locator('label').first().click(); for (const [i, g] of (await page.locator('.notepad input').all()).entries()) await g.fill(['garden', 'windo', '', 'a <b>fifteen</b>'][i % 4]);
    await tap('Play it now'); await now('First time'); await shot(`${part}-3-first`); await now('Second time in'); await shot(`${part}-4-between`); await tap('Play the second time now'); await now('Second time'); await shot(`${part}-5-second`); await now('Both times are over'); await shot(`${part}-6-over`);
    await tap('Check'); await page.getByText('Read what was said').waitFor(); for (const d of await page.locator('main summary').all()) await d.click(); await shot(`${part}-7-marked`); if (part === 'finish') { await tap('Next conversation'); await now('Time to read'); await shot('finish-8-next'); await tap('Pause').catch(() => {}); } await p.context.close();
  }
  { const p = await open('practise/listen-mix'); await p.page.getByText('How it works').waitFor(); await p.shot('mix'); await p.context.close(); }
  const p = await open('practise/listen'), { page, tap, says, shot } = p; await page.getByText('What will happen').waitFor(); await shot('mock-1-before'); await tap('Check the sound'); await page.getByText('All recordings are ready.').waitFor(); await shot('mock-2-check');
  await page.evaluate(() => { const { play } = HTMLMediaElement.prototype; HTMLMediaElement.prototype.play = function () { this.defaultPlaybackRate = this.playbackRate = 8; return play.call(this); }; });
  await tap('Start the exam'); const bar = page.locator('.soundbar p'), on = async text => { for (let i = 0; i < 4000; i++) { const x = await bar.textContent({ timeout: 1000 }).catch(() => ''); if (text.test(x)) return; if (/time to|second time in|^Part \d(, \w+ \d of \d)?$/.test(x)) await page.clock.fastForward(1000); await page.waitForTimeout(25); } throw new Error(`never: ${text}`); };
  await on(/time to read/); for (const n of [1, 2, 3, 4]) { await page.locator('.parts-nav button').nth(n - 1).click(); await shot(`mock-3-part-${n}`); for (const l of await page.locator('.one-of').all()) await l.locator('label').nth(1).click(); for (const g of await page.locator('.notepad input').all()) await g.fill('garden'); await shot(`mock-4-part-${n}-answered`); }
  await on(/^Part 1, conversation 2 of 7, first time/); await tap('What plays now'); await page.evaluate(() => scrollTo(0, 0)); await shot('mock-5-plays'); await on(/^Part 2/); await tap('End the exam'); await page.getByRole('dialog').waitFor(); await shot('mock-6-ask'); await tap('Go on');
  for (let i = 0; i < 4000 && await page.locator('.soundbar').count(); i++) { await page.clock.fastForward(1000); await page.waitForTimeout(40); }
  await says(/of 30 right$/); await shot('mock-7-result'); await page.getByRole('button', { name: /^Fake talk/ }).click(); await page.getByText('Read what was said').waitFor(); await shot('mock-8-notes'); await p.context.close();
} finally { await browser.close(); server.close(); }
if (option('--write')) writeFileSync(FILE, `${JSON.stringify(pages, null, 2)}\n`);
assert.deepEqual(pages, JSON.parse(readFileSync(FILE, 'utf8'))); console.log(`${Object.keys(pages).length} pages are as they were`);
