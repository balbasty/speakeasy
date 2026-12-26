// Browser tests of the mixed rounds. e2e/run.mjs runs them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layoutFaults } from './serve.mjs';

const content = JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8')), KEY = 'speakeasy:state', KINDS = ['sounds', 'sentences', 'phrases'], names = KINDS.flatMap(k => content[k].map(t => t.name));

export async function mixAt({ step, open, fits, size, viewport, phone }) {
  await step(`${size}: mixed rounds`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }), { page, tap } = p, one = n => page.getByRole('button', { name: n, exact: true }), timer = page.locator('.timer');
    const saved = async () => ((await p.state())?.general ?? []).map(m => m.id);
    /** Answers whatever comes, all of it wrong or “Not yet” where that is up to us, and gives the kinds seen. The name of a topic is never shown on the way. */
    const go = async (total, title) => {
      const kinds = [];
      for (let n = 1; n <= total; n++) {
        await page.getByText(`${n} of ${total}`).waitFor(); assert.equal(await page.locator('.session-name').textContent(), title); assert.deepEqual(await layoutFaults(page), [], `${title} ${n}`);
        const text = await page.locator('.session').innerText(); for (const t of names) if (t !== title) assert.ok(!text.split('\n').includes(t), `${t} is shown too early`);
        if (await one('Without recording').count()) { kinds.push(await page.locator('h1.word').count() ? 'say' : await page.locator('h1.sentence').count() ? 'sentence' : 'phrase'); await tap('Without recording'); await tap('I have said it'); await page.locator('.session-actions button').first().click(); continue; }
        kinds.push(await page.locator('.pair').count() ? 'hear' : await page.locator('.fill').count() ? 'gap' : 'point');
        while (await timer.count() && await timer.textContent() === `${n} of ${total}`) {
          if (await one('Show choices').count()) await tap('Show choices');
          if (await one('Next').count()) await tap('Next'); else await page.locator('.pair button, .options button').first().click();
        }
      }
      await p.says('End of the round'); assert.doesNotMatch(await page.locator('.session-body').innerText(), /score|%|\d+ out of/i); return kinds;
    };
    const links = page.locator('.session .topics a');

    // Everything together, from the first place in the general practice.
    await p.at('practise'); const doors = page.locator('#g-general ~ .doors a'); assert.match(await doors.first().textContent(), /Mix of everything/); await fits(page, 'practise-mix', true); await doors.first().click(); await p.says('Mix of everything'); assert.equal(await page.locator('.up a').getAttribute('href'), '#/practise');
    assert.equal(await one('Speaking').getAttribute('aria-pressed'), 'true'); await fits(page, 'mix', true); await tap('Start'); const all = await go(10, 'Mix of everything'); assert.deepEqual([...new Set(all)].sort(), ['hear', 'phrase', 'say', 'sentence']); assert.equal(all.filter(k => k === 'sentence').length, 2);
    const first = await saved(); assert.equal(first.length, 10); assert.equal((await p.state()).v, 3);
    // The end names what was hard, and leads there.
    await page.getByRole('heading', { name: 'What was hard' }).waitFor(); assert.ok(await links.count() >= 4); for (const n of await links.allTextContents()) assert.ok(names.includes(n), n); await fits(page, 'mix-end', true); assert.deepEqual(await layoutFaults(page), []);
    await tap('Another round'); await go(10, 'Mix of everything'); const second = (await saved()).filter(id => !first.includes(id)); assert.equal(second.length, 10, 'other things than in the first round');
    const name = await links.first().textContent(), href = await links.first().getAttribute('href'); await links.first().click(); await p.says(name); assert.equal(await page.evaluate(() => location.hash), href); assert.equal(await page.locator('.session').count(), 0); await page.goBack(); await p.says('Mix of everything');
    // Listening only: nothing to say, and the choice is kept while the app is open.
    await tap('Listening only'); await page.getByText('The microphone is never used.').waitFor(); await fits(page, 'mix-listening'); await tap('Start'); const heard = await go(10, 'Mix of everything'); assert.deepEqual([...new Set(heard)].sort(), ['gap', 'hear', 'point']); await p.leave('Mix of everything'); assert.equal(await one('Listening only').getAttribute('aria-pressed'), 'true');
    await page.getByRole('link', { name: 'Home' }).first().click(); await p.says('Speakeasy'); await p.at('practise/mix'); assert.equal(await one('Listening only').getAttribute('aria-pressed'), 'true'); assert.equal(await page.evaluate(() => window.mics.length + window.contexts.length), 0, 'the microphone was never asked for');

    // All the topics of one page.
    for (const [route, button, title, total, kind] of [['sounds', 'Listen and choose', 'Sounds and words', 10, 'hear'], ['sounds', 'Say the words', 'Sounds and words', 10, 'say'], ['sentences', 'Start', 'Short sentences', 6, 'sentence'], ['phrases', 'Start', 'Useful phrases', 6, 'phrase']]) {
      await p.at(`practise/${route}`); await page.getByRole('heading', { name: 'A mix', exact: true }).waitFor(); if (button !== 'Say the words') await fits(page, `mix-${route}`, true); assert.equal(await page.locator('.frame .topics a').count(), content[route].length); await tap(button); assert.deepEqual([...new Set(await go(total, title))], [kind]);
      if (kind !== 'hear') assert.ok(await links.count() >= Math.min(total, content[route].length) - 1, `${kind}: every topic has had a turn`); await p.leave(title); await p.says(title);
    }
    // What is due comes back in a mix, and Review has it too.
    const at = Date.now() - 3 * 86400e3; await page.evaluate(([k, at]) => { const s = JSON.parse(localStorage.getItem(k)); s.general = ['tea-not-coffee'].map(x => ({ id: `sentence/${x}`, at, times: 1, missed: 1, step: 1, due: at + 86400e3 })); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, at]); await page.reload();
    await p.at('practise/sentences'); await tap('Start'); await go(6, 'Short sentences'); assert.equal((await p.state()).general.find(m => m.id === 'sentence/tea-not-coffee').times, 2); assert.equal(await page.getByText('These come back tomorrow').count(), 1);
    // After a round about one topic, there is nothing to name.
    await p.at('practise/sentences/longer'); await tap('Start'); await go(6, 'Longer sentences'); assert.equal(await links.count(), 0);
    // The smallest phone with the largest text.
    await p.at('settings'); await tap('Larger'); if (phone) await page.setViewportSize({ width: 320, height: 568 }); for (const r of ['practise', 'practise/mix', ...KINDS.map(k => `practise/${k}`)]) { await p.at(r); assert.deepEqual(await layoutFaults(page), [], `${r}, larger`); } await p.at('practise/mix'); await tap('Speaking'); await tap('Start'); await go(10, 'Mix of everything'); await links.first().waitFor(); assert.deepEqual(await layoutFaults(page), []);
    await p.context.close();
  });
}
