// PTE Academic: rounds of short items, one after the other. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { banked } from '../test/fixture/bank.ts';

const EXAM = 'pte-academic', NONE = /(?!)/, KEY = 'speakeasy:state', BANK = banked().bank, KINDS = ['gap-list', 'all-right', 'order', 'gap-bank', 'one-right'], KNOWN = new Set([...KINDS, 'mixed']);
const NAMES = { 'gap-list': 'Choose the word for each gap', 'all-right': 'Choose all the right answers', order: 'Put the text in order', 'gap-bank': 'Fill the gaps from a list of words', 'one-right': 'Choose one answer' };
const rounds = s => s?.exams[EXAM]?.practices ?? [];
const itemOf = async page => { const title = await page.locator('.item-head h1').innerText(), i = BANK.find(x => x.title === title); assert.ok(i, title); return i; };
/** Rightly, or with a mistake. */
async function solve(page, right = true) {
  const i = await itemOf(page);
  if (i.kind === 'gap-list') for (const [k, g] of i.gaps.entries()) await page.locator('.one-of').nth(k).locator('label').nth(right ? g.options.indexOf(g.answer) : (g.options.indexOf(g.answer) + 1) % 4).click();
  else if (i.kind === 'gap-bank') { const bank = page.getByRole('list', { name: 'Words' }), words = right ? i.gaps.map(g => g.answer) : [i.spares[0].word, ...i.gaps.slice(1).map(g => g.answer)]; for (const w of words) await bank.getByRole('button', { name: w, exact: true }).click(); }
  else if (i.kind === 'order') {
    // One press at a time, as a person would: each part goes up to its place.
    const now = async () => Promise.all((await page.locator('.order > li > p').allInnerTexts()).map(async t => i.parts.indexOf(t)));
    for (let to = 0; to < (right ? i.parts.length : 2); to++) for (let at = (await now()).indexOf(to); at > to; at--) await page.locator('.order > li').nth(at).getByRole('button', { name: /^Move up/ }).click();
  } else for (const [k, o] of i.options.entries()) if (right ? o.correct : k === i.options.findIndex(x => !x.correct)) await page.locator('.one-of label').nth(k).click();
  return i;
}

export async function itemsAt({ step, open, fits, size, viewport, phone }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, focused = page => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent);
  const begin = async (p, path, n = 3) => { await p.at(`practise/${path}`); await p.page.getByRole('group', { name: 'How many exercises?' }).getByRole('button', { name: String(n), exact: true }).click(); await p.tap('Start'); await p.page.locator('.item-head').waitFor(); };
  await step(`${size}: PTE Academic, every page and every old address`, async () => {
    const p = await open(device, NONE), { page } = p;
    for (const r of ['home', 'practise', 'practise/quick', ...KINDS.map(k => `practise/quick/${k}`), 'practise/quick/nothing', 'progress', 'exam', 'settings', 'choose', 'my-topic', 'practise/mock', 'practise/topic', 'practise/whole', 'practise/paper', 'practise/paper/reading', 'practise/listen', 'practise/listen-mix', 'practise/words', 'practise/quiet', 'practise/mix']) {
      await p.at(r); await page.waitForTimeout(150); const text = await page.locator('body').innerText(); assert.doesNotMatch(text, /undefined|NaN|\b0 min|null|\[object/, r); if (r !== 'settings') assert.doesNotMatch(text, /for now/, r); assert.ok((await page.locator('h1').first().innerText()).length > 2, r); await fits(page, `pte-${r.replaceAll('/', '-')}`, true);
      assert.doesNotMatch(await page.locator('main').innerText(), /You need \d/, r);
    }
    await p.at('exam'); const page_ = await page.locator('main').innerText(); for (const said of ['Pearson presents this test for work and study visas', '26 March 2027', 'This app does not know if your scores for reading and writing count too.', 'before you book']) assert.ok(page_.includes(said), said);
    await p.at('practise'); assert.deepEqual(await page.locator('main .group').first().getByRole('heading', { level: 3 }).allInnerTexts(), ['Reading mix', ...KINDS.map(k => NAMES[k])]); assert.equal(await page.getByRole('link', { name: /Mock|whole exam/i }).count(), 0);
    await p.context.close();
  });
  for (const kind of KINDS) await step(`${size}: PTE Academic, ${NAMES[kind]}`, async () => {
    const p = await open(device, NONE), { page, tap, says } = p; await begin(p, `quick/${kind}`); await fits(page, `pte-round-${kind}`);
    assert.equal(await page.locator('.timer').innerText(), '1 of 3'); await solve(page, false); await tap('Check'); const why = page.locator('.item-head'); await why.getByText('comes back at the end of the round').waitFor(); assert.match(await why.innerText(), /^(Not|Partly) right/); await fits(page, `pte-why-${kind}`, true); assert.equal(rounds(await p.state()).length, 0, 'not yet');
    if (kind === 'all-right') assert.match(await why.innerText(), /0 right, 1 wrong: 0 of [23] points/);
    for (const d of await page.locator('main summary').all()) await d.click(); await fits(page, `pte-why-open-${kind}`, true); const first = await page.evaluate(() => document.querySelector('.item-head b').textContent.slice(0, -1));
    // Without an answer the app asks once.
    await tap('Next'); await tap('Check'); await page.getByRole('status').filter({ hasText: /Check anyway\?$/ }).waitFor(); await fits(page, `pte-ask-${kind}`); await solve(page); await tap('Check'); await says('All right'); await tap('Next'); await solve(page); await tap('Check'); await says('All right');
    let [one] = rounds(await p.state()); assert.deepEqual([one.phase, one.about.length, one.turns, one.ticked, one.missed], [kind, 3, 0, [], []]); const { score } = one; assert.ok(score[0] < score[1] && one.secs > 0);
    await tap('Repeat 1 mistake'); assert.equal(await page.locator('.item-head h1').innerText(), first); assert.equal(await page.locator('.timer').innerText(), 'Again'); await solve(page); await tap('Check'); await page.getByText('not counted this time').waitFor(); await tap('End the round');
    await says('End of the round'); await page.getByText(`${score[0]} of ${score[1]} points`, { exact: true }).waitFor(); assert.equal(await page.locator('.results > li').count(), 3); await fits(page, `pte-end-${kind}`, true); assert.deepEqual(rounds(await p.state()), [one]);
    // Another round begins with what was not there before.
    await tap('Another round'); const it = await itemOf(page); assert.ok(!one.about.includes(it.id)); await p.page.getByRole('button', { name: 'Leave', exact: true }).click(); await says('Practise'); await p.at('progress'); await page.getByRole('row', { name: new RegExp(`${NAMES[kind]}.*1.*${score[0]} of ${score[1]}`) }).waitFor(); await fits(page, `pte-progress-${kind}`, true);
    await p.at('home'); await page.getByText('1 round of practice').waitFor(); await fits(page, 'pte-home-used', true); assert.doesNotMatch(await page.evaluate(k => localStorage.getItem(k).replace(/"(all|one)-right"/g, ''), KEY), /right|wrong/); await p.context.close();
  });
  await step(`${size}: PTE Academic, a mix, left in the middle and opened again`, async () => {
    const p = await open(device, NONE), { page, tap, says } = p, dialog = page.getByRole('dialog', { name: 'Leave this round?' }); await begin(p, 'quick', 5); const kinds = [];
    kinds.push((await solve(page)).kind); await page.goBack(); await dialog.getByText('Your answer is not checked yet').waitFor(); await fits(page, 'pte-leave'); await dialog.getByRole('button', { name: 'Stay' }).click(); await tap('Check'); await tap('Leave'); await dialog.getByText('nothing of this round is kept').waitFor(); await dialog.getByRole('button', { name: 'Stay' }).click();
    for (let n = 1; n < 4; n++) { await tap('Next'); kinds.push((await solve(page)).kind); await tap('Check'); } assert.deepEqual(kinds, KINDS.filter(k => kinds.includes(k)).flatMap(k => kinds.filter(x => x === k)), 'in the order of the test');
    page.on('dialog', d => d.accept()); await page.reload(); await says('Reading mix'); const [one, ...more] = rounds(await p.state()); assert.equal(more.length, 0); assert.deepEqual([one.phase, one.about.length], ['mixed', 4]); assert.ok(KNOWN.has(one.phase)); await p.at('progress'); await page.getByRole('row', { name: /Reading mix/ }).waitFor(); await p.context.close();
  });
  await step(`${size}: PTE Academic with the keyboard alone, and what a screen reader hears`, async () => {
    const p = await open(device, NONE), { page, says } = p, key = k => page.keyboard.press(k), to = async (name, back) => { for (let n = 0; n < 60; n++) { if ((await focused(page))?.trim() === name) return; await key(back ? 'Shift+Tab' : 'Tab'); } throw new Error(`${name} cannot be reached: ${await focused(page)}`); };
    await p.at('practise/quick/order'); await to('3'); await key('Enter'); await to('Start'); await key('Enter'); await page.locator('.order').waitFor(); let i = await itemOf(page); await page.waitForFunction(t => document.activeElement?.textContent === t, i.title);
    const names = await page.locator('.order button').evaluateAll(all => all.map(b => b.getAttribute('aria-label'))); assert.equal(names.length, 2 * i.parts.length); assert.ok(names.every(n => /^Move (up|down): \S+ \S+/.test(n))); assert.equal(await page.locator('.order [aria-disabled=true]').count(), 2);
    // The focus stays on the button that was pressed, also at the top, and the status says the new place.
    const last = page.locator('.order > li').last().getByRole('button', { name: /^Move up/ }), name = await last.getAttribute('aria-label'); await last.focus(); for (let at = i.parts.length - 1; at > 0; at--) { await key('Enter'); await page.getByRole('status').filter({ hasText: `Moved to place ${at} of ${i.parts.length}.` }).waitFor({ state: 'attached' }); assert.equal(await focused(page), name); }
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-disabled')), 'true'); await key('Enter'); assert.equal(await focused(page), name); assert.equal(await page.locator('.order > li').first().getByRole('button', { name }).count(), 1);
    await to('Check'); await key('Enter'); await page.waitForFunction(() => /right$/.test(document.activeElement?.textContent ?? '') && document.activeElement.tagName === 'H1'); await p.context.close();
    const q = await open(device, NONE); await begin(q, 'quick/gap-bank'); const b = q.page; i = await itemOf(b); const gap = n => b.getByRole('button', { name: new RegExp(`^Gap ${n}, `) }), at = async n => (await gap(n).getAttribute('aria-label'));
    assert.equal(await at(2), 'Gap 2, empty'); await gap(2).focus(); await b.keyboard.press('Enter'); assert.equal(await gap(2).getAttribute('aria-pressed'), 'true'); const word = b.getByRole('list', { name: 'Words' }).getByRole('button').first(), w = await word.innerText(); await word.focus(); await b.keyboard.press('Space'); assert.equal(await at(2), `Gap 2, ${w}`); assert.equal(await word.getAttribute('aria-disabled'), 'true'); assert.equal(await word.textContent(), `${w} used`);
    await b.getByRole('status').filter({ hasText: `“${w}” is in gap 2.` }).waitFor(); await b.keyboard.press('Space'); assert.equal(await at(1), 'Gap 1, empty', 'a word goes into one gap only'); await gap(2).focus(); await b.keyboard.press('Enter'); assert.equal(await at(2), 'Gap 2, empty'); assert.ok(await word.isEnabled());
    const sorted = await b.getByRole('list', { name: 'Words' }).getByRole('button').allInnerTexts(); assert.deepEqual(sorted, sorted.toSorted((x, y) => x.localeCompare(y, 'en'))); await q.context.close();
    const r = await open(device, NONE); await begin(r, 'quick/all-right'); i = await itemOf(r.page); assert.equal(await r.page.getByRole('group', { name: i.ask }).getByRole('checkbox').count(), i.options.length); await r.page.getByText('A wrong answer takes a point away.').waitFor(); assert.doesNotMatch(await r.page.locator('main').innerText(), /two answers|three answers|choose (2|3)/i); await r.context.close();
  });
  await step(`${size}: PTE Academic without a connection`, async () => {
    const p = await open(device, NONE), { page, tap, says } = p; await p.at('practise'); await page.waitForFunction(async () => { const r = await navigator.serviceWorker.ready; if (!r.active || !navigator.serviceWorker.controller) return false; for (const n of await caches.keys()) if ((await (await caches.open(n)).keys()).some(q => /assets\/pte-academic-/.test(q.url))) return true; return false; }, null, { timeout: 60_000 });
    await p.context.setOffline(true); await page.reload(); await begin(p, 'quick/one-right'); await solve(page); await tap('Check'); await says('All right'); await p.context.close();
  });
  if (phone) await step(`${size}: PTE Academic at 320 pixels with the largest text`, async () => {
    const p = await open({ ...device, colorScheme: 'dark' }, NONE), { page, tap } = p; await p.at('settings'); await tap('Larger'); await page.setViewportSize({ width: 320, height: 568 });
    for (const kind of KINDS) {
      await p.at('practise'); await begin(p, `quick/${kind}`); await fits(page, `pte-320-${kind}`); const small = await page.locator('.moves .btn, .bank .btn, .hole').evaluateAll(all => all.map(e => e.getBoundingClientRect()).filter(r => r.height < 44).length); assert.equal(small, 0, `${kind}: buttons under 44 pixels`);
      for (let n = 0; n < 3; n++) { await solve(page, false); await tap('Check'); await fits(page, `pte-320-why-${kind}`); if (n < 2) await tap('Next'); } await fits(page, `pte-320-last-${kind}`); await tap('End the round'); await fits(page, `pte-320-end-${kind}`);
    }
    for (const r of ['home', 'practise', 'exam', 'progress', 'choose', 'practise/quick/order']) { await p.at(r); await fits(page, `pte-320-${r.replaceAll('/', '-')}`); } await p.context.close();
  });
}
