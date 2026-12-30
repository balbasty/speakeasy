// The reading of IELTS Academic, beside that of General Training: the choice between them, the three sections on their own, and the mock exam. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { twofold } from '../test/fixture/content.ts';
import { EXAM, itemsOf, mine, onPapers } from './sections.mjs';
import { layoutFaults } from './serve.mjs';

const MIN = 60_000, NOT = /undefined|NaN|\d ?%|\bbands?\b|you passed|you pass|LanguageCert|\[\d/i, exam = twofold();
const PARTS = [['factual', 'Academic text with facts', 13], ['research', 'Academic text about research', 13], ['argued', 'Academic text with an opinion', 14]], GENERAL = ['Everyday texts', 'Texts about work', 'One long text'];
export async function academicAt({ step, open, fits, size, viewport, phone, pens }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, { both, clean, show, row, gap, answer, paperOn, begin } = onPapers(viewport), KEY = 'speakeasy:module';
  const chosen = page => page.evaluate(k => localStorage.getItem(k), KEY), choice = page => page.getByRole('group', { name: 'Which reading' }), doors = (page, names) => Promise.all(names.map((name, i) => page.getByRole('link', { name: `${i + 1}. ${name}` }).waitFor()));
  const academic = async p => { await p.at('practise'); await choice(p.page).getByRole('button', { name: 'Academic' }).click(); await doors(p.page, PARTS.map(x => x[1])); };

  await step(`${size}: IELTS Academic, the choice`, async () => {
    const p = await open(device), { page, says } = p, text = () => page.locator('main').innerText(); await p.at('practise'); await doors(page, GENERAL); assert.equal(await chosen(page), null); const { v, updatedAt } = await p.state() ?? {};
    assert.deepEqual(await choice(page).getByRole('button').evaluateAll(all => all.map(x => [x.textContent, x.getAttribute('aria-pressed')])), [['General Training', 'true'], ['Academic', 'false']]);
    // With keys, and it takes the reading only.
    await choice(page).getByRole('button', { name: 'Academic' }).focus(); await page.keyboard.press('Enter'); await doors(page, PARTS.map(x => x[1])); for (const name of GENERAL) assert.equal(await page.getByRole('link', { name: new RegExp(`\\d\\. ${name}`) }).count(), 0); assert.equal(await chosen(page), 'academic'); assert.deepEqual([(await p.state())?.v, (await p.state())?.updatedAt], [v, updatedAt], 'the progress has nothing of it');
    await page.getByRole('link', { name: 'Mock exam: Academic reading' }).waitFor(); if (pens) await page.getByRole('link', { name: 'Mock exam: writing' }).waitFor(); await page.reload(); await doors(page, PARTS.map(x => x[1]));
    for (const r of ['home', 'exam', 'choose', 'practise', 'privacy', 'practise/paper/reading', ...PARTS.map(x => `practise/${x[0]}`)]) { await p.at(r); await page.locator('h1').first().waitFor(); const t = await text(); if (r !== 'choose' && r !== 'privacy') assert.doesNotMatch(t, NOT, r); await fits(page, `ac-${r.replaceAll('/', '-')}`, true); }
    await p.at('home'); await page.getByText('Academic text with facts').first().waitFor(); assert.equal(await page.getByText('Everyday texts').count(), 0); await p.at('privacy'); await page.getByText(/if you practise the Academic version of IELTS/).waitFor();
    await p.at('exam'); await page.getByRole('group', { name: 'Which reading' }).getByRole('button', { name: 'General Training' }).click(); await page.getByRole('heading', { name: /1\. Everyday texts/ }).waitFor(); assert.equal(await chosen(page), null); await page.getByRole('group', { name: 'Which reading' }).getByRole('button', { name: 'Academic' }).click(); await page.getByRole('heading', { name: /1\. Academic text with facts/ }).waitFor();
    // An address of the other module still opens, and “Delete everything” takes the choice at once.
    await p.at('practise/everyday'); await says('Everyday texts'); await p.at('settings'); await page.getByRole('button', { name: 'Delete everything' }).first().click(); await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click(); await page.waitForFunction(k => localStorage.getItem(k) === null, KEY); await p.context.close();
  });
  if (phone) await step(`${size}: IELTS Academic, with larger text and on small screens`, async () => {
    const p = await open(device), { page, tap } = p; await academic(p); await p.at('settings'); await tap('Larger');
    for (const [width, height] of [[375, 629], [320, 568]]) { await page.setViewportSize({ width, height }); for (const r of ['practise', 'exam', 'home', 'choose', 'progress']) { await p.at(r); await page.locator('h1').first().waitFor(); assert.deepEqual(await layoutFaults(page), [], `${width} ${r}`); await fits(page, `ac-small-${width}-${r}`, true); }
      for (const [part] of PARTS) for (const set of [0, 1]) { const at = `${width} ${part} ${set}`, paper = await begin(p, part, set); assert.deepEqual(await layoutFaults(page), [], `${at} text`); await answer(page, paper); assert.deepEqual(await layoutFaults(page), [], `${at} questions`); await tap('Check my answers'); await page.locator('.results').first().waitFor(); await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); assert.deepEqual(await layoutFaults(page), [], `${at} results`); } }
    await p.context.close();
  });
  await step(`${size}: IELTS Academic, each section`, async () => {
    const p = await open(device), { page, tap, says } = p; await academic(p);
    for (const [part, name, of] of PARTS) { const paper = await begin(p, part, 0), first = itemsOf(paper.questions[0])[0], q = paper.questions[0]; assert.equal(await page.locator('.passages article').count(), 1); await fits(page, `ac-${part}-text`);
      const wrong = q.type === 'gaps' ? 'nothing' : q.type === 'choose' ? 'abcd'.replace(first.answer, '')[0] : q.type === 'match' ? q.options.find(o => o.letter !== first.answer).letter : first.answer === 'not given' ? (q.views ? 'no' : 'false') : 'not given'; await answer(page, paper, { [first.n]: wrong }); await fits(page, `ac-${part}-answered`, true); await clean(page); await tap('Check my answers'); await says(`${of - 1} of ${of} right`); const t = await page.locator('main').innerText(); assert.doesNotMatch(t, NOT); assert.match(t, /this app cannot tell you your score or your level/); await fits(page, `ac-${part}-marked`, true); }
    assert.deepEqual(mine(await p.state()).map(x => [x.phase, x.score]), PARTS.map(([part, , of]) => [part, [of - 1, of]]));
    // Progress tells the two apart, whichever is chosen.
    await begin(p, 'everyday', 0).catch(() => assert.fail('the other module')); await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await p.at('progress'); for (const [, name] of PARTS) await page.getByRole('row', { name: new RegExp(name) }).waitFor(); assert.equal(await page.getByRole('row', { name: /Everyday texts/ }).count(), 0); await fits(page, 'ac-progress', true);
    await p.at('practise'); await choice(page).getByRole('button', { name: 'General Training' }).click(); await doors(page, GENERAL); await p.at('progress'); for (const name of [PARTS[0][1], GENERAL[0]]) await page.getByRole('row', { name: new RegExp(name) }).waitFor(); await p.context.close();
  });
  await step(`${size}: IELTS Academic, the mock exam, while another tab changes the choice`, async () => {
    const p = await open(device), { page, tap, says } = p, part = n => page.locator('.parts-nav button').nth(n - 1); await academic(p); await page.clock.install(); await page.getByRole('link', { name: 'Mock exam: Academic reading' }).click(); await page.getByRole('button', { name: 'Start the exam' }).waitFor(); assert.match(await page.locator('main').innerText(), /It takes 60 minutes\./); await tap('Start the exam'); assert.match(await page.locator('.timer').textContent(), /^(60:00|59:5\d) left$/);
    const first = await paperOn(page, 'factual'), had = [first.id]; await answer(page, first); const tab = await p.context.newPage(); await tab.goto(page.url().replace(/#.*/, '#/practise')); await choice(tab).getByRole('button', { name: 'General Training' }).click(); await doors(tab, GENERAL); await tab.close();
    await part(2).click(); const second = await paperOn(page, 'research'); had.push(second.id); await answer(page, second); await part(1).click(); await show(page, /Questions/); const free = first.questions.find(q => q.type === 'gaps'); if (free) { const i = itemsOf(free)[0]; assert.equal(await gap(page, i.n).inputValue(), i.answer, 'everything is still there'); }
    await part(3).click(); const third = await paperOn(page, 'argued'); had.push(third.id); await answer(page, third); await fits(page, 'ac-mock-3'); await page.clock.fastForward(61 * MIN); await page.getByText('The time is up, and your work was handed in.').waitFor(); await says('40 of 40 right'); await fits(page, 'ac-mock-after', true); assert.deepEqual(mine(await p.state()).map(x => [x.phase, x.score, x.about[0]]), PARTS.map(([phase, , of], i) => [phase, [of, of], had[i]])); await clean(page); await p.context.close();
  });
}
