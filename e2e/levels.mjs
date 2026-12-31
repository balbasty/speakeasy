// Skills for English at B1, and one exam at two levels: one entry in the list, a button for the other level, ten short texts, and words from a list. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { TIERS } from '../src/app/lib/types.ts';
import { FAKE } from '../test/fixture/content.ts';
import { itemsOf, onPapers } from './sections.mjs';
import { layoutFaults, wordFaults } from './serve.mjs';

const EXAM = 'skills-b1', OTHER = 'skills-b2', exam = FAKE[EXAM](), NAMES = ['Ten short texts', 'A text with information', 'A longer text'], PAGES = ['home', 'exam', 'practise', 'choose', 'progress', 'settings', 'practise/personal', 'practise/talk', 'practise/mock', ...TIERS.map(p => `practise/${p}`), 'practise/sources', 'practise/writing', 'practise/paper/reading', 'practise/paper/writing'];
const NOT = /undefined|NaN|examiner|IELTS|LanguageCert|our advice|\b(?:five|seven) (?:short|paragraphs)|140|150|200 words|75|190/i;
export async function levelsAt({ step, open, fits, size, viewport, phone }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, mine = (s, id = EXAM) => s?.exams[id]?.practices ?? [], { both, clean, answer, paperOn, begin } = onPapers(viewport, exam), main = page => page.locator('main').innerText(), level = (page, l) => page.getByRole('button', { name: `Go to level ${l}`, exact: true });

  await step(`${size}: Skills for English at B1, its pages`, async () => {
    const p = await open(device), { page } = p;
    for (const r of PAGES) { await p.at(r); await page.locator('h1').first().waitFor(); if (!['choose', 'settings', 'practise/personal'].includes(r)) assert.doesNotMatch(await main(page), NOT, r); await fits(page, `b1-${r.replaceAll('/', '-')}`, true); }
    await p.at('exam'); const about = await main(page); for (const says of [/, level B1\./, /This app has the speaking, the reading and the writing of this exam\. Listening is not here yet\./, /You can also take level B1 with speaking and listening only/, /You can take this test only outside the UK\./, /This app does not know which of the two you need/, /20 seconds for each of the five answers/, /up to four minutes/, /The speaking takes 14 minutes, the reading 60, and the writing 60\. The whole exam, with listening, takes 174 minutes\./, /30 questions in 60 minutes/, /between 70 and 100 words/, /between 110 and 130 words/, /It has no listening for this exam yet/]) assert.match(about, says);
    await p.context.close();
  });
  await step(`${size}: one exam at two levels, in the list and on the pages`, async () => {
    const p = await open(device), { page } = p; await p.at('choose'); const entry = page.locator('.topics > li', { hasText: 'Skills for English UKVI' }), rows = entry.locator('button'); assert.equal(await entry.count(), 1); assert.equal(await rows.count(), 2);
    assert.equal(await entry.locator('b', { hasText: 'Skills for English UKVI' }).count(), 1, 'its name is there once'); assert.equal(await entry.getByText('Only outside the UK').count(), 1); assert.equal(await rows.nth(0).getByText('Incomplete', { exact: true }).count(), 1); assert.equal(await rows.nth(1).getByText('Incomplete', { exact: true }).count(), 0); assert.equal(await rows.nth(0).getByText('Your exam now').count(), 1); assert.equal(await page.getByText('Your exam now').count(), 1);
    // One tap is enough, and each level keeps what was done for it.
    await rows.nth(1).click(); await level(page, 'B1').waitFor(); assert.equal((await p.state()).exam, OTHER);
    for (const r of ['home', 'practise', 'exam']) {
      await p.at(r); await page.getByRole('link', { name: 'Change the exam', exact: true }).waitFor(); await level(page, 'B1').click(); await level(page, 'B2').waitFor(); assert.equal((await p.state()).exam, EXAM); await fits(page, `b1-level-${r}`); await page.waitForFunction(() => document.activeElement?.textContent === 'Go to level B2'); assert.match(new URL(page.url()).hash, new RegExp(`${r}$`));
      if (r !== 'exam') { const [box] = await page.locator('main .level').evaluateAll(all => all.map(e => e.textContent)); assert.equal(box, 'B1'); } await page.keyboard.press('Enter'); await level(page, 'B1').waitFor(); assert.equal((await p.state()).exam, OTHER);
    }
    await p.at('home'); await level(page, 'B1').click(); await level(page, 'B2').waitFor(); await p.at('settings'); await page.getByLabel(/Exam date/).fill('2031-02-03'); await p.at('home'); await level(page, 'B2').click(); await level(page, 'B1').waitFor(); await p.at('settings'); assert.equal(await page.getByLabel(/Exam date/).inputValue(), ''); await p.context.close();
    const q = await open({ ...device, exam: 'gese-5' }); await q.at('home'); await q.page.getByText('Practise for GESE Grade 5').waitFor(); assert.equal(await q.page.getByRole('button', { name: /^Go to level/ }).count(), 0); await q.context.close();
  });
  await step(`${size}: Skills for English at B1, ten short texts with one question each`, async () => {
    const p = await open(device), { page, tap, says } = p, paper = await begin(p, 'several', 0); assert.equal(await page.locator('.duo').count(), 10); await fits(page, 'b1-several-desk', true);
    for (const [k, t] of paper.texts.entries()) { const pair = page.locator('.duo').nth(k), text = await pair.getByRole('article', { name: `Text ${t.letter}`, exact: true }).boundingBox(), asks = await pair.getByRole('region', { name: `Question about text ${t.letter}`, exact: true }).boundingBox(); assert.equal(await pair.locator('fieldset').count(), 1); await pair.getByRole('heading', { name: `Question ${t.letter}`, exact: true }).waitFor(); if (both) assert.ok(asks.x > text.x + text.width - 1); else assert.ok(asks.y >= text.y + text.height); }
    await page.getByRole('group', { name: 'Go to a text' }).getByRole('button', { name: 'Text 10', exact: true }).click(); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Text 10');
    const wrong = itemsOf(paper.questions[9])[0]; await answer(page, paper, { 10: 'abc'.replace(wrong.answer, '')[0] }); await tap('Check my answers'); await says('9 of 10 right'); await page.getByRole('heading', { name: 'Question 10', exact: true }).waitFor(); assert.doesNotMatch(await main(page), NOT); await fits(page, 'b1-several-results', true); assert.deepEqual(mine(await p.state()).map(x => [x.phase, x.score]), [['several', [9, 10]]]); await clean(page); await p.context.close();
  });
  await step(`${size}: Skills for English at B1, words from a list, and a text with information`, async () => {
    const p = await open(device), { page, tap, says } = p; let paper = await begin(p, 'extended', 0); await fits(page, 'b1-extended-text', true); const other = page.locator('.sides button').last(); if (await other.isVisible()) await other.click(); assert.equal(await page.locator('.letter-key li').count(), 12); await page.getByText('Each letter is right for one question at most.').waitFor(); await fits(page, 'b1-extended-questions', true);
    // The chosen letter stands in its sentence, and a word that is chosen again leaves the first one.
    const [one, two] = [0, 1].map(k => page.locator('.pick-letter').nth(k)); await one.locator('input').nth(3).check({ force: true }); assert.match(await one.locator('.slot').innerText(), /D/); await two.locator('input').nth(3).check({ force: true }); await page.getByText('D was the answer to question 1, which is empty now.').waitFor(); await two.locator('input').nth(3).click({ force: true });
    await answer(page, paper, {}); await tap('Check my answers'); await says('10 of 10 right'); await page.getByText('The other letters').waitFor(); await fits(page, 'b1-extended-results', true); await clean(page); await p.at('practise'); paper = await begin(p, 'inform', 1); await answer(page, paper, {}); await fits(page, 'b1-inform-questions', true); await tap('Check my answers'); await says('10 of 10 right'); assert.doesNotMatch(await main(page), NOT); await p.context.close();
  });
  await step(`${size}: Skills for English at B1, the mock exam of the reading`, async () => {
    const p = await open(device), { page, tap, says } = p; await page.clock.install(); await p.at('practise/paper/reading'); await tap('Start the exam'); assert.match(await page.locator('.timer').textContent(), /^(60:00|59:5\d) left$/);
    for (const [i, part] of TIERS.entries()) { if (i) await tap(`Go to part ${i + 1}`); await says(NAMES[i]); await page.getByText(`Part ${i + 1} of 3. Advice: 20 minutes.`).waitFor(); await answer(page, await paperOn(page, part), {}); } await page.clock.fastForward(61 * 60_000); await page.getByText('The time is up, and your work was handed in.').waitFor(); await says('30 of 30 right'); assert.equal(mine(await p.state()).length, 3); assert.equal(mine(await p.state(), OTHER).length, 0); await clean(page); await p.context.close();
  });
  if (phone) await step(`${size}: Skills for English at B1, on small screens and with larger text`, async () => {
    const p = await open(device), { page, tap } = p;
    for (const [text, width] of [['Normal', 360], ['Larger', 360], ['Larger', 320]]) {
      await page.setViewportSize(viewport); await p.at('settings'); await tap(text); await page.setViewportSize({ width, height: 640 }); const sound = async at => { assert.deepEqual(await layoutFaults(page), [], `${text} ${width} ${at}`); assert.deepEqual(await wordFaults(page), [], `${text} ${width} ${at}`); if (width === 320) await fits(page, `b1-320-${at.replaceAll('/', '-')}`, true); };
      for (const r of PAGES) { await p.at(r); await page.locator('h1').first().waitFor(); await sound(r); }
      for (const part of TIERS) { await p.at(`practise/${part}`); await tap('Start'); await page.locator('.desk').waitFor(); await sound(`${part}/desk`); const other = page.locator('.sides button').last(); if (await other.count()) { await other.click(); await sound(`${part}/questions`); } await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await page.locator('.desk').waitFor({ state: 'detached' }); }
    }
    await p.context.close();
  });
}
