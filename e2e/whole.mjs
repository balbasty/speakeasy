// The mock exam of all four skills, one after the other. Called by e2e/run.mjs, only where the build has all four.
import assert from 'node:assert/strict';
import { twofold, writer } from '../test/fixture/content.ts';
import { person } from './mock.mjs';
import { itemsOf, onPapers } from './sections.mjs';
import { layoutFaults, wordFaults } from './serve.mjs';
import { follow } from './still.mjs';

const GENERAL = 'languagecert-general', IELTS = 'ielts-ukvi', NO_SOUND = /404.*audio\//, MIN = 60_000, NOT = /undefined|NaN|\d ?%|you passed|you pass|\[\d/;
const SECRET = '<b>secretword</b> <img src=x onerror="window.broken=1">', FAKE = { [GENERAL]: writer(), [IELTS]: twofold() };

export async function wholeAt({ step, open, fits, size, viewport, phone }) {
  const device = exam => ({ viewport, hasTouch: phone, isMobile: phone, exam }), papers = onPapers(viewport);
  /** The page, with sounds that take an eighth of their time, and what a learner does on it. */
  const enter = async (exam, { quiet = NO_SOUND, before = async () => {}, module } = {}) => {
    const p = await open(device(exam), quiet), { page, tap, says } = p, me = person(p, 4), bar = page.locator('.soundbar'), text = () => page.locator('main').innerText(), field = page.locator('.pad textarea'), saved = async () => (await p.state())?.exams[exam]?.practices ?? [];
    await page.clock.install(); await before(p);
    await page.addInitScript(() => { const { play } = HTMLMediaElement.prototype; HTMLMediaElement.prototype.play = function () { this.defaultPlaybackRate = this.playbackRate = /\/audio\//.test(this.src) || !this.src.startsWith('blob:') || window.quick ? 8 : 1; return play.call(this); }; });
    if (module) { await p.at('practise'); await page.getByRole('group', { name: 'Which reading' }).getByRole('button', { name: module }).click(); }
    await p.at('practise/whole'); await says('Mock exam: all four skills');
    const act = {
      saved, text, field, me, on: follow(page, /time to|second time in|^Part \d(, \w+ \d of \d)?$/),
      ready: async () => { await page.getByText('All recordings are ready.').waitFor(); await tap('Start the exam'); await bar.waitFor(); },
      /** To the end of the listening, whatever it holds. */
      over: async () => { for (let i = 0; i < 4000 && await bar.count(); i++) { await page.clock.fastForward(1000); await page.waitForTimeout(40); } await says('Next: Reading'); },
      endNow: async () => { await tap('End the exam'); await page.getByRole('dialog', { name: 'End the exam?' }).getByRole('button', { name: 'End the exam' }).click(); },
      handIn: async () => { const last = page.locator('.parts-nav button').last(); await last.click(); await tap('Hand in'); await page.locator('dialog').getByRole('button', { name: 'Hand in' }).click(); await says('Part by part'); },
      onward: name => page.locator('.session-actions').getByRole('button', { name, exact: true }).click(),
      write: async words => { for (const n of [0, 1]) { await page.locator('.parts-nav button').nth(n).click(); await field.fill(`${SECRET} ${'word '.repeat(words)}`); } },
      check: () => page.waitForFunction(() => document.querySelector('h1')?.textContent === 'Sound and microphone' && [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)),
      /** What was typed or recorded is nowhere in the browser. */
      clean: async () => {
        assert.equal(await page.locator('.frame').count(), 0, 'only a page with a frame is loaded again by itself for a new version: see lib/update.ts');
        const all = await page.evaluate(async () => { const files = []; for (const c of await caches.keys()) for (const r of await (await caches.open(c)).keys()) files.push(r.url); return JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state, document.cookie, await indexedDB.databases(), files]); });
        assert.doesNotMatch(all, /secretword|blob:|\.wav/); assert.ok(await page.evaluate(() => window.broken === undefined && !document.querySelector('main img[src="x"]')), 'text stays text');
      },
    };
    return Object.assign(p, act);
  };
  const noted = page => page.evaluate(() => JSON.parse(sessionStorage.getItem('speakeasy:whole')));

  await step(`${size}: all four skills, the way in`, async () => {
    for (const exam of [GENERAL, IELTS, 'gese-7', 'ise-2', 'ielts-life-b1']) {
      const p = await open(device(exam), NO_SOUND), { page, says } = p, name = 'Mock exam: all four skills', has = Number([GENERAL, IELTS].includes(exam)); await p.at('home'); await page.getByRole('heading', { name: 'The exam', exact: true }).waitFor(); assert.equal(await page.getByRole('link', { name }).count(), has, `${exam} home`);
      await p.at('practise'); await page.locator('.doors').first().waitFor(); assert.equal(await page.getByRole('link', { name }).count(), has, exam); await fits(page, `wh-practise-${exam}`, true); await p.at('practise/whole'); if (has) await says(name); else await says(/^Practise$/); if (!has) { await p.context.close(); continue; }
      await p.at('home'); await page.getByRole('link', { name }).click(); await says(name); await page.goBack(); await p.at('practise'); await page.getByRole('link', { name }).click(); await says(name); await p.at('privacy'); await page.getByText('during a mock exam of all four skills').waitFor(); await fits(page, 'wh-privacy', true); await p.context.close();
    }
  });
  await step(`${size}: all four skills, from the start to the end`, async () => {
    const p = await enter(GENERAL), { page, tap, says, me, text } = p; assert.match(await text(), /during the reading and the writing, but the clock does not stop/); assert.match(await text(), /It takes about 2 hours 25 minutes\.[\s\S]*Listening, 35 minutes\.[\s\S]*Reading, 50 minutes\.[\s\S]*Writing, 45 minutes\.[\s\S]*Speaking, 12 minutes\./); assert.doesNotMatch(await text(), NOT); assert.equal(await page.getByRole('group', { name: /^Which/ }).count(), 0); await fits(page, 'wh-before', true);
    await tap('Start with the listening'); await says('Check the sound'); await p.ready();
    // Back asks first, and the exam goes on.
    await page.goBack(); await page.getByRole('dialog', { name: 'End the exam?' }).waitFor(); await tap('Go on'); await p.on(/^Part 1/); await page.locator('.parts-nav button').nth(2).click(); await page.getByRole('textbox').first().fill(SECRET); await page.locator('.parts-nav button').first().click(); for (const x of await page.locator('.one-of').all()) await x.locator('label').first().click();
    await p.over(); await fits(page, 'wh-listening', true); assert.equal(await page.getByRole('button', { name: /Practise/ }).count(), 0); assert.match(await text(), /When you go on, the clock starts at once: 50 minutes\./);
    assert.equal(await page.evaluate(() => document.querySelectorAll('dialog').length), 0); await p.clean(); await page.clock.fastForward(5 * MIN); await p.onward('Go on: Reading'); // no question here
    await page.locator('.desk').waitFor(); assert.match(await page.locator('.timer').textContent(), /^(50:00|49:5\d) left$/); await page.goBack(); await page.getByRole('dialog', { name: 'Leave the exam?' }).waitFor(); await tap('Stay'); for (const x of await page.locator('.one-of').all()) await x.locator('label').first().click(); await page.clock.fastForward(20 * MIN); await p.handIn(); await says('Next: Writing'); await fits(page, 'wh-reading', true);
    await p.onward('Go on: Writing'); await page.locator('.desk').waitFor(); await p.write(60); await p.handIn(); await says('Next: Speaking'); await p.clean(); await fits(page, 'wh-writing', true); assert.match(await text(), /we first check the sound and the microphone/);
    await p.onward('Go on: Speaking'); await p.check(); await fits(page, 'wh-speaking-check', true); await tap('Start and record');
    const part = n => page.locator('.part', { hasText: `Part ${n} of 4: ` }).waitFor(), turns = async n => { for (let i = 0; i < n; i++) { await me.turn(); await me.speak(i ? 300 : 5500); await me.stop(); } };
    await part(1); await page.goBack(); await page.getByRole('dialog', { name: 'End the exam?' }).waitFor(); await tap('Go on'); await turns(7); await part(2); await turns(4); await part(3); await says('Look at the text'); await me.forward(21_000); await me.turn(); await turns(5); await part(4); await says('Make your notes'); await me.forward(31_000); await me.turn(); await me.speak(5500); await me.stop(); await turns(3);
    await says('That was all of the speaking'); await tap('Look back at it'); await says('That was the last skill'); await p.micOff(); await fits(page, 'wh-speaking', true); await p.clean(); await p.onward('See the whole exam'); await says('All four skills'); await fits(page, 'wh-end', true);
    // The numbers are those of the practices, and those of Progress.
    const saved = await p.saved(), of = phases => saved.filter(x => phases.includes(x.phase)), sum = (xs, i) => xs.reduce((n, x) => n + x.score[i], 0), rows = await page.locator('.log li').allInnerTexts(), read = of(['words', 'missing', 'texts', 'reading']), written = of(['sources', 'writing']), spoke = of(['personal', 'roleplay', 'aloud', 'talk']);
    assert.equal((await p.state()).v, 5); assert.doesNotMatch(JSON.stringify(await p.state()), /whole/); assert.equal(rows.length, 4); assert.equal(written.length, 2); assert.equal(spoke.length, 4); assert.match(rows[0], /^Listening\n\d+ of \d+ right/);
    assert.ok(rows[1].startsWith(`Reading\n${sum(read, 0)} of ${sum(read, 1)} right`), rows[1]); assert.ok(rows[2].includes(`${written[0].words} words`), rows[2]); assert.match(rows[3], /You spoke for .+, in four parts/); assert.doesNotMatch(await text(), NOT); assert.match(await text(), /It took .+, with \d+ minutes of breaks\./); assert.match(await text(), /cannot tell you your score or your level/);
    await page.waitForFunction(() => !document.querySelector('audio')); await page.getByRole('link', { name: 'See your progress' }).click(); await says('Progress'); assert.ok((await text()).includes(`${sum([read[0]], 0)} of ${sum([read[0]], 1)} right`)); await p.context.close();
  });

  await step(`${size}: all four skills, Academic, with skills skipped, ended early or not recorded`, async () => {
    const p = await enter(IELTS, { module: 'Academic' }), { page, tap, says, me, text } = p, own = page.getByRole('group', { name: 'Which reading and writing' }); await own.waitFor(); assert.match(await text(), /2 hours 45 minutes/); assert.match(await text(), /As far as we know/);  assert.equal(await own.getByRole('button', { name: 'Academic' }).getAttribute('aria-pressed'), 'true'); await fits(page, 'wh-ielts-before', true);
    // The choice counts here too, both ways.
    await own.getByRole('button', { name: 'General Training' }).click(); await own.getByRole('button', { name: 'Academic' }).click();
    // Back from the check leads to the card, and a skill can be left out.
    await tap('Start with the listening'); await says('Check the sound'); await page.locator('.session-top button').click(); await says('Next: Listening'); await fits(page, 'wh-next', true); assert.doesNotMatch(await text(), /interrupted/); await tap('Start the listening'); await says('Check the sound'); await page.locator('.session-top button').click(); await tap('Skip the listening'); await says('Next: Reading'); await tap('Start the reading');
    await page.locator('.desk').waitFor(); const paper = await papers.paperOn(page, 'factual'); assert.ok(paper, 'the reading of Academic'); await papers.answer(page, paper, { [itemsOf(paper.questions[0])[0].n]: '' }); await p.handIn(); await says('Next: Writing'); await p.onward('Go on: Writing');
    await page.locator('.desk figure.figure').first().waitFor({ state: 'attached' }); await page.locator('.parts-nav button').nth(0).click(); if (!papers.both) await page.locator('.sides').getByRole('button', { name: 'Write' }).click(); await p.field.fill(`${SECRET} ${'word '.repeat(60)}`); await p.handIn(); await p.onward('Go on: Speaking'); await p.check(); await tap('Start without recording'); await me.turn(); await tap('Leave'); await page.getByRole('dialog').getByRole('button', { name: 'End the exam' }).click();
    await says('All four skills'); await fits(page, 'wh-end-little', true); const rows = await page.locator('.log li').allInnerTexts(), saved = await p.saved(); assert.deepEqual(saved.map(x => x.phase), ['factual', 'chart']); assert.match(rows[0], /Nothing was counted/); assert.match(rows[1], new RegExp(`^Reading\\n${saved[0].score.join(' of ')} right, in 1 of 3 parts`)); assert.match(rows[2], new RegExp(`^Writing\\n1 of 2 texts: ${saved[1].words} words`)); assert.match(rows[3], /Nothing was counted/); await p.clean(); await p.context.close();
  });

  await step(`${size}: all four skills, a reload in the middle, and what it keeps`, async () => {
    const p = await enter(GENERAL), { page, tap, says, text } = p, desk = page.locator('.desk'), again = async () => { await page.reload(); await page.locator('h1').first().waitFor(); }, paper = () => page.locator('.panes, .desk').first().textContent();
    await tap('Start with the listening'); await p.ready(); await p.endNow(); await says('Next: Reading'); await page.clock.fastForward(3 * MIN);
    // On a result page nothing is lost but the results.
    await again(); await says('Next: Reading'); assert.doesNotMatch(await text(), /interrupted/); await tap('Start the reading'); await desk.waitFor(); const first = await paper(); await page.locator('.one-of label').first().click();
    let note = await noted(page); assert.deepEqual(Object.keys(note), ['exam', 'module', 'since', 'at', 'taken', 'ended', 'rest', 'cuts']); assert.equal(note.at, 1); assert.equal(note.ended, 0); assert.ok(note.rest >= 3 * MIN); assert.ok(note.taken.length > 5); assert.equal(await page.evaluate(() => localStorage.getItem('speakeasy:whole')), null); await p.clean();
    await again(); await says('Next: Reading'); await page.getByText('Your exam was interrupted in the reading. What you had not finished is gone.').waitFor(); await fits(page, 'wh-cut', true); await again(); await page.getByText('interrupted in the reading').waitFor(); await tap('Start the reading again'); await desk.waitFor(); assert.notEqual(await paper(), first, 'other texts'); note = await noted(page); assert.equal(note.cuts, 1);
    // Whoever leaves can come back to it, and go on with the next skill.
    await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await says(/^Practise$/); await p.at('practise/whole'); await tap('Skip the reading'); await says('Next: Writing'); assert.doesNotMatch(await text(), /interrupted/); await tap('Start the writing'); await desk.waitFor(); await p.write(60); await p.handIn(); await says('Next: Speaking'); await again(); await says('Next: Speaking'); await tap('End the exam here'); await says('All four skills'); await page.getByText('It was interrupted 2 times.').waitFor(); assert.equal((await page.locator('.log li').allInnerTexts()).filter(x => /Nothing was counted/.test(x)).length, 3);
    // Then it is over, and the next one begins from the start. So does one for another exam, and one that is too old.
    assert.equal(await noted(page), null); await again(); await says('What will happen'); await tap('Start with the listening'); await says('Check the sound'); assert.ok(await noted(page)); await p.at('settings'); await tap('Delete everything'); await page.getByRole('dialog').getByRole('button', { name: /^Delete/ }).click(); await page.waitForFunction(() => sessionStorage.getItem('speakeasy:whole') === null); await p.context.close();
  });
  await step(`${size}: all four skills, an old or a broken note, no sound and no microphone`, async () => {
    let off = true; const p = await enter(GENERAL, { quiet: /404|Failed to load/, before: ({ context, page }) => Promise.all([context.route(/\/audio\/languagecert-general\/.*\.mp3/, r => (off ? r.fulfill({ status: 404, body: '' }) : r.continue())), page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); })]) }), { page, tap, says } = p;
    const put = async (x, change) => { await page.evaluate(([x, change]) => { sessionStorage.setItem('speakeasy:whole', change ? JSON.stringify({ exam: 'languagecert-general', module: 'general', since: Date.now() - 60e3, at: 1, taken: [], ended: Date.now() - 1000, rest: 0, cuts: 0, ...change }) : x); }, [x, change]); await page.reload(); await page.locator('h1').first().waitFor(); };
    await put('', {}); await says('Next: Reading'); for (const [x, change] of [['{"exam":'], ['[]'], ['', { exam: 'ielts-ukvi' }], ['', { module: 'academic' }], ['', { since: 5 }], ['', { at: 9 }], ['', { taken: ['<img src=x onerror="window.broken=1">'] }]]) { await put(x, change); await says('What will happen'); } assert.equal(await page.evaluate(() => window.broken), undefined);
    await tap('Start with the listening'); await page.getByText(/so the exam cannot start\./).waitFor(); assert.ok(await page.getByRole('button', { name: 'Start the exam' }).isDisabled()); await page.locator('.session-top button').click(); for (const x of ['listening', 'reading', 'writing']) await tap(`Skip the ${x}`); off = false; await tap('Start the speaking'); await p.check();
    await tap('Try the microphone'); await page.getByText('You can also do the exam without recording').waitFor(); await fits(page, 'wh-no-mic', true); await page.locator('.session-top button').click(); await tap('Skip the speaking'); await says('All four skills'); assert.equal((await p.saved()).length, 0); await fits(page, 'wh-end-nothing', true); await p.context.close();
  });
  if (phone) await step(`${size}: all four skills, in every size of the text`, async () => {
    for (const exam of [GENERAL, IELTS]) for (const [name, width, height] of [['Normal', 320, 568], ['Large', 375, 629], ['Larger', 320, 568]]) {
      const p = await enter(exam), { page, tap, says } = p, look = async at => { for (const faults of [layoutFaults, wordFaults]) assert.deepEqual(await faults(page), [], `${exam} ${name} ${width} ${at}`); }; await p.at('settings'); await tap(name); await page.setViewportSize({ width, height }); await p.at('practise/whole'); await look('before');
      await tap('Start with the listening'); await says('Check the sound'); await p.ready(); await p.endNow(); await says('Next: Reading'); await look('results'); await p.onward('Go on: Reading'); await page.locator('.desk').waitFor(); await page.reload(); await page.getByText('interrupted').waitFor(); await look('next'); for (const x of ['reading', 'writing', 'speaking']) await tap(`Skip the ${x}`); await says('All four skills'); await look('end'); await p.context.close();
    }
  });
}
