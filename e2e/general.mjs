// Browser tests of the general practice, with its real content and sounds. e2e/run.mjs runs them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layoutFaults } from './serve.mjs';

const content = JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8')), KEY = 'speakeasy:state', DAY = 86400e3;
const topics = ['sounds', 'sentences', 'phrases'].flatMap(k => content[k].map(t => `practise/${k}/${t.id}`));
/** Notes what is played, because the player's audio element is not on the page. */
const listen = () => { window.played = []; window.mine = []; window.revoked = []; const make = URL.createObjectURL; URL.createObjectURL = b => { const u = make.call(URL, b); if (b.type !== 'audio/mpeg') window.mine.push([u, b.type]); return u; }; const drop = URL.revokeObjectURL; URL.revokeObjectURL = u => { window.revoked.push(u); drop.call(URL, u); }; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.played.push(this.src); return play.call(this); }; };
const old = () => ({ v: 1, createdAt: 1, updatedAt: 1, backupAt: null, resetAt: 0, prefsAt: 0, practices: [{ id: 'a', at: 5, phase: 'topic', about: [], secs: 60, turns: 2, ticked: [], missed: [], markedAt: 0 }], topic: { title: 'Bees', points: [], at: 1 }, settings: { examDate: null, theme: 'system', text: 'normal' } });

export async function generalAt({ step, open, fits, size, viewport, phone }) {
  const enter = async () => { const p = await open({ viewport, hasTouch: phone, isMobile: phone }); await p.context.addInitScript(listen); return { ...p, count: () => p.page.evaluate(() => window.played.length), one: n => p.page.getByRole('button', { name: n, exact: true }) }; };
  const known = async p => Object.fromEntries((await p.state()).general.map(m => [m.id, m]));

  await step(`${size}: general practice, pages`, async () => {
    const p = await enter(), { page } = p;
    for (const r of ['practise/sounds', 'practise/sentences', 'practise/phrases', 'practise/review', 'practise/sounds/last-sounds', 'practise/sentences/longer', 'practise/phrases/opinions']) { await p.at(r); await fits(page, r.replaceAll('/', '-'), true); }
    for (const r of topics) { await p.at(r); assert.deepEqual(await layoutFaults(page), [], r); }
    await p.at('practise/phrases/clarifying'); await page.getByText('Show the phrases').click(); assert.deepEqual(await layoutFaults(page), []);
    for (const r of ['practise/sounds/nothing', 'practise/sounds/__proto__', 'practise/phrases/i-ee', 'practise/review/x', 'practise/topic/x']) { await p.at(r); await p.says('Page not found'); }
    await p.at('settings'); await p.tap('Larger'); if (phone) await page.setViewportSize({ width: 360, height: 640 });
    for (const r of ['practise', 'practise/sounds/i-ee', 'practise/sentences/longer', 'practise/phrases/gaining-time', 'practise/review']) { await p.at(r); assert.deepEqual(await layoutFaults(page), [], `${r}, larger`); }
    await p.context.close();
  });

  await step(`${size}: listen and choose`, async () => {
    const p = await enter(), { page, tap } = p; await p.at('practise'); await page.getByRole('link', { name: /Sounds and words/ }).click(); await page.getByRole('link', { name: /Short i and long ee/ }).click(); await p.says('Short i and long ee');
    await page.getByRole('button', { name: 'Listen to ship' }).click(); await page.waitForFunction(() => window.played.length === 1); await tap('Listen and choose');
    let right = 0;
    for (let n = 1; n <= 10; n++) {
      await p.says('Which word do you hear?'); await page.getByText(`${n} of 10`).waitFor(); if (n === 1) { await fits(page, 'hear'); await page.waitForFunction(() => window.played.length === 2, null, { timeout: 5000 }); }
      const first = page.locator('.pair button').first(); if (n === 2) { await first.focus(); await page.keyboard.press('Enter'); } else await first.click();
      const says = page.getByRole('heading', { name: /^(Yes|No), / }); await says.waitFor(); assert.ok(await says.evaluate(h => h === document.activeElement), 'the answer has the focus'); const good = (await says.textContent()).includes('Yes'); right += good;
      if (n === 1 || (!good && right === n - 1)) await fits(page, 'hear-answer');
      if (n === 1) { const before = await p.count(); for (const i of [0, 1]) { await page.locator('.pair button').nth(i).click(); await page.waitForFunction(b => window.played.length > b, before + i); } }
      await tap('Next');
    }
    await p.says('End of the round'); await page.getByText('You did 10 exercises.').waitFor(); await fits(page, 'round-end'); const all = Object.values(await known(p));
    assert.equal(all.length, 10); assert.ok(all.every(m => m.id.startsWith('hear/') && m.times === 1 && (m.missed ? m.step === 1 && m.due > Date.now() && m.due <= Date.now() + 1.1 * DAY : m.step === 0))); assert.equal(all.filter(m => !m.missed).length, right);
    assert.equal(await page.evaluate(() => window.mics.length + window.contexts.length), 0, 'the microphone was never asked for');
    // Leaving in the middle loses nothing.
    await tap('Another round'); await page.locator('.pair button').first().click(); await tap('Next'); await p.says('Which word do you hear?'); await tap('Leave'); await p.says('Short i and long ee'); assert.equal(Object.values(await known(p)).reduce((n, m) => n + m.times, 0), 11); await p.context.close();
  });

  await step(`${size}: say words, with a microphone`, async () => {
    const p = await enter(), { page, tap, one } = p; await p.at('practise/sounds/th-s'); await tap('Say the words'); await one('Record').waitFor(); await fits(page, 'say'); assert.equal(await page.evaluate(() => window.mics.length), 0, 'nothing is recorded before a tap');
    const word = async () => (await page.locator('h1.word').evaluate(h => h.firstChild.textContent)), one1 = await word();
    await page.waitForFunction(() => window.played.length === 1); await tap('Record'); await page.getByText('Speak now. We are recording.').waitFor(); await page.waitForTimeout(1500); await fits(page, 'say-recording'); await tap('Stop'); await one('Close enough').waitFor(); await p.micOff();
    await page.waitForFunction(() => window.played.length === 3, null, { timeout: 8000 }); await fits(page, 'say-compare'); const mine = await page.evaluate(() => window.played[2]); assert.notEqual(mine, await page.evaluate(() => window.played[1]), 'first the example, then the learner');
    await tap('You'); await page.waitForFunction(() => window.played.length === 4); await tap('Record again'); await page.waitForTimeout(1500); await tap('Stop'); await one('Not yet').waitFor(); await p.micOff(); await tap('Not yet'); await page.getByText('2 of 10').waitFor();
    const two = await word(); await tap('Without recording'); await tap('I have said it'); await tap('Close enough'); await page.getByText('3 of 10').waitFor(); const k = await known(p); assert.equal(k[`say/${one1}`].step, 1); assert.equal(k[`say/${two}`].step, 0);
    assert.doesNotMatch(JSON.stringify(await p.state()), /blob:|wav|audio/i); assert.deepEqual(await page.evaluate(() => window.mine.filter(([u]) => !window.revoked.includes(u))), [], 'every recording has been let go'); assert.ok(await page.evaluate(() => window.mine.length >= 2));
    // Leaving while recording switches the microphone off.
    await tap('Record'); await page.getByText('Speak now').waitFor(); await tap('Leave'); await p.says('th and s'); await p.micOff(); await p.context.close();
  });

  await step(`${size}: sentences and phrases`, async () => {
    const p = await enter(), { page, tap, one } = p; await p.at('practise/sentences/longer'); await tap('Start'); await tap('Slower'); await page.waitForFunction(() => window.played.length >= 1); await fits(page, 'sentence'); assert.match(await page.getByRole('heading', { level: 1 }).textContent(), /[.?]/);
    await tap('Record'); await page.getByText('Speak now').waitFor(); await page.waitForTimeout(1500); await tap('Stop'); await one('Slower').waitFor(); await p.micOff(); await fits(page, 'sentence-compare'); await tap('Not yet'); await page.getByText('2 of 6').waitFor(); await tap('Leave');
    await p.at('practise/phrases/opinions'); await tap('Start'); const task = await page.getByRole('heading', { level: 1 }).textContent(), cue = content.phrases.find(t => t.id === 'opinions').items.find(c => c.task === task); await page.getByText(cue.cue).waitFor(); await fits(page, 'phrase');
    for (const w of cue.ways) assert.equal(await page.getByText(w.text).count(), 0, 'first from memory'); await tap('Record'); await page.getByText('Speak now').waitFor(); await page.waitForTimeout(1500); await tap('Stop'); await p.says('Some good ways'); await p.micOff();
    for (const w of cue.ways) { await page.getByText(w.text).waitFor(); await page.getByRole('button', { name: `Listen to: ${w.text}` }).click(); } await tap('Your answer'); await fits(page, 'phrase-ways'); await tap('Yes'); await page.getByText('2 of 6').waitFor(); assert.equal((await known(p))[`phrase/${cue.id}`].step, 0);
    await tap('Leave'); await p.at('progress'); await page.getByText('1 of 36').waitFor(); await page.getByText('Show what comes back').click(); await fits(page, 'progress-general', true); await p.context.close();
  });

  await step(`${size}: review`, async () => {
    const p = await enter(), { page, tap } = p, at = Date.now() - 3 * DAY, m = (id, step = 1) => ({ id, at, times: 1, missed: 1, step, due: at + DAY });
    // Progress from before the general practice still loads.
    await p.at('settings'); await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, old()]); await page.reload(); await p.at('progress'); await page.getByText('of speaking in 1 practice').waitFor(); await p.at('practise/review'); await p.says('Nothing to review now'); await fits(page, 'review-empty', true);
    await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, { ...old(), v: 2, general: [m('hear/ship-sheep'), m('say/think'), m('sentence/tea-not-coffee'), m('phrase/ask-why'), m('say/gone')] }]); await page.reload();
    await p.at('home'); await page.getByRole('link', { name: 'Review: 4' }).click(); await p.says('4 things to review'); await fits(page, 'review', true);
    await tap('Without speaking: 1'); await p.says('Which word do you hear?'); await page.getByText('1 of 1').waitFor(); await page.locator('.pair button').first().click(); await tap('Next'); await p.says('End of the round'); await tap('Done'); await p.says('3 things to review'); assert.equal(await page.evaluate(() => window.mics.length), 0);
    await tap('Start'); for (let i = 1; i <= 3; i++) { await page.getByText(`${i} of 3`).waitFor(); await tap('Without recording'); await tap('I have said it'); await page.locator('.even').last().click(); }
    await page.getByText('Nothing from this round needs to come back.').waitFor(); await tap('Done'); await p.says('Nothing to review now'); const k = await known(p); assert.equal(k['say/think'].step, 2); assert.ok(k['say/think'].due > Date.now() + 2 * DAY); assert.equal(k['say/gone'].step, 1); await p.context.close();
  });
}

export async function generalOnce({ step, open, small }) {
  await step('general practice without a connection', async () => {
    const p = await open(small, /ERR_INTERNET_DISCONNECTED|ERR_FAILED|404/), { page, tap } = p, stored = () => page.evaluate(async () => (await (await caches.open('speakeasy:sounds')).keys()).filter(r => r.url.includes('/general/')).length);
    await p.at('settings'); await page.waitForFunction(() => navigator.serviceWorker.controller); await page.getByText('Everything for the exam exercises is stored').waitFor({ timeout: 30000 }); assert.equal(await stored(), 0, 'nothing of it is stored by itself');
    await p.at('practise/sounds/i-ee'); await page.getByRole('button', { name: 'Listen to big' }).click(); await page.waitForFunction(async () => (await (await caches.open('speakeasy:sounds')).keys()).some(r => r.url.includes('/big.mp3'))); await p.context.setOffline(true);
    await p.at('practise/sounds/a-u'); await tap('Listen and choose'); await page.getByText('This sound is not here.').waitFor(); assert.deepEqual(await layoutFaults(page), []); await tap('Skip'); await page.getByText('2 of 10').waitFor(); await tap('Leave'); assert.equal(await p.state(), null, 'a skipped word is not noted');
    await p.context.setOffline(false); await p.at('settings'); await page.locator('.more').scrollIntoViewIfNeeded(); assert.deepEqual(await layoutFaults(page), []); await tap('Store all sounds of the general practice'); await page.getByText('All its sounds are stored too.').waitFor({ timeout: 90000 });
    await p.context.setOffline(true); await page.reload(); await p.at('practise/phrases/suggesting'); await tap('Start'); await page.getByText('The examiner says').waitFor(); await page.waitForTimeout(700); assert.equal(await page.getByText('This sound is not here.').count(), 0); await p.context.close();
  });
  await step('a microphone that is refused does not stop the general practice', async () => {
    const q = await open(small); await q.context.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')); }); await q.at('practise/sounds/h'); await q.tap('Say the words'); await q.tap('Record'); await q.page.getByText('The microphone is blocked.').waitFor(); assert.deepEqual(await layoutFaults(q.page), []); await q.micOff();
    await q.tap('Without recording'); await q.tap('I have said it'); await q.tap('Not yet'); await q.page.getByText('2 of 10').waitFor(); await q.context.close();
  });
}
