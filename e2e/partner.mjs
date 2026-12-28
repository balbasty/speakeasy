// The exam for two, where the app plays the partner. It is not in the list of exams yet, so it is chosen beforehand: called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { person } from './mock.mjs';

const EXAM = 'ielts-life-b1', NO_SOUND = /(?!)/, MIN = 60_000;
export async function partnerAt({ step, open, fits, size, viewport, phone }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, mine = s => s?.exams[EXAM]?.practices ?? [];
  const review = async (p, name, model) => { await p.says('How did it go?'); await p.micOff(); await fits(p.page, `two-${name}-review`, true); await p.page.locator('.checks input').first().check(); await p.tap('Save and see a model answer'); await p.page.getByText(model).first().waitFor(); await fits(p.page, `two-${name}-model`, true); };
  await step(`${size}: exam for two, its pages`, async () => {
    const p = await open(device, NO_SOUND), { page } = p; for (const r of ['home', 'practise', 'progress', 'settings', 'practise/personal', 'practise/talk', 'practise/ask', 'practise/mock']) { await p.at(r); await page.locator('main h1, h1').first().waitFor(); await fits(page, `two-${r.replace('/', '-')}`, true); assert.doesNotMatch(await page.locator('main').innerText(), /undefined/, r); }
    await p.at('practise/mock'); const text = await page.locator('main').innerText(); assert.match(text, /22 minutes/); assert.match(text, /Part 1A: Fake questions for two, up to 3 minutes/); await p.context.close();
  });
  await step(`${size}: exam for two, the two find out about each other`, async () => {
    const p = await open(device, NO_SOUND), { page, tap, says } = p, me = person(p); await p.at('practise/personal'); await page.getByText('Choose one subject').click(); await page.locator('.choice label', { hasText: 'Fake subject for two 2' }).click(); await tap('Start and record'); await me.turn(); assert.deepEqual(await page.locator('.seats p').allInnerTexts(), ['Examiner', 'Partner', 'You']);
    await me.speak(5500); await me.stop(); await me.turn(); await me.speak(300); await me.stop(); await me.turn(); await says('Your turn: ask your partner'); await fits(page, 'two-personal-ready', true); await me.speak(300); await me.stop(); await says('What did you ask about?'); await fits(page, 'two-personal-choose', true);
    await page.getByRole('button', { name: 'fake thing 2' }).click(); await page.locator('.seats', { hasText: 'Partner is speaking' }).waitFor(); await me.turn(); await says('Your turn: answer, and ask something'); await tap('Show the words'); await page.getByText('Fake partner line two-2-2.').waitFor(); await fits(page, 'two-personal-words', true); await me.speak(300); await me.stop(); await page.getByRole('button', { name: 'fake thing 2 (already discussed)' }).waitFor(); await tap('Something else, or I only answered'); await me.turn(); await tap('Finish');
    await page.locator('.who', { hasText: /^Partner/ }).first().waitFor(); await review(p, 'personal', /Fake turn 2 of two-2/); assert.deepEqual(mine(await p.state())[0].about, ['two-2']); await p.context.close();
  });
  await step(`${size}: exam for two, the talk and the questions`, async () => {
    const p = await open(device, NO_SOUND), { page, tap, says } = p, me = person(p); await page.clock.install(); await p.at('practise/talk'); await tap('Start and record'); await says('Make your notes'); assert.match(await page.locator('.timer').textContent(), /^(1:00|0:5\d) left for notes$/); await page.getByLabel('Your notes').fill('my secret'); await fits(page, 'two-talk-notes', true); await me.forward(61_000); await me.turn(); await says('Your turn: give your talk');
    await me.speak(5500); await me.stop(); for (let i = 0; i < 3; i++) { await me.turn(); await says('Your turn: answer'); await me.speak(300); await me.stop(); } await review(p, 'talk', 'Fake model answer for talk');
    await p.at('practise/ask'); await tap('Start and record'); await me.turn(); await says('Your turn: ask a question'); assert.equal(await page.getByLabel('Your notes').inputValue(), ''); await fits(page, 'two-ask-ready', true); await me.speak(5500); await me.stop(); await says('What did you ask about?'); await fits(page, 'two-ask-choose', true); await page.getByRole('button', { name: 'fake thing 4' }).click();
    for (let i = 0; i < 2; i++) { await me.turn(); await me.speak(300); await me.stop(); await tap('Something else'); } await review(p, 'ask', /Fake turn 2 of told-/); assert.deepEqual(mine(await p.state()).map(x => x.phase), ['talk', 'ask']); assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage })), /secret/); await p.context.close();
  });
  await step(`${size}: exam for two, the full mock exam`, async () => {
    const p = await open(device, NO_SOUND), { page, tap, says } = p, me = person(p), part = n => page.locator('.part', { hasText: n }).waitFor(); await page.clock.install(); await p.at('practise/mock'); await tap('Check sound and microphone'); await page.waitForFunction(() => [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)); await tap('Start without recording');
    await part('Part 1A: '); for (let i = 0; i < 3; i++) { await me.turn(); await me.speak(i ? 300 : 5500); await me.stop(); } await says('What did you ask about?'); await fits(page, 'two-mock-1a', true); await tap('fake thing 1'); await me.turn(); await me.forward(3 * MIN);
    await says('Make your notes'); await me.forward(61_000); await me.speak(300); await me.forward(91_000); for (let i = 0; i < 3; i++) { await me.turn(); await me.speak(300); await me.stop(); }
    for (let i = 0; i < 3; i++) { await me.turn(); await me.speak(i ? 300 : 5500); await me.stop(); await tap(`fake thing ${i + 1}`); }
    await says('That was the whole exam'); await tap('Look back at it'); await says('Your exam'); await fits(page, 'two-mock-review', true); assert.deepEqual(mine(await p.state()).map(x => x.phase), ['personal', 'talk', 'ask']); await p.context.close();
  });
}
