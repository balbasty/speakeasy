// The listening of LanguageCert Academic, with short made-up sounds: what is different from General, which e2e/listen.mjs tests. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { courseOf } from '../src/app/lib/listen.ts';
import { scholar } from '../test/fixture/content.ts';
import { layoutFaults } from './serve.mjs';
import { follow } from './still.mjs';

const EXAM = 'languagecert-academic', NONE = /(?!)/, WORDS = ['garden', 'window', 'ladder', 'fifteen', 'basket', 'candle', 'silver spoon'], NOT = /undefined|NaN|\d ?%|you pass/;
const PARTS = [['finish', 'Choose the next line', 7], ['dialogues', 'Conversations with questions', 2], ['notes', 'Complete the notes', 7], ['debate', 'Listen to a discussion', 6]];

export async function scholarListenAt({ step, open, fits, size, viewport, phone }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, mine = s => s?.exams[EXAM]?.practices ?? [];
  const enter = async route => {
    const p = await open(device, NONE), { page } = p; await page.clock.install();
    await page.addInitScript(() => { window.heard = []; const { play } = HTMLMediaElement.prototype; HTMLMediaElement.prototype.play = function () { this.defaultPlaybackRate = this.playbackRate = 8; if (!this.currentTime) window.heard.push(this.src); return play.call(this); }; });
    await p.at(`practise/${route}`); const now = text => page.locator('.soundbar p').filter({ hasText: text }).waitFor();
    /** Ticks what is right, but not in the questions with these places on the page. */
    const right = async (...not) => { for (const [i, f] of (await page.locator('.one-of').all()).entries()) await f.locator('label', not.includes(i) ? { hasNotText: 'Tick' } : { hasText: 'Tick' }).first().click(); };
    return Object.assign(p, { now, right, twice: async () => { await now('Second time in'); await page.clock.fastForward(11_000); await now('Both times are over'); } });
  };
  await step(`${size}: listening of Academic, the parts`, async () => {
    for (const [part, name, many] of PARTS) {
      const p = await enter(part), { page, tap, says } = p, text = () => page.locator('main').innerText(); await says(name); assert.doesNotMatch(await text(), NOT); assert.deepEqual(await layoutFaults(page), [], part); await tap('Start'); await page.locator('.soundbar').waitFor();
      if (part === 'notes') {
        // Whole sentences, and two of the lines have no gap.
        const gaps = page.locator('.note-gap input'); assert.equal(await gaps.count(), many); await page.getByText('This fake line has no gap.').waitFor(); await page.getByText('Nor has this fake one.').waitFor(); assert.match(await text(), /Fake fact 1 names the/); for (let i = 0; i < 7; i++) await gaps.nth(i).fill(i === 3 ? 'forty' : WORDS[i]);
      } else await p.right(...(part === 'debate' ? [1, 4] : []));
      await fits(page, `sl-${part}`, true); await tap('Play it now'); await p.twice(); await tap('Check'); await says({ finish: /^Right$/, dialogues: '2 of 2 right', notes: '6 of 7 right', debate: '4 of 6 right' }[part]); await fits(page, `sl-${part}-review`, true); assert.doesNotMatch(await text(), NOT);
      if (part === 'debate') {
        // Three people speak, and the text says which of them it is.
        const said = page.locator('.transcript'); if (!await said.isVisible()) await page.getByText('Read what was said').click(); const names = [...new Set((await said.locator('p > b').allInnerTexts()).map(x => x.trim()))]; assert.equal(names.length, 3, names.join()); assert.ok(names.some(x => /^(Tutor|Presenter):$/i.test(x)) && names.includes('Woman:') && names.includes('Man:'), names.join()); assert.equal(await said.locator('mark').count(), 6); await fits(page, 'sl-debate-text', true);
      }
      assert.deepEqual(mine(await p.state()).map(x => [x.phase, x.score]), [[part, { finish: [1, 1], dialogues: [2, 2], notes: [6, 7], debate: [4, 6] }[part]]]); assert.equal(await page.evaluate(() => window.mics.length), 0); await p.context.close();
    }
  });
  await step(`${size}: listening of Academic, the mock exam`, async () => {
    const p = await enter('listen'), { page, tap, says } = p, on = follow(page, /time to|second time in|^Part \d(, \w+ \d of \d)?$/), part = n => page.locator('.parts-nav button').nth(n - 1).click(); await says('Mock exam: listening'); assert.match(await page.locator('main').innerText(), /about 40 minutes/); await fits(page, 'sl-before', true);
    await tap('Check the sound'); await page.getByText('All recordings are ready.').waitFor(); await tap('Start the exam'); await on(/time to read/);
    for (const [i, [name]] of PARTS.entries()) { await part(i + 1); if (name === 'notes') for (const [k, w] of WORDS.entries()) await page.locator('.note-gap input').nth(k).fill(w); else await p.right(...(name === 'debate' ? [0] : [])); assert.deepEqual(await layoutFaults(page), [], name); }
    const set = (await page.evaluate(() => JSON.parse(sessionStorage.getItem('speakeasy:heard-begun')))).at(-1);
    for (const n of [2, 3, 4]) await on(new RegExp(`^Part ${n}`)); for (let i = 0; i < 400 && await page.locator('.soundbar').count(); i++) { await page.clock.fastForward(1000); await page.waitForTimeout(60); }
    await says('29 of 30 right'); await page.getByText('You did all of the listening.').waitFor(); assert.doesNotMatch(await page.locator('main').innerText(), NOT); await fits(page, 'sl-after', true); assert.deepEqual(mine(await p.state()).map(x => x.score), [[7, 7], [10, 10], [7, 7], [5, 6]]);
    // Every sound of the timeline in its order.
    const ids = courseOf(scholar(), set).cues.flatMap(c => (c.is === 'wait' ? [] : c.is === 'say' ? c.ids : [c.id])), srcs = await page.evaluate(() => window.heard), names = new Map(srcs.map((x, n) => [x, ids[n]])); assert.equal(srcs.length, ids.length); assert.deepEqual(srcs.map(x => names.get(x)), ids); await p.context.close();
  });
}
