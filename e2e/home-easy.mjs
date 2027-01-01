// PTE Home at the easy levels: the same exercises as at B1 with easy words, one entry in the list with a button for each level, and a mock exam of its own. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { homelyA2 } from '../test/fixture/pte-home-a2.ts';

const NONE = /(?!)/, NOT = /undefined|NaN|null|\[object|for now|PTE score|scores? for reading|all four|silence|experimental|publish|(?<!if )you (?:will|would) pass\b/i;
/** What differs from level to level. `kinds`: what the mock exam has, in its order, with the name of each on the screen. */
const LEVELS = {
  'pte-home-a2': { level: 'A2', bank: homelyA2().bank, minutes: 25, ours: 20, times: '22 to 23 times', last: 'retell',
    kinds: [['repeat', 'Say it again', 'You hear a sentence. Then you say it.', 'You have 15 seconds to speak. We chose the time.'], ['picture', 'Describe a picture', 'You see a picture. Then you say what is there.', 'You have 25 seconds to get ready. Then you have 40 seconds to speak. We chose the times.'], ['retell', 'Say what you heard', 'You hear a short story. Then you tell it.', 'You have 10 seconds to get ready. Then you have 30 seconds to speak. We chose the times.']],
    first: 'Level A2 is for people who have a family visa and want to stay longer.', about: ['Then GOV.UK asks for level A2 or higher', 'Then GOV.UK asks for level A1.', 'level A2 is not enough', 'Read on GOV.UK on 1 January 2027.', 'We chose the times in this app.', 'GOV.UK about English for a family visa', 'you tell a story again'] },
};

export async function easyAt({ step, open, fits, size, viewport, phone, levels }) {
  const main = page => page.locator('main').innerText(), bar = (page, t) => page.locator('.soundbar').getByText(t, { exact: true }).waitFor(), to = (page, l) => page.getByRole('button', { name: `Go to level ${l}`, exact: true }), rounds = (s, id) => s?.exams[id]?.practices ?? [];
  const now = async page => { const b = page.getByRole('button', { name: 'Play it now', exact: true }); if (await b.count()) await b.click(); };
  for (const id of levels) {
    const X = LEVELS[id], L = X.level, tag = `home-${L.toLowerCase()}`, device = { viewport, hasTouch: phone, isMobile: phone, exam: id };
    await step(`${size}: PTE Home ${L}, its pages, in easy words`, async () => {
      const p = await open(device, NONE), { page } = p;
      for (const r of ['home', 'practise', ...X.kinds.map(k => `practise/quick/${k[0]}`), 'practise/quick/speaking', 'practise/quick/essay', 'practise/mock', 'practise/mock/speaking-listening', 'practise/topic', 'practise/whole', 'practise/listen', 'progress', 'exam', 'settings', 'choose']) { await p.at(r); await page.waitForTimeout(150); if (!['settings', 'choose'].includes(r)) assert.doesNotMatch(await main(page), NOT, r); assert.ok((await page.locator('h1').first().innerText()).length > 2, r); await fits(page, `${tag}-${r.replaceAll('/', '-')}`, true); }
      await p.at('home'); const home = await main(page); for (const x of ['You hear a sentence. Then you say it.', `${X.minutes} min`, 'Who is this test for?', X.first, 'Look at GOV.UK before you book.']) assert.ok(home.includes(x), x); assert.doesNotMatch(home, /Reading|Writing|Incomplete|If you want to settle/);
      await p.at('practise'); const group = page.locator('main .group').first(); assert.deepEqual(await group.getByRole('heading', { level: 3 }).allInnerTexts(), X.kinds.map(k => k[1])); for (const k of X.kinds) assert.ok((await group.innerText()).includes(k[2]), k[2]);
      for (const [kind, , , times] of X.kinds) { await p.at(`practise/quick/${kind}`); const text = await main(page); assert.ok(text.includes(times), `${kind}: ${text}`); assert.match(text, /The app does not give you points\./); assert.match(text, /The microphone is on only when you speak\. When you go on or leave, your recording is deleted\./); await p.tap('My own time'); await page.getByText('There is no clock. Tap to start, and tap to stop.').waitFor(); await p.tap('With a clock'); }
      await p.at('exam'); const text = await main(page), at = s => { const k = text.indexOf(s); assert.ok(k >= 0, s); return k; }; assert.ok(at(X.first) < at('The format')); for (const x of [`PTE Home ${L}, level ${L}`, `Say it again: ${X.times}`, `about ${X.minutes} minutes`, 'We do not work with Pearson', 'for levels B1 and B2']) at(x); for (const x of X.about) at(x); assert.doesNotMatch(text, /not in this app|not complete|only a part/); await p.context.close();
    });
    await step(`${size}: PTE Home ${L}, one of each kind`, async () => {
      const p = await open(device, NONE), { page, tap, says } = p;
      for (const [kind] of X.kinds.filter(k => k[0] !== 'hear-answer')) {
        await p.at(`practise/quick/${kind}`); if (kind === 'repeat') await page.getByRole('group', { name: 'How many exercises?' }).getByRole('button', { name: '3', exact: true }).click(); await tap('Start and record');
        for (let k = 0; k < (kind === 'repeat' ? 3 : 1); k++) {
          if (kind !== 'picture') await now(page); if (kind !== 'repeat') { await bar(page, 'Get ready'); await tap('Record now'); } await bar(page, 'Speak now'); if (!k) await fits(page, `${tag}-${kind}-speak`); await page.waitForTimeout(kind === 'repeat' ? 1200 : 6000); // a long answer counts from five seconds on
           await tap('Stop'); await says('Listen to yourself'); assert.match(await main(page), /The app does not give you points\./); if (!k) await fits(page, `${tag}-${kind}-after`, true);
          if (kind === 'repeat') await tap(k < 2 ? 'Next' : 'End the round');
        }
        if (kind !== 'repeat') { await page.getByLabel('This is the easy point 2.').check({ force: true }); await tap('Show an example'); await page.getByRole('heading', { name: 'An example' }).waitFor(); }
        await page.locator('.session-actions').getByRole('button', { name: /Practise/ }).click();
      }
      await p.micOff(); const all = rounds(await p.state(), id); assert.deepEqual(all.map(r => [r.phase, r.about.length]), X.kinds.filter(k => k[0] !== 'hear-answer').map(k => [k[0], k[0] === 'repeat' ? 3 : 1])); assert.ok(all.flatMap(r => r.about).every(x => X.bank.some(i => i.id === x))); assert.equal((await p.state()).v, 5); await p.context.close();
    });
    await step(`${size}: PTE Home ${L}, its mock exam`, async () => {
      const p = await open(device, /ERR_INTERNET_DISCONNECTED .*\/assets\//), { page, tap, says } = p, story = X.last === 'hear-answer'; await page.clock.install(); await p.at('practise/mock'); await says('Mock exam'); const text = await main(page);
      for (const x of [`It takes about ${X.ours} minutes.`, `Pearson says that the test takes about ${X.minutes} minutes. This one is shorter, because we chose the times.`, 'You hear everything one time. You cannot go back.', 'The sounds and the microphone start by themselves.']) assert.ok(text.includes(x), `${x}: ${text}`); assert.doesNotMatch(text, NOT); await fits(page, `${tag}-mock-before`, true);
      await tap('Start and record'); const ex = n => page.locator('.session-name').getByText(`Exercise ${n} of 4`).waitFor(), speaks = async ms => { await bar(page, 'Speak now'); await page.waitForTimeout(ms); await page.locator('.session-actions').getByRole('button', { name: 'Next', exact: true }).click(); };
      for (const n of [1, 2, 3, ...(story ? [] : [4])]) { await ex(n); if (n !== 3) { await page.locator('.soundbar.look').waitFor(); await page.clock.fastForward(4000); } if (n > 2) { await bar(page, 'Get ready'); await fits(page, `${tag}-mock-${n}`); await page.clock.fastForward(26_000); } await speaks(1200); if (n === 1) await p.context.setOffline(true); }
      if (story) { await ex(4); await page.locator('.soundbar.look').waitFor(); await page.clock.fastForward(4000); await page.locator('.item-head h1').getByText('The question', { exact: true }).waitFor(); await fits(page, `${tag}-mock-question`); await page.clock.fastForward(1100); await speaks(1200); }
      await says('Your whole exam'); await p.micOff(); const end = await main(page); assert.match(end, /This is not a test result\. We cannot tell you if you will pass\./); assert.doesNotMatch(end, NOT); if (!story) assert.doesNotMatch(end, /right/); await fits(page, `${tag}-mock-end`, true);
      const list = page.locator('main .topics button'); assert.equal(await list.count(), 4); await list.last().click(); await says(story ? 'Did you have it?' : 'Listen to yourself'); await fits(page, `${tag}-mock-look`, true); await page.locator('.session-actions').getByRole('button', { name: 'Back to your results' }).click();
      assert.deepEqual(rounds(await p.state(), id).map(x => [x.phase, x.turns, 'score' in x]), [['repeat', 2, false], ['picture', 1, false], [X.last, 1, false]]); await p.context.close();
    });
    if (phone) await step(`${size}: PTE Home ${L} at 320 pixels with the largest text, in the dark`, async () => {
      const p = await open({ ...device, colorScheme: 'dark' }, NONE), { page, tap, says } = p; await p.at('settings'); await tap('Larger'); await page.setViewportSize({ width: 320, height: 568 }); for (const r of ['home', 'practise', 'exam', 'choose', 'progress', 'practise/mock', ...X.kinds.map(k => `practise/quick/${k[0]}`)]) { await p.at(r); await page.waitForTimeout(150); await fits(page, `${tag}-320-${r.replaceAll('/', '-')}`, true); }
      const kind = X.last; await p.at(`practise/quick/${kind}`); await tap('Start and record'); await now(page); if (kind === 'retell') { await bar(page, 'Get ready'); await tap('Record now'); } await bar(page, 'Speak now'); await fits(page, `${tag}-320-speak`); await page.waitForTimeout(1200); await tap('Stop'); await says(kind === 'retell' ? 'Listen to yourself' : 'Did you have it?'); await fits(page, `${tag}-320-after`, true); await p.context.close();
    });
  }
  await step(`${size}: PTE Home, one entry with a button for each level, and each keeps its own`, async () => {
    const all = [...levels.map(id => [id, LEVELS[id].level]).sort((a, b) => a[1].localeCompare(b[1])), ['pte-home-b1', 'B1']], p = await open({ viewport, hasTouch: phone, isMobile: phone, exam: all[0][0] }, NONE), { page } = p;
    await p.at('choose'); const entry = page.locator('.topics > li', { hasText: 'PTE Home' }), rows = entry.locator('button'); assert.equal(await entry.count(), 1); assert.equal(await rows.count(), all.length); assert.equal(await entry.locator('b', { hasText: 'PTE Home' }).count(), 1, 'its name is there once'); for (const [k, [, l]] of all.entries()) assert.ok((await rows.nth(k).innerText()).includes(l)); assert.doesNotMatch(await entry.innerText(), /Incomplete|Reading|Writing|GOV|outside/); assert.equal(await entry.getByText('Your exam now').count(), 1); await entry.scrollIntoViewIfNeeded(); await fits(page, 'home-levels-entry');
    // One round at the first level. The others know nothing of it, and it is still there afterwards.
    await p.at('practise/quick/repeat'); await page.getByRole('group', { name: 'How many exercises?' }).getByRole('button', { name: '3', exact: true }).click(); await p.tap('Start without recording'); for (let k = 0; k < 3; k++) { await now(page); await bar(page, 'Speak now'); await page.waitForTimeout(300); await p.tap('I have finished'); await p.says('Compare'); await p.tap(k < 2 ? 'Next' : 'End the round'); } await p.says('End of the round');
    for (const r of ['home', 'practise', 'exam']) { for (const [id, l] of [...all.slice(1), all[0]]) { await p.at(r); await to(page, l).click(); await page.waitForFunction(([k, x]) => JSON.parse(localStorage.getItem(k)).exam === x, ['speakeasy:state', id]); await to(page, all.find(x => x[1] !== l)[1]).waitFor(); assert.equal(await page.getByRole('button', { name: /^Go to level/ }).count(), all.length - 1); await fits(page, `home-levels-${r}-${l}`); } }
    const s = await p.state(); assert.deepEqual(all.map(([id]) => rounds(s, id).length), all.map((_, k) => (k ? 0 : 1))); assert.equal(s.exam, all[0][0]); await p.context.close();
  });
}
