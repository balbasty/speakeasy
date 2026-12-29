// Choosing an exam, and the one where the examiner leads the topic: called by e2e/run.mjs.
import assert from 'node:assert/strict';
import { person } from './mock.mjs';

const KEY = 'speakeasy:state', WHICH = 'Which exam are you preparing for?', MIN = 60_000;
const NO_SOUND = /404.*audio\/gese-[57]\/(stop-2|task-2-prompt|\w+-1-back)\.mp3/;
const prep = (s, exam) => s?.exams[exam] ?? { practices: [], topic: { title: '', points: [], at: 0 }, examDate: null };
const POINTS = ['why I started', 'my first <b>hive</b>', 'last summer', 'how long it takes', 'my plans'];

export async function examsAt({ step, open, fits, size, viewport, phone, heard, reads, writes, ukvi }) {
  const device = { viewport, hasTouch: phone, isMobile: phone };
  const row = (page, name) => page.getByRole('button', { name: new RegExp(name) }), chosen = (page, name) => page.getByText(`Practise for ${name}`).waitFor(), left = page => page.waitForFunction(() => location.hash !== '#/choose');
  await step(`${size}: the first visit asks which exam`, async () => {
    const p = await open({ ...device, exam: null }, NO_SOUND), { page } = p; await p.at('home'); await page.getByRole('heading', { name: WHICH }).waitFor(); await fits(page, 'first-visit', true);
    // Each row is a name and tags. Only the unusual has a tag of its own: a skill that is missing, or an exam that is not on the list of GOV.UK.
    const skills = (...have) => { const all = ['speaking', 'listening', 'reading', 'writing'], tags = all.map(x => `${x[0].toUpperCase()}${x.slice(1)}${have.includes(x) ? '' : ' (not here yet)'}`).join(' '); return `${have.length < 4 ? 'Incomplete ' : ''}${tags}`; }, text = await page.locator('main').innerText();
    assert.deepEqual(await page.locator('.choose .topics button').evaluateAll(all => all.map(b => b.textContent.replace(/\s+/g, ' ').trim())), ['Life Skills B1 B1 22 min Speaking Listening', ...(ukvi ? [`General Training (for UKVI) B1 to C2 165 min ${skills(...ukvi)}`] : []), 'International ESOL SELT B1 B1 13 min Speaking Listening', `General SELT A2 to C1 142 min ${skills('speaking', heard && 'listening', reads && 'reading', writes && 'writing')}`,
      'GESE Grade 5 B1 10 min Speaking Listening', 'ISE II B2 140 min Speaking Listening Reading Writing', 'GESE Grade 7 B2 15 min Not yet on the GOV.UK list Speaking Listening']); assert.deepEqual(await page.locator('.choose h3').allInnerTexts(), ['IELTS', 'LanguageCert', 'Trinity']);
    assert.match(text, /If no tag says otherwise, the exam was on the GOV\.UK list of approved tests on 28 December 2026\. This app cannot say which exam or level you need, so check on GOV\.UK before you book\./); assert.doesNotMatch(text, /for now|One test for|you need \d/); assert.equal(/UKVI/.test(text), !!ukvi);
    assert.equal(await page.locator('.choose [aria-pressed=true], .choose input, .mine').count(), 0, 'nothing is preselected'); assert.equal(await page.getByRole('link', { name: /list of approved tests on GOV.UK/ }).getAttribute('href'), 'https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt');
    // The general practice needs no exam, and doing some of it answers nothing. Every page of an exam leads to the question.
    await page.getByRole('link', { name: 'Sounds and words' }).click(); await page.getByRole('heading', { name: 'Sounds and words' }).first().waitFor();
    for (const r of ['practise', 'my-topic', 'progress', 'exam', 'settings', 'practise/topic', 'practise/interactive', 'practise/mock']) { await p.at(r); await fits(page, `no-exam-${r.replace('/', '-')}`, true); assert.ok(await page.locator('a[href="#/choose"], a[href="#/practise"]').count() > 0, r); }
    await p.at('practise/quiet'); await page.locator('.topics a, .topics button').first().waitFor(); assert.equal((await p.state())?.exam ?? null, null);
    await p.at('home'); await row(page, 'GESE Grade 5').click(); await chosen(page, 'GESE Grade 5'); assert.equal(await page.getByRole('heading', { name: WHICH }).count(), 0); assert.equal((await p.state()).exam, 'gese-5'); await page.getByRole('heading', { name: 'Choose your topic' }).waitFor(); await page.reload(); await chosen(page, 'GESE Grade 5'); await fits(page, 'home-5', true);
    await p.context.close();
  });
  await step(`${size}: whether an exam is on the approved list, on its page, and in the settings only if it is not`, async () => {
    // The page has the name from the content, in full, because people book by it. The settings have the short one.
    for (const [exam, name, is] of [['gese-5', 'GESE Grade 5', true], ['languagecert-b1', 'International ESOL SELT B1', true], ['ielts-life-b1', 'Life Skills B1', true], ['languagecert-general', 'General SELT', true], ['ise-2', 'ISE II', true], ...(ukvi ? [['ielts-ukvi', 'General Training (for UKVI)', true]] : []), ['gese-7', 'GESE Grade 7', false]]) {
      const p = await open({ ...device, exam }, NO_SOUND), { page } = p, label = page.locator('main .listed'), says = async r => { assert.equal(await page.getByText('Trinity offers it for settlement applications').count(), is ? 0 : 1); await fits(page, `listed-${r}-${exam}`, true); };
      await p.at('settings'); await page.locator('main').getByText(name).first().waitFor(); assert.equal(await page.locator('main').getByText('Not yet on the GOV.UK list', { exact: true }).count(), is ? 0 : 1); assert.equal(await label.count(), 0); await says('settings');
      await p.at('exam'); await page.locator('.title').getByText(/^Fake exam .*, levels? /).waitFor(); assert.match(await label.innerText(), is ? /^\s*On the GOV\.UK list\s+Checked on 28 December 2026$/ : /^\s*Not yet on the GOV\.UK list\s+Checked on 28 December 2026$/); assert.equal(await label.locator('.icon').count(), 1); assert.equal(await label.locator('.tag').evaluate(e => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)', 'dark words on no colour of their own'); await says('exam');
      const { bottom } = await label.evaluate(e => e.getBoundingClientRect().toJSON()); assert.ok(bottom < viewport.height * 1.2, `${exam}: ${bottom}`); // near the top, not in the small print
      if (phone) { await p.at('settings'); await p.tap('Larger'); await page.setViewportSize({ width: 320, height: 568 }); for (const r of ['settings', 'exam', 'choose']) { await p.at(r); await fits(page, `listed-larger-${r}-${exam}`); } }
      await p.context.close();
    }
  });
  await step(`${size}: another exam and back, with nothing lost`, async () => {
    const p = await open(device, NO_SOUND), { page } = p, practice = { id: 'a', at: Date.now(), phase: 'interactive', about: [], secs: 90, turns: 2, ticked: [], missed: [], markedAt: 0 };
    await p.at('my-topic'); await page.getByLabel('Topic', { exact: true }).fill('Bees'); await page.evaluate(([k, x]) => { const s = JSON.parse(localStorage.getItem(k)); s.exams['gese-7'].practices = [x]; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, practice]); await p.at('settings'); await page.reload(); await page.getByLabel(/Exam date/).fill('2031-02-03'); const was = prep(await p.state(), 'gese-7'); assert.equal(was.examDate, '2031-02-03');
    await page.getByRole('link', { name: /Change/ }).first().click(); await page.getByRole('heading', { name: WHICH }).waitFor(); await page.getByText('Your exam now').waitFor(); await fits(page, 'choose', true); await row(page, 'GESE Grade 5').click(); await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor(); await page.getByText('GESE Grade 5').first().waitFor(); await p.at('home'); await chosen(page, 'GESE Grade 5');
    await page.getByText('Your practice will show here.').waitFor(); for (const r of ['settings', 'exam', 'practise', 'my-topic', 'progress']) { await p.at(r); await fits(page, `${r}-5`, true); assert.equal(await page.getByText('Interactive').count(), 0, r); }
    await p.at('my-topic'); assert.equal(await page.getByLabel('Topic', { exact: true }).inputValue(), ''); await page.getByLabel('Topic', { exact: true }).fill('Boats'); await p.at('settings'); assert.equal(await page.getByLabel(/Exam date/).inputValue(), '');
    await p.at('choose'); await row(page, 'GESE Grade 7').click(); await left(page); await p.at('home'); await chosen(page, 'GESE Grade 7'); await page.getByText('1 practice.').waitFor(); await p.at('my-topic'); assert.equal(await page.getByLabel('Topic', { exact: true }).inputValue(), 'Bees'); const s = await p.state(); assert.deepEqual(prep(s, 'gese-7'), was); assert.equal(prep(s, 'gese-5').topic.title, 'Boats');
    await p.at('practise'); await page.getByRole('link', { name: /Interactive/ }).first().waitFor(); await p.context.close();
  });
  await step(`${size}: another exam from Practise, Home and other pages, and back to where it was`, async () => {
    const p = await open(device, NO_SOUND), { page } = p, change = page.getByRole('link', { name: 'Change the exam', exact: true }), at = to => page.waitForFunction(t => location.hash === `#/${t}`, to), back = name => page.getByRole('link', { name: `Back to ${name}`, exact: true }), marked = name => page.locator('.nav a[aria-current]').filter({ hasText: name }).waitFor(), asks = () => page.getByRole('heading', { name: WHICH }).waitFor();
    const way = { home: 'Home', practise: 'Practise' }, long = () => page.evaluate(() => history.length);
    for (const [r, name] of Object.entries(way)) {
      const other = r === 'home' ? 'practise' : 'home'; await p.at(other); await p.at(r); await chosen(page, 'GESE Grade 7'); assert.equal(await change.count(), 1); const line = await page.locator('main p', { has: change }).innerText(); assert.match(line.replace(/\s+/g, ' '), /^Practise for GESE Grade 7 by Trinity\. Change the exam B2 15 min Not yet on the GOV\.UK list Speaking Listening ?$/);
      // To the other exam, and back to the first. The browser's Back then never leads into the choice again.
      for (const to of ['GESE Grade 5', 'GESE Grade 7']) { await change.click(); await asks(); await back(name).waitFor(); await marked(name); if (to.endsWith('5')) await fits(page, `choose-from-${r}`, true); await row(page, to).click(); await at(r); await chosen(page, to); await marked(name); }
      await page.goBack(); await at(other); await page.goForward(); await at(r);
      // Out again without a choice: by the link at the top, and by the browser.
      await change.click(); await asks(); await back(name).click(); await at(r); await change.click(); await asks(); await page.goBack(); await at(r); await chosen(page, 'GESE Grade 7'); await page.goForward(); await asks(); await back(name).waitFor(); await page.goBack(); await at(r);
      // After a reload it goes to Home, like an address that was opened directly.
      await change.click(); await asks(); await page.reload(); await asks(); await back('Home').waitFor(); await marked('Home'); const n = await long(); await row(page, 'GESE Grade 7').click(); await at('home'); assert.ok(await long() <= n);
    }
    { const q = await p.context.newPage(); await q.goto(`${new URL(page.url()).origin}/#/choose`); await q.getByRole('link', { name: 'Back to Home', exact: true }).waitFor(); await row(q, 'GESE Grade 5').click(); await chosen(q, 'GESE Grade 5'); assert.equal(new URL(q.url()).hash, '#/home'); await q.close(); }
    // The same from Settings and from the page about the exam, which is under Home.
    for (const [r, name, tab] of [['settings', 'Settings', 'Settings'], ['exam', 'About the exam', 'Home']]) {
      await p.at(r); const link = page.locator('main a[href="#/choose"]');
      for (const to of ['GESE Grade 7', 'GESE Grade 5']) { await link.click(); await asks(); await back(name).waitFor(); await marked(tab); if (to.endsWith('7')) await fits(page, `choose-from-${r}`, true); await row(page, to).click(); await at(r); await page.locator('main').getByText(to).first().waitFor(); await marked(tab); }
      await link.click(); await asks(); await back(name).click(); await at(r); await link.click(); await asks(); await page.goBack(); await at(r);
    }
    await back('Home').click(); await at('home');
    // Never on the page of an exercise, or in one.
    for (const r of ['topic', 'mock', 'quiet', 'mix', 'sounds', 'sounds/i-ee', 'review']) { await p.at(`practise/${r}`); assert.equal(await page.locator('main a[href="#/choose"]').count(), 0, r); }
    await p.at('practise/quiet'); await p.tap('Start'); await page.getByText(/^1 of \d+/).waitFor(); assert.equal(await page.locator('a[href="#/choose"]').count(), 0);
    await p.at('practise'); if (await page.getByRole('button', { name: 'Leave the page' }).count()) await p.tap('Leave the page');
    // Easy to hit, also on the smallest phone with the largest text.
    await p.at('settings'); await p.tap('Larger'); if (phone) await page.setViewportSize({ width: 320, height: 568 });
    for (const r of Object.keys(way)) { await p.at(r); await chosen(page, 'GESE Grade 5'); await fits(page, `${r}-change-larger`); const [w, h, clear] = await change.evaluate(e => { e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(), hit = (x, y) => e.contains(document.elementFromPoint(x, y)); return [b.width, b.height, [.1, .5, .9].every(k => hit(b.x + b.width * k, b.y + 2) && hit(b.x + b.width * k, b.bottom - 2))]; }); assert.ok(w >= 44 && h >= 44 && clear, `${r}: ${w} x ${h}, ${clear}`); }
    await p.context.close();
    // Without an exam there is no name, and the question leads back too.
    for (const [r, name] of [['my-topic', 'My topic'], ['progress', 'Progress']]) { const q = await open({ ...device, exam: null }, NO_SOUND); await q.at(r); await q.page.getByRole('link', { name: 'Choose your exam' }).click(); await q.page.getByRole('link', { name: `Back to ${name}`, exact: true }).waitFor(); await q.page.locator('.nav a[aria-current]').filter({ hasText: name }).waitFor(); await row(q.page, 'GESE Grade 5').click(); await q.page.waitForFunction(t => location.hash === `#/${t}`, r); await q.page.getByRole('heading', { name: WHICH }).waitFor({ state: 'detached' }); await q.context.close(); }
    const e = await open({ ...device, exam: null }, NO_SOUND); await e.at('practise'); await e.page.getByRole('heading', { name: WHICH }).waitFor(); assert.equal(await e.page.getByText('Practise for GESE').count(), 0); await e.page.getByRole('link', { name: 'Choose your exam' }).click(); await e.page.getByRole('link', { name: 'Back to Practise', exact: true }).waitFor(); await row(e.page, 'GESE Grade 5').click(); await chosen(e.page, 'GESE Grade 5'); assert.equal(await e.page.evaluate(() => location.hash), '#/practise'); await e.context.close();
  });
  await step(`${size}: a topic with five points, led by the examiner`, async () => {
    const p = await open({ ...device, exam: 'gese-5' }, NO_SOUND), { page, tap, says } = p, me = person(p, 2); await p.at('my-topic');
    assert.equal(await page.getByLabel(/^Point \d$/).count(), 5); assert.equal(await page.getByRole('button', { name: /Add a point|Remove point/ }).count(), 0); await page.getByText('You have zero of five.').or(page.getByText(/You have .* of five/)).first().waitFor();
    await page.getByLabel('Topic', { exact: true }).fill('Keeping bees'); for (const i of [0, 1, 2]) await page.getByLabel(`Point ${i + 1}`, { exact: true }).fill(POINTS[i]); await page.getByText('You have three of five. The exam needs five, so think of two more.').waitFor(); await fits(page, 'my-topic-three', true);
    await p.at('practise/topic'); await page.getByText('Your form has three of the five points that the exam needs.').waitFor(); await page.getByText('Fake advice').waitFor(); await fits(page, 'topic-three', true); assert.ok(await page.getByRole('button', { name: 'Start and record' }).isEnabled());
    await p.at('my-topic'); for (const i of [3, 4]) await page.getByLabel(`Point ${i + 1}`, { exact: true }).fill(POINTS[i]); await page.getByText('All five points are here.').waitFor(); await fits(page, 'my-topic-five', true);
    await p.at('practise/topic'); await fits(page, 'topic-5', true); await tap('Start and record'); await says('Your turn: say what your topic is'); assert.equal(await page.locator('.point').count(), 0); await me.speak(); await tap('I have finished speaking'); await says('Your turn: answer'); await p.micOff();
    const point = async () => { const text = await page.locator('.point').innerText(), n = Number(/number (\d)/.exec(text)[1]); assert.equal(text, `The examiner points to number ${n}: ${POINTS[n - 1]}`); assert.match(await page.locator('.form [aria-current=true]').innerText(), new RegExp(`^${n}\\s`)); assert.equal(await page.locator('.form [aria-current]').count(), 1); return n; };
    const seen = new Set([await point()]); await tap('Show the words'); await page.getByText('Fake examiner line point-1.').waitFor(); await fits(page, 'topic-5-point', true); 
    if (phone) { await page.setViewportSize({ width: 375, height: 500 }); await page.waitForTimeout(300); const low = await page.evaluate(() => { document.querySelector('.session-body').scrollTo(0, 0); return document.querySelector('.point').getBoundingClientRect().bottom - document.querySelector('.session-actions').getBoundingClientRect().top; }); await fits(page, 'topic-5-short'); assert.ok(low <= 0, `the point is ${low} px too low`); await page.setViewportSize(viewport); }
    await me.speak(); await point(); await fits(page, 'topic-5-speaking', true);
    // A question from the learner: the answer and what comes next are said in one go.
    await tap('I asked a question'); await says('What did you ask?'); await fits(page, 'topic-5-asked', true); await tap('fake subject 2'); await says('Your turn: answer'); await tap('Show the words'); await page.getByText('Fake examiner line answer-2.').waitFor(); assert.equal(await page.locator('.examiner .says').count(), 2);
    for (let i = 0; i < 12 && seen.size < 5; i++) { await me.speak(500); await tap('I have finished speaking'); await says('Your turn: answer'); seen.add(await point()); } assert.equal(seen.size, 5, 'all of them, once each');
    await me.speak(500); await tap('I asked a question'); await tap('Finish'); await page.getByText('The examiner asked about 5 of your 5 points.').waitFor(); await page.getByText('You asked the examiner a question.').waitFor(); await fits(page, 'topic-5-review', true); assert.deepEqual(prep(await p.state(), 'gese-5').practices.map(x => x.phase), ['topic']);
    // Without a point there is nothing to ask about. An idea helps.
    await p.at('my-topic'); for (const i of [0, 1, 2, 3, 4]) await page.getByLabel(`Point ${i + 1}`, { exact: true }).fill(''); await p.at('home'); await p.at('practise/topic'); await page.getByRole('radio', { name: /Keeping bees/ }).check({ force: true }); await page.getByText('Your topic has no points yet').waitFor(); assert.ok(await page.getByRole('button', { name: 'Start and record' }).isDisabled()); await page.getByRole('radio', { name: /Fake form 1/ }).check({ force: true }); assert.ok(await page.getByRole('button', { name: 'Start and record' }).isEnabled());
    await p.context.close();
  });
  await step(`${size}: a conversation where the examiner names the subject`, async () => {
    const p = await open({ ...device, exam: 'gese-5' }, NO_SOUND), { page, tap, says } = p, me = person(p, 2); await p.at('practise/conversation'); await tap('Start without recording'); await says('Your turn: answer'); await tap('Show the words'); await page.getByText(/^Fake examiner line \w+-intro\.$/).waitFor(); assert.equal(await page.locator('.says').count(), 2); await me.speak(300); await tap('I have finished speaking'); await fits(page, 'conversation-5', true);
    await tap('Finish'); await page.getByText('You did not ask the examiner a question.').waitFor(); await fits(page, 'conversation-5-review', true); await p.context.close();
  });
  await step(`${size}: a mock exam where the examiner leads`, async () => {
    const p = await open({ ...device, exam: 'gese-5' }, NO_SOUND), { page, tap, says } = p, me = person(p, 2), asked = []; page.on('request', r => asked.push(r.url())); await page.clock.install();
    await p.at('my-topic'); await page.getByLabel('Topic', { exact: true }).fill('Keeping bees'); for (const [i, x] of POINTS.entries()) await page.getByLabel(`Point ${i + 1}`, { exact: true }).fill(x);
    await p.at('home'); await page.getByRole('link', { name: 'Full mock exam' }).click(); await says('Full mock exam'); await page.getByText('Keeping bees').first().waitFor(); assert.match(await page.locator('main').innerText(), /10 minutes/); await fits(page, 'mock-5-before', true);
    await tap('Check sound and microphone'); await says('Sound and microphone'); await page.waitForFunction(() => [...document.querySelectorAll('.session-actions button')].every(b => !b.disabled)); await tap('Start and record'); await me.turn(); await me.speak(); await me.stop();
    await me.part(1); await says('Your turn: say what your topic is'); assert.match(await page.locator('.timer').textContent(), /^(5:00|4:5\d) left$/); assert.equal(await page.locator('.says').count(), 0); await me.speak(); await me.stop(); await me.turn();
    const points = new Set(), note = async () => points.add(await page.locator('.point b').innerText()); await note(); await fits(page, 'mock-5-point', true); await me.speak(); await tap('I asked a question'); await says('What did you ask?'); await fits(page, 'mock-5-asked', true); await tap('fake subject 1'); await me.turn(); await note();
    for (let i = 0; i < 12 && points.size < 4; i++) { await me.speak(300); await me.stop(); await me.turn(); await note(); } assert.ok(points.size >= 4); for (const x of points) assert.ok(POINTS.includes(x));
    await me.out(1); await says('Your turn: answer'); assert.equal(await page.locator('.point, .form').count(), 0); await me.speak(6000); await me.stop(); await says('What next?'); await fits(page, 'mock-5-conversation', true); await tap('Next question'); await me.turn(); await me.forward(2.6 * MIN); await me.speak(); await me.stop(); await tap('Next question'); await me.out(2);
    await says('That was the whole exam'); await tap('Look back at it'); await says('Your exam'); await fits(page, 'mock-5-review', true); await page.getByRole('button', { name: /^1\. Topic/ }).click(); await page.getByText(/The examiner asked about [45] of your 5 points\./).waitFor(); await page.getByText('You asked the examiner a question.').waitFor(); await fits(page, 'mock-5-topic', true); await tap('Back to Your exam');
    await page.getByRole('button', { name: /^2\. Conversation/ }).click(); await page.getByText('You did not ask the examiner a question.').waitFor(); assert.deepEqual(prep(await p.state(), 'gese-5').practices.map(x => x.phase), ['topic', 'conversation']);
    assert.equal(await page.getByText(/Check my sounds|Worth another go/).count(), 0); assert.ok(!asked.some(u => /\/(check|engine|models)\//.test(u)), 'no check of sounds'); await p.context.close();
  });
  await step(`${size}: offline, with the sounds of the chosen exam only`, async () => {
    const p = await open(device, /404|Failed to load|ERR_INTERNET_DISCONNECTED/), { page, tap } = p, stored = async exam => (await page.evaluate(async () => { const out = []; for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) out.push(new URL(r.url).pathname); return out; })).filter(x => x.includes(`/audio/${exam}/`)).length;
    const ready = () => page.getByText('Everything for the exam exercises is stored on this device').waitFor({ timeout: 30000 }); await p.at('settings'); await ready(); assert.ok(await stored('gese-7') > 20); assert.equal(await stored('gese-5'), 0);
    await p.at('choose'); await row(page, 'GESE Grade 5').click(); await left(page); await p.at('settings'); await ready(); const five = await stored('gese-5'); assert.ok(five > 20); await p.context.setOffline(true); await page.reload();
    await p.at('practise/topic'); await tap('Start without recording'); await p.says('Your turn: say what your topic is'); assert.equal(await page.getByText('The sound is not available').count(), 0);
    await tap('Leave'); await p.at('choose'); await row(page, 'GESE Grade 7').click(); await left(page); await p.at('practise/interactive'); await page.getByRole('radio', { name: /Fake situation 1/ }).check({ force: true }); await tap('Start without recording'); await p.says('Your turn: ask or comment'); assert.equal(await page.getByText('The sound is not available').count(), 0, 'the first set is still there'); await p.context.close();
  });
}
