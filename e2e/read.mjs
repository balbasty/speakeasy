// The reading of LanguageCert General: four parts on their own, and all of it with one clock. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { layoutFaults } from './serve.mjs';
import { reader } from '../test/fixture/content.ts';

const EXAM = 'languagecert-general', MIN = 60_000, HERE = '#/practise/';
const PARTS = [['words', 'Choose the word', 11, 10], ['missing', 'Missing sentences', 6, 12], ['texts', 'Which text?', 7, 12], ['reading', 'Long text', 6, 16]], exam = reader();
/** The right answers of the paper that lies open, by the title of its text or its first words. */
const paperOn = async (page, part) => { const text = await page.locator('.panes').textContent(); return exam[part].papers.find(p => text.includes(p.texts[0].title ?? p.texts[0].text.slice(0, 16))); };
const itemsOf = paper => paper.questions.flatMap(q => q.items);
export async function readAt({ step, open, fits, size, viewport, phone, reads, writes }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, mine = s => s?.exams[EXAM]?.practices ?? [], wide = viewport.width >= 900, both = viewport.width >= 960;
  if (!reads) return step(`${size}: no reading yet, and nothing speaks of it`, async () => {
    const p = await open(device), { page } = p; await p.at('practise'); assert.equal(await page.getByRole('heading', { name: 'Reading', exact: true }).count(), 0); assert.equal(await page.getByText('Mock exam: reading').count(), 0);
    for (const r of ['words', 'missing', 'paper/reading']) { await p.at(`practise/${r}`); await p.says('Page not found'); } for (const r of ['texts', 'reading']) { await p.at(`practise/${r}`); await page.getByText('does not have this part').waitFor(); }
    for (const r of ['home', 'exam', 'choose', 'practise/mock']) { await p.at(r); await page.locator('h1').first().waitFor(); assert.match(await page.locator('main').innerText(), /[Rr]eading and writing/, r); assert.doesNotMatch(await page.locator('main').innerText(), /the reading (?:50|of this exam|have)|97 minutes/, r); } await p.context.close();
  });
  const show = async (page, name) => { if (!both) await page.locator('.sides').getByRole('button', { name }).click(); };
  /** Nothing that was chosen is anywhere in the browser. */
  const clean = async page => assert.doesNotMatch(await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state, (await indexedDB.databases?.()) ?? []])), /Fake|-q\d/);
  /** Answers a part. `wrong`: how many of them wrongly, from the first. */
  const answer = async (page, part, wrong = 0) => {
    const items = itemsOf(await paperOn(page, part)), other = (i, k, all) => (k < wrong ? all.find(l => l !== i.answer) : i.answer); if (part === 'texts' || part === 'reading') await show(page, /Questions/);
    for (const [k, i] of items.entries()) {
      if (part === 'missing') { await page.locator('.gap').nth(k).click(); const list = page.locator(wide ? '.beside' : 'dialog'), l = k < wrong ? exam.missing.papers.find(p => p.questions[0].items[0].id === items[0].id).questions[0].unused.letter : i.answer; await list.locator('.rows button').nth('ABCDEFG'.indexOf(l)).click(); if (!wide) await page.locator('dialog').waitFor({ state: 'detached' }); }
      else if (part === 'texts') await page.locator('.letters').nth(k).locator('label').nth('ABCD'.indexOf(other(i, k, ['A', 'B']))).click();
      else await page.locator('.one-of').nth(k).locator('label').nth('abcd'.indexOf(other(i, k, ['a', 'b']))).click();
    }
  };
  await step(`${size}: reading for General, the pages`, async () => {
    const p = await open(device), { page } = p, text = () => page.locator('main').innerText();
    await p.at('practise'); await page.getByRole('heading', { name: 'Reading', exact: true }).waitFor(); await page.getByText(writes ? 'No pause and no hints.' : 'Three mock exams, each with no pause and no hints.', { exact: true }).waitFor(); for (const [i, [, name]] of PARTS.entries()) assert.equal(await page.getByRole('link', { name: `${i + 1}. ${name}` }).count(), 1); assert.doesNotMatch(await text(), /by hand|on paper|Reading and writing/); await fits(page, 'rd-practise', true);
    for (const [part, name, , min] of PARTS) { await p.at(`practise/${part}`); await page.getByRole('button', { name: 'Start', exact: true }).waitFor(); await p.says(name); const t = await text(); assert.match(t, new RegExp(`the ${min} minutes here are our advice`)); assert.match(t, /The real test is on a computer/); assert.doesNotMatch(t, /undefined|NaN|on paper|fifteen|true statement|title/); await fits(page, `rd-${part}-start`, true); }
    for (const r of ['home', 'exam', 'progress', 'practise/paper/reading']) { await p.at(r); await page.locator('h1').first().waitFor(); assert.doesNotMatch(await text(), /undefined|NaN|\?,|\?:|reading and writing (?:takes|in one)/i, r); await fits(page, `rd-${r.replaceAll('/', '-')}`, true); }
    assert.equal(await p.at('practise/paper').then(() => page.locator('h1').first().textContent()), 'Practise', 'the address of the other exam'); if (!writes) { await p.at('practise/paper/writing'); await p.says('Page not found'); }
    if (phone) for (const name of ['Large', 'Larger']) { await page.setViewportSize(viewport); await p.at('settings'); await p.tap(name); for (const [width, height] of [[375, 629], [320, 568]]) for (const [part] of PARTS) {
      await page.setViewportSize({ width, height }); const at = `${name} ${width} ${part}`; await p.at(`practise/${part}`); assert.deepEqual(await layoutFaults(page), [], at); await p.tap('Start'); await page.locator('.desk').waitFor(); assert.deepEqual(await layoutFaults(page), [], `${at} desk`);
      if (part === 'missing') { await page.locator('.gap').first().click(); await page.locator('dialog').waitFor(); assert.deepEqual(await layoutFaults(page), [], `${at} dialog`); await page.locator('dialog .rows button').first().click(); } else await answer(page, part, 1); assert.deepEqual(await layoutFaults(page), [], `${at} answered`);
      await p.tap('Check my answers'); if (part === 'missing') await page.locator('dialog').getByRole('button', { name: 'Check my answers' }).click(); await page.locator('.results').first().waitFor(); assert.deepEqual(await layoutFaults(page), [], `${at} results`);
    } }
    await p.context.close();
  });
  for (const [part, name, of] of PARTS) await step(`${size}: reading for General, ${part}`, async () => {
    const p = await open(device), { page, tap, says } = p; await page.clock.install(); await p.at(`practise/${part}`); await tap('Start'); await page.locator('.desk').waitFor(); await fits(page, `rd-${part}-before`); assert.equal(await page.locator('.sides').count(), part === 'words' || part === 'missing' ? 0 : 1);
    if (part === 'words') {
      assert.equal(await page.locator('.one-of').count(), 11); assert.equal(await page.locator('.one-of u').count(), 6); const lines = await page.locator('.filling p').evaluateAll(all => all.flatMap(p => { const r = document.createRange(), ys = [...p.childNodes].filter(n => n.nodeType === 3).flatMap(n => { r.selectNodeContents(n); return [...r.getClientRects()].map(q => Math.round(q.top)); }), u = [...new Set(ys)].sort((a, b) => a - b); return u.slice(1).map((y, i) => y - u[i]); }));
      assert.ok(Math.max(...lines) - Math.min(...lines) <= 2, `the lines with a gap are as high as the others: ${lines}`); const hole = page.locator('.hole').first(); assert.equal(await hole.textContent(), '7 '); await hole.click();
      assert.equal(await page.evaluate(() => document.activeElement.name), itemsOf(await paperOn(page, part))[6].id, 'the gap leads to its choices'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); assert.equal(await hole.getAttribute('aria-label'), 'Gap 7: snow. Go to its choices');
    }
    if (part === 'missing') {
      const gap = n => page.locator('.gap').nth(n - 12), list = page.locator(wide ? '.beside' : 'dialog'), focus = () => page.evaluate(() => document.activeElement.textContent), row = l => list.locator('.rows button').nth('ABCDEFG'.indexOf(l));
      await gap(12).click(); await list.getByRole('heading', { name: 'Gap 12' }).waitFor(); assert.match(await list.locator('.near').innerText(), /The clue for 12 is here\.\s+gap\s+12\s+Then it goes on\./); assert.equal(await list.locator('.rows button').count(), 8); await fits(page, 'rd-missing-list'); if (!wide) assert.equal(await page.locator('dialog[open]').count(), 1);
      await row('B').click(); assert.match(await focus(), /^12\. B Fake lost sentence B/, 'back at the gap'); assert.equal(await page.locator('dialog').count(), 0); await page.getByText('Not used yet: A, C, D, E, F, G.').waitFor();
      // The same sentence in another gap: it moves. By keyboard only.
      await gap(15).focus(); await page.keyboard.press('Enter'); await list.getByRole('heading', { name: 'Gap 15' }).waitFor(); await row('B').getByText('now in gap 12').waitFor(); await row('B').focus(); await page.keyboard.press('Enter'); await page.getByText('Sentence B was in gap 12, which is empty now.').waitFor(); assert.match(await focus(), /^15\. B/); assert.match(await gap(12).textContent(), /Choose a sentence/);
      await page.keyboard.press('Enter'); await list.getByRole('button', { name: 'Leave empty' }).click(); assert.match(await focus(), /^15\. Choose/); await page.getByText('Not used yet: A, B, C, D, E, F, G.').waitFor();
      if (!wide) { await page.keyboard.press('Enter'); await page.locator('dialog').waitFor(); await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({ state: 'detached' }); assert.match(await focus(), /^15\./, 'Escape leads back too'); }
    }
    if (part === 'texts') { await page.getByText('Choose the text that answers each question.').waitFor({ state: 'attached' }); assert.equal(await page.locator('.passages article').count(), 4); await page.getByRole('button', { name: 'Text C' }).click(); assert.match(await page.evaluate(() => document.activeElement.textContent), /^Text CFake text C/); }
    if (part === 'reading') assert.equal(await page.locator('.numbered li').count(), 6);
    await page.clock.fastForward(17 * MIN); await page.getByText('Go on if you like: this time is only our advice.').waitFor();
    await tap('Check my answers'); await page.getByRole('dialog', { name: 'Check my answers?' }).getByText('without an answer').waitFor(); await tap('Go on working');
    const paper = await paperOn(page, part); await answer(page, part, 1); if (part === 'missing') await page.getByText('Every gap has a sentence.').waitFor(); await fits(page, `rd-${part}-answered`, true); await clean(page); await tap('Check my answers');
    await says(`${of - 1} of ${of} right`); await page.getByText('So this app cannot tell you your score or your level.').waitFor(); assert.doesNotMatch(await page.locator('main').innerText(), /undefined|NaN|you passed|\.\.|\[\d/); assert.equal(await page.locator('.results > .wrong').count(), 1); await fits(page, `rd-${part}-after`);
    await page.locator('.wrong summary').first().click(); await page.locator('.wrong details').first().getByText(/^Fake reason/).first().waitFor(); if (part === 'words') await page.locator('.wrong details').first().getByText(/^“Fake sentence 1 has the (tile|lamp|desk|door) in it/).waitFor();
    await page.getByText(/^Read the texts? again$/).click(); if (part === 'missing' || part === 'words') { const right = await page.locator('.put').allInnerTexts(), q = paper.questions.at(-1); assert.deepEqual(right, q.items.map(i => `${i.n} ${q.type === 'fill' ? i.options['abc'.indexOf(i.answer)] : q.options.find(o => o.letter === i.answer).text}`)); } await fits(page, `rd-${part}-why`, true);
    const [kept, ...more] = mine(await p.state()); assert.deepEqual([kept.phase, kept.score, kept.about, more.length], [part, [of - 1, of], [paper.id], 0]); assert.ok(kept.secs >= 17 * 60 && kept.secs < 19 * 60); await clean(page);
    await p.at('progress'); await page.getByText(writes ? /of reading and writing in 1 practice$/ : /of reading in 1 practice$/).waitFor(); await page.getByText(`${of - 1} of ${of} right`).waitFor(); await p.context.close();
  });
  for (const offline of [false, true]) await step(`${size}: the mock exam of the reading${offline ? ', offline, handed in early' : ', until the time is up'}`, async () => {
    const p = await open(device, offline ? /ERR_INTERNET_DISCONNECTED|Failed to load/ : undefined), { page, tap, says } = p, part = n => page.locator('.parts-nav button').nth(n - 1);
    if (offline) { await p.at('settings'); await page.getByText('Everything for the exam exercises is stored on this device').waitFor({ timeout: 30000 }); await p.context.setOffline(true); await page.reload(); }
    await page.clock.install(); await p.at('practise'); await page.getByRole('link', { name: 'Mock exam: reading' }).click(); await page.getByRole('button', { name: 'Start the exam' }).waitFor(); assert.equal(await page.evaluate(() => location.hash), `${HERE}paper/reading`); const before = await page.locator('main').innerText(); assert.match(before, /We do not know if the real test lets you do that\./); assert.match(before, /It takes 50 minutes\./); assert.doesNotMatch(before, /writing|by hand|model answer|checklist/i);
    await tap('Start the exam'); assert.match(await page.locator('.timer').textContent(), /^(50:00|49:5\d) left$/); await page.getByText('Part 1 of 4. Advice: 10 minutes.').waitFor(); await fits(page, 'rd-mock-1'); await answer(page, 'words', 2); await page.clock.fastForward(9 * MIN);
    await tap('Go to part 2'); await says('Missing sentences'); await fits(page, 'rd-mock-2'); await answer(page, 'missing'); await tap('Go to part 3'); await says('Which text?'); await answer(page, 'texts'); await part(2).click(); assert.equal(await page.locator('.gap.full').count(), 6, 'everything is still there'); await tap('Hand in'); await page.getByRole('dialog', { name: 'Hand in your work?' }).getByText('Long text: 6 questions without an answer').waitFor(); await fits(page, 'rd-mock-ask');
    if (offline) await page.locator('dialog').getByRole('button', { name: 'Hand in' }).click();
    else { await tap('Go on working'); await page.goBack(); await page.getByRole('dialog', { name: 'Leave the exam?' }).waitFor(); await tap('Stay'); await page.clock.fastForward(40 * MIN); assert.match(await page.locator('.timer').textContent(), /^[01]:\d\d left$/); await page.locator('.gap').first().click(); await page.clock.fastForward(MIN + 5000); await page.getByText('The time is up, and your work was handed in.').waitFor(); assert.equal(await page.locator('dialog').count(), 0); }
    await says('22 of 30 right'); await page.getByText('LanguageCert does not say how many right answers give a score of 60.').first().waitFor(); assert.doesNotMatch(await page.locator('main').innerText(), /Writing: no mark|model answer/); await fits(page, 'rd-mock-after', true);
    assert.deepEqual(mine(await p.state()).map(x => [x.phase, x.score]), [['words', [9, 11]], ['missing', [6, 6]], ['texts', [7, 7]]]); await clean(page); await page.getByRole('button', { name: /^3\. Which text\?/ }).click(); await says('Which text?'); await page.getByText('7 of 7 right', { exact: true }).waitFor(); await tap('Look at Long text'); await says('Long text'); await tap('Back to your exam'); await says('22 of 30 right');
    assert.equal(await page.evaluate(() => window.mics.length), 0); await page.goBack(); await page.getByRole('dialog', { name: 'Leave your exam?' }).waitFor(); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await says(/^Practise$/); await clean(page); await p.context.close();
  });
}
