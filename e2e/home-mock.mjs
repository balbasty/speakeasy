// PTE Home B1: the mock exam of the whole test, with a clock. The invented content has a short one: two sentences, a picture, a story to tell again, and a story with questions. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { homely } from '../test/fixture/pte-home-b1.ts';

const EXAM = 'pte-home-b1', NONE = /(?!)/, MIN = 60_000, BANK = homely().bank, STORY = 5, NOT = /undefined|NaN|\[object|for now|\d ?%|reading|writing|all four|\btexts\b|points|without an answer|(?<!if )you (?:will|would) pass\b|\bpassed\b|\bfailed\b/i;

export async function homeMockAt({ step, open, fits, size, viewport, phone }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM };
  const enter = async ({ quiet = NONE, before = async () => {}, ...more } = {}) => {
    const p = await open({ ...device, ...more }, quiet), { page, tap, says } = p; await page.clock.install(); await before(p);
    await page.addInitScript(() => { window.players = new Set(); window.sounds = 0; const { play } = HTMLMediaElement.prototype; HTMLMediaElement.prototype.play = function () { window.players.add(this); if (this.src.startsWith('blob:')) window.sounds++; return play.call(this); }; });
    await p.at('practise/mock');
    const act = {
      noted: () => page.evaluate(() => JSON.parse(sessionStorage.getItem('speakeasy:run'))), saved: async () => (await p.state())?.exams[EXAM]?.practices ?? [], text: () => page.locator('main').innerText(), sounds: () => page.evaluate(() => window.sounds),
      ex: n => page.locator('.session-name').getByText(`Exercise ${n} of `).waitFor(), bar: t => page.locator('.soundbar').getByText(t, { exact: true }).waitFor(), head: t => page.locator('.item-head h1').getByText(t, { exact: true }).waitFor(), next: () => page.locator('.session-actions').getByRole('button', { name: 'Next', exact: true }).click(),
      /** The time to look, or to get ready, goes by in a moment, and nothing on the page can hurry it. */
      comes: async ms => { assert.equal(await page.getByRole('button', { name: /Play it now|now$|Do it again/ }).count(), 0); await page.clock.fastForward(ms); },
      speaks: async (ms = 300) => { await p.bar('Speak now'); await page.waitForTimeout(ms); await p.next(); },
      /** One of the first four, to its end. */
      one: async (n, ms) => { await p.ex(n); if (n !== 3) { await page.locator('.soundbar.look').waitFor(); await p.comes(4000); } if (n > 2) { await p.bar('Get ready'); await p.comes(26_000); } await p.speaks(ms); },
      /** The question `k` of the story. Its sound comes by itself. */
      ask: async (k, ms) => { await p.head(`Question ${k} of 3`); await page.clock.fastForward(1100); await p.speaks(ms); },
      clean: async () => { assert.doesNotMatch(await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie, await indexedDB.databases()])), /blob:|marble|hairdresser|Fake/); assert.doesNotMatch(await p.text(), NOT); },
      again: async () => { page.once('dialog', d => void d.accept()); await page.reload(); await says('Your exam was interrupted'); },
      rows: () => page.locator('.log li').evaluateAll(all => all.map(li => [li.querySelector('b').textContent, li.querySelector('span').textContent])),
    };
    return Object.assign(p, act, { tap });
  };

  await step(`${size}: PTE Home, the way into the mock exam`, async () => {
    const p = await enter(), { page, says } = p; await says('Mock exam'); const text = await p.text(); assert.match(text, /5 exercises, one after the other\. It takes about 22 minutes\./); assert.doesNotMatch(text, NOT);
    for (const x of ['Say it again: 2 times', 'Listen and answer: once', 'come 4 to 5 times each', 'The order here is that of Pearson’s page.', 'The others are our choice', 'you cannot go back to an exercise, and you hear every recording once', 'Your recordings are only on this page until you leave it.', 'A microphone. You can also do it without recording.']) assert.ok(text.includes(x), x); assert.doesNotMatch(text, /break|parts?\b/); await fits(page, 'hm-before', true);
    for (const r of ['practise/mock/speaking-listening', 'practise/mock/reading']) { await p.at(r); await says('Mock exam'); assert.match(await p.text(), /about 22 minutes/, r); }
    await p.at('practise'); const group = page.locator('main .group', { hasText: 'The whole test' }); assert.deepEqual(await group.getByRole('heading', { level: 3 }).allInnerTexts(), ['Mock exam']); assert.match(await group.innerText(), /5 exercises\. Afterwards you look back\.\s+About 22 minutes\./); await group.scrollIntoViewIfNeeded(); await fits(page, 'hm-door', true);
    await p.at('home'); await page.getByRole('link', { name: 'Mock exam', exact: true }).click(); await says('Mock exam'); await page.getByRole('button', { name: 'Start and record' }).waitFor(); await p.context.close();
  });
  await step(`${size}: PTE Home, the mock exam with the microphone, and the look back`, async () => {
    const p = await enter(), { page, tap, says } = p; await tap('Start and record'); await p.one(1, 1200); assert.equal(await p.sounds(), 1); await p.one(2, 1200); await p.ex(3); await fits(page, 'hm-picture'); await p.one(3, 1200); await p.one(4, 1200);
    await p.ex(STORY); const title = await page.locator('.item-head h1').innerText(), item = BANK.find(i => i.title === title); assert.equal(item.kind, 'hear-answer'); await page.locator('.soundbar.look').waitFor(); await fits(page, 'hm-story'); const before = await p.sounds(); await p.comes(4000);
    for (const k of [1, 2, 3]) { await p.head(`Question ${k} of 3`); const text = await p.text(); for (const q of item.asks) assert.ok(!text.includes(q.recording.turns[0].text) && !text.includes(q.accept[0])); if (k === 1) await fits(page, 'hm-question'); await p.ask(k, k === 2 ? 50 : 1200); }
    await says('Your whole exam'); assert.equal(await p.sounds(), before + 4, 'everything once'); await p.micOff(); assert.equal(await p.noted(), null); const rows = await p.rows(); assert.deepEqual(rows.map(r => r[0]), ['Say it again', 'Describe a picture', 'Say what you heard', 'Listen and answer']); assert.ok(rows.every(r => /of speaking$/.test(r[1])), JSON.stringify(rows));
    assert.match(await p.text(), /In “Listen and answer”, say for each question if you had it\./); assert.match(await p.text(), /This is not a test result, and it does not say if you will pass\./); await fits(page, 'hm-end', true); const list = page.locator('main .topics button'); assert.equal(await list.count(), 5); assert.match(await list.last().innerText(), /Not checked yet/);
    await list.nth(2).click(); await says('Listen to yourself'); await page.locator('.drawn svg').waitFor(); await page.locator('summary', { hasText: 'Read what is in the picture' }).waitFor(); await fits(page, 'hm-look-picture', true); await page.locator('.session-actions').getByRole('button', { name: 'Back to your results' }).click();
    await list.last().click(); await says('Did you have it?'); for (const q of item.asks) assert.ok((await p.text()).includes(q.recording.turns[0].text) && (await p.text()).includes(q.accept[0])); assert.ok(await page.getByRole('button', { name: /^Your answer to question/ }).count() >= 2); assert.equal(await page.getByRole('button', { name: 'Do it again' }).count(), 0);
    const say = (k, what) => page.getByRole('group', { name: `Question ${k}`, exact: true }).getByRole('button', { name: what, exact: true }).click(); await say(1, 'I had it'); await say(2, 'I had it'); await say(3, 'I had it'); await say(2, 'I did not'); await fits(page, 'hm-look-story', true); await page.getByRole('button', { name: 'Your answer to question 1' }).click(); await page.getByRole('button', { name: 'Stop to question 1' }).waitFor();
    await page.locator('.session-actions').getByRole('button', { name: 'Back to your results' }).click(); await says('Your whole exam'); assert.match((await p.rows()).at(-1)[1], /of speaking\. By your own check, 2 of 3 right$/); assert.match(await list.last().innerText(), /2 of 3 right, you say/); await fits(page, 'hm-end-checked', true); await p.clean();
    await list.last().click(); assert.equal(await page.getByRole('button', { name: 'I did not', pressed: true }).count(), 1, 'what was said is still there'); await page.locator('.session-actions').getByRole('button', { name: 'Back to your results' }).click();
    const all = await p.saved(); assert.deepEqual(all.map(x => [x.phase, x.turns, x.ticked.length, x.missed.length, 'score' in x]), [['repeat', 2, 0, 0, false], ['picture', 1, 0, 0, false], ['retell', 1, 0, 0, false], ['hear-answer', 1, 2, 1, false]]); assert.equal((await p.state()).v, 5);
    await page.goBack(); await page.getByRole('dialog', { name: 'Leave without looking back?' }).getByRole('button', { name: 'Leave', exact: true }).click(); await says('Practise'); await p.at('progress'); await page.getByText('By your own check, 2 of 3 right').waitFor(); await p.context.close();
  });
  await step(`${size}: PTE Home, the mock exam without a microphone and a connection, and what comes between`, async () => {
    const p = await enter({ quiet: /ERR_INTERNET_DISCONNECTED .*\/assets\// }), { page, tap, says } = p; await tap('Start without recording'); await p.ex(1); await p.context.setOffline(true); await p.one(1); await p.one(2);
    // The time to speak ends by itself, and the picture is there without a connection.
    await p.ex(3); assert.ok(await page.locator('.drawn svg path').count() > 20); await p.bar('Get ready'); await p.comes(26_000); await p.bar('Speak now'); await page.clock.fastForward(41_000); await p.ex(4); assert.equal((await p.saved()).at(-1).secs, 40); await p.one(4);
    // A call stops the story. It counts as heard, and the questions come.
    await p.ex(STORY); await page.locator('.soundbar.look').waitFor(); await p.comes(4000); await page.locator('.soundbar.playing').waitFor(); const heard = await p.sounds(); await page.evaluate(() => { for (const x of window.players) x.pause(); }); await p.head('Question 1 of 3'); assert.equal((await p.noted()).cuts, 1); assert.equal(await page.getByRole('button', { name: 'Start this exercise again' }).count(), 0);
    // Somebody leaves the page while they answer: the time goes on, and the next question comes.
    await page.clock.fastForward(1100); await p.bar('Speak now'); await p.hide(true); await page.clock.fastForward(11_000); await p.hide(false); await p.head('Question 2 of 3'); await p.ask(2); await p.ask(3, 1200); await says('Your whole exam'); assert.equal(await p.sounds(), heard + 3); await page.getByText('It was interrupted once.').waitFor();
    assert.equal(await page.evaluate(() => window.mics.length), 0); await page.locator('main .topics button').last().click(); await says('Did you have it?'); await page.getByRole('group', { name: 'Question 1', exact: true }).waitFor(); assert.equal(await page.getByRole('button', { name: /^Your answer to/ }).count(), 0); await p.clean(); await p.context.close();
  });
  await step(`${size}: PTE Home, a mock exam that is loaded again, or ended`, async () => {
    const p = await enter(), { page, tap, says } = p; await tap('Start without recording'); await p.one(1); await p.ex(2); await page.locator('.soundbar.look').waitFor(); await p.again(); await page.getByText('It stopped at exercise 2 of 5. That exercise is gone, and is not counted.').waitFor(); assert.doesNotMatch(await p.text(), NOT); await fits(page, 'hm-again', true); await page.clock.fastForward(30 * MIN); await tap('Without recording'); await p.one(3); await p.one(4);
    // In the middle of the story: all of it is lost, and it was the last one.
    await p.ex(STORY); await page.locator('.soundbar.look').waitFor(); await p.comes(4000); await p.ask(1); await p.head('Question 2 of 3'); await p.again(); await page.getByText('It stopped at exercise 5 of 5.').waitFor(); await tap('See your results'); await says('Your whole exam'); const rows = await p.rows(); assert.match(rows[0][1], /of speaking, in 1 of 2$/); assert.deepEqual(rows.at(-1), ['Listen and answer', 'Not counted']); await p.clean(); assert.equal((await p.saved()).some(x => x.phase === 'hear-answer'), false);
    page.once('dialog', d => void d.accept()); await page.reload(); await says('Mock exam'); await tap('Start without recording'); await p.one(1); await p.ex(2); await page.goBack(); const dialog = page.getByRole('dialog', { name: 'End the exam?' }); await dialog.getByText('your recordings are deleted').waitFor(); await fits(page, 'hm-leave'); await dialog.getByRole('button', { name: 'End the exam' }).click(); await says('Your whole exam'); assert.equal((await p.rows()).filter(r => r[1] === 'Not counted').length, 3); await p.context.close();
  });
  await step(`${size}: PTE Home, a mock exam where a question has no sound, or there is no microphone`, async () => {
    const p = await enter({ serviceWorkers: 'block', quiet: /ERR_FAILED|Service Worker registration blocked/, before: p => p.page.route(/audio\/pte-home-b1\/qh-[\d]+-2\.mp3/, r => r.abort()) }); await p.tap('Start without recording'); await p.says('1 sound is missing'); await p.tap('Go on without it'); await p.page.locator('.session-name').getByText(/Exercise 1 of\s4/).waitFor(); await p.context.close();
    const q = await enter({ before: async p => { await p.context.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')); }); } }); await q.tap('Start and record'); await q.says('No microphone'); await q.tap('Go on without recording'); await q.one(1); await q.ex(2); await q.context.close();
  });
  if (phone) await step(`${size}: PTE Home, the mock exam at 320 pixels with the largest text, in the dark`, async () => {
    const p = await enter({ colorScheme: 'dark' }), { page, tap, says } = p; await p.at('settings'); await tap('Larger'); await page.setViewportSize({ width: 320, height: 568 }); await p.at('practise/mock'); await fits(page, 'hm-320-before', true); await tap('Start without recording'); for (const n of [1, 2, 3, 4]) { if (n === 3) { await p.ex(3); await fits(page, 'hm-320-picture'); } await p.one(n); } await p.ex(STORY); await page.locator('.soundbar.look').waitFor(); await p.comes(4000); await p.head('Question 1 of 3'); await fits(page, 'hm-320-question'); for (const k of [1, 2, 3]) await p.ask(k, 1100);
    await says('Your whole exam'); await fits(page, 'hm-320-end', true); await page.locator('main .topics button').last().click(); await says('Did you have it?'); await fits(page, 'hm-320-look', true); await p.context.close();
  });
}
