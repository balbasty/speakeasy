// The pages of the reading of LanguageCert General and ISE II, compared with those of commit 479767a, which has no reading of IELTS yet. Usage: node e2e/same-read.mjs [--dist <build made with --mode fixture>] [--keep <folder>] [--write yes]
// The repository has a print of each page: see e2e/print.mjs.
import { join } from 'node:path';
import { printer } from './print.mjs';
import { launch, prepare, root, serve } from './serve.mjs';

const { server, base } = serve(), browser = await launch(), prints = printer(join(root, 'test/fixture/read-pages.json'));
const EXAMS = { 'languagecert-general': { parts: ['words', 'missing', 'texts', 'reading'], mock: 'paper/reading' }, 'ise-2': { parts: ['reading', 'texts', 'sources', 'writing'], mock: 'paper' } }, SIZES = { phone: { width: 375, height: 812 }, laptop: { width: 1280, height: 800 } };
async function open(exam, size, path) {
  const phone = size === 'phone', context = await browser.newContext({ viewport: SIZES[size], hasTouch: phone, isMobile: phone, reducedMotion: 'reduce', colorScheme: 'light' }); await prepare(context, exam); await context.addInitScript(() => { sessionStorage.setItem('speakeasy:in', '1'); Math.random = () => 0.3; });
  const page = await context.newPage(); await page.clock.install({ time: new Date('2027-01-15T10:00:00') }); const at = async to => { await page.goto(`${base}#/${to}`); await page.locator('main h1').first().waitFor(); await page.locator('main .card, main .group, .panes').first().waitFor(); await page.waitForTimeout(400); }; await at(path);
  return { context, page, at, tap: name => page.getByRole('button', { name, exact: true }).click(), shot: name => prints.shot(page, `${exam}-${size}-${name}`) };
}
/** Answers all that lies open, some of it rightly and some with what no learner should type. */
async function answer(page) {
  const side = page.locator('.sides').getByRole('button', { name: /Questions|Write/ }); if (await side.count() && await side.isVisible()) await side.click();
  for (const [i, f] of (await page.locator('.one-of').all()).entries()) await f.locator('label').nth(i % 3).click();
  for (const [i, f] of (await page.locator('.letters').all()).entries()) await f.locator('label').nth(i % 4).click();
  for (const [i, f] of (await page.locator('.pick select').all()).entries()) await f.selectOption({ index: 1 + i % 5 });
  for (const f of await page.locator('.checks').all()) for (const l of (await f.locator('label').all()).slice(1, 6)) await l.click();
  for (const [i, f] of (await page.locator('.gapline input').all()).entries()) await f.fill(['fake word 1', '', 'a <b>bold</b> word', 'word'][i % 4]);
  for (const i of (await page.locator('.gap').all()).keys()) { if (i === 4) break; await page.locator('.gap').nth(i).click(); await page.locator('.beside, dialog').locator('.rows button').nth(i).click(); if (await page.locator('dialog').count()) await page.locator('dialog').waitFor({ state: 'detached' }); }
  for (const f of await page.locator('.pad textarea').all()) await f.fill('This is <b>my</b> fake text, and it has more than ten words in it.');
}
const unfold = async page => { for (const d of await page.locator('main summary').all()) await d.click(); };
try {
  for (const [exam, { parts, mock }] of Object.entries(EXAMS)) for (const size of Object.keys(SIZES)) {
    if (size === 'phone') { const p = await open(exam, size, 'home'); for (const path of ['home', 'exam', 'practise', 'progress']) { await p.at(path); await p.shot(`page-${path}`); } await p.context.close(); }
    for (const part of parts) {
      const p = await open(exam, size, `practise/${part}`), { page, tap, shot } = p; await shot(`${part}-1-before`); await tap('Start'); await page.locator('.desk').waitFor(); await shot(`${part}-2-desk`);
      if (part === 'missing') { await page.locator('.gap').first().click(); await shot(`${part}-3-list`); await page.locator('.beside, dialog').locator('.rows button').last().click(); }
      await answer(page); await shot(`${part}-4-answered`); await tap(['sources', 'writing'].includes(part) ? 'I have finished writing' : 'Check my answers'); const ask = page.locator('dialog'); await page.waitForTimeout(200); if (await ask.count()) { await shot(`${part}-5-ask`); await ask.locator('button').last().click(); }
      await page.locator('.desk').waitFor({ state: 'detached' }); await unfold(page); await shot(`${part}-6-marked`); if (size === 'phone') { if (!['sources', 'writing'].includes(part)) { await p.at('progress'); await shot(`${part}-7-progress`); } } await p.context.close();
    }
    const p = await open(exam, size, `practise/${mock}`), { page, tap, shot } = p; await shot('mock-1-before'); await tap('Start the exam'); await page.locator('.desk').waitFor();
    for (const n of parts.keys()) { await page.locator('.parts-nav button').nth(n).click(); await shot(`mock-2-part-${n + 1}`); if (n < 3) await answer(page); }
    await tap('Hand in'); await page.locator('dialog').waitFor(); await shot('mock-3-ask'); await page.locator('dialog button').last().click(); await page.locator('.topics').waitFor(); await shot('mock-4-result');
    for (const n of parts.keys()) { await page.locator('.topics button').nth(n).click(); await page.locator('.topics').waitFor({ state: 'detached' }); await unfold(page); await shot(`mock-5-part-${n + 1}`); await page.locator('.session-top .back').click(); await page.locator('.topics').waitFor(); }
    await p.context.close();
  }
} finally { await browser.close(); server.close(); }
prints.compare();
