// PTE Academic: what the app hears in a recording, with a worker that stands in for the model. Called by e2e/run.mjs. It needs the files of Moonshine tiny in the build (npm run models);
// without them it only tries what the app says when they are not there.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { banked } from '../test/fixture/bank.ts';
import { TESTED } from './both.mjs';
import { until } from './serve.mjs';

const EXAM = 'pte-academic', NONE = /POLICY script-src wasm-eval|ERR_INTERNET_DISCONNECTED .*\/models\// /* the page tries that it cannot run an engine itself */, BANK = banked().bank, SECRET = 'zebrafish', ODD = '<img src=x onerror=alert(1)>';
/** It hears the words that the page has in `window.hears`, after `window.takes` ms. */
const PRETEND = `onmessage = ({ data }) => { if (data.type === 'load') return postMessage({ type: 'ready', heapMB: 1 }); if (data.type === 'hear') { if (data.hears === null) return postMessage({ type: 'heard', text: 7, heapMB: 1 }); setTimeout(() => postMessage({ type: 'heard', heapMB: 1, text: data.hears }), data.takes); } }; postMessage(${TESTED});`;

export async function earAt({ step, open, fits, size, viewport, phone, site, asked, out }) {
  if (!readFileSync(join(out, 'sw.js'), 'utf8').includes(readdirSync(join(out, 'examiner'))[0])) return; // a build without the examiner that answers does not have it
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, whole = JSON.parse(readFileSync(join(out, 'models/status.json'), 'utf8')).available.includes('moonshine-tiny');
  /** It has an address of its own: the service worker stores only the real one, and compares it. `away`: the site has no models. */
  const pretend = (away = false) => { site.answer = (path, _q, res, h) => { const say = (type, text) => { res.writeHead(200, { ...h, 'content-type': type }).end(text); return true; }; return path === '/pretend.js' ? say('text/javascript', PRETEND) : away && path === '/models/status.json' && say('application/json', '{"available":[],"missing":{}}'); }; }, over = () => { delete site.answer; };
  const enter = async ({ hears = '', takes = 50, quiet = NONE, ...more } = {}) => {
    const p = await open({ ...device, ...more }, quiet), { page, tap, says } = p, card = page.locator('.heard-it');
    await page.addInitScript(([hears, takes]) => { const W = Worker; Object.assign(window, { live: 0, most: 0, hears, takes }); window.Worker = class extends W { constructor(url, ...a) { super(window.real ? url : './pretend.js', ...a); window.most = Math.max(window.most, ++window.live); } postMessage(m, ...a) { super.postMessage({ ...m, hears: window.hears, takes: window.takes }, ...a); } terminate() { window.live--; super.terminate(); } }; }, [hears, takes]);
    const own = {
      card, button: name => card.getByRole('button', { name }),
      /** One recording of a kind, up to the page where it can be compared. The page learns what will be heard from the item. */
      async record(kind, hears = i => i.text ?? i.recording.turns[0].text, n = 3) {
        await p.at(`practise/quick/${kind}`); await page.getByRole('group', { name: 'How many exercises?' }).getByRole('button', { name: String(n), exact: true }).click().catch(() => {}); await tap('Start and record'); return own.speak(hears);
      },
      async speak(hears = i => i.text ?? i.recording.turns[0].text) {
        await page.locator('.item-head').waitFor(); const title = await page.locator('.item-head h1').innerText(), i = BANK.find(x => x.title === title); assert.ok(i, title);
        const now = page.getByRole('button', { name: /^(Play it now|Record now)$/ }); if (await now.count()) await now.click(); await page.locator('.soundbar').getByText(/^(Speak now|Get ready)$/).waitFor(); const go = page.getByRole('button', { name: 'Record now', exact: true }); if (await go.count()) await go.click();
        await page.locator('.soundbar').getByText('Speak now', { exact: true }).waitFor(); await page.waitForTimeout(2600); await tap('Stop'); await says('Listen to yourself'); await page.evaluate(h => { window.hears = h; }, hears(i)); return i;
      },
      async download() { await own.button(/^(Check|Show)/).click(); await own.button(/^Download \(\d+ MB\)$/).click(); await own.button(/^(Check|Show)/).waitFor({ timeout: 90_000 }); },
      async ask() { await own.button(/^(Check|Show|Try again)/).click(); }, text: () => card.innerText(),
      free: async () => { await page.waitForFunction(() => window.live === 0); assert.ok(await page.evaluate(() => window.most <= 1), 'never two'); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:ear:busy')), null); },
      stored: () => page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state, document.cookie, (await indexedDB.databases()).map(d => d.name)])),
    };
    return Object.assign(p, own);
  };

  await step(`${size}: PTE Academic, what the app hears, without its files`, async () => {
    pretend(true); const p = await enter(), { page } = p; asked.length = 0; await p.record('repeat'); assert.match(await p.text(), /What did the app hear\?\s+Experimental/); await p.card.scrollIntoViewIfNeeded(); await fits(page, 'pte-ear-ask', true); assert.ok(!asked.some(a => /models|examiner\//.test(a) && !/listener/.test(a)), 'nothing before a tap');
    await p.ask(); await page.getByText('The files for this are not available at the moment.').waitFor({ timeout: 8000 }).catch(async e => { console.log(await p.text()); throw e; }); assert.equal(await p.button(/Download/).count(), 0); assert.equal(await page.evaluate(() => window.most), 0); await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.locator('.timer').getByText('2 of 3').waitFor(); await p.context.close(); over();
  });
  if (!whole) return;

  await step(`${size}: PTE Academic, what the app hears, from the download to the words`, async () => {
    pretend(); const p = await enter(), { page, tap } = p; await p.record('repeat'); await p.ask(); await p.button(/^Download/).waitFor(); assert.match(await p.text(), /the app needs \d+ MB on this device\. Use Wi-Fi\./); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'What did the app hear? Experimental'); await fits(page, 'pte-ear-offer', true); await p.button(/^Download/).click(); await p.button(/^Check the words$/).waitFor({ timeout: 90_000 });
    assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:examiner')), null, 'how the examiner listens stays as it is');
    // Everything right, then a word that is lost, one that is another, and one too many.
    await p.ask(); await page.getByText('The app heard all the important words.').waitFor(); await p.free(); await page.waitForFunction(() => document.activeElement.textContent.startsWith('What did the app hear?')); await fits(page, 'pte-ear-right', true);
    await tap('Next'); const i = await p.speak(i => i.recording.turns[0].text.replace(/(\p{L}{5,})(?!.*\p{L}{5,})/u, `${ODD} ${SECRET}`)); await p.ask(); await page.getByText('Words that the app did not hear:').waitFor(); const last = i.recording.turns[0].text.match(/\p{L}{5,}/gu).at(-1); assert.match(await p.text(), new RegExp(`${last}.*\\. It heard “[^]*${SECRET}`)); await p.card.locator('summary').click(); await fits(page, 'pte-ear-other', true);
    assert.equal(await page.locator('main img[src="x"]').count(), 0); assert.doesNotMatch(await p.text(), /wrong|mistakes?\b(?!\.)|%|score|level|point/i); assert.doesNotMatch(await p.stored(), new RegExp(SECRET)); await p.free();
    await tap('Next'); await p.speak(() => `${SECRET} ${'long words here '.repeat(60)}`); await p.ask(); await page.getByText('The app did not recognise what you had to say.').waitFor(); await fits(page, 'pte-ear-nothing', true);
    // The recording and the words go with the exercise.
    await tap('End the round'); await p.says('End of the round'); assert.doesNotMatch(await page.locator('body').innerText(), new RegExp(SECRET)); assert.doesNotMatch(await p.stored(), new RegExp(SECRET));
    // A question of one word.
    await page.locator('.session-actions').getByRole('button', { name: /Practise/ }).click(); await p.says('Practise'); await p.at('practise/quick/short-answer'); await tap('Start and record'); const q = await p.speak(i => `Um, a ${i.accept[0]}, I think.`); await p.ask(); await page.getByText('The app heard a right answer:').waitFor(); assert.ok((await p.text()).includes(q.accept[0])); await fits(page, 'pte-ear-answer', true);
    await tap('Not yet'); await p.speak(() => SECRET); await p.ask(); await page.getByText('The app did not hear one of the right answers.').waitFor(); await fits(page, 'pte-ear-no-answer', true);
    // Without a connection it works with what is here. This time with the real model: what it makes of the browser's beeps is its own affair.
    await tap('Not yet'); await p.speak(); await until(page, async () => { const all = []; for (const c of await caches.keys()) all.push(...(await (await caches.open(c)).keys()).map(r => r.url)); return !!navigator.serviceWorker.controller && all.some(u => /\/examiner\//.test(u)) && all.some(u => /assets\/ear-/.test(u)); }, null, 60_000);
    await p.context.setOffline(true); await page.evaluate(() => { window.real = true; }); asked.length = 0; await p.ask(); await p.card.getByText(/It understood:|heard no words|could not write down/).waitFor({ timeout: 90_000 }); assert.deepEqual(asked.filter(a => /models|engine|examiner/.test(a)), []); await p.free(); await p.context.setOffline(false); await p.context.close(); over();
  });

  await step(`${size}: PTE Academic, what the app hears, and what can go wrong`, async () => {
    pretend(); const p = await enter({ takes: 60_000 }), { page, tap } = p; await p.record('read-aloud'); await p.download();
    // Stop, a page that nobody sees, the next exercise, and leaving: each ends the worker at once.
    await p.ask(); await page.getByText('Listening to your recording…').waitFor(); assert.equal(await page.evaluate(() => window.live), 1); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:ear:busy')), '1'); await fits(page, 'pte-ear-listens', true); await p.button('Stop').click(); await p.button('Check the words').waitFor(); await p.free();
    await p.ask(); await page.getByText('Listening to your recording…').waitFor(); await p.hide(true); await p.free(); await p.hide(false); await p.button('Check the words').waitFor();
    await p.ask(); await page.getByText('Listening to your recording…').waitFor(); await tap('Next'); await p.free(); await page.evaluate(() => { window.takes = 50; }); const i = await p.speak(i => i.text.split(' ').slice(0, 5).join(' ')); assert.equal(await p.button('Check the words').count(), 1);
    await p.ask(); await page.getByText('It heard nothing there.').waitFor(); assert.ok(i.text.includes((await p.card.locator('li b').last().innerText()).split(' ').at(-1))); await fits(page, 'pte-ear-short', true);
    await tap('Do it again'); await p.speak(() => null); await p.ask(); await page.getByText('The app could not listen to this recording.').waitFor(); await p.free(); await page.evaluate(() => { window.hears = 'I want to kill myself'; }); await p.ask(); await page.getByText('Samaritans').waitFor(); assert.doesNotMatch(await p.text(), /kill/); await fits(page, 'pte-ear-help', true);
    await tap('Do it again'); await p.speak(() => ''); await p.ask(); await page.getByText('The app heard no words in this recording.').waitFor(); await page.evaluate(() => { window.hears = 'send me nudes'; }); await p.ask(); await page.getByText('The app could not write down what it heard.').waitFor(); assert.doesNotMatch(await p.text(), /nudes/);
    // Another tab has a model.
    await page.evaluate(() => { void navigator.locks.request('speakeasy:sound-check', () => new Promise(r => { window.unlock = r; })); }); await p.ask(); await page.getByText('Another tab is using the model.').waitFor(); await page.evaluate(() => window.unlock());
    // The page died twice in a row while the model was in memory.
    await page.evaluate(() => { localStorage.setItem('speakeasy:ear', '1'); localStorage.setItem('speakeasy:ear:busy', '1'); window.hears = 'x'; }); await p.ask(); await page.getByText('Your browser closed this page twice while the app listened.').waitFor(); await fits(page, 'pte-ear-off', true); await p.ask(); await page.getByText('did not recognise').waitFor(); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:ear')), null);
    // A file that the browser has removed, without a connection.
    await page.evaluate(async () => { const c = await caches.open('speakeasy:models'); await c.delete((await c.keys()).find(k => k.url.includes('/models/'))); }); await tap('Do it again'); await p.speak(); await p.context.setOffline(true); await p.ask(); await p.button(/^Download/).click(); await p.card.getByText('The connection was lost.').waitFor(); await p.context.setOffline(false); await p.button(/^Download/).click(); await p.button('Check the words').waitFor({ timeout: 60_000 });
    await p.ask(); await page.getByText('Listening').waitFor({ timeout: 500 }).catch(() => {}); await page.getByRole('button', { name: 'Leave', exact: true }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Leave', exact: true }).click(); await p.says('Practise'); await p.free();
    // The files can go again.
    await p.at('settings'); const files = page.getByRole('button', { name: /^Remove the files \(\d+ MB\)$/ }); await files.scrollIntoViewIfNeeded(); await fits(page, 'pte-ear-settings', true); await files.click(); await page.getByText('The files have been removed.').waitFor(); assert.ok(!(await page.evaluate(() => caches.keys())).includes('speakeasy:models')); await p.context.close(); over();
  });

  if (phone) await step(`${size}: PTE Academic, what the app hears at 320 pixels with the largest text`, async () => {
    pretend(); const p = await enter({ viewport: { width: 320, height: 568 }, colorScheme: 'dark' }), { page, tap } = p; await p.at('settings'); await tap('Larger'); await p.record('read-aloud', i => i.text.split(' ').filter((_, k) => k % 4).join(' ')); await p.ask(); await p.button(/^Download/).waitFor(); await fits(page, 'pte-ear-320-offer', true); await p.button(/^Download/).click(); await p.button('Check the words').waitFor({ timeout: 90_000 });
    await p.ask(); await page.getByText('Words that the app did not hear:').waitFor(); await p.card.locator('summary').click(); await fits(page, 'pte-ear-320-words', true);
    await p.at('practise/quick/figure'); await page.getByRole('dialog').getByRole('button', { name: 'Leave', exact: true }).click().catch(() => {}); await p.at('practise/quick/figure'); await tap('Start and record'); await p.speak(() => `${SECRET} rose. `.repeat(30)); await p.button('Show my words').click(); await p.card.getByText('This says nothing about your pronunciation.').waitFor(); assert.match(await p.text(), new RegExp(SECRET)); await fits(page, 'pte-ear-320-free', true); await p.free(); await p.context.close(); over();
  });

  await step(`${size}: PTE Home, what the app hears in each answer about a story`, async () => {
    pretend(); const p = await enter({ exam: 'pte-home-b1' }), { page, tap } = p; await p.at('practise/quick/hear-answer'); await page.getByRole('group', { name: 'How many exercises?' }).getByRole('button', { name: '3', exact: true }).click(); await tap('Start and record'); await tap('Play it now');
    for (const k of [1, 2, 3]) { await page.locator('.item-head h1').getByText(`Question ${k} of 3`, { exact: true }).waitFor(); await page.locator('.soundbar').getByText('Speak now', { exact: true }).waitFor(); await page.waitForTimeout(2600); await tap('Stop'); }
    await p.says('Did you have it?'); const answer = k => p.card.getByRole('button', { name: `question ${k}` }); assert.equal(await answer(1).getAttribute('aria-pressed'), 'true'); await page.evaluate(() => { window.hears = 'It was a marble, I think.'; }); await p.download(); await p.ask(); await page.getByText('The app heard a right answer:').waitFor(); await p.free(); await fits(page, 'home-b1-ear', true);
    await answer(2).click(); assert.equal(await answer(2).getAttribute('aria-pressed'), 'true'); assert.ok(await answer(2).evaluate(e => e === document.activeElement), 'the focus stays'); assert.doesNotMatch(await p.text(), /right answer:/); await p.ask(); await page.getByText('The app did not hear one of the right answers.').waitFor(); await p.free();
    // Another question ends the model at once.
    await page.evaluate(() => { window.takes = 60_000; }); await answer(3).click(); await p.ask(); await page.getByText('Listening to your recording…').waitFor(); await answer(1).click(); await p.free(); assert.doesNotMatch(await p.stored(), /marble/); await p.context.close(); over();
  });
}
