// The full mock exam in a browser: called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { layoutFaults } from './serve.mjs';

const NO_SOUND = /404.*audio\/gese-7\/(stop-2|task-2-prompt|\w+-1-back)\.mp3/;
const MIN = 60_000;

/** What a person does in an exam. The clock of the page can be moved on, but sound and microphone take their real time. */
function person(p) {
  const { page, tap, says } = p, h1 = () => page.locator('h1').textContent();
  const me = {
    async check() { await p.at('practise'); await p.at('practise/mock'); await tap('Check sound and microphone'); await says('Sound and microphone'); await page.waitForFunction(() => [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)); },
    async start(record = true) { await me.check(); await tap(record ? 'Start and record' : 'Start without recording'); await page.getByRole('heading', { name: /Listen|Your turn: answer/ }).waitFor(); },
    /** Until it is the learner's turn, whatever the examiner says before. */
    turn: () => page.getByRole('button', { name: 'Start speaking', disabled: false, exact: true }).waitFor(),
    async speak(ms = 1000) { await me.turn(); await tap('Start speaking'); await says(/Speak now. We are recording.|Speak aloud now/); await page.waitForTimeout(ms); },
    async stop() { await page.getByRole('button', { name: /Stop for a question|I have finished speaking/ }).click(); },
    part: n => page.locator('.part', { hasText: `Part ${n} of 3` }).waitFor(),
    /** In steps that are shorter than what the app takes for sleep. */
    async forward(ms) { for (let left = ms; left > 0; left -= 4000) await page.clock.fastForward(Math.min(left, 4000)); },
    /** Nothing but the time ends a part. The learner has nothing more to say. */
    async out(n) { await me.turn(); await me.forward(5 * MIN + 1000); if (n < 3) await me.part(n + 1); }, h1,
  };
  return me;
}
/** Every address that was made for a sound, and whether it was let go. */
const urls = () => { window.made = new Map(); const make = URL.createObjectURL, drop = URL.revokeObjectURL; URL.createObjectURL = b => { const u = make.call(URL, b); window.made.set(u, b.type); return u; }; URL.revokeObjectURL = u => { window.made.delete(u); drop.call(URL, u); }; };
const held = page => page.evaluate(() => [...window.made.values()]);

export async function mockAt({ step, open, fits, size, viewport, phone }) {
  await step(`${size}: mock exam, with a microphone`, async () => {
    const p = await open({ viewport, hasTouch: phone, isMobile: phone }, NO_SOUND), { page, tap, says } = p, me = person(p); await p.context.addInitScript(urls); await page.clock.install();
    await p.at('home'); await page.getByRole('link', { name: 'Full mock exam' }).click(); await says('Full mock exam'); await fits(page, 'mock-before', true);
    await page.getByText('You have not written a topic yet.').waitFor(); await page.getByRole('link', { name: 'Write my own topic' }).click(); await page.getByLabel('Topic', { exact: true }).fill('<b>Bees</b>'); await page.getByLabel('Point 1', { exact: true }).fill('first hive');
    await p.at('practise'); await page.getByRole('link', { name: /Full mock exam/ }).click(); await page.getByText('your own topic: <b>Bees</b>').waitFor(); assert.equal(await page.getByText(/Fake situation|Fake area/).count(), 0, 'nothing is given away');
    await tap('Check sound and microphone'); await says('Sound and microphone'); await page.getByText(/Some of the examiner’s voice is not here: \d of \d+ sounds/).waitFor(); assert.equal(await page.evaluate(() => window.mics.length), 0); await fits(page, 'mock-check', true);
    await tap('Play the examiner'); await tap('Try the microphone'); await page.getByText('Speak now. We are recording.').waitFor(); assert.deepEqual(await layoutFaults(page), []); await page.waitForTimeout(1200); await tap('Stop'); await page.getByRole('button', { name: 'Listen to yourself' }).waitFor(); await p.micOff(); await fits(page, 'mock-check-heard', true);
    await tap('Start and record'); await says('Your turn: answer'); assert.equal(await page.locator('.timer').count(), 0); assert.ok(!(await held(page)).includes('audio/wav'), 'the recording of the check is gone'); await fits(page, 'mock-greeting'); await me.speak(); await me.stop(); await p.micOff();
    await me.part(1); await says('Talk about your topic'); await page.getByRole('heading', { name: '<b>Bees</b>' }).waitFor(); assert.match(await page.locator('.timer').textContent(), /^(5:00|4:5\d) left$/); assert.equal(await page.locator('.says').count(), 0); assert.equal(await page.getByRole('button', { name: 'Show the words' }).count(), 0); await fits(page, 'mock-topic-ready');
    await me.speak(6000); await fits(page, 'mock-topic-speaking'); await tap('Stop for a question'); await me.turn(); await p.micOff();
    // The time runs out during a turn. The sentence may be finished, then the next part begins by itself.
    await me.speak(); await me.forward(5 * MIN - 30_000); await page.getByText('One minute left.').waitFor({ state: 'attached' }); await me.forward(29_000); await page.getByText('Time is up. Finish your sentence.').waitFor(); await me.stop();
    await me.part(2); await p.micOff(); await fits(page, 'mock-change'); await says('Your turn: ask or comment'); assert.deepEqual((await p.state()).practices.map(x => x.phase), ['topic']); await fits(page, 'mock-interactive-ready');
    await me.speak(6000); await me.stop(); await says('What did you ask about?'); await fits(page, 'mock-interactive-choose'); await tap('fake thing 2'); await me.turn(); await tap('Ask to hear it again'); await me.turn(); await me.speak(); await me.stop(); await page.getByRole('button', { name: 'fake thing 2 (already asked)' }).waitFor(); await tap('Something else'); await me.out(2);
    await says('Your turn: answer'); await me.speak(6000); await me.stop(); await says('What next?'); await fits(page, 'mock-conversation-choose');
    for (let i = 0; i < 8; i++) { await tap('Next question'); await me.speak(300); await me.stop(); await says('What next?'); } await tap('Next question'); await me.out(3);
    await says('That was the whole exam'); await fits(page, 'mock-over'); await tap('Look back at it'); await says('Your exam'); await p.micOff(); await fits(page, 'mock-review', true);
    const saved = (await p.state()).practices; assert.deepEqual(saved.map(x => x.phase), ['topic', 'interactive', 'conversation']); assert.equal(saved[1].about.length, 1); assert.equal(saved[2].about.filter(a => !/\d/.test(a)).length, 2, 'both subjects'); assert.ok(saved.every(x => x.secs >= 5 && x.markedAt === 0)); assert.doesNotMatch(JSON.stringify(await p.state()), /blob:|wav|mock/);
    await page.getByText('You asked to hear the examiner again once.').waitFor(); await page.getByText('gives no grade').waitFor(); assert.equal(await page.locator('audio:visible').count(), 0, 'one part at a time');
    // One part at a time. What is ticked is kept at once, and what is missed only when the list is done.
    await tap('Look at Topic'); await says('Topic'); assert.equal(await page.locator('audio').count(), 2); await fits(page, 'mock-review-topic', true); await page.getByLabel('Fake topic check 1').check(); assert.deepEqual((await p.state()).practices[0].ticked.length, 1); assert.equal((await p.state()).practices[0].missed.length, 0);
    await tap('Save and see a model answer'); await page.getByText('Fake model answer for the topic.').waitFor(); assert.equal((await p.state()).practices[0].missed.length, 3); await page.getByText('Fake exercise: asking').waitFor(); assert.deepEqual(await layoutFaults(page), []);
    await tap('Look at Interactive'); await says('Interactive'); await page.getByLabel('Fake interactive check 2').check(); await tap('Back to Your exam'); await says('Your exam'); await page.getByRole('link', { name: 'Fake exercise: reading' }).waitFor(); await fits(page, 'mock-review-part', true);
    await tap('Look at Interactive'); assert.ok(await page.getByLabel('Fake interactive check 2').isChecked()); await tap('Save and see a model answer'); await page.getByText('Fake question 6?').waitFor(); await tap('Look at Conversation'); await tap('Skip the checklist'); await page.getByText(/^Fake model answer for/).first().waitFor(); assert.equal((await p.state()).practices[2].markedAt, 0); await tap('Back to your exam');
    await page.locator('.session-actions').getByRole('button', { name: 'Back to Practise' }).click(); await says('Practise'); await page.waitForFunction(() => !window.made.size, null, { timeout: 5000 }).catch(() => {}); assert.deepEqual(await held(page), [], 'every sound and recording is let go');
    await p.at('progress'); await page.getByText('of speaking in 3 practices').waitFor(); await p.context.close();
  });
  await step(`${size}: mock exam, in every look`, async () => {
    const looks = phone ? [[320, 568, 'Larger'], [812, 375, 'Normal'], [360, 640, 'Large']] : [[viewport.width, viewport.height, 'Larger']];
    for (const [width, height, text] of looks) for (const palette of ['Purple and amber', 'Blue-green and coral']) {
      const p = await open({ viewport: { width, height }, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce' }, NO_SOUND), { page, tap, says } = p, me = person(p), ok = async name => assert.deepEqual(await layoutFaults(page), [], `${width} ${text} ${name}`); await page.clock.install();
      await p.at('settings'); await tap(text); await tap(palette); await p.at('practise/mock'); await ok('before'); await page.getByLabel('Show the examiner’s words during the exam').check(); await tap('Check sound and microphone'); await page.getByText(/Some of the examiner/).waitFor(); await ok('check'); await tap('Start without recording');
      await page.locator('.says', { hasText: 'Fake examiner line hello.' }).waitFor(); await me.speak(); await ok('speaking'); await me.stop(); await me.out(1); await me.speak(); await me.stop(); await ok('choose'); await tap('fake thing 1'); await p.hide(true); await p.hide(false); await says('The exam has stopped'); await ok('stopped'); await fits(page, `mock-stopped-${width}`); await tap('Go on with the exam'); await me.out(2); await me.speak(); await me.stop(); await ok('next'); await tap('Next question'); await me.turn();
      await tap('Leave'); await page.getByText('Finished, and counted in your progress').count(); await ok('leaving'); await tap('End the exam'); await says('Your exam'); await ok('review'); await tap('Look at Interactive'); await ok('part'); await p.context.close();
    }
  });
}

export async function mockOnce({ step, open, small, shots }) {
  await step('mock exam: refusal, missing sound and words', async () => {
    const p = await open(small, /404|ERR_FAILED/), { page, tap, says } = p, me = person(p); await p.context.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')); }); await page.clock.install();
    await me.check(); await tap('Try the microphone'); await page.getByText('The microphone is blocked.').waitFor(); assert.equal(await page.getByRole('button', { name: 'Start and record' }).count(), 0); await tap('Back to Full mock exam'); await says('Full mock exam');
    // It is refused only during the exam: the exam goes on.
    await me.start(true); await me.turn(); await tap('Start speaking'); await page.getByText('The exam goes on without recording').waitFor(); await me.speak(6000); await me.stop(); await me.part(1); await me.speak(6000); await tap('Stop for a question');
    // Somebody who never taps: after the time to finish the sentence, the next part begins.
    await me.speak(); await me.forward(5 * MIN + 20_000); await me.part(2); await me.speak(); await tap('Leave'); await page.getByText('Finished, and counted in your progress: Topic.').waitFor(); if (shots) await page.screenshot({ path: `${shots}/mock-leave.png` }); await tap('Go on'); await says('Speak aloud now'); await tap('Leave'); await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({ state: 'detached' }); await says('Speak aloud now'); await tap('Leave'); await tap('End the exam');
    await says('Your exam'); await page.getByText('You ended the exam early.').waitFor(); await page.getByText('You ended here, so this part is not counted.').waitFor(); await page.getByText('You did not get to this part.').waitFor(); await page.getByText('Some or all of it was not recorded.').waitFor(); assert.deepEqual((await p.state()).practices.map(x => x.phase), ['topic']); assert.equal(await page.evaluate(() => window.mics.length), 0); await p.context.close();
  });
  await step('mock exam: a sound that is missing gives the words, once', async () => {
    const p = await open(small, /404|Failed to load/), { page, tap, says } = p, me = person(p); await page.route(/audio\/gese-7\/to-talk/, r => r.fulfill({ status: 404, body: '' })); await page.clock.install();
    await p.context.addInitScript(() => { Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); });
    await me.start(false); await me.speak(); await me.stop(); await me.part(1); await me.out(1); await says('Your turn: ask or comment'); await page.getByText('The sound is not available, so here are the words.').waitFor(); await page.getByText('Fake examiner line to-talk.').waitFor(); await page.getByText(/Fake prompt \d/).waitFor();
    await me.speak(); await me.stop(); await tap('Something else'); await me.turn(); assert.equal(await page.locator('.says').count(), 0); await tap('Leave'); await tap('End the exam'); await page.getByText('A sound was missing, so you read some of the examiner’s words.').waitFor(); await p.context.close();
  });
  await step('mock exam: the page is hidden, the microphone or the sound goes', async () => {
    const p = await open(small, NO_SOUND), { page, tap, says } = p, me = person(p);
    await p.context.addInitScript(() => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.voice = this; this.loop = !!window.endless; return play.call(this); }; });
    await me.check(); await page.evaluate(() => { window.endless = true; }); await tap('Start and record'); await page.getByText('Examiner is speaking').waitFor(); await page.evaluate(() => { window.endless = false; window.voice.pause(); }); await says('The exam has stopped'); await page.getByText('the sound was stopped').waitFor(); await tap('Go on with the exam');
    await me.speak(); await me.stop(); await me.part(1); await me.speak(1500); await p.hide(true); await p.micOff(); await says('The exam has stopped'); const time = await page.locator('.timer').textContent(); await page.waitForTimeout(1500); await p.hide(false); assert.equal(await page.locator('.timer').textContent(), time, 'the time stood still'); await page.getByText('you begin this turn again').waitFor(); if (shots) await page.screenshot({ path: `${shots}/mock-stopped.png` });
    await tap('Go on with the exam'); await says('Talk about your topic'); await me.speak(1500); await page.evaluate(() => { window.mics.at(-1).stop(); window.mics.at(-1).dispatchEvent(new Event('ended')); }); await says('The exam has stopped'); await page.getByText('perhaps by a call').waitFor(); await p.micOff();
    await tap('Go on with the exam'); await me.speak(); await tap('Stop for a question'); await me.turn();
    // Hidden once more, and ended there: what was said until then can be heard.
    await me.speak(6000); await p.hide(true); await says('The exam has stopped'); await p.micOff(); await p.hide(false); await tap('End the exam here'); await says('Your exam'); assert.equal(await page.getByText(/^The exam was interrupted during Topic/).count(), 3); await page.getByText('interrupted during the greeting').waitFor(); await page.getByRole('button', { name: /^1\. Topic/ }).click(); assert.equal(await page.locator('audio').count(), 2); assert.equal(await p.state(), null, 'an unfinished part is not counted');
    // Left by the browser's own way back, while the microphone is on.
    await me.start(true); await me.speak(); await page.evaluate(() => { location.hash = '#/home'; }); await says('Speakeasy'); await p.micOff();
    // Ended before a word was said: there is nothing to look back at.
    await me.start(true); await me.turn(); await tap('Leave'); await tap('End the exam'); await says('Practise'); await p.context.close();
  });
  await step('mock exam: a device that was asleep', async () => {
    const p = await open(small, NO_SOUND), { page, says } = p, me = person(p); await page.clock.install(); await me.start(false); await me.speak(); await me.stop(); await me.part(1); await me.turn(); const time = await page.locator('.timer').textContent(); await page.clock.fastForward(8 * MIN); await says('The exam has stopped'); await page.getByText('the device was asleep').waitFor(); const after = await page.locator('.timer').textContent(); assert.ok(Math.abs(Number(after.slice(2, 4)) - Number(time.slice(2, 4))) < 4 || time === '5:00 left', `${time} ${after}`); await p.context.close();
  });
  await step('mock exam: offline', async () => {
    const p = await open(small, /ERR_INTERNET_DISCONNECTED|404|Failed to load/), { page, tap, says } = p, me = person(p); await p.at('settings'); await page.getByText('Everything for the exam exercises is stored on this device').waitFor({ timeout: 20000 });
    await p.context.setOffline(true); await page.clock.install(); await me.start(true); await me.speak(); await me.stop(); await me.part(1); await me.out(1); await me.speak(); await me.stop(); await tap('fake thing 1'); await me.turn(); assert.equal(await page.locator('.says').count(), 0); await tap('Leave'); await tap('End the exam'); await says('Your exam');
    // The sounds are not stored: it says so before the start.
    await page.evaluate(() => caches.delete('speakeasy:sounds')); await p.at('home'); await p.at('practise/mock'); await tap('Check sound and microphone'); await page.getByText('The examiner’s voice is not here. There is no connection.').waitFor(); if (shots) await page.screenshot({ path: `${shots}/mock-offline.png` }); assert.deepEqual(await layoutFaults(page), []); await p.context.setOffline(false); await tap('Try again'); await page.getByText(/Some of the examiner’s voice is not here/).waitFor(); await p.context.close();
  });
  await step('mock exam: by keyboard, with the focus in the right place', async () => {
    const p = await open(small, NO_SOUND), { page, says } = p, me = person(p), focus = () => page.evaluate(() => `${document.activeElement.tagName} ${document.activeElement.textContent}`), press = async name => { await page.getByRole('button', { name, exact: true }).focus(); await page.keyboard.press('Enter'); };
    await p.at('practise/mock'); assert.equal(await focus(), 'H1 Full mock exam'); await press('Check sound and microphone'); await says('Sound and microphone'); assert.equal(await focus(), 'H1 Sound and microphone'); await me.check(); await press('Start without recording'); await me.turn(); assert.equal(await focus(), 'H1 Your turn: answer'); await press('Start speaking'); assert.equal(await focus(), 'H1 Speak aloud now'); await press('I have finished speaking'); await me.part(1); await me.turn(); assert.equal(await focus(), 'H1 Talk about your topic');
    await press('Leave'); await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({ state: 'detached' }); await press('Leave'); await press('End the exam'); await says('Your exam'); assert.equal(await focus(), 'H1 Your exam'); await p.context.close();
  });
}
