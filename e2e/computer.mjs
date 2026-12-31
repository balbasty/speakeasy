// The speaking of Skills for English, where a computer asks: a beep after each question, a time for each answer, and a role card. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { layoutFaults, wordFaults } from './serve.mjs';
import { person } from './mock.mjs';

const EXAM = 'skills-b2', NO_SOUND = /(?!)/, MIN = 60_000, SECRET = 'my <b>secret</b> note', PAGES = ['home', 'exam', 'practise', 'choose', 'my-topic', 'progress', 'settings', 'practise/personal', 'practise/talk', 'practise/mock'];
export async function computerAt({ step, open, fits, size, viewport, phone }) {
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM }, mine = s => s?.exams[EXAM]?.practices ?? [];
  /** Notes which sounds the page has played, in their order. */
  const notes = () => {
    window.played = []; const from = new Map(), names = new Map(), { play } = HTMLMediaElement.prototype, get = window.fetch, make = URL.createObjectURL;
    window.fetch = async (...a) => { const r = await get(...a), id = /audio\/skills-b2\/([\w-]+)\.mp3/.exec(r.url)?.[1]; if (id) { const { blob } = r; r.blob = async () => { const b = await blob.call(r); from.set(b, id); return b; }; } return r; };
    URL.createObjectURL = b => { const url = make.call(URL, b); if (from.has(b)) names.set(url, from.get(b)); return url; };
    HTMLMediaElement.prototype.play = function () { if (names.has(this.src)) window.played.push(names.get(this.src)); return play.call(this); };
  };
  const played = page => page.evaluate(() => window.played);
  const lines = page => page.locator('.says').allInnerTexts(), card = page => page.locator('.topic-card'), main = page => page.locator('main').innerText();
  /** Nothing on the page speaks of an examiner. */
  const nobody = async (page, at) => assert.doesNotMatch(await page.locator('body').innerText(), /examiner|undefined|NaN/i, at);
  const nothingKept = async page => { const kept = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, (await indexedDB.databases?.()) ?? [], document.cookie])); assert.doesNotMatch(kept, /secret|blob:|Fake (note|point|thing)/); };

  await step(`${size}: Skills for English, its pages`, async () => {
    const p = await open(device, NO_SOUND), { page } = p;
    for (const r of PAGES) { await p.at(r); await page.locator('main h1, h1').first().waitFor(); await fits(page, `sfe-${r.replace('/', '-')}`, true); if (!['choose', 'settings'].includes(r)) await nobody(page, r); }
    await p.at('settings'); assert.doesNotMatch(await main(page), /The examiner (?:hears|now)|How the examiner|examiner’s voice/); assert.match(await main(page), /, PSI or the UK government/);
    await p.at('exam'); for (const says of [/On the GOV\.UK list/, /Only outside the UK/i, /You can take this test only outside the UK\./, /This app has the speaking, the reading and the writing of this exam\. Listening is not here yet\./, /has two parts|three parts/, /We found no date\./, /not connected with PSI/, /The people who mark the speaking look at:/, /The speaking takes 15 minutes, the reading 75, and the writing 60\. The whole exam, with listening, takes 190 minutes\./]) assert.match(await main(page), says);
    await p.at('choose'); const row = page.locator('button', { hasText: 'Skills for English UKVI' }); await row.getByText('Only outside the UK').waitFor(); await row.getByText('Incomplete').waitFor(); assert.equal(await page.getByText('Only outside the UK').count(), 1);
    await p.at('practise/conversation'); await page.getByText('does not have this part').waitFor(); await p.at('practise/mock'); for (const says of [/Parts 1 and 2: Questions about two fake subjects, up to 9 minutes/, /Part 3: Talk from a role card, up to 6 minutes/, /This is only the speaking/]) assert.match(await main(page), says);
    if (phone) for (const [text, width] of [['Normal', 360], ['Larger', 360], ['Larger', 320]]) { await page.setViewportSize(viewport); await p.at('settings'); await p.tap(text); await page.setViewportSize({ width, height: 640 }); for (const r of PAGES) { await p.at(r); assert.deepEqual(await layoutFaults(page), [], `${text} ${width} ${r}`); assert.deepEqual(await wordFaults(page), [], `${text} ${width} ${r}`); if (width === 320) await fits(page, `sfe-320-${r.replace('/', '-')}`, true); } }
    await p.context.close();
  });
  await step(`${size}: Skills for English, five questions about one subject`, async () => {
    const p = await open(device, NO_SOUND); await p.context.addInitScript(notes); const { page, tap, says } = p, me = person(p), timer = () => page.locator('.timer').textContent(); await p.at('practise/personal'); assert.match(await main(page), /beep/); await page.getByText('Choose one subject').click(); await page.locator('.choice label', { hasText: 'Fake far subject 2' }).click(); await fits(page, 'sfe-personal-choice', true); await tap('Start and record');
    await me.turn(); await says('Your turn: answer'); assert.equal((await lines(page)).length, 0); await tap('Show the words'); assert.match((await lines(page)).join(' '), /far-2-intro.*far-2-1-ask/s); assert.doesNotMatch((await lines(page)).join(' '), /beep/); await nobody(page, 'ready'); await fits(page, 'sfe-personal-ready'); await tap('Listen again'); await me.turn();
    await me.speak(1200); assert.match(await timer(), /^0:(?:30|2\d) left to talk$/); await fits(page, 'sfe-personal-speaking'); await me.stop();
    for (const n of [2, 3, 4, 5]) { await me.turn(); assert.match((await lines(page)).join(), new RegExp(`far-2-${n}-ask`)); await me.speak(1300); if (n === 5) assert.match(await timer(), /^0:(?:40|3\d) left to talk$/); await me.stop(); }
    await says('How did it go?'); await p.micOff(); await nobody(page, 'review'); assert.equal(await page.getByText(/line beep/).count(), 0); await fits(page, 'sfe-personal-review', true); await page.locator('.checks input').first().check(); await tap('Save and see a model answer'); await page.getByText('Fake answer 2.5.').waitFor(); await nobody(page, 'model'); await fits(page, 'sfe-personal-model', true);
    assert.deepEqual((await played(page)).slice(0, 8), ['far-2-intro', 'far-2-1-ask', 'beep', 'far-2-1-ask', 'beep', 'far-2-2-ask', 'beep', 'far-2-3-ask']); const [first] = mine(await p.state()); assert.deepEqual([first.phase, first.about], ['personal', [1, 2, 3, 4, 5].map(n => `far-2-${n}`)]); await p.context.close();
  });
  await step(`${size}: Skills for English, the role card stays during the minute and the talk`, async () => {
    const p = await open(device, NO_SOUND), { page, tap, says } = p, me = person(p), notes = page.getByLabel('Your notes'), timer = () => page.locator('.timer').textContent(); await page.clock.install(); await p.at('practise/talk'); await tap('Start and record');
    await says('Read your card'); assert.match(await timer(), /^(1:00|0:5\d) left to read$/); assert.equal(await card(page).locator('li').count(), 5); assert.doesNotMatch(await card(page).innerText(), /You should say/); await notes.fill(SECRET); await nobody(page, 'notes'); await fits(page, 'sfe-talk-notes', true);
    await tap('I am ready'); await me.turn(); assert.equal(await card(page).count(), 1); await me.speak(5600); assert.match(await timer(), /^4:5\d left to talk$/); assert.equal(await notes.inputValue(), SECRET); await fits(page, 'sfe-talk-speaking', true);
    // Nobody asks for more after a short talk, and nothing comes after it.
    await me.stop(); await says('How did it go?'); await p.micOff(); await page.locator('.checks input').first().check(); await tap('Save and see a model answer'); await page.getByText(/^Fake model/).first().waitFor(); await nobody(page, 'model'); await fits(page, 'sfe-talk-model', true); await nothingKept(page); assert.match(mine(await p.state())[0].about[0], /^role-\d$/); await p.context.close();
  });
  for (const record of [true, false]) await step(`${size}: Skills for English, mock exam, ${record ? 'with a microphone' : 'without recording'}`, async () => {
    const p = await open(device, NO_SOUND), { page, tap, says } = p, me = person(p), part = t => page.locator('.part', { hasText: t }).waitFor(), shot = async name => { if (record) await fits(page, `sfe-mock-${name}`, true); }; await page.clock.install();
    await p.at('practise/mock'); await tap('Check sound and microphone'); await page.waitForFunction(() => [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)); await nobody(page, 'check'); await shot('check'); await tap(record ? 'Start and record' : 'Start without recording'); await part('Parts 1 and 2: '); await me.turn(); await shot('1'); await nobody(page, 'mock');
    // Fifteen questions, each heard once: nothing shows the words, and nothing plays them again.
    for (let i = 0; i < 15; i++) { await me.turn(); assert.equal(await page.getByRole('button', { name: /Show the words|again|Finish/ }).count(), 0); await me.speak(i ? 200 : 5600); await me.stop(); }
    await part('Part 3: '); await says('Read your card'); assert.equal(await page.getByRole('button', { name: 'I am ready' }).count(), 0); await page.getByLabel('Your notes').fill(SECRET); await nobody(page, 'notes'); await shot('3-notes'); await me.forward(60_500); await me.turn(); assert.equal(await card(page).count(), 1);
    if (record) { await me.speak(5600); await shot('3-talk'); await me.stop(); } else { await me.speak(500); await me.forward(5 * MIN + 1000); }
    await says('That was all of the speaking'); await shot('over'); await tap('Look back at it'); await says('Your exam'); await p.micOff(); await nobody(page, 'review'); await shot('review'); const done = mine(await p.state()); assert.deepEqual(done.map(x => x.phase), ['personal', 'talk']); assert.equal(done[0].about.length, 10); assert.match(done[0].about[0], /^near-/); assert.match(done[0].about[5], /^far-/); await nothingKept(page); if (!record) assert.ok(done[1].secs >= 298 && done[1].secs < 306, String(done[1].secs));
    await page.getByText(/not connected|gives no grade/).first().waitFor(); await page.getByRole('button', { name: /Talk from a role card/ }).click(); await tap('Save and see a model answer'); await page.getByText('A talk from these notes').waitFor(); await nobody(page, 'model'); await shot('review-3'); await p.context.close();
  });
  await step(`${size}: Skills for English, with the keyboard only`, async () => {
    const p = await open(device, NO_SOUND), { page, says } = p, me = person(p);
    /** Tab until the wanted thing has the focus, and it must be seen that it has. */
    const reach = async name => { for (let i = 0; i < 80; i++) { await page.keyboard.press('Tab'); const at = await page.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e), l = e.closest('label') ?? e.labels?.[0], t = l ? getComputedStyle(l) : s; return { name: (e.getAttribute('aria-label') ?? (l ?? e).textContent ?? '').trim(), seen: s.outlineStyle !== 'none' || t.outlineStyle !== 'none' || s.boxShadow !== 'none' || t.boxShadow !== 'none' }; }); if (at.name.startsWith(name)) { assert.ok(at.seen, `the focus on “${name}” can be seen`); return; } } assert.fail(`the keyboard does not reach “${name}”`); };
    const press = async name => { await reach(name); await page.keyboard.press('Enter'); };
    await p.at('practise/talk'); await press('Start without recording'); await says('Read your card'); await reach('Your notes'); await page.keyboard.type('by keyboard'); await press('I am ready'); await me.turn(); await press('Start speaking'); await says('Speak aloud now'); await page.waitForTimeout(5600); await press('I have finished speaking'); await says('How did it go?'); await press('Skip the checklist'); await page.getByText(/^Fake model/).first().waitFor(); assert.equal(mine(await p.state()).length, 1); await p.context.close();
  });
}
