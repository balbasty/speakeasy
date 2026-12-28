// Browser tests of the general practice, with its real content and sounds. e2e/run.mjs runs them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { args, faint, judge, last } from './quiet.mjs';
import { layoutFaults } from './serve.mjs';

const content = JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8')), KEY = 'speakeasy:state', DAY = 86400e3;
const NEW_SOUND = readFileSync(new URL('../test/fixture/tone.mp3', import.meta.url)), NEW_PRINT = createHash('sha256').update(NEW_SOUND).digest('hex').slice(0, 16);
const topics = ['sounds', 'sentences', 'phrases'].flatMap(k => content[k].map(t => `practise/${k}/${t.id}`));
/** Notes what is played, because the player's audio element is not on the page. */
const listen = () => { window.played = []; window.mine = []; window.revoked = []; const make = URL.createObjectURL; URL.createObjectURL = b => { const u = make.call(URL, b); if (b.type !== 'audio/mpeg') window.mine.push([u, b.type]); return u; }; const drop = URL.revokeObjectURL; URL.revokeObjectURL = u => { window.revoked.push(u); drop.call(URL, u); }; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.played.push(this.src); return play.call(this); }; };
const old = () => ({ v: 1, createdAt: 1, updatedAt: 1, backupAt: null, resetAt: 0, prefsAt: 0, practices: [{ id: 'a', at: 5, phase: 'topic', about: [], secs: 60, turns: 2, ticked: [], missed: [], markedAt: 0 }], topic: { title: 'Bees', points: [], at: 1 }, settings: { examDate: null, theme: 'system', text: 'normal' } });

/** The made-up exam leaves some sounds out on purpose, and the browser notes each. */
const NO_SOUND = /404.*audio\/gese-7\//;

export async function generalAt({ step, open, fits, size, viewport, phone, asked, W }) {
  const enter = async quiet => { const p = await open({ viewport, hasTouch: phone, isMobile: phone }, quiet); await p.context.addInitScript(listen); return { ...p, count: () => p.page.evaluate(() => window.played.length), one: n => p.page.getByRole('button', { name: n, exact: true }) }; };
  const known = async p => Object.fromEntries((await p.state()).general.map(m => [m.id, m]));

  await step(`${size}: general practice, pages`, async () => {
    const p = await enter(), { page } = p;
    for (const r of ['practise/sounds', 'practise/sentences', 'practise/phrases', 'practise/review', 'practise/sounds/last-sounds', 'practise/sentences/longer', 'practise/phrases/opinions']) { await p.at(r); await fits(page, r.replaceAll('/', '-'), true); }
    for (const r of topics) { await p.at(r); assert.deepEqual(await layoutFaults(page), [], r); }
    await p.at('practise/phrases/clarifying'); await page.getByText('Show the phrases').click(); assert.deepEqual(await layoutFaults(page), []);
    for (const r of ['practise/sounds/nothing', 'practise/sounds/__proto__', 'practise/phrases/i-ee', 'practise/review/x', 'practise/topic/x']) { await p.at(r); await p.says('Page not found'); }
    await p.at('settings'); await p.tap('Larger'); if (phone) await page.setViewportSize({ width: 360, height: 640 });
    for (const r of ['practise', 'practise/sounds/i-ee', 'practise/sentences/longer', 'practise/phrases/gaining-time', 'practise/review']) { await p.at(r); assert.deepEqual(await layoutFaults(page), [], `${r}, larger`); }
    await p.context.close();
  });

  await step(`${size}: the way back`, async () => {
    const p = await enter(NO_SOUND), { page } = p, way = page.locator('.up a'), hash = () => page.evaluate(() => location.hash.slice(2)), name = { sounds: 'Sounds and words', sentences: 'Short sentences', phrases: 'Useful phrases' };
    const parents = [['exam', 'home', 'Home'], ['privacy', 'settings', 'Settings'], ['credits', 'settings', 'Settings'], ['credits/e5', 'settings', 'Settings'], ...['topic', 'interactive', 'conversation', 'quiet', 'mix', 'review', ...Object.keys(name)].map(r => [`practise/${r}`, 'practise', 'Practise']), ...topics.map(r => { const kind = r.split('/')[1]; return [r, `practise/${kind}`, name[kind]]; })];
    for (const r of ['home', 'practise', 'my-topic', 'progress', 'settings', 'nothing', 'practise/nothing']) { await p.at(r); assert.equal(await page.locator('.up').count(), 0, `${r} has no way back`); }
    // In sight also at the end of the page, tall enough, and leading to the right place for somebody who opened the page directly.
    for (const [r, to, called] of parents) {
      await p.at(r); await way.waitFor(); if (to === 'settings' && r !== 'privacy') await page.getByRole('tablist').waitFor(); await page.evaluate(() => scrollTo(0, 1e6)); assert.equal(await way.textContent(), called, r); assert.equal(await page.getByRole('link', { name: `Back to ${called}`, exact: true }).count(), 1); assert.equal(await way.getAttribute('href'), `#/${to}`);
      assert.deepEqual(await way.evaluate(e => { const b = e.getBoundingClientRect(), top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return [e.contains(top), b.height >= 44, b.top < 2 || scrollY < document.querySelector('.nav').offsetHeight]; }), [true, true, true], `${r} at the end of the page`);
    }
    for (const [r, to] of parents.slice(0, 14)) { const q = await p.context.newPage(); await q.goto(`${new URL(page.url()).origin}/#/${r}`); await q.locator('.up a').click(); await q.waitForFunction(t => location.hash === `#/${t}`, to); await q.waitForFunction(() => document.activeElement?.tagName === 'H1'); assert.equal(await q.evaluate(() => scrollY), 0); await q.close(); }
    // Back in the browser never leads down again, wherever the learner came from.
    const goes = async to => { await page.waitForFunction(t => location.hash === `#/${t}`, to); await page.locator('h1').waitFor(); };
    await p.at('home'); await page.getByRole('link', { name: 'Practise', exact: true }).click(); await goes('practise'); await page.getByRole('link', { name: /Sounds and words/ }).click(); await goes('practise/sounds'); await page.getByRole('link', { name: /Short i and long ee/ }).click(); await goes('practise/sounds/i-ee');
    await way.click(); await goes('practise/sounds'); await way.click(); await goes('practise'); await page.goBack(); await goes('home');
    await page.locator('main').getByRole('link', { name: 'Without speaking' }).click(); await goes('practise/quiet'); await page.reload(); await way.click(); await goes('practise'); await page.goBack(); await goes('home');
    await p.at('settings'); await page.getByRole('link', { name: 'Software, font and voice credits' }).click(); await page.getByRole('tab', { name: 'Kokoro' }).click(); await goes('credits/kokoro'); await way.click(); await goes('settings'); await page.goBack(); await goes('home');
    // By keyboard: one step before the heading, with a ring that can be seen. What gets the focus is not under the bar.
    await p.at('practise/sounds/i-ee'); await page.waitForFunction(() => document.activeElement?.tagName === 'H1'); await page.keyboard.press('Shift+Tab'); assert.equal(await way.evaluate(e => e === document.activeElement && getComputedStyle(e).outlineStyle), 'solid');
    await page.evaluate(() => scrollTo(0, 1e6)); const buttons = page.locator('main button'); await buttons.last().focus(); for (let i = await buttons.count(); i > 1; i--) { await page.keyboard.press('Shift+Tab'); assert.ok(await page.evaluate(() => document.activeElement.getBoundingClientRect().top >= document.querySelector('.up').getBoundingClientRect().bottom), 'the focus is hidden'); }
    await way.focus(); await page.keyboard.press('Enter'); await goes('practise/sounds');
    // The safe area of a phone with a notch, the smallest phones, and the largest text.
    await p.at('privacy'); await page.evaluate(() => { document.documentElement.style.setProperty('--t', '47px'); scrollTo(0, 500); }); await page.waitForFunction(() => scrollY > 100); assert.deepEqual(await page.evaluate(() => [Math.round(document.querySelector('.up').getBoundingClientRect().top), document.elementFromPoint(100, 20).className]), [47, 'up']);
    await p.at('settings'); await p.tap('Larger'); if (phone) await page.setViewportSize({ width: 320, height: 568 }); for (const [r] of parents) { await p.at(r); assert.deepEqual(await layoutFaults(page), [], `${r}, larger`); assert.ok(await way.evaluate(e => e.getBoundingClientRect().height < 70), `${r} on one line`); }
    await p.context.close();
  });

  await step(`${size}: the way out at every end`, async () => {
    const p = await enter(NO_SOUND), { page, tap, one } = p, sizes = phone ? [[375, 629], [320, 568]] : [[viewport.width, viewport.height]];
    /** Both ways out, and all the main choices, are in sight without scrolling. */
    const ends = async (to, buttons, look) => {
      for (const [width, height] of sizes) for (const text of ['normal', 'larger']) {
        await page.setViewportSize({ width, height }); await page.evaluate(t => { document.documentElement.dataset.text = t; }, text); assert.deepEqual(await layoutFaults(page), [], `${look} ${width} ${text}`);
        assert.equal(await page.locator('.session-top .back').textContent(), to); assert.deepEqual(await page.locator('.session-actions button').allTextContents(), buttons);
        for (const b of await page.locator('.session-top .back, .session-actions button').all()) assert.ok(await b.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height >= 44 && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), `${look} ${width} ${text}: ${await b.textContent()}`);
      }
      await page.evaluate(() => { document.documentElement.dataset.text = 'normal'; }); await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] }); await fits(page, `end-${look}`); await page.setViewportSize(viewport);
    };
    const during = async () => assert.ok(await one('Leave').evaluate(e => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.top >= 0; }));
    const top = () => page.locator('.session-top .back').click();
    const round = async (route, start, name, answer, look) => {
      await p.at(route); await start(); const n = Number((await page.locator('.timer').textContent()).split(' of ')[1]); await during(); for (let i = 1; i <= n; i++) { await page.getByText(`${i} of ${n}`).waitFor(); await answer(); }
      await p.says('End of the round'); await ends(name, ['Another round', `Back to ${name}`], look); await top(); await p.says(name);
    };
    const say = async () => { await tap('Without recording'); await tap('I have said it'); await tap(W.hard); };
    const topic = kind => content[kind].reduce((x, t) => (t.name.length > x.name.length ? t : x)), sounds = topic('sounds'), sentences = topic('sentences'), phrases = topic('phrases');
    await round(`practise/sounds/${sounds.id}`, () => tap('Listen and choose'), sounds.name, async () => { await page.locator('.pair button').first().click(); await tap('Next'); }, 'hear');
    await round(`practise/sounds/${sounds.id}`, () => tap('Say the words'), sounds.name, say, 'say');
    await round(`practise/sentences/${sentences.id}`, () => tap('Start'), sentences.name, say, 'sentences'); await round('practise/sentences', () => tap('Start'), 'Short sentences', say, 'sentences-mix');
    await round(`practise/phrases/${phrases.id}`, () => tap('Start'), phrases.name, say, 'phrases'); await round('practise/phrases', () => tap('Start'), 'Useful phrases', say, 'phrases-mix');
    // Everything without speaking, answered by whatever comes first.
    const quiet = async () => {
      const count = await page.locator('.timer').textContent();
      for (let i = 0; i < 4 && await page.locator('.timer').count() && await page.locator('.timer').textContent() === count; i++) {
        if (await one('Show choices').count()) await tap('Show choices');
        if (await page.locator('.tray').count()) { for (const b of await page.locator('.tray button').all()) await b.click(); await tap('Check'); } else await page.locator('.options button, .pair button').first().click();
        await tap('Next');
      }
    };
    await round('practise/quiet', () => tap('Start'), 'Without speaking', quiet, 'mix'); for (const [name, look] of [[/^Understand the examiner/, 'points'], [/^Missing words/, 'gaps'], [/^Close words/, 'pairs'], [/^Because of/, 'text']]) await round('practise/quiet', () => page.getByRole('button', { name }).click(), 'Without speaking', quiet, look);
    await round('practise/mix', () => tap('Start'), 'Mix of everything', async () => (await one('Without recording').count() ? say() : quiet()), 'everything');
    // Review, with nothing left for another round.
    await page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.general = [{ id: 'say/think', at: 1, times: 1, missed: 1, step: 1, due: 1 }]; localStorage.setItem(k, JSON.stringify(s)); }, KEY); await page.reload();
    await p.at('practise/review'); await tap('Start'); await say(); await p.says('End of the round'); await ends('Review', ['Back to Review'], 'review'); await top(); await p.says('Nothing to review now');
    // The parts of the exam: stopped at once, and after speaking, before and after the model answer. Leaving midway leads to the same page.
    for (const part of ['topic', 'interactive', 'conversation']) {
      await p.at(`practise/${part}`); await tap('Start without recording'); await during(); await tap('Start speaking'); await p.says('Speak aloud now'); await page.waitForTimeout(300); if (part !== 'topic') await tap('I have finished speaking'); await tap('Finish');
      await p.says('How did it go?'); await ends('Practise', ['Save and see a model answer', 'Skip the checklist'], `${part}-checklist`); await tap('Skip the checklist'); await ends('Practise', ['Practise again', 'Back to Practise'], part); await top(); await p.says('Practise');
      await p.at(`practise/${part}`); await tap('Start without recording'); await tap('Start speaking'); await p.says('Speak aloud now'); await tap('Leave'); await page.locator('dialog').getByRole('button', { name: 'Leave' }).click(); await p.says('Practise');
    }
    await p.context.close();
  });

  await step(`${size}: listen and choose`, async () => {
    const p = await enter(), { page, tap } = p; await p.at('practise'); await page.getByRole('link', { name: /Sounds and words/ }).click(); await page.getByRole('link', { name: /Short i and long ee/ }).click(); await p.says('Short i and long ee');
    await page.getByRole('button', { name: 'Listen to ship' }).click(); await page.waitForFunction(() => window.played.length === 1); await tap('Listen and choose');
    let right = 0;
    for (let n = 1; n <= 10; n++) {
      await p.says('Which word do you hear?'); await page.getByText(`${n} of 10`).waitFor(); if (n === 1) { await fits(page, 'hear'); await page.waitForFunction(() => window.played.length === 2, null, { timeout: 5000 }); }
      const first = page.locator('.pair button').first(); if (n === 2) { await first.focus(); await page.keyboard.press('Enter'); } else await first.click();
      const says = page.getByRole('heading', { name: /^(Yes|No), / }); await says.waitFor(); assert.ok(await says.evaluate(h => h === document.activeElement), 'the answer has the focus'); const good = (await says.textContent()).includes('Yes'); right += good;
      if (n === 1 || (!good && right === n - 1)) await fits(page, 'hear-answer');
      if (n === 1) { const before = await p.count(); for (const i of [0, 1]) { await page.locator('.pair button').nth(i).click(); await page.waitForFunction(b => window.played.length > b, before + i); } }
      await tap('Next');
    }
    await p.says('End of the round'); await page.getByText('You did 10 exercises.').waitFor(); await fits(page, 'round-end'); const all = Object.values(await known(p));
    assert.equal(all.length, 10); assert.ok(all.every(m => m.id.startsWith('hear/') && m.times === 1 && (m.missed ? m.step === 1 && m.due > Date.now() && m.due <= Date.now() + 1.1 * DAY : m.step === 0))); assert.equal(all.filter(m => !m.missed).length, right);
    assert.equal(await page.evaluate(() => window.mics.length + window.contexts.length), 0, 'the microphone was never asked for');
    // Leaving in the middle loses nothing.
    await tap('Another round'); await page.locator('.pair button').first().click(); await tap('Next'); await p.says('Which word do you hear?'); await tap('Leave'); await p.says('Short i and long ee'); assert.equal(Object.values(await known(p)).reduce((n, m) => n + m.times, 0), 11); await p.context.close();
  });

  await step(`${size}: a faint microphone`, async () => {
    const p = await enter(), { page, tap, one } = p; await p.context.addInitScript(faint, args); await p.at('practise/sounds/th-s'); await tap('Say the words'); await one('Record').waitFor(); await page.waitForFunction(() => window.quiet.played === 1);
    await tap('Record'); await page.getByText('Speak now. We are recording.').waitFor(); await page.waitForTimeout(3000); await tap('Stop'); await one(W.good).waitFor(); await page.waitForFunction(() => window.quiet.played >= 3, null, { timeout: 15000 });
    judge(await page.evaluate(last)); await p.context.close();
  });

  await step(`${size}: say words, with a microphone`, async () => {
    const p = await enter(), { page, tap, one } = p; await p.at('practise/sounds/th-s'); await tap('Say the words'); await one('Record').waitFor(); await fits(page, 'say'); assert.equal(await page.evaluate(() => window.mics.length), 0, 'nothing is recorded before a tap');
    const word = () => page.locator('h1.word').evaluate(h => (h.querySelector('b') ?? h.firstChild).textContent), one1 = await word();
    await page.waitForFunction(() => window.played.length === 1); await tap('Record'); await page.getByText('Speak now. We are recording.').waitFor(); await page.waitForTimeout(1500); await fits(page, 'say-recording'); await tap('Stop'); await one(W.good).waitFor(); await p.micOff();
    await page.waitForFunction(() => window.played.length === 3, null, { timeout: 8000 }); await fits(page, 'say-compare'); const mine = await page.evaluate(() => window.played[2]); assert.notEqual(mine, await page.evaluate(() => window.played[1]), 'first the example, then the learner');
    await tap('You'); await page.waitForFunction(() => window.played.length === 4); await tap('Record again'); await page.waitForTimeout(1500); await tap('Stop'); await one(W.hard).waitFor(); await p.micOff(); await tap(W.hard); await page.getByText('2 of 10').waitFor();
    const two = await word(); await tap('Without recording'); await tap('I have said it'); await tap(W.good); await page.getByText('3 of 10').waitFor(); const k = await known(p); assert.equal(k[`say/${one1}`].step, 1); assert.equal(k[`say/${two}`].step, 0);
    assert.doesNotMatch(JSON.stringify(await p.state()), /blob:|wav|audio/i); assert.deepEqual(await page.evaluate(() => window.mine.filter(([u]) => !window.revoked.includes(u))), [], 'every recording has been let go'); assert.ok(await page.evaluate(() => window.mine.length >= 2));
    // Leaving while recording switches the microphone off.
    await tap('Record'); await page.getByText('Speak now').waitFor(); await tap('Leave'); await p.says('th and s'); await p.micOff(); await p.context.close();
  });

  await step(`${size}: say words in “Say … again.”`, async () => {
    const p = await enter(), { page, tap, one } = p, words = content.sounds.find(t => t.id === 'i-ee').again, h1 = page.locator('h1.word'), recordings = () => page.evaluate(() => window.mine.filter(([u]) => !window.revoked.includes(u)).length);
    await p.at('practise/sounds/i-ee'); await page.getByText('Then you say others in a short phrase').waitFor(); await fits(page, 'again-topic', true); await tap('Say the words');
    for (let n = 1; n <= 3; n++) { await page.getByText(`${n} of 10`).waitFor(); assert.equal(await h1.locator('b').count(), 0, 'first alone'); await tap('Without recording'); await tap('I have said it'); await tap(W.good); }
    // Heard, said, then both, one after the other.
    await page.getByText('4 of 10').waitFor(); const first = await h1.locator('b').textContent(); assert.ok(words.includes(first)); assert.match(await h1.textContent(), new RegExp(`^“Say ${first} again\\.”`)); const before = await p.count(); await fits(page, 'again');
    await tap('Record'); await page.getByText('Speak now. We are recording.').waitFor(); await page.waitForTimeout(1500); await fits(page, 'again-recording'); await tap('Stop'); await page.getByText(W.ask).or(page.getByText('See which word the app understands.')).waitFor(); await p.micOff();
    await page.waitForFunction(b => window.played.length >= b + 2, before, { timeout: 9000 }); await fits(page, 'again-compare'); const [example, mine] = await page.evaluate(() => window.played.slice(-2)); assert.notEqual(example, mine); await tap('Both'); await page.waitForFunction(b => window.played.length >= b + 4, before, { timeout: 9000 });
    // Whoever leaves the page for a moment finds the recording gone, and can go on.
    await p.hide(true); await p.hide(false); await page.getByText('your recording was deleted').waitFor(); assert.equal(await one('You').count(), 0); assert.equal(await one('Both').count(), 0); assert.equal(await recordings(), 0, 'let go'); await fits(page, 'again-gone');
    await tap('Say it again'); await page.getByText('Speak now. We are recording.').waitFor(); await page.waitForTimeout(1200); await tap('Stop'); await one('You').waitFor(); assert.equal(await page.getByText('your recording was deleted').count(), 0); await tap(W.hard); await page.getByText('5 of 10').waitFor(); await page.waitForTimeout(200); assert.equal(await recordings(), 0);
    // Leaving midway loses nothing, and what was “Not yet” is there on the next day.
    await tap('Record'); await page.getByText('Speak now').waitFor(); await tap('Leave'); await p.says('Short i and long ee'); await p.micOff(); const k = await known(p); assert.equal(Object.keys(k).length, 4); assert.equal(k[`say/${first}`].step, 1); assert.equal((await p.state()).v, 5);
    await page.evaluate(([key, id]) => { const s = JSON.parse(localStorage.getItem(key)); s.general.find(m => m.id === id).due = 1; localStorage.setItem(key, JSON.stringify(s)); }, [KEY, `say/${first}`]); await page.reload(); await p.at('practise/review'); await tap('Start'); await page.getByText('1 of 1').waitFor(); assert.equal(await h1.locator('b').textContent(), first); await tap('Without recording'); await tap('I have said it'); await tap(W.good); await p.says('End of the round'); assert.equal((await known(p))[`say/${first}`].step, 2);
    assert.doesNotMatch(JSON.stringify(await p.state()), /blob:|wav|audio/i);
    // The longest phrase with the larger text on a narrow phone.
    await p.at('settings'); await tap('Larger'); if (phone) await page.setViewportSize({ width: 360, height: 640 }); await p.at('practise/sounds/th-s'); assert.deepEqual(await layoutFaults(page), []); await tap('Say the words'); for (let n = 1; n <= 10; n++) { await page.getByText(`${n} of 10`).waitFor(); assert.deepEqual(await layoutFaults(page), [], `phrase ${n}, larger`); await tap('Without recording'); await tap('I have said it'); assert.deepEqual(await layoutFaults(page), []); await tap(W.good); }
    await p.context.close();
  });

  await step(`${size}: sentences and phrases`, async () => {
    const p = await enter(), { page, tap, one } = p; await p.at('practise/sentences/longer'); await tap('Start'); await tap('Slower'); await page.waitForFunction(() => window.played.length >= 1); await fits(page, 'sentence'); assert.match(await page.getByRole('heading', { level: 1 }).textContent(), /[.?]/);
    await tap('Record'); await page.getByText('Speak now').waitFor(); await page.waitForTimeout(1500); await tap('Stop'); await one('Slower').waitFor(); await p.micOff(); await fits(page, 'sentence-compare'); await tap(W.hard); await page.getByText('2 of 6').waitFor(); await tap('Leave');
    await p.at('practise/phrases/opinions'); await tap('Start'); const task = await page.getByRole('heading', { level: 1 }).textContent(), cue = content.phrases.find(t => t.id === 'opinions').items.find(c => c.task === task); await page.getByText(cue.cue).waitFor(); await fits(page, 'phrase');
    for (const w of cue.ways) assert.equal(await page.getByText(w.text).count(), 0, 'first from memory'); await tap('Record'); await page.getByText('Speak now').waitFor(); await page.waitForTimeout(1500); await tap('Stop'); await p.says('Some good ways'); await p.micOff();
    for (const w of cue.ways) { await page.getByText(w.text).waitFor(); await page.getByRole('button', { name: `Listen to: ${w.text}` }).click(); } await tap('Your answer'); await fits(page, 'phrase-ways'); await tap(W.good); await page.getByText('2 of 6').waitFor(); assert.equal((await known(p))[`phrase/${cue.id}`].step, 0);
    await tap('Leave'); await p.at('progress'); await page.getByText('1 of 36').waitFor(); await page.getByText('Show what comes back').click(); await fits(page, 'progress-general', true); await p.context.close();
  });

  await step(`${size}: review`, async () => {
    const p = await enter(), { page, tap } = p, at = Date.now() - 3 * DAY, m = (id, step = 1) => ({ id, at, times: 1, missed: 1, step, due: at + DAY });
    // Progress from before the general practice still loads.
    await p.at('settings'); await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, old()]); await page.reload(); await p.at('progress'); await page.getByText('of speaking in 1 practice').waitFor(); await p.at('practise/review'); await p.says('Nothing to review now'); await fits(page, 'review-empty', true);
    await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, { ...old(), v: 2, general: [m('hear/ship-sheep'), m('say/think'), m('sentence/tea-not-coffee'), m('phrase/ask-why'), m('say/gone')] }]); await page.reload();
    await p.at('home'); await page.getByRole('link', { name: 'Review: 4' }).click(); await p.says('4 things to review'); await fits(page, 'review', true);
    await tap('Without speaking: 1'); await p.says('Which word do you hear?'); await page.getByText('1 of 1').waitFor(); await page.locator('.pair button').first().click(); await tap('Next'); await p.says('End of the round'); await p.leave('Review'); await p.says('3 things to review'); assert.equal(await page.evaluate(() => window.mics.length), 0);
    await tap('Start'); for (let i = 1; i <= 3; i++) { await page.getByText(`${i} of 3`).waitFor(); await tap('Without recording'); await tap('I have said it'); await tap(W.good); }
    await page.getByText(W.none).waitFor(); await p.leave('Review'); await p.says('Nothing to review now'); const k = await known(p); assert.equal(k['say/think'].step, 2); assert.ok(k['say/think'].due > Date.now() + 2 * DAY); assert.equal(k['say/gone'].step, 1); await p.context.close();
  });

  await step(`${size}: without speaking`, async () => {
    const p = await enter(), { page, tap, one } = p, options = page.locator('.options button'), option = t => options.filter({ hasText: new RegExp(`^${t.replace(/[^\w ]/g, '.')}$`) }), verdict = page.getByRole('heading', { name: /^(Yes|Not this time)/ }), answered = async () => { await verdict.waitFor(); assert.ok(await verdict.evaluate(h => h === document.activeElement), 'the answer has the focus'); };
    await p.at('practise'); await page.getByRole('link', { name: /Without speaking/ }).click(); await p.says('Without speaking'); await fits(page, 'quiet', true);
    // Somebody speaks: two questions, and every wrong choice explained.
    const from = asked.length; await page.getByRole('button', { name: /^Understand the examiner/ }).click(); await page.waitForFunction(() => window.played.length === 1, null, { timeout: 5000 }); await page.getByText('1 of 5').waitFor(); await fits(page, 'point');
    const first = await options.first().textContent(), said = content.points.find(x => [x.point.right, ...x.point.wrong.map(w => w[0])].includes(first)); assert.ok(asked.slice(from).find(a => a.includes('/points/')).includes(`/points/${said.id}.mp3`), 'the choices belong to what is heard'); assert.equal(await page.getByText(said.text).count(), 0, 'first by ear');
    await option(said.point.wrong[0][0]).click(); await answered(); for (const [, why] of said.point.wrong) await page.getByText(why, { exact: true }).waitFor(); await page.getByText('Best answer').waitFor(); await page.getByText('Show the words').click(); await page.getByText(said.text).waitFor(); await fits(page, 'point-answer', true);
    await tap('Next'); await p.says('What is best to say now?'); assert.equal(await options.count(), 3); await fits(page, 'point-next'); await option(said.next.right).click(); await page.getByText('Best answer, and yours').waitFor(); await page.getByText('comes back tomorrow').waitFor(); await tap('Next'); await page.getByText('2 of 5').waitFor(); assert.equal((await known(p))[`point/${said.id}`].step, 1, 'both questions count'); await tap('Leave');
    // Missing words, typed. What is typed is only text.
    await page.getByRole('button', { name: /^Missing words/ }).click(); const gap = async () => { await page.locator('.fill').waitFor(); const around = await page.locator('.fill').evaluate(f => [...f.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join('')); return content.gaps.find(x => x.text.split(/\[[^\]]+\]/).join('') === around); };
    let g = await gap(); await fits(page, 'gap'); assert.ok(await one('Check').isDisabled()); for (const f of await page.locator('.fill input').all()) { assert.equal(await f.getAttribute('maxlength'), '40'); await f.fill('<img src=x onerror=alert(1)>'); } await page.keyboard.press('Enter'); await answered(); await p.says('Not this time'); await page.getByText('<img src=x onerror=alert(1)>').waitFor(); assert.equal(await page.locator('.drill img').count(), 0); await page.getByText(g.about).waitFor(); await fits(page, 'gap-answer'); await tap('Next');
    g = await gap(); const right = [...g.text.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]); for (const [i, r] of right.entries()) await page.locator('.fill input').nth(i).fill(` ${r.toUpperCase()} `); await tap('Check'); await answered(); await p.says('Yes'); await tap('Next'); assert.equal((await known(p))[`gap/${g.id}`].step, 0);
    await gap(); await tap('Show choices'); await fits(page, 'gap-choices'); await options.first().click(); await answered(); await tap('Leave');
    // Text only: every kind, answered right, with the keyboard for the words in order.
    await one('No sound now').click(); assert.ok(await page.getByRole('button', { name: /^Missing words/ }).isDisabled()); await fits(page, 'quiet-silent', true); const before = await p.count(), kinds = new Set();
    for (const t of content.texts.slice(0, phone ? 10 : 2)) {
      await page.getByRole('button', { name: new RegExp(`^${t.name.replace(/[^\w ]/g, '.')}`) }).click();
      for (let n = 1; n <= t.items.length; n++) {
        await page.getByText(`${n} of 6`).waitFor(); const shown = await page.locator('.drill').textContent(), has = y => shown.includes(y), x = t.items.find(x => (!x.situation || has(x.situation)) && (x.type === 'order' ? x.parts.every(has) : x.type === 'write' ? has(`Use: ${x.hint}`) && x.text.split(/\[[^\]]+\]/).every(has) : x.text.split('___').every(has) && has(x.right) && x.wrong.every(w => has(w[0])))); assert.ok(x, shown);
        const isNew = !kinds.has(x.type), look = async name => { if (isNew) await fits(page, name); else assert.deepEqual(await layoutFaults(page), [], x.id); }; kinds.add(x.type); await look(`text-${x.type}`);
        if (x.type === 'order') { for (const w of x.parts) { await one(w).focus(); await page.keyboard.press('Enter'); } await one(x.parts[0]).click(); assert.ok(await one('Check').isDisabled()); assert.equal(await one(x.parts[0]).getAttribute('aria-pressed'), 'false'); for (const w of x.parts.slice(1)) await one(w).click(); for (const w of x.parts) await one(w).click(); await tap('Check'); }
        else if (x.type === 'write') { await page.locator('.fill input').fill(x.also?.[0]?.[0] ?? x.text.match(/\[(.*)\]/)[1]); await tap('Check'); } else await option(x.right).click();
        await answered(); await p.says('Yes'); await look(`text-${x.type}-answer`); await tap('Next');
      }
      await page.getByText(W.none).waitFor(); await p.leave('Without speaking');
    }
    assert.equal(kinds.size, 3); await tap('Start'); await page.getByText('1 of 12').waitFor(); await tap('Leave'); assert.equal(await p.count(), before, 'no sound at all');
    await one('Sound').click(); await tap('Start'); await page.getByText('1 of 11').waitFor(); await tap('Leave');
    await p.at('progress'); await page.getByText('of 26').first().waitFor(); assert.equal(await page.evaluate(() => window.mics.length + window.contexts.length), 0, 'the microphone was never asked for'); assert.doesNotMatch(JSON.stringify(await p.state()), /onerror|<img/, 'what was typed is not kept');
    await p.at('settings'); await tap('Larger'); if (phone) await page.setViewportSize({ width: 360, height: 640 }); await p.at('practise/quiet'); assert.deepEqual(await layoutFaults(page), []); for (const name of [/^Understand/, /^Missing/, /^Because of/]) { await page.getByRole('button', { name }).click(); await page.getByText(/^1 of/).waitFor(); assert.deepEqual(await layoutFaults(page), [], String(name)); await tap('Leave'); }
    await p.context.close();
  });
}

export async function generalOnce({ step, open, small, site, asked, W, checks, base }) {
  await step('general practice without a connection', async () => {
    const p = await open(small, /ERR_INTERNET_DISCONNECTED|ERR_FAILED|404/), { page, tap } = p, stored = () => page.evaluate(async () => (await (await caches.open('speakeasy:sounds')).keys()).map(r => r.url).filter(u => u.includes('/audio/general/'))), sounds = () => asked.filter(a => String(a).includes('/audio/general/')).length, missing = page.getByText('This sound is not here.');
    await p.at('settings'); await page.waitForFunction(() => navigator.serviceWorker.controller); await page.getByText('Everything for the exam exercises is stored').waitFor({ timeout: 30000 }); assert.equal((await stored()).length, 0, 'nothing of it is stored by itself');
    await p.at('practise/sounds/i-ee'); await page.getByRole('button', { name: 'Listen to big' }).click(); for (let i = 0; !(await stored()).some(u => u.includes('/big.mp3')); i++) { assert.ok(i < 40); await page.waitForTimeout(250); } await p.context.setOffline(true);
    await p.at('practise/sounds/a-u'); await tap('Listen and choose'); await missing.waitFor(); assert.deepEqual(await layoutFaults(page), []); await tap('Skip'); await page.getByText('2 of 10').waitFor(); await tap('Leave');
    await p.at('practise/quiet'); for (const name of [/^Understand/, /^Missing/]) { await page.getByRole('button', { name }).click(); await missing.waitFor(); assert.deepEqual(await layoutFaults(page), []); await tap('Skip'); await page.getByText(/^2 of/).waitFor(); await tap('Leave'); } assert.deepEqual((await p.state()).general, [], 'what was skipped is not noted');
    await page.getByRole('button', { name: /^If I had/ }).click(); await page.getByText('1 of 6').waitFor(); await tap('Leave'); await page.getByRole('button', { name: /^Download for offline/ }).click(); await page.getByText('The sounds could not be downloaded.').waitFor(); assert.deepEqual(await layoutFaults(page), []);
    // One tap gets everything, and Settings says the same.
    await p.context.setOffline(false); await page.waitForTimeout(500); const get = page.getByRole('button', { name: /^Download for offline \(\d+ MB\)$/ }); if (await get.count()) await get.click(); await page.getByText(/^Downloaded \(\d+ MB\)/).waitFor({ timeout: 90000 }); const all = await stored(); assert.ok(all.length > 1500, `${all.length} stored`); await p.at('settings'); await page.getByText(/^Downloaded \(/).waitFor(); assert.deepEqual(await layoutFaults(page), []);
    // An update of the app keeps it, and gets only the one sound that has changed.
    const had = sounds(), changed = new URL(all.find(u => u.includes('/points/'))).pathname; site.edition = 2; site.edit = (file, body) => (file === '/sw.js' ? String(body).replace(new RegExp(`("${changed.slice(1)}":\\s*")[0-9a-f]{16}`), `$1${NEW_PRINT}`) : file === changed ? NEW_SOUND : body);
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); for (let i = 0; !(await stored()).some(u => u.endsWith(NEW_PRINT)); i++) { assert.ok(i < 60, 'the changed sound was never stored'); await page.waitForTimeout(500); } await page.waitForTimeout(1000);
    assert.equal(sounds() - had, 1, 'only the changed sound was asked for'); assert.equal((await stored()).length, all.length + 1, 'the page that is open can still play the old one');
    // Everything works with the network off, also after starting again.
    await p.context.setOffline(true); await page.reload(); await p.at('practise/quiet'); await page.getByText(/^Downloaded \(/).waitFor({ timeout: 15000 }); for (let i = 0; (await stored()).length !== all.length; i++) { assert.ok(i < 60, 'the old sound never went'); await page.waitForTimeout(500); } for (const name of [/^Understand/, /^Missing/, /^Close words/]) { await page.getByRole('button', { name }).click(); await page.getByRole('button', { name: 'Listen again' }).waitFor(); await page.waitForTimeout(600); assert.equal(await missing.count(), 0, String(name)); await tap('Leave'); }
    await p.at('practise/sounds/ed'); await tap('Say the words'); for (let n = 1; n <= 5; n++) { await page.getByText(`${n} of 10`).waitFor(); await page.waitForTimeout(500); assert.equal(await missing.count(), 0, `word ${n}`); await tap('Without recording'); await tap('I have said it'); await tap(W.good); } await page.locator('h1.word b').waitFor(); await tap('Leave');
    await p.at('practise/phrases/suggesting'); await tap('Start'); await page.getByText('The examiner says').waitFor(); await page.waitForTimeout(600); assert.equal(await missing.count(), 0); await tap('Leave');
    // It can be removed. The examiner's voice stays, and nothing comes back by itself.
    await p.at('practise/quiet'); await tap('Remove the download'); assert.deepEqual(await layoutFaults(page), []); await tap('Keep'); await tap('Remove the download'); await tap('Remove'); await page.getByText('Not downloaded.').waitFor(); assert.equal((await stored()).length, 0); await p.context.setOffline(false); await page.reload(); await p.at('settings'); await page.getByText('Everything for the exam exercises is stored').waitFor(); await page.getByText('Not downloaded.').waitFor(); await page.waitForTimeout(3000); assert.equal((await stored()).length, 0); site.edition = 1; site.edit = undefined; await p.context.close();
  });
  await step('a microphone that is refused does not stop the general practice', async () => {
    const q = await open(small); await q.context.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')); }); await q.at('practise/sounds/h'); await q.tap('Say the words'); await q.tap('Record'); await q.page.getByText('The microphone is blocked.').waitFor(); assert.deepEqual(await layoutFaults(q.page), []); await q.micOff();
    await q.tap('Without recording'); await q.tap('I have said it'); await q.tap(W.hard); await q.page.getByText('2 of 10').waitFor(); await q.context.close();
  });
  // Also on a device where the check was on, with all its files, and that noted something.
  if (!checks) await step('without the check of sounds, nothing offers, loads or starts it, and what it noted stays', async () => {
    const lists = [{ id: 'long-ee', set: 1, tries: [{ word: 'green', at: Date.now() - 5000, margin: 1, clear: true }] }], from = asked.length, p = await open(small), { page, tap } = p, state = () => p.state();
    await p.context.addInitScript(([key, lists]) => { if (localStorage.getItem('speakeasy:check')) return; const s = JSON.parse(localStorage.getItem(key)); s.tries.lists = lists; localStorage.setItem(key, JSON.stringify(s)); localStorage.setItem('speakeasy:check', JSON.stringify({ on: true, got: true, no: false, stops: 0, told: false })); const W = window.Worker; window.workers = []; window.Worker = class extends W { constructor(...x) { window.workers.push(String(x[0])); super(...x); } }; }, [KEY, lists]);
    const none = async where => { await page.waitForTimeout(600); const text = (await page.locator('body').innerText()).replace(/(The examiner answers what you ask|The listening examiner|Free conversation) Experimental|The experimental pages/g, '$1'); assert.doesNotMatch(text, /check my sounds|forget my sounds|experimental|check your words|worth another go|cannot check|checks this|switched the check/i, where); assert.deepEqual(await layoutFaults(page), [], where); };
    for (const r of ['home', 'settings', 'privacy', 'practise', 'practise/mix', 'practise/sounds', 'practise/sounds/ch-sh', 'practise/sounds/h', 'practise/review', 'credits']) { await p.at(r); await none(r); if (r === 'settings') await page.getByText('It also holds what an earlier check of your sounds noted').waitFor(); if (r === 'practise/review') await page.getByText('What was wrong, or “Not yet”, comes back the next day.').waitFor(); }
    // Said and recorded: the learner decides at once, for every word.
    await p.at('practise/sounds/ch-sh'); await tap('Say the words'); for (let n = 1; n <= 10; n++) { await page.getByText(`${n} of 10`).waitFor(); if (n % 3 === 1) { await tap('Record'); await page.getByText('Speak now').waitFor(); await page.waitForTimeout(700); await tap('Stop'); } else { await tap('Without recording'); await tap('I have said it'); } await page.getByText('sound like the example?').waitFor(); await page.getByText(W.ask).waitFor(); await none(`word ${n}`); await tap(n === 4 ? W.hard : W.good); }
    await p.says('End of the round'); await page.getByText('These come back tomorrow').waitFor(); await none('the end'); const s = await state(); assert.equal(s.general.length, 10); assert.equal(s.general.filter(m => m.step === 1).length, 1); assert.deepEqual(s.tries.lists, lists);
    // Nor does it say that it has been switched off, where a browser had closed the app twice.
    await page.evaluate(() => { localStorage.setItem('speakeasy:check', JSON.stringify({ on: false, got: true, no: true, stops: 2, told: false })); localStorage.setItem('speakeasy:check:busy', '1'); });
    await page.reload(); await p.at('practise/sounds'); await none('again'); assert.deepEqual((await state()).tries.lists, lists); assert.deepEqual(asked.slice(from).filter(a => /^\/(check|engine|models)\//.test(a) && a !== '/models/status.json'), []); assert.deepEqual(await page.evaluate(() => (window.workers ?? [])), []); await p.context.close();
    const q = await open(small), r = await q.page.goto(`${base}privacy`); assert.equal(r.status(), 200); assert.doesNotMatch(await q.page.locator('body').innerText(), /check my sounds|numbers of the check/i); await q.context.close();
  });
}
