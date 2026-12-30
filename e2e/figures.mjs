// A report and a talk about figures with a forecast and with events. No exam has them yet, so an invented one takes the place of LanguageCert General: test/fixture/figures.ts. Called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { writer } from '../test/fixture/content.ts';
import { withFigures } from '../test/fixture/figures.ts';
import { person } from './mock.mjs';
import { layoutFaults, wordFaults } from './serve.mjs';

const EXAM = 'languagecert-general', SECRET = 'my <b>secret</b> note', exam = withFigures(writer());
/** What stands in the file with the content of the exam. */
export const INVENTED = `export default ${JSON.stringify(exam)}`;
/** The file is another one on its way to the page. The service worker stays away, because it knows the first. */
export const invented = page => page.route(/assets\/languagecert-general-[\w-]+\.js/, r => r.fulfill({ contentType: 'text/javascript', body: INVENTED }));
export async function figuresAt({ step, open, fits, size, viewport, phone, writes, whole }) {
  if (!writes) return;
  const device = { viewport, hasTouch: phone, isMobile: phone, exam: EXAM, serviceWorkers: 'block' }, start = async () => { const p = await open(device, /Service Worker registration blocked/); await invented(p.page); return p; };
  const mine = s => s?.exams[EXAM]?.practices ?? [], figures = page => page.locator('.figures'), clean = async page => assert.doesNotMatch(await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, (await indexedDB.databases?.()) ?? [], document.cookie])), /secret|blob:/);
  const choose = async (p, part, title) => { await p.at('home'); await p.at(`practise/${part}`); await p.page.locator('.choice summary').click(); await p.page.locator('.choice label', { hasText: title }).click(); };
  /** The figure can be seen, and the time and the way to stop are in view at the same time, wherever the page has moved to. */
  const inReach = async (page, name) => {
    const see = () => page.evaluate(() => { const on = e => { const r = e?.getBoundingClientRect(); return !!r && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.timer, .session-actions') !== null; }; return [on(document.querySelector('.timer')), on(document.querySelector('.session-actions .btn.main'))]; });
    for (const one of await page.locator('.figure').all()) { await one.scrollIntoViewIfNeeded(); assert.deepEqual(await see(), [true, true], `${name}: the time and the button`); }
    await page.locator('.session-body').evaluate(e => e.scrollTo(0, 0)); assert.ok((await page.locator('.figure').first().boundingBox()).y < page.viewportSize().height * 0.6, `${name}: the figure begins on the first screen`); assert.deepEqual(await see(), [true, true], name);
  };
  /** What stands in the drawing, for eyes and for a screen reader. */
  const drawn = async (one, f, at) => {
    if (f.type !== 'line' && f.type !== 'bar') return; const n = f.across.length, text = await one.innerText(), later = f.from === undefined ? 0 : n - f.from;
    assert.equal(await one.getByText('Now', { exact: true }).count(), later ? 1 : 0, at); assert.equal(await one.locator('.keys li', { hasText: 'Forecast' }).count(), later ? 1 : 0); assert.equal(await one.locator(f.type === 'line' ? '.mark.ahead' : '.bar.ahead').count(), later * f.series.length);
    assert.equal(await one.locator('.chart .event').count(), f.events?.length ?? 0); assert.equal(await one.locator('.events li').count(), f.events?.length ?? 0); for (const e of f.events ?? []) assert.ok(text.includes(e.text), at);
    await one.locator('summary').focus(); await one.page().keyboard.press('Enter'); const table = one.getByRole('table', { name: f.title }); assert.equal(await table.getByRole('rowheader', { name: /\(forecast\)$/ }).count(), later, `${at}: the table says what is a forecast`);
    if (f.events) { const [e] = f.events; await one.getByRole('listitem').filter({ hasText: `${f.across[e.at] ?? `Between ${f.across[Math.floor(e.at)]} and ${f.across[Math.ceil(e.at)]}`}: ${e.text}` }).waitFor(); }
    const close = await one.locator('.above').evaluateAll(all => { const r = all.map(e => e.getBoundingClientRect()); return r.flatMap((a, i) => (i && a.left < r[i - 1].right - 1 ? [Math.round(r[i - 1].right - a.left)] : [])); }); assert.deepEqual(close, [], `${at}: the numbers are apart`);
    if (later && f.events) { // what is still to come stands after “Now”: below it in bars, and on its right in lines
      const mid = e => e.boundingBox().then(b => (f.type === 'line' ? b.x + b.width / 2 : b.y + b.height / 2)), now = await mid(one.locator('.chart li.now, .chart b.now')), marks = await one.locator('.chart .event').all();
      for (const [i, e] of f.events.entries()) if (f.type === 'bar' || e.at !== f.from - 1) assert.equal(await mid(marks[i]) > now, e.at > f.from - 1, `${at}: event ${i + 1} is on the right side of “Now”`);
    }
  };

  await step(`${size}: a report on a figure with a forecast, events and a text`, async () => {
    const p = await start(), { page, tap, says } = p, tasks = exam.sources.tasks, sizes = phone ? [[viewport.width, viewport.height, 'Normal'], [375, 629, 'Larger'], [320, 568, 'Larger']] : [[viewport.width, viewport.height, 'Normal']], both = viewport.width >= 960;
    for (const [width, height, large] of sizes) { await p.at('settings'); await tap(large); await page.setViewportSize({ width, height });
      for (const [i, task] of tasks.entries()) { const at = `${width} ${large} ${i}`; await choose(p, 'sources', task.title); await tap('Start'); await figures(page).waitFor(); const text = await page.locator('main').innerText(); assert.equal(text.split(task.prompt).length, 2, 'the task is there once'); for (const c of task.cover) assert.ok(text.includes(c.point)); assert.equal(await page.locator('.given').count(), task.given ? 1 : 0); assert.ok(!text.includes(task.features[0].point), 'what matters is not given away');
        assert.deepEqual(await layoutFaults(page), [], at); assert.deepEqual(await wordFaults(page), [], at); for (const [k, f] of task.figures.entries()) await drawn(page.locator('.figure').nth(k), f, at); assert.deepEqual(await layoutFaults(page), [], `${at} open`); await fits(page, `fg-report-${i}-${width}`, true);
        await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await says(/^Practise$/); } }
    await page.setViewportSize(viewport); await choose(p, 'sources', tasks[1].title); await tap('Start'); if (!both) await page.locator('.sides').getByRole('button', { name: 'Write' }).click(); await page.locator('.pad textarea').fill(`${SECRET} ${'word '.repeat(160)}`); await fits(page, 'fg-report-write', true); await tap('I have finished writing'); await figures(page).waitFor(); await tap('Save and see a model answer'); await page.getByRole('heading', { name: 'The two points' }).waitFor(); await page.getByRole('heading', { name: 'The most important information' }).waitFor(); await fits(page, 'fg-report-model', true); await clean(page); assert.equal(mine(await p.state())[0].about[0], tasks[1].id); await p.context.close();
  });

  await step(`${size}: a talk about a figure, which stays to the last question`, async () => {
    const p = await start(), { page, tap, says } = p, me = person(p), notes = page.getByLabel('Your notes'), timer = () => page.locator('.timer').textContent(), lines = () => page.locator('.says').allInnerTexts(), there = async name => { assert.equal(await figures(page).count(), 1, name); await inReach(page, name); await fits(page, `fg-talk-${name}`); };
    await page.clock.install(); await choose(p, 'talk', exam.talk.topics[0].title); const how = await page.locator('main').innerText(); assert.match(how, /You see a figure/); assert.match(how, /one minute for notes/); assert.match(how, /for up to two minutes/); assert.doesNotMatch(how, /undefined|NaN/); await fits(page, 'fg-talk-before', true); await tap('Start and record');
    await says('Make your notes'); assert.match(await timer(), /^(1:00|0:5\d) left for notes$/); await notes.fill(SECRET); assert.equal(await page.getByText('Your subject').count(), 0); await there('notes'); await fits(page, 'fg-talk-notes-whole', true);
    await tap('I am ready'); await me.turn(); await says('Your turn: give your talk'); await tap('Show the words'); assert.equal((await lines()).length, 1, 'the subject is not said again'); await tap('Hide the words'); await there('ready');
    // The page stays where the learner has moved it when the microphone opens.
    const body = page.locator('.session-body'), last = page.locator('.figure').last(); await last.scrollIntoViewIfNeeded(); const place = await body.evaluate(e => e.scrollTop); await me.speak(5600); assert.ok(Math.abs(await body.evaluate(e => e.scrollTop) - place) < 60, 'the page has not jumped'); assert.match(await timer(), /^1:5\d left to talk$/); await there('speaking'); assert.equal(await notes.inputValue(), SECRET);
    if (phone) for (const [name, width, height, large] of [['side', 812, 375, 'normal'], ['side-larger', 667, 375, 'larger'], ['small', 320, 568, 'larger'], ['375', 375, 667, 'larger']]) { await page.setViewportSize({ width, height }); await page.evaluate(t => { document.documentElement.dataset.text = t; }, large); await there(`speaking-${name}`); } await page.setViewportSize(viewport); await page.evaluate(() => { document.documentElement.dataset.text = 'normal'; });
    await me.stop(); for (const i of [0, 1, 2]) { await me.turn(); await says('Your turn: answer'); await there(`question-${i + 1}`); await me.speak(500); assert.equal(await figures(page).count(), 1); await me.stop(); }
    await says('How did it go?'); await p.micOff(); await tap('Save and see a model answer'); await page.getByText('A talk from these notes').waitFor(); assert.equal(await figures(page).count(), 1); await fits(page, 'fg-talk-model', true); await clean(page); assert.deepEqual(mine(await p.state())[0].about, [exam.talk.topics[0].id]); await p.context.close();
  });

  if (whole) await step(`${size}: a figure in the spoken mock exam${phone ? ', and in the whole exam' : ''}`, async () => {
    for (const whole of phone ? [false, true] : [false]) {
      const p = await start(), { page, tap, says } = p, me = person(p, 4), name = whole ? 'whole' : 'mock', next = to => page.locator('.session-actions').getByRole('button', { name: `Go on: ${to}`, exact: true }).click(), turns = async n => { for (let i = 0; i < n; i++) { assert.equal(await figures(page).count(), 0); await me.turn(); await me.speak(i ? 300 : 5500); await me.stop(); } }; await page.clock.install();
      if (whole) { // the three skills before it are ended at once
        await p.at('practise/whole'); await tap('Start with the listening'); await page.getByText('All recordings are ready.').waitFor(); await tap('Start the exam'); await page.locator('.soundbar').waitFor(); await tap('End the exam'); await page.getByRole('dialog', { name: 'End the exam?' }).getByRole('button', { name: 'End the exam' }).click(); await says('Next: Reading');
        for (const [skill, then] of [['Reading', 'Writing'], ['Writing', 'Speaking']]) { await next(skill); await page.locator('.desk').waitFor(); if (skill === 'Writing') { assert.equal(await figures(page).count(), 1); await fits(page, 'fg-whole-writing', true); } await page.locator('.parts-nav button').last().click(); await tap('Hand in'); await page.locator('dialog').getByRole('button', { name: 'Hand in' }).click(); await says(`Next: ${then}`); }
        await next('Speaking');
      } else { await p.at('practise/mock'); await tap('Check sound and microphone'); }
      await page.waitForFunction(() => document.querySelector('h1')?.textContent === 'Sound and microphone' && [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)); await tap('Start and record');
      await me.part(1); await turns(7); await me.part(2); await turns(4); await me.part(3); await says('Look at the text'); await me.forward(21_000); await turns(5); await me.part(4); await says('Make your notes'); assert.match(await page.locator('.timer').textContent(), /^(1:00|0:5\d) left for notes$/); await inReach(page, `${name} notes`); await fits(page, `fg-${name}-notes`); const title = await page.locator('.figure figcaption b').first().textContent();
      await me.forward(61_000); await me.turn(); await me.speak(5500); await inReach(page, `${name} talk`); await fits(page, `fg-${name}-talk`); await me.stop(); for (let i = 0; i < 3; i++) { await me.turn(); assert.equal(await page.locator('.figure figcaption b').first().textContent(), title); await inReach(page, `${name} question ${i + 1}`); await me.speak(300); await me.stop(); }
      await says('That was all of the speaking'); assert.equal(await figures(page).count(), 0); await tap('Look back at it'); await says(whole ? 'That was the last skill' : 'Your exam'); if (!whole) { await page.getByRole('button', { name: /^4\. / }).click(); await tap('Save and see a model answer'); await page.getByText('A talk from these notes').waitFor(); assert.equal(await page.locator('.figure figcaption b').first().textContent(), title); await fits(page, 'fg-mock-review', true); } await clean(page); await p.context.close();
    }
  });
}
