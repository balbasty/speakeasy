// The reading and the writing of Skills for English: five texts with two questions each, an email or a post, and an essay with three points. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { TIERS } from '../src/app/lib/types.ts';
import { FAKE } from '../test/fixture/content.ts';
import { MIN, SECRET, itemsOf, onPapers } from './sections.mjs';
import { layoutFaults, wordFaults } from './serve.mjs';

const EXAM = 'skills-b2', exam = FAKE[EXAM](), NAMES = ['Five short texts', 'A text with information', 'A longer text'], TASKS = [['sources', 'Write an email or a post', 20, 100, 140], ['writing', 'Write an essay', 40, 150, 200]];
const NOT = /undefined|NaN|\d ?%|\bbands?\b|IELTS|LanguageCert|our advice|score of|your score|your level|examiner|at least \d/i;
export async function tiersAt({ step, open, fits, size, viewport, phone }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, mine = s => s?.exams[EXAM]?.practices ?? [], { both, clean, row, gap, answer, paperOn, begin } = onPapers(viewport, exam), main = page => page.locator('main').innerText();

  await step(`${size}: Skills for English, the pages of the reading and the writing`, async () => {
    const p = await open(device), { page, says } = p;
    await p.at('practise'); for (const [i, name] of [...NAMES, ...TASKS.map(t => t[1])].entries()) assert.equal(await page.getByRole('link', { name: `${i % 3 + 1}. ${name}` }).count(), 1); await page.getByText('Three mock exams, each with no pause and no hints.').waitFor(); assert.equal(await page.getByText('Incomplete', { exact: true }).count(), 1); assert.deepEqual((await page.locator('.skill.gone').allTextContents()).map(t => t.trim()), ['Listening (not here yet)']);
    for (const r of ['home', 'exam', 'practise', 'practise/paper/reading', 'practise/paper/writing', 'progress']) { await p.at(r); await page.locator('h1').first().waitFor(); assert.doesNotMatch(await main(page), NOT, r); await fits(page, `ti-${r.replaceAll('/', '-')}`, true); }
    await p.at('exam'); const about = await main(page); for (const says of [/30 questions in 75 minutes\. There is one clock for all of it\. The minutes for each part are advice from PSI\./, /Two texts in 60 minutes[^\n]*advice from PSI\./, /has three parts, and so does the reading\. The writing has two\./, /Each has up to 15 marks/, /It has no listening for this exam yet/, /between 100 and 140 words/, /This app counts your right answers in the reading\./]) assert.match(about, says);
    for (const [i, part] of TIERS.entries()) { await p.at(`practise/${part}`); await says(NAMES[i]); const t = await main(page); assert.match(t, /one clock for all three parts, so the 25 minutes here are advice from PSI/); assert.match(t, /The app saves only how many answers were right\./); assert.doesNotMatch(t, NOT); await fits(page, `ti-${part}-start`, true); }
    for (const [part, name, min] of TASKS) { await p.at(`practise/${part}`); await says(name); const t = await main(page); assert.match(t, new RegExp(`one clock for both texts, so the ${min} minutes here are advice from PSI`)); assert.match(t, /all three points, in any order/); assert.doesNotMatch(t, NOT); await fits(page, `ti-${part}-start`, true); }
    for (const r of ['everyday', 'reading']) { await p.at(`practise/${r}`); await page.getByText('does not have this part').waitFor(); } await p.context.close();
  });

  await step(`${size}: Skills for English, five short texts with two questions each`, async () => {
    const p = await open(device), { page, tap, says } = p; await page.clock.install(); const paper = await begin(p, 'several', 0);
    assert.equal(await page.locator('.sides').count(), 0); assert.equal(await page.locator('.duo').count(), 5); assert.equal(await page.getByText('Choose the best answer for each question.').count(), 1, 'said once'); await fits(page, 'ti-several-desk', true);
    // Each text stands with its own questions: beside them, or above them on a phone.
    for (const [k, t] of paper.texts.entries()) { const pair = page.locator('.duo').nth(k), text = await pair.getByRole('article', { name: `Text ${t.letter}` }).boundingBox(), asks = await pair.getByRole('region', { name: `Questions about text ${t.letter}` }).boundingBox(); assert.equal(await pair.locator('fieldset').count(), 2); if (both) { assert.ok(asks.x > text.x + text.width - 1); assert.ok(Math.abs(asks.y - text.y) < 30); } else assert.ok(asks.y >= text.y + text.height); }
    await page.getByRole('group', { name: 'Go to a text' }).getByRole('button', { name: 'Text 4' }).click(); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Text 4'); const top = await page.getByRole('article', { name: 'Text 4' }).boundingBox(); assert.ok(top.y >= 0 && top.y < viewport.height / 2, `text 4 is in view: ${top.y}`);
    const wrong = itemsOf(paper.questions[0])[0], other = 'abc'.replace(wrong.answer, '')[0]; await answer(page, paper, { 1: other, 10: '' }); await tap('Check my answers'); await page.getByRole('dialog').getByText('1 question without an answer').waitFor(); await page.locator('dialog').getByRole('button', { name: 'Check my answers' }).click(); await says('8 of 10 right');
    const t = await main(page); assert.match(t, /PSI does not say how many right answers you need to pass\. So this app cannot tell you if you would pass\./); assert.doesNotMatch(t, NOT); assert.equal(await page.getByRole('heading', { name: /^Questions \d and \d+$/ }).count(), 5); await page.getByText('Text 5: Fake piece 1.5').waitFor(); await page.locator('.results summary').first().click(); await page.getByText('The clue for 1 is here.').first().waitFor(); await fits(page, 'ti-several-results', true);
    assert.deepEqual(mine(await p.state()).map(x => [x.phase, x.about, x.score]), [['several', [paper.id], [8, 10]]]); await clean(page); await p.context.close();
  });
  for (const [part, set] of [['inform', 0], ['extended', 1]]) await step(`${size}: Skills for English, ${part === 'inform' ? 'a text with information' : 'a longer text'}`, async () => {
    const p = await open(device), { page, tap, says } = p; await page.clock.install(); const paper = await begin(p, part, set); await fits(page, `ti-${part}-text`, true); await answer(page, paper, part === 'inform' ? { 6: SECRET } : {}); await fits(page, `ti-${part}-questions`, true); if (part === 'inform') { assert.equal(await gap(page, 6).inputValue(), SECRET.slice(0, 60)); await page.getByText('At most two words, and a number if needed.').waitFor(); }
    await page.clock.fastForward(26 * MIN); await page.getByText('The 25 minutes are over. Go on if you like: this time is only advice from PSI.').waitFor(); await tap('Check my answers'); await says(part === 'inform' ? '9 of 10 right' : '10 of 10 right'); assert.doesNotMatch(await main(page), NOT); await fits(page, `ti-${part}-results`, true); await clean(page); await p.context.close();
  });
  await step(`${size}: Skills for English, the mock exam of the reading, until the time is up`, async () => {
    const p = await open(device), { page, tap, says } = p; await page.clock.install(); await p.at('practise'); await page.getByRole('link', { name: 'Mock exam: reading' }).click(); await tap('Start the exam'); assert.match(await page.locator('.timer').textContent(), /^(75:00|74:5\d) left$/); await page.getByText('Part 1 of 3. Advice: 25 minutes.').waitFor(); const had = [];
    for (const [i, part] of TIERS.entries()) { if (i) await tap(`Go to part ${i + 1}`); await says(NAMES[i]); const paper = await paperOn(page, part); had.push(paper.id); await answer(page, paper, i === 2 ? { 10: '' } : {}); await fits(page, `ti-mock-${i + 1}`); }
    await page.locator('.parts-nav button').first().click(); assert.equal(await page.locator('.duo input:checked').count(), 10, 'everything is still there'); await page.clock.fastForward(76 * MIN); await page.getByText('The time is up, and your work was handed in.').waitFor(); await says('29 of 30 right'); assert.doesNotMatch(await main(page), NOT); await fits(page, 'ti-mock-after', true);
    assert.deepEqual(mine(await p.state()).map(x => [x.phase, x.about[0], x.score]), TIERS.map((part, i) => [part, had[i], [i === 2 ? 9 : 10, 10]])); await clean(page); await p.context.close();
  });

  for (const [part, , , least, most] of TASKS) await step(`${size}: Skills for English, ${part === 'sources' ? 'an email or a post' : 'an essay'}`, async () => {
    const p = await open(device), { page, tap, says } = p, field = page.locator('.pad textarea'), length = page.locator('#length'), task = exam[part].tasks[0], many = n => Array(n).fill('word').join(' '); await page.clock.install(); await p.at('practise'); await p.at(`practise/${part}`); await page.getByText('Choose a task').click(); await page.locator('.choice label', { hasText: task.title }).click(); await tap('Start'); await page.getByText(task.prompt).waitFor();
    await page.getByText(new RegExp(`^${task.genre[0].toUpperCase()}${task.genre.slice(1)}, ${least} to ${most} words$`)).waitFor(); await page.getByText(part === 'sources' ? `In your ${task.genre}:` : 'Write about:', { exact: true }).waitFor(); for (const c of task.cover) await page.getByText(c.point, { exact: true }).waitFor();
    // The app says where the real test stops, and never stops anybody.
    await page.getByText(`The real test lets you type ${most} words and no more. This app does not stop you.`).waitFor(); await field.fill(many(least - 1)); await length.getByText(`The task asks for ${least} to ${most}.`).waitFor(); await field.fill(many(most)); await length.getByText('That is the right length.').waitFor(); await field.fill(`${SECRET} ${many(most)}`); await length.getByText(new RegExp(`\\d+ more than ${most}\\.`)).waitFor(); assert.ok((await field.inputValue()).endsWith('word')); await fits(page, `ti-${part}-desk`, true); await clean(page);
    await tap('I have finished writing'); await says('How did it go?'); await page.getByText('The app does not mark your text.').waitFor(); await fits(page, `ti-${part}-review`, true); await page.locator('.checks input').first().check(); await tap('Save and see a model answer'); await page.getByText(`“${task.cover[0].proof}”`).waitFor(); assert.doesNotMatch(await main(page), NOT); await fits(page, `ti-${part}-model`, true);
    const [kept] = mine(await p.state()); assert.deepEqual([kept.phase, kept.about, kept.words > most, 'score' in kept], [part, [task.id], true, false]); await clean(page); await p.context.close();
  });
  await step(`${size}: Skills for English, the mock exam of the writing`, async () => {
    const p = await open(device), { page, tap, says } = p, field = page.locator('.pad textarea'); await page.clock.install(); await p.at('practise/paper/writing'); await tap('Start the exam'); assert.match(await page.locator('.timer').textContent(), /^(60:00|59:5\d) left$/); await field.fill(`${SECRET} ${'one '.repeat(120)}`); await tap('Go to part 2'); await says('Write an essay'); await field.fill(`${SECRET} ${'two '.repeat(170)}`); await page.clock.fastForward(61 * MIN);
    await says('Your exam'); for (const t of ['In the writing, people mark your two texts.', 'This app cannot tell you if you would pass.']) await page.getByText(t).waitFor(); assert.doesNotMatch(await main(page), NOT); await fits(page, 'ti-write-after', true); assert.deepEqual(mine(await p.state()).map(x => x.phase), ['sources', 'writing']); await clean(page); await p.context.close();
  });

  await step(`${size}: Skills for English, reading and writing with the keyboard only`, async () => {
    const p = await open(device), { page, says } = p;
    /** Tab until the wanted thing has the focus, and it must be seen that it has. */
    const reach = async name => { for (let i = 0; i < 120; i++) { await page.keyboard.press('Tab'); const at = await page.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e), l = e.closest('label') ?? e.labels?.[0], t = l ? getComputedStyle(l) : s; return { name: (e.getAttribute('aria-label') ?? (l ?? e).textContent ?? '').trim(), seen: s.outlineStyle !== 'none' || t.outlineStyle !== 'none' || s.boxShadow !== 'none' || t.boxShadow !== 'none' }; }); if (at.name.startsWith(name)) { assert.ok(at.seen, `${name}: the focus is seen`); return; } } assert.fail(`no way to “${name}” with the keyboard`); };
    const press = async name => { await reach(name); await page.keyboard.press('Enter'); };
    // A new page gives the focus to its heading just after it is painted. A person is never faster than that, but this step was.
    const begun = async () => { await page.locator('.desk').waitFor(); await page.waitForFunction(() => document.activeElement?.matches('.desk h1')); };
    await p.at('practise/several'); await press('Start'); await begun(); await press('Text 3'); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Text 3');
    // From a text the next stop is its own first question. The arrows choose, and one more Tab leads to the second question.
    await page.keyboard.press('Tab'); const name = () => page.evaluate(() => document.activeElement.closest('fieldset')?.querySelector('legend').textContent.slice(0, 2)); assert.equal(await name(), '5.'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); assert.equal(await page.locator('fieldset', { hasText: /^5\./ }).locator('input').nth(1).isChecked(), true); await page.keyboard.press('Tab'); assert.equal(await name(), '6.'); await page.keyboard.press('Space');
    await press('Check my answers'); await page.getByRole('dialog').waitFor(); await press('Check my answers'); await says(/^[012] of 10 right$/);
    await p.at('practise/sources'); await press('Start'); await begun(); await reach('Your text'); await page.keyboard.type('Eleven words that somebody has typed with the keys and nothing else.'); await press('I have finished writing'); await press('Skip the checklist'); await page.getByRole('heading', { name: 'A model answer' }).waitFor(); assert.equal(mine(await p.state()).length, 2); await p.context.close();
  });
  if (phone) await step(`${size}: Skills for English, reading and writing on small screens and with larger text`, async () => {
    const p = await open(device), { page, tap } = p;
    for (const [text, width] of [['Normal', 360], ['Larger', 360], ['Larger', 320]]) for (const part of [...TIERS, 'sources', 'writing']) {
      const at = `${text} ${width} ${part}`, sound = async where => { assert.deepEqual(await layoutFaults(page), [], `${at} ${where}`); assert.deepEqual(await wordFaults(page), [], `${at} ${where}`); if (width === 320) await fits(page, `ti-320-${part}-${where}`, true); };
      await page.setViewportSize(viewport); await p.at('settings'); await tap(text); await page.setViewportSize({ width, height: 640 }); await p.at('practise'); await p.at(`practise/${part}`); await sound('start'); await tap('Start'); await page.locator('.desk').waitFor(); await sound('desk'); const other = page.locator('.sides button').last(); if (await other.count()) { await other.click(); await sound('questions'); }
      const end = part === 'sources' || part === 'writing' ? 'I have finished writing' : 'Check my answers'; if (end !== 'Check my answers') await page.locator('.pad textarea').fill('word '.repeat(12)); await tap(end); if (await page.locator('dialog').count()) await page.locator('dialog').getByRole('button', { name: end }).click(); await page.locator('.desk').waitFor({ state: 'detached' }); if (end !== 'Check my answers') await tap('Skip the checklist'); await sound('after');
      await page.goBack(); const leave = page.getByRole('dialog', { name: 'Leave this page?' }).getByRole('button', { name: 'Leave' }); if (end !== 'Check my answers') await leave.click(); await p.says(/^Practise$/);
    }
    await p.context.close();
  });
}
