// Tries “Check my sounds” in the app with the real model, in Chromium or in WebKit, the engine of Safari:
//   node e2e/sounds.mjs --dist <build with the models> [--browser webkit] [--only <part of a name>] [--shots <folder>]
// WebKit needs a screen, WebKitGTK and its driver: xvfb-run -a node e2e/sounds.mjs … --browser webkit
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_CSP } from '../scripts/headers.ts';
import { both, TESTED, wait, webkit } from './both.mjs';
import { layoutFaults, serve } from './serve.mjs';

const place = serve();
if (!place.checks) { console.log('This build has no check of sounds, so there is nothing to try. Build with SOUND_CHECK=on'); process.exit(0); }
const { site, asked, out } = place, CACHE = 'speakeasy:sound-model', CHOICE = 'speakeasy:check', BUSY = 'speakeasy:check:busy', SOUNDS = '#/practise/sounds/', FAILED = 'We could not check this word.';
const checker = `/check/${readdirSync(join(out, 'check')).find(f => f.startsWith('checker-'))}`, plain = p => p.replace(/^\//, '');
/** An answer for every word, from a worker that stands in for ours. */
const answers = margin => `onmessage = ({ data }) => postMessage(data.type === 'load' ? { type: 'ready', heapMB: 1 } : { type: 'answer', heard: ${margin < 0 ? 1 : 0}, margin: ${margin}, fit: -0.5, symbols: 's eɪ', heapMB: 1 }); postMessage(${TESTED});`;
const parts = () => asked.filter(a => a.startsWith('/models/') && a.endsWith('.bin')), engines = () => asked.filter(a => a.startsWith('/engine/'));
const general = JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8')), topicOf = id => general.sounds.find(t => t.id === id);
/** Where each word alone has a clip. */
const ALONE = Object.fromEntries(['lewis', 'isabella', 'fable', 'emma'].flatMap(v => readdirSync(join(out, 'audio/general/words', v)).filter(f => f.endsWith('.mp3')).map(f => [f.slice(0, -4), `words/${v}/${f.slice(0, -4)}`])));
/** Every clip of a topic that the made-up microphone may need. */
const clipsOf = id => { const { pairs, say = [], again = [] } = topicOf(id); return [...[...pairs.flat(), ...say].filter(w => !again.includes(w)).map(w => ALONE[w]), ...again.map(w => `again/emma/${w}`)]; };
const { step, hostile, renderers, worklets, finish } = both(place, {
  clip: `(() => { const b = document.querySelector('h1.word b'), own = window.instead; window.instead = null; return b ? 'again/emma/' + b.textContent : ${JSON.stringify(ALONE)}[own ?? document.querySelector('h1.word').firstChild.textContent]; })()`, reset() { site.answer = null; },
  more: p => ({
    tries: () => p.js("(JSON.parse(localStorage.getItem('speakeasy:state'))?.tries.lists ?? []).flatMap(l => l.tries.map(t => ({ id: l.id, ...t })))"),
    choice: () => p.js(`JSON.parse(localStorage.getItem('${CHOICE}'))`), busy: () => p.js(`localStorage.getItem('${BUSY}')`),
    gone: async text => { await wait(500); assert.ok(!(await p.text()).includes(text), `“${text}” is there`); },
    async at(hash) { await p.js(`location.hash = ${JSON.stringify(hash)}`); await wait(300); },
    async start() { await p.go('#/settings'); await p.until('the settings', "!!document.querySelector('h1')?.textContent.includes('Settings')"); },
    async download() { await p.at('#/settings'); await p.says('Check my sounds'); await p.tap('Download ('); await p.says('Show “Check it”', 180e3); },
    /** Everything that is needed, and a microphone that says what is on the screen. */
    async ready() { await p.start(); await p.download(); await p.pretend(); },
    /** Makes sure that these words come in the next round of their topics, whatever chance says: every other word there was practised just now, and what is new comes first. Before `pretend`, because it loads the page again. */
    async first(words, ...topics) {
      const now = Date.now(), general = [...new Set(topics.flatMap(id => { const { pairs, say, again = [] } = topicOf(id); return [...pairs.flat(), ...say, ...again]; }))].filter(w => !words.includes(w)).map(w => ({ id: `say/${w}`, at: now, times: 1, missed: 0, step: 0, due: 0 }));
      const fresh = { v: 5, createdAt: now, updatedAt: now, backupAt: null, resetAt: 0, exam: null, examAt: 0, exams: {}, settings: { theme: 'system', text: 'normal', opening: 'off' }, tries: { forgotAt: 0, lists: [] } };
      await p.js(`localStorage.setItem('speakeasy:state', JSON.stringify({ ...(JSON.parse(localStorage.getItem('speakeasy:state')) ?? ${JSON.stringify(fresh)}), general: ${JSON.stringify(general)} }))`); await p.go(`?first=${words[0]}#/practise`); await p.says('Practise'); assert.equal((await p.known()).length, general.length);
    },
    /** Goes past the other words, up to one of these. Gives the place in the round. */
    async to(words, all) { for (let n = 1; ; n++) { await p.says(`${n} of ${all}`); if (words.includes(await p.word())) return n; assert.ok(n < all, `${words} did not come`); await p.tap('Without recording'); await p.tap('I have said it'); await p.tap('Next'); } },
    /** Records what is on the screen. `window.instead` is another word to say. */
    async record(name = 'Record') { await p.js('window.spoken = false'); await p.tap(name); await p.until('the end of the clip', 'window.spoken === true', 20e3); await wait(250); await p.tap('Stop'); },
    /** Taps “Check it” and gives what it says. */
    async check(ms = 90e3) { await p.tap('Check it'); return p.answer(ms); },
    answer: ms => p.until('the answer', "document.querySelector('.answer, .drill .msg')?.innerText.trim()", ms),
    word: () => p.js("(document.querySelector('h1.word b') ?? document.querySelector('h1.word').firstChild).textContent"),
    /** Goes past the words alone, which come first. Gives the place in the round. */
    async phrase() { for (let n = 1; ; n++) { if (await p.js("!!document.querySelector('h1.word b')")) return n; await p.tap('Without recording'); await p.tap('I have said it'); await p.tap('Next'); await p.says(`${n + 1} of `); } },
    async begin(topic = 'ch-sh') { await p.at('#/practise'); await p.at(`#/practise/sounds${topic && `/${topic}`}`); await p.tap('Say the words'); return Number(await p.until('the first exercise', "/1 of (\\d+)/.exec(document.body.innerText)?.[1]")); /* two topics have only 8 phrases */ },
    /** One round of “Say the words”. `say`: how many of “Say … again.” are recorded. `check`: how many of those are checked. `every`: also the words alone. Gives what the app said about each. */
    async round(topic, say = 7, check = say, every = false) {
      const all = await p.begin(topic), says = []; let said = 0;
      for (let n = 1; n <= all; n++) {
        await p.says(`${n} of ${all}`);
        if (said < say && (every || await p.js("!!document.querySelector('h1.word b')"))) { await p.record(); if (said++ < check) says.push(await p.check()); } else { await p.tap('Without recording'); await p.tap('I have said it'); }
        await p.tap('Next');
      }
      await p.says('End of the round'); return says;
    },
    /** Both ways on are in sight, whatever the check says. */ out: () => p.js("[...document.querySelectorAll('.session-actions button')].map(b => b.getBoundingClientRect()).every(r => r.top >= 0 && r.bottom <= innerHeight && r.height >= 43.5)"),
    /** The list at the end of the round. */ over: () => p.until('the list', "!/Checking the last word/.test(document.querySelector('.after')?.innerText ?? 'Checking the last word') && document.querySelector('.after').innerText", 30e3),
    /** What is saved about the words and phrases. */ known: () => p.js("(JSON.parse(localStorage.getItem('speakeasy:state'))?.general ?? []).filter(m => m.id.startsWith('say/'))"),
    /** The words of one round so far count as practised, and nothing else. */
    async counted(what) { const all = await p.known(); assert.ok(all.length >= 6, what); assert.ok(all.every(m => m.times >= 1 && !m.missed && !m.step && !m.due), `${what}: ${JSON.stringify(all)}`); return all.reduce((n, m) => n + m.times, 0); },
  }),
});

try {
  await step('off by default: nothing is downloaded, kept or said', async p => {
    await p.start(); await p.says('Check my sounds'); await p.says('Download ('); await p.shot('settings-before', '.sounds'); assert.match(await p.text(), /It needs 3\d\d MB on this device\. Use Wi-Fi\./);
    await p.pretend(); await p.round('h', 2, 0); await p.gone('What we understood'); assert.deepEqual([parts(), engines()], [[], []]); assert.ok(!(await p.js('caches.keys()')).includes(CACHE)); assert.equal(await p.choice(), null); assert.deepEqual(await p.tries(), []);
  });
  // The version before this one was live with the check left out, and learners said themselves how a word went.
  for (const [exam, name] of [['gese-7', 'GESE Grade 7'], ['gese-5', 'GESE Grade 5']]) await step(`progress from before the check stays as it was, and nobody rates themselves, with ${name}`, async p => {
    const at = Date.now() - 3 * 864e5, m = (id, step) => ({ id, at, times: 2, missed: step ? 1 : 0, step, due: step ? at + 864e5 : 0 });
    const old = { v: 5, createdAt: at, updatedAt: at, backupAt: null, resetAt: 0, exam, examAt: at, exams: { [exam]: { practices: [{ id: 'a', at, phase: 'conversation', about: [], secs: 90, turns: 2, ticked: [], missed: [], markedAt: 0 }], topic: { title: 'Bees', points: ['Hives'], at }, examDate: '2099-01-01', dateAt: at } }, settings: { theme: 'system', text: 'normal', opening: 'off' }, general: [m('say/house', 1), m('say/think', 0)], tries: { forgotAt: 0, lists: [{ id: 'long-ee', set: 1, tries: [{ word: 'green', at, margin: 1, clear: true }] }] } };
    const saved = () => p.js("JSON.parse(localStorage.getItem('speakeasy:state'))"), rated = /Not yet(?! on the GOV\.UK list)|Close enough|You decide|sound like the example|Did you have/;
    await p.start(); await p.js(`localStorage.setItem('speakeasy:state', ${JSON.stringify(JSON.stringify(old))})`); await p.js('setTimeout(() => location.reload(), 50)'); await wait(1500); await p.says('Check my sounds');
    for (const [hash, text] of [['#/', name], ['#/practise', 'Practise'], ['#/practise/review', 'what you bring back yourself'], ['#/progress', 'Progress'], ['#/privacy', 'If you use “Check my sounds”'], ['#/practise/sounds/th-s', 'Experimental'], ['#/settings', 'Forget my sounds']]) { await p.at(hash); await p.says(text); assert.doesNotMatch(await p.text(), rated, hash); }
    assert.deepEqual(await saved(), old, 'only looking changes nothing');
    await p.pretend(); await p.at('#/practise/sounds/h'); await p.tap('Say the words');
    for (let n = 1; n <= 8; n++) { await p.says(`${n} of 10`); if (n === 8) { await p.js('window.spoken = false'); await p.tap('Record'); await p.until('the end of the clip', 'window.spoken === true', 20e3); await wait(250); await p.tap('Stop'); } else { await p.tap('Without recording'); await p.tap('I have said it'); } await p.says(n === 8 ? 'Bring it back tomorrow' : 'or see it again tomorrow'); assert.doesNotMatch(await p.text(), rated); await p.tap('Next'); }
    await p.js("document.querySelector('[aria-label=Leave], [title=Leave]').click()"); await p.at('#/practise/phrases/suggesting'); await p.tap('Start'); await p.tap('Without recording'); await p.tap('I have said it'); await p.says('Some good ways'); assert.doesNotMatch(await p.text(), rated);
    const now = await saved(); assert.deepEqual({ ...now, updatedAt: 0, general: [] }, { ...old, updatedAt: 0, general: [] }); assert.ok(now.general.some(x => x.id === 'say/think')); assert.deepEqual([parts(), engines()], [[], []]);
  });
  await step('a site without the model does not offer it', async p => {
    site.answer = (path, req, res, headers) => path === '/models/status.json' && (res.writeHead(200, { ...headers, 'content-type': 'application/json' }).end('{"available":["e5-small"],"missing":{"ipa":"x"}}'), true);
    await p.start(); await wait(1500); await p.gone('Let the app'); assert.equal(await p.js("document.querySelector('.sounds') === null && !!document.querySelector('.data')"), true); assert.ok(asked.includes('/models/status.json'));
  });
  await step('a download that breaks goes on, then two rounds, then removal', async p => {
    let broken = false; site.answer = (path, req, res, headers) => { if (broken || parts().length < 5 || !path.endsWith('.bin')) return false; broken = true; res.writeHead(200, { ...headers, 'content-length': 16e6 }); res.write(Buffer.alloc(1e5)); setTimeout(() => res.destroy(), 200); return true; };
    await p.start(); await p.says('Check my sounds'); await p.tap('Download ('); await p.says('The connection was lost', 120e3); await p.shot('settings-lost', '.sounds'); const before = parts().length; assert.equal(await p.choice(), null);
    await p.at('#/'); await p.at('#/settings'); await p.says('still missing'); assert.equal(parts().length, before, 'nothing goes on by itself'); asked.length = 0;
    await p.tap('Download the rest'); await p.says('Show “Check it”', 180e3); assert.ok(parts().length < 20 && !engines().length, 'the first parts are not asked for again'); await p.shot('settings-on', '.sounds'); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, told: false, each: false, stops: 0 });
    await p.first(['shoes', 'chew', 'wash'], 'ch-sh'); await p.pretend(); asked.length = 0; await p.js("(() => { window.made = 0; const make = window.Worker; window.Worker = class extends make { constructor(...a) { super(...a); window.made++; } }; })()");
    // One worker for ten words in a row, some of them more than once.
    const all = await p.begin(), took = []; let good = 0, said = 0, phrases = 0;
    for (let n = 1; n <= all; n++) {
      await p.says(`${n} of ${all}`); await p.record(); if (await p.js("!!document.querySelector('h1.word b')")) phrases++;
      for (const again of n < 4 ? [false, true] : [false]) { if (again) await p.record('Record again'); if (!said) { await p.says('Check it'); await p.shot('check-button'); } const t = Date.now(); await p.tap('Check it'); if (!said) { await p.says('Getting ready', 5e3); await p.shot('getting-ready'); } const says = await p.answer(90e3); took.push(Date.now() - t); said++; if (/^We understood: (\w+)\n/.exec(says)?.[1] === await p.word()) good++; else console.log(`   ${JSON.stringify(says)}`); assert.doesNotMatch(says, /\d|%|correct|right\b/i); if (said === 1) { assert.equal(await p.busy(), '1'); await p.shot('understood'); } }
      await p.tap('Next');
    }
    console.log(`   each check in ms: ${took.join(' ')}`); assert.ok(good >= said - 1, `our own clips are understood: ${good} of ${said}`); assert.equal(await p.js('window.made'), 1, 'one worker for the round');
    let list = await p.over(); console.log(`   ${JSON.stringify(list)}`); await p.shot('after'); assert.match(list, /What we understood/); assert.doesNotMatch(list, /often misunderstood|\d|%/); const tries = await p.tries(); assert.ok(phrases && phrases < all); assert.equal(tries.length, phrases, 'the last try of each word in the phrase');
    assert.deepEqual([parts(), engines()], [[], []], 'all from this device'); assert.ok(await p.js("window.mics.every(t => t.readyState === 'ended')")); assert.doesNotMatch(await p.js("localStorage.getItem('speakeasy:state')"), /blob:|wav|audio/i);
    if (!webkit) { await p.until('the service worker', '!!navigator.serviceWorker.controller'); for (const c of [...clipsOf('h'), ...clipsOf('ch-sh')]) await p.js(`fetch('./audio/general/${c}.mp3').then(r => r.blob())`); await p.page.context().setOffline(true); }
    await p.tap('Another round'); await p.says('1 of '); await p.record(); await p.check(); assert.equal(await p.js('window.made'), 1, 'another round goes on with the same worker');
    await p.at('#/practise'); await p.until('the end of the mark', `localStorage.getItem('${BUSY}') === null`, 5e3); await p.until('the free lock, once the memory is back', "(async () => !(await navigator.locks.query()).held.length)()", 5e3);
    await p.round('h', 2); assert.ok((await p.tries()).some(x => x.id.includes('h')), 'and a round without a connection'); assert.equal(await p.js('window.made'), 2, 'a new worker after leaving');
    if (!webkit) await p.page.context().setOffline(false);
    await p.at('#/settings'); await p.says('What the check has noted'); await p.shot('settings-noted', '.sounds'); await p.tap('Forget my sounds'); await p.tap('Delete them'); await p.says('The numbers have been deleted.'); assert.deepEqual(await p.tries(), []); assert.ok(await p.js("JSON.parse(localStorage.getItem('speakeasy:state')).tries.forgotAt > 0"));
    await p.tap('Remove the files'); await p.shot('settings-remove', '.sounds'); await p.tap('Remove'); await p.says('The files have been removed.'); assert.ok(!(await p.js('caches.keys()')).includes(CACHE)); assert.deepEqual(await p.choice(), { on: false, got: false, no: true, told: false, each: false, stops: 0 }); await p.says('Download (');
  });
  await step('left, hidden, off: the worker ends at once and the recording goes', async p => {
    hostile(`onmessage = ({ data }) => { if (data.type === 'load') postMessage({ type: 'ready', heapMB: 1 }); }; postMessage(${TESTED});`); // it never answers about a word
    await p.ready(); await p.js("(() => { window.ended = 0; const end = Worker.prototype.terminate; Worker.prototype.terminate = function () { window.ended++; end.call(this); }; })()");
    const idle = async n => { await p.until('the end of the worker', `window.ended >= ${n}`, 5e3); assert.equal(await p.busy(), null); assert.deepEqual(await p.tries(), []); }, ask = async () => { await p.record(); await p.tap('Check it'); await p.until('the mark', `localStorage.getItem('${BUSY}') === '1'`, 10e3); await p.says('Checking…'); };
    // Going on does not wait for the answer.
    await p.begin('h'); await ask(); await p.shot('checking'); await p.tap('Next'); await p.says('2 of 10'); let all = await p.known(); assert.ok(all.length === 1 && all[0].times === 1 && !all[0].step);
    await p.js("document.querySelector('[aria-label=Leave], [title=Leave]').click()"); await idle(1);
    // Hidden, even for a moment: no recording, no worker, and the round goes on.
    await p.begin('h'); await ask(); await p.hide(); await idle(2); await p.show(); await p.says('You left the page, so your recording was deleted.'); await p.gone('Checking…'); await p.gone('Check it'); assert.equal(await p.js("[...document.querySelectorAll('.drill button')].some(b => b.textContent === 'You')"), false); await p.shot('hidden');
    await ask2(p); await p.at('#/practise'); await idle(3);
    // Recording again throws the question away.
    await p.begin('h'); await ask(); await p.tap('Record again'); await p.says('Speak now'); await p.gone('Checking…'); await p.at('#/practise'); await idle(4);
    await p.at('#/settings'); await p.says('Show “Check it”'); await p.js("[...document.querySelectorAll('.sounds .seg button')].find(b => b.textContent === 'Off').click()"); assert.equal((await p.choice()).on, false); await p.begin('h'); await p.phrase(); await p.record(); await wait(1500); await p.gone('Check it'); assert.equal(await p.js('window.ended'), 4);
    async function ask2(p) { await p.record('Say it again'); await p.tap('Check it'); await p.until('the mark', `localStorage.getItem('${BUSY}') === '1'`, 10e3); await p.says('Checking…'); }
  });
  await step('another word was understood: which one, why, and what to do', async p => {
    hostile(answers(-9)); await p.ready();
    const all = await p.begin('ch-sh'), from = await p.phrase(), some = all - from + 1, buttons = () => p.js("[...document.querySelectorAll('.drill .row button')].map(b => b.textContent)"), first = await p.word(); await p.record(); let says = await p.check(); console.log(`   ${JSON.stringify(says)}`);
    assert.match(says, new RegExp(`^We understood: `)); assert.match(says, /sounded like the (sh|s) in/); assert.match(says, /Try this:/); assert.match(says, /This word comes back tomorrow\./); assert.match(says, /The app can be wrong/); assert.doesNotMatch(says, /\d|%|correct|wrong\b(?<!be wrong)|Experimental/); assert.deepEqual((await buttons()).filter(b => /Example|You|Both|“/.test(b)).length, 4); await p.shot('other-word'); await p.gone('Bring it back tomorrow'); assert.ok(await p.out());
    await p.js("[...document.querySelectorAll('.drill .row button')].find(b => b.textContent.startsWith('“')).click()"); await wait(500); assert.equal(await p.js("!!document.querySelector('.drill [role=alert]')"), false, 'the other word has a sound');
    await p.tap('Next'); assert.equal((await p.tries()).length, 1); const back = (await p.known()).filter(m => m.missed); assert.deepEqual(back.map(m => [m.id, m.step, m.missed, m.times]), [[`say/${first}`, 1, 1, 1]]);
    for (let n = from + 1; n <= all; n++) { await p.says(`${n} of ${all}`); await p.record(); await p.check(); await p.tap('Next'); }
    says = await p.over(); console.log(`   ${JSON.stringify(says)}`); assert.match(says, /often misunderstood this sound: ch, as in chair/); assert.equal(says.match(/Comes back tomorrow/g).length, some); assert.doesNotMatch(says, /\d|%/); await p.shot('after-again'); assert.ok(await p.out()); await p.gone('Nothing from this round');
    await p.tap('Practise these again'); await p.says(`1 of ${some}`);
  });
  await step('a later good try clears it, and what is due comes later', async p => {
    hostile(`let n = 0; onmessage = ({ data }) => postMessage(data.type === 'load' ? { type: 'ready', heapMB: 1 } : { type: 'answer', heard: n ? 0 : 1, margin: n++ ? 3 : -9, fit: -0.5, symbols: 's eɪ', heapMB: 1 }); postMessage(${TESTED});`);
    await p.ready(); await p.begin('h'); const at = await p.phrase(); await p.record(); assert.match(await p.check(), /Try this:/); await p.record('Record again'); const says = await p.check(); assert.match(says, /^We understood: \w+\n+(The app can be wrong\. Trust your ear too\.|Experimental The app is often wrong about this word\. Trust your ear\.)$/); /* always, help, ice and uncle have a second sound, which is weak */ await p.shot('cleared'); await p.tap('Next'); await p.says(`${at + 1} of 10`); assert.ok((await p.known()).every(m => !m.missed && !m.step && m.times === 1)); assert.deepEqual((await p.tries()).map(t => t.margin), [3]);
  });
  await step('a word that was understood and is due comes later', async p => {
    hostile(answers(3)); await p.ready(); await p.round('h', 0); await p.js("(() => { const s = JSON.parse(localStorage.getItem('speakeasy:state')); for (const m of s.general) Object.assign(m, { missed: 1, step: 4, at: Date.now(), due: Date.now() - 1e3 }); localStorage.setItem('speakeasy:state', JSON.stringify(s)); })()"); await p.go('?due'); const start = Date.now();
    await p.pretend(); await p.round('h', 7); const heard = (await p.tries()).filter(t => t.at > start).map(t => `say/${t.word}`), due = (await p.known()).filter(m => heard.includes(m.id) && m.missed && !['always', 'help', 'ice', 'uncle'].includes(m.id.slice(4))); assert.ok(due.length); assert.ok(due.every(m => m.step === 4 && m.due > Date.now()), `it never leaves Review by the check alone: ${JSON.stringify([heard, due])}`);
  });
  await step('not sure: it says so, and what to try', async p => {
    hostile(answers(0).replace('heard: 0', 'heard: null')); await p.ready(); const [says] = await p.round('ch-sh', 2); assert.match(says, /^We are not sure what you said[^]*a little louder and closer to the microphone, in a quieter room/); await p.shot('after-unclear'); assert.match(await p.over(), /not sure what you said[^]*Practise these again/); await p.counted('not sure');
  });
  await step('a weak sign of a mistake is not enough', async p => {
    hostile(answers(-1)); await p.ready(); assert.match((await p.round('ch-sh', 1))[0], /not sure/, 'a weak sign of a mistake is not enough'); assert.ok((await p.known()).every(m => !m.missed));
  });
  await step('words alone: the button is always there, with a label where the model is weak', async p => {
    hostile(answers(-9)); await p.ready();
    // Weak: the app says that it is often wrong, and decides nothing.
    await p.at('#/practise'); await p.at(`${SOUNDS}j`); await p.says('The app is often wrong about these words.'); await p.shot('weak-topic'); let says = await p.round('j', 10, 10, true); assert.equal(says.length, 10); assert.ok(says.every(x => /Experimental The app (is often wrong about this word|sometimes gets this sound wrong)\. Trust your ear( more)?\.$/.test(x)) && says.some(x => /often wrong/.test(x)), JSON.stringify(says)); assert.ok((await p.known()).every(m => !m.missed && !m.step)); assert.deepEqual(await p.tries(), []);
    // Reliable: it comes back tomorrow, and still no number is saved.
    const word = 'harm'; await p.first([word], 'h'); await p.pretend(); await p.to([word], await p.begin('h')); assert.equal(await p.js("!!document.querySelector('h1.word b')"), false); await p.record(); assert.match(await p.check(), /Trust your ear too\. This word comes back tomorrow\.$/); await p.shot('alone-reliable'); await p.tap('Next'); const kept = (await p.known()).find(m => m.id === `say/${word}`); assert.deepEqual([kept.step, kept.missed], [1, 1]); assert.deepEqual(await p.tries(), []);
    // Review has the button too, for the same word.
    await p.js("(() => { const s = JSON.parse(localStorage.getItem('speakeasy:state')); for (const m of s.general) Object.assign(m, m.step ? { due: Date.now() - 1e3 } : {}); localStorage.setItem('speakeasy:state', JSON.stringify(s)); })()"); await p.go('?due#/practise/review'); await p.pretend(); await p.tap('Start'); await p.says('1 of 1'); assert.equal(await p.word(), word); await p.record(); assert.match(await p.check(), /Try this:/);
  });
  // Always the same words, among those that the model tells apart. How often it does so in general is in docs/PRONUNCIATION.md.
  await step('the real model with words alone: our own clip, then the other word of the pair', async p => {
    const SAID = { 'i-ee': ['fit', 'seat', 'beat'], h: ['heart', 'all', 'hate'], 'ch-sh': ['shoes', 'cash', 'wish'], j: ['choke', 'chunk', 'jeep'] };
    await p.start(); await p.download(); await p.first(Object.values(SAID).flat(), ...Object.keys(SAID)); await p.pretend(); let all = 0, right = 0, other = 0, passed = 0; const pair = (id, w) => { return topicOf(id).pairs.find(x => x.includes(w)).find(y => y !== w); };
    for (const topic of Object.keys(SAID)) {
      const n = await p.begin(topic), notes = [];
      for (let i = 1; i <= n; i++) {
        await p.says(`${i} of ${n}`); const word = await p.word(), say = SAID[topic].includes(word) && pair(topic, word); if (!say) { await p.tap('Without recording'); await p.tap('I have said it'); await p.tap('Next'); continue; }
        await p.record(); const good = await p.check(); await p.js(`window.instead = '${say}'`); await p.record('Record again'); const bad = await p.check(); all++; if (good.startsWith(`We understood: ${word}\n`)) right++; if (bad.startsWith(`We understood: ${say}\n`)) other++; if (bad.startsWith(`We understood: ${word}\n`)) passed++;
        notes.push(`${word}: ${good.split('\n')[0]} / ${say}: ${bad.split('\n')[0]}`); if (bad.includes('Your word')) await p.shot(`pair-${topic}`); if (topic === 'j') assert.match(bad, /Experimental/); await p.tap('Next');
      }
      console.log(`   ${topic}: ${notes.join('; ')}`);
    }
    console.log(`   of ${all}: ${right} understood, the other word named ${other} times and missed ${passed} times`); assert.ok(all === 12 && right >= 11 && other >= 11 && !passed);
  });
  await step('the real model with our own clips of the experimental sounds', async p => {
    await p.start(); await p.download(); await p.first(['uncle', 'always'], 'a-u', 'oh-aw'); await p.pretend(); let odd = 0, unsure = 0, all = 0;
    for (const topic of ['a-u', 'a-e', 'oh-aw', 'th-s', 'th-voiced']) { await p.at('#/practise'); await p.at(`${SOUNDS}${topic}`); await p.says('Experimental'); await p.says('Trust your ear more.'); const says = await p.round(topic, 10); all += says.length; odd += says.filter(x => /Try this:/.test(x)).length; unsure += says.filter(x => /not sure/.test(x)).length; assert.ok(says.every(x => /Experimental/.test(x)), JSON.stringify(says.filter(x => !/Experimental/.test(x)))); assert.match(await p.over(), /We understood/); console.log(`   ${topic}: ${says.filter(x => /Try this:|not sure/.test(x)).map(x => JSON.stringify(x.slice(0, 70))).join(' ')}`); }
    console.log(`   of ${all}: ${odd} taken for another word, ${unsure} not sure`); assert.ok(odd <= all / 10, `${odd} of our own clips were named`); assert.deepEqual((await p.tries()).map(t => `${t.word} ${t.id}`).sort(), ['always no-h', 'uncle no-h'], 'only the numbers about their start without an h, which is reliable'); assert.ok((await p.known()).every(m => !m.missed && !m.step)); await p.shot('rough-real');
    if (webkit) { console.log(`   ${worklets()} worklets of 46 recordings are left`); assert.ok(worklets() < 25, 'recordings that are over leave their threads behind'); }
  });
  await step('experimental sounds are marked, and change nothing by themselves', async p => {
    hostile(answers(-9)); await p.ready(); await p.at('#/practise'); await p.at(`${SOUNDS}u-oo`); await p.says('Experimental'); await p.says('Trust your ear more.'); await p.shot('rough-topic');
    await p.begin('u-oo'); const at = await p.phrase(); await p.record(); const says = await p.check(); console.log(`   ${JSON.stringify(says)}`); assert.match(says, /but with a long oo[^]*the long oo in “food”[^]*Experimental The app sometimes gets this sound wrong/); assert.doesNotMatch(says, /tomorrow|\d|%/); await p.shot('rough'); assert.ok(await p.out()); await p.tap('Next'); assert.ok((await p.known()).every(m => !m.step)); await p.says(`${at + 1} of`); await p.record(); await p.check(); await p.tap('Bring it back tomorrow'); assert.equal((await p.known()).filter(m => m.step === 1).length, 1); assert.deepEqual(await p.tries(), []);
    await p.first(['fish', 'green'], 'i-ee'); await p.pretend(); await p.at(`${SOUNDS}i-ee`); await p.says('The app is sometimes wrong about some of these words. Trust your ear more.'); await p.shot('mixed-topic'); await p.round('i-ee', 9); assert.match(await p.over(), /Experimental/); const kept = await p.tries(); assert.ok(kept.some(t => t.word === 'green') && kept.every(t => t.id === 'long-ee')); await p.shot('rough-mixed');
  });
  await step('without a recording, the learner can bring a word back', async p => {
    await p.ready(); await p.js("MediaDevices.prototype.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }"); await p.at('#/practise'); await p.at(`${SOUNDS}h`); await p.tap('Say the words'); await p.says('1 of 10'); await p.tap('Record'); await p.until('the reason', "!!document.querySelector('.session [role=alert], main [role=alert]')", 10e3); await p.shot('refused');
    await p.tap('Without recording'); await p.tap('I have said it'); await p.says('Without a recording, the app cannot check this word.'); await p.shot('no-take'); await p.tap('Bring it back tomorrow'); await p.says('2 of 10'); let all = await p.known(); assert.equal(all.length, 1); assert.ok(all[0].step === 1 && all[0].missed === 1 && all[0].times === 1);
    await p.tap('Without recording'); await p.tap('I have said it'); await p.tap('Next'); await p.says('3 of 10'); all = await p.known(); assert.ok(all.length === 2 && all.filter(m => !m.step).length === 1);
    await p.at('#/practise'); await p.pretend(); await p.at(`${SOUNDS}h`); await p.tap('Say the words'); await p.says('1 of 10'); const before = (await p.known()).reduce((n, m) => n + m.times, 0); await p.tap('Record'); await p.until('the clip', 'window.spoken === true', 20e3); await p.tap('Stop'); await p.says('Check it'); await p.tap('Next'); await p.says('2 of 10'); await p.at('#/practise'); assert.equal((await p.known()).reduce((n, m) => n + m.times, 0), before + 1, 'a round that is left early keeps it');
  });
  await step('a mix of all the sounds', async p => {
    hostile(answers(-9)); await p.ready(); let says = []; for (let n = 0; n < 4 && !(await p.tries()).length; n++) { const all = await p.begin(''); says = []; for (let i = 1; i <= all; i++) { await p.says(`${i} of ${all}`); if (await p.js("!!document.querySelector('h1.word')")) { await p.record(); says.push(await p.check()); } else { await p.tap('Without recording'); await p.tap('I have said it'); } await p.tap('Next'); } await p.says('End of the round'); } // which words come is up to chance
    assert.equal(await p.js("document.querySelectorAll('.after .again li').length"), says.length, 'each was misunderstood'); await p.says('What was hard'); await p.shot('after-mix'); assert.ok(await p.out());
  });
  await step('one offer, where it helps, and never again after no', async p => {
    const ask = 'Let the app check your words'; await p.start(); await p.pretend(); await p.at(`${SOUNDS}j`); await p.says(ask); await p.at(`${SOUNDS}i-ee`); await p.says(ask); await p.says('Turn on the check (332 MB)'); await p.shot('offer', '.offer'); assert.deepEqual([parts(), engines()], [[], []]);
    // Under a recording, the same button offers the download, and then checks that recording.
    await p.begin('u-oo'); await p.phrase();
    await p.record(); await p.tap('Check it'); await p.says(ask); await p.shot('offer-in-round'); assert.ok(await p.out()); assert.deepEqual([parts(), engines()], [[], []]);
    await p.tap('Turn on the check (332 MB)'); await p.says('Downloading:'); await p.shot('offer-busy', '.offer'); await p.says('The check is ready.', 180e3); await p.shot('offer-ready'); assert.match(await p.check(), /We understood: |not sure/); await p.at('#/practise'); await p.at(`${SOUNDS}i-ee`); await p.says('tap “Check it” to see which word'); await p.gone(ask);
    await p.js(`localStorage.removeItem('${CHOICE}')`); await p.go('?z#/settings'); await p.at(`${SOUNDS}i-ee`); await p.says(ask); await p.tap('No, thanks'); await p.gone(ask); await p.at('#/practise'); await p.at(`${SOUNDS}h`); await wait(1500); await p.gone(ask); await p.go(`?y${SOUNDS}ch-sh`); await wait(1500); await p.gone(ask); assert.equal((await p.choice()).no, true);
  });
  for (const [what, code] of [['gives up', "postMessage({ type: 'error', message: '<img src=x onerror=alert(1)>' })"], ['fails its test', "postMessage({ type: 'tested', network: 1 })"], ['breaks', `onmessage = () => { throw new Error('boom'); }; postMessage(${TESTED})`], ['talks nonsense', `onmessage = () => postMessage({ type: 'ready', heapMB: 'much' }); postMessage(${TESTED})`], ['never answers', `onmessage = () => {}; postMessage(${TESTED})`]])
    await step(`a worker that ${what}`, async p => {
      hostile(code); await p.ready(); await p.begin('h'); await p.record(); const t = Date.now(); assert.match(await p.check(), new RegExp(FAILED)); console.log(`   after ${Date.now() - t} ms`); await p.shot('after-failed');
      assert.equal(await p.js("document.querySelectorAll('.session img').length"), 0); assert.equal(await p.busy(), null); assert.deepEqual(await p.tries(), []); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, told: false, each: false, stops: 0 }); await p.tap('Next'); assert.equal((await p.known())[0].times, 1); await p.at('#/settings'); await p.says('Show “Check it”');
    });
  await step('a worker that hangs once: a second one checks the round, and leaving stops that one too', async p => {
    hostile(answers(3)); await p.ready(); await p.js("(() => { const Real = Worker; window.made = 0; window.ended = 0; window.hang = 1; window.Worker = class extends Real { constructor(...a) { super(...a); window.made++; } postMessage(...a) { if (window.made > window.hang) super.postMessage(...a); } terminate() { window.ended++; super.terminate(); } }; })()");
    const t = Date.now(), says = await p.round('h', 2); assert.ok(says.every(x => /^We understood/.test(x))); console.log(`   the round took ${Date.now() - t} ms`); assert.equal(await p.js('window.made'), 2); assert.equal((await p.tries()).length, 2); await p.counted('hung once');
    await p.at('#/practise'); await p.js('window.hang = 4'); await p.begin('h'); await p.record(); await p.tap('Check it'); await p.until('the second worker', 'window.made === 4', 60e3); assert.equal(await p.busy(), '1'); await p.at('#/practise'); await p.until('its end', 'window.ended >= 4', 5e3); assert.equal(await p.busy(), null); assert.equal((await p.choice()).on, true);
  });
  await step('answers that make no sense are left out, and the others count', async p => {
    const all = ["{ type: 'answer', heard: 0, margin: NaN, fit: 0, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 7, margin: 1, fit: 0, symbols: '', heapMB: 1 }", "{ type: 'answer', heard: 0, margin: 1, fit: 0, symbols: '<img src=x>', heapMB: 1 }", "{ type: 'answer', heard: 1, margin: -2, fit: -1, symbols: 's eɪ', heapMB: 1, word: 'evil' }", "{ type: 'answer', heard: null, margin: 0, fit: -9, symbols: '', heapMB: 1 }"];
    hostile(`let n = 0; const all = [${all}]; onmessage = ({ data }) => postMessage(data.type === 'load' ? { type: 'ready', heapMB: 1 } : all[n++]); postMessage(${TESTED});`);
    await p.ready(); await p.round('h', 5); const tries = await p.tries(); assert.deepEqual(tries.map(t => [t.margin, t.clear]).sort((a, b) => a[0] - b[0]), [[-2, true], ...Array(4).fill([0, false])]); assert.ok(!JSON.stringify(tries).includes('evil'));
  });
  for (const lost of [true, false]) await step(`a policy that is ${lost ? 'lost' : 'too wide'}: nothing is checked`, async p => {
    site.headers = (path, h) => { if (!path.startsWith('/check/')) return h; const { 'content-security-policy': _, ...rest } = h; return lost ? rest : { ...rest, 'content-security-policy': "default-src 'none'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'" }; };
    await p.ready(); await p.begin('h'); await p.record(); assert.match(await p.check(), new RegExp(FAILED)); assert.deepEqual(await p.tries(), []);
  });
  await step('the stored app passes the worker on with its policy, or not at all', async p => {
    await p.start(); await p.until('the service worker', '!!navigator.serviceWorker.controller', 90e3);
    const rule = () => p.js(`fetch('./${plain(checker)}').then(r => r.headers.get('content-security-policy'), () => 'refused')`), app = "(await caches.keys()).find(x => x.startsWith('speakeasy:app-'))", good = `${CHECK_CSP}; frame-ancestors 'none'`;
    asked.length = 0; assert.equal(await rule(), good); assert.ok(!asked.includes(checker), 'from the device');
    await p.js(`(async () => { const c = await caches.open(${app}), k = new URL('./${plain(checker)}', document.baseURI).href, r = await c.match(k); await c.put(k, new Response(await r.text(), { headers: { 'content-type': 'text/javascript' } })); })()`);
    assert.equal(await rule(), good, 'a copy without a policy is not used'); site.headers = (path, { 'content-security-policy': _, ...h }) => ({ ...h, 'cache-control': 'no-store' }); assert.equal(await p.js(`fetch('./${plain(checker)}', { cache: 'reload' }).then(r => r.headers.get('content-security-policy') ?? 'none', () => 'refused')`), 'refused');
  });
  await step('files that are gone or damaged', async p => {
    await p.ready(); asked.length = 0; const drop = n => p.js(`(async () => { const c = await caches.open('${CACHE}'), k = (await c.keys()).filter(r => r.url.endsWith('.bin')); await c.delete(k[${n}]); })()`);
    await drop(3); await p.at('#/practise'); await p.at(`${SOUNDS}i-ee`); await p.until('the check to go off', `!JSON.parse(localStorage.getItem('${CHOICE}')).on`, 10e3); await p.round('h', 1, 0); await p.gone('What we understood'); assert.deepEqual(parts(), [], 'nothing comes back by itself'); await p.at('#/settings'); await p.says('Some files are missing.'); await p.shot('settings-missing', '.sounds'); assert.deepEqual(parts(), []);
    await p.tap('Download the rest'); await p.says('Show “Check it”', 60e3); assert.equal(parts().length, 1);
    await p.js(`(async () => { const c = await caches.open('${CACHE}'), k = (await c.keys()).filter(r => r.url.endsWith('.bin'))[3], b = new Uint8Array(await (await c.match(k)).arrayBuffer()); b[5] ^= 1; await c.put(k, new Response(b)); })()`);
    await p.begin('h'); await p.record(); assert.match(await p.check(), /files for the check are no longer on this device/); await p.shot('gone'); await p.at('#/'); await p.at('#/settings'); await p.says('Some files are missing.'); await p.tap('Download the rest'); await p.says('Show “Check it”', 60e3);
    // A damaged engine is not fetched again without a tap.
    await p.js(`(async () => { const c = await caches.open('${CACHE}'), k = (await c.keys()).find(r => r.url.includes('/engine/')), b = new Uint8Array(await (await c.match(k)).arrayBuffer()); b[5] ^= 1; await c.put(k, new Response(b)); })()`); asked.length = 0;
    await p.begin('h'); await p.record(); assert.match(await p.check(), /files for the check are no longer on this device/); assert.deepEqual([parts(), engines()], [[], []]); assert.equal((await p.choice()).on, false); await p.at('#/'); await p.at('#/settings'); await p.says('Some files are missing.');
    // “Stop” ends that download too.
    let ended = false; site.answer = (path, req, res, headers) => path.startsWith('/engine/') && (res.on('close', () => { ended = true; }), res.writeHead(200, headers), res.write(Buffer.alloc(1e5)), true); await p.tap('Download the rest'); await p.says('Downloading:'); await wait(1000); assert.ok(engines().length); await p.tap('Stop'); for (let i = 0; i < 50 && !ended; i++) await wait(100); assert.ok(ended, 'the engine is still coming'); site.answer = null; await p.says('Some files are missing.');
    await p.tap('Do without'); await p.says('The files have been removed.'); assert.ok(!(await p.js('caches.keys()')).includes(CACHE));
  });
  await step('a page that the browser closed during a check', async p => {
    hostile(answers(3)); await p.ready();
    // Once is forgiven, but from then on the model goes after every word, and only one worker lives at a time.
    await p.js("(() => { const Real = Worker; window.made = 0; window.live = 0; window.most = 0; window.Worker = class extends Real { constructor(...a) { super(...a); window.made++; window.most = Math.max(window.most, ++window.live); } terminate() { window.live--; super.terminate(); } }; })()");
    await p.js(`localStorage.setItem('${BUSY}', '1')`); await p.round('h', 3); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, told: false, each: true, stops: 0 }); assert.deepEqual(await p.js('[window.made, window.live, window.most]'), [3, 0, 1]); assert.equal(await p.busy(), null); await p.at('#/settings'); await p.says('starts again for every word'); await p.shot('settings-each', '.sounds');
    // Another tab holds the model: its mark is not taken for a crash.
    await p.js(`(async () => { localStorage.setItem('${BUSY}', '1'); await new Promise(r => navigator.locks.request('speakeasy:sound-check', () => { r(); return new Promise(x => { window.free = x; }); })); })()`);
    await p.begin('h'); await p.record(); assert.match(await p.check(), /Another tab is using the model/); assert.equal(await p.busy(), '1'); assert.equal((await p.choice()).stops, 0); await p.js('window.free()');
    await p.js(`localStorage.setItem('${CHOICE}', '{"on":true,"got":true,"stops":0,"each":true}')`); await p.begin('h'); await p.record(); await p.js(`(() => { localStorage.setItem('${CHOICE}', '{"on":true,"got":true,"stops":1,"each":true}'); localStorage.setItem('${BUSY}', '1'); })()`); assert.match(await p.check(), /Your browser closed this page twice during a check/); await p.shot('after-off'); assert.deepEqual(await p.choice(), { on: false, got: true, no: true, told: true, each: true, stops: 2 }); assert.equal(await p.busy(), null);
    await p.at('#/practise'); await p.round('h', 1, 0); await p.gone('What we understood'); await p.gone('switched the check off'); await p.at('#/settings'); await p.says('so we switched it off'); await p.shot('settings-off', '.sounds'); await p.js("[...document.querySelectorAll('.sounds .seg button')].find(b => b.textContent === 'On').click()"); assert.deepEqual(await p.choice(), { on: true, got: true, no: false, told: true, each: true, stops: 0 });
    // The next page of the general practice already says so, once.
    for (const [i, page] of ['#/practise/sounds', `${SOUNDS}h`, '#/practise/review', '#/practise/mix'].entries()) {
      await p.at('#/practise'); await p.js(`(() => { localStorage.setItem('${CHOICE}', '{"on":true,"got":true,"stops":1}'); localStorage.setItem('${BUSY}', '1'); })()`); await p.at(page); await p.says('Your browser closed the app twice'); if (!i) await p.shot('switched-off'); await p.at('#/practise'); await p.at(page); await p.says('Your browser closed the app twice'); await p.tap('OK'); await p.gone('Your browser closed the app twice'); await p.at('#/practise'); await p.at(page); await p.gone('Your browser closed the app twice'); assert.equal((await p.choice()).on, false);
    }
  });
  if (!webkit) await step('the process of the page is really killed', async p => {
    await p.ready(); const context = p.page.context(); await p.begin('h'); await p.record(); await p.tap('Check it'); await p.until('the mark', `!!localStorage.getItem('${BUSY}')`); await wait(1500);
    const biggest = renderers().map(pid => [pid, Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0)]).sort((a, b) => b[1] - a[1])[0][0]; process.kill(biggest, 'SIGKILL'); await wait(800); p.use(await context.newPage()); // the dead one stays: closing it never ends
    await p.go('#/settings'); await p.says('Show “Check it”'); assert.equal(await p.busy(), '1'); await p.pretend(); const says = await p.round('h', 2); console.log(`   ${JSON.stringify(says)}`); assert.equal(await p.busy(), null); assert.deepEqual([(await p.choice()).stops, (await p.choice()).each], [0, true]);
  });
  await step('“Delete everything” takes the model, also while it is coming', async p => {
    const all = async () => { await p.tap('Delete everything'); await p.js("[...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Delete everything').click()"); await wait(1500); };
    hostile(answers(3)); await p.ready(); await p.round('h', 2); await p.at('#/settings'); await all(); assert.ok(!(await p.js('caches.keys()')).includes(CACHE)); assert.equal(await p.choice(), null); assert.deepEqual(await p.tries(), []);
    asked.length = 0; await p.go('?again#/settings'); await p.says('Check my sounds'); site.answer = (path, req, res, headers) => path.endsWith('.bin') && parts().length > 6 && (res.writeHead(200, headers), res.write(Buffer.alloc(1e5)), true); /* the seventh hangs */ await p.tap('Download ('); await p.says('Downloading:'); await wait(2500); await p.shot('settings-downloading', '.sounds'); await all(); await wait(1000); assert.ok(!(await p.js('caches.keys()')).includes(CACHE), 'nothing is stored after that'); assert.equal(await p.choice(), null);
  });
  await step('a choice and a mark that somebody changed', async p => {
    await p.start(); await p.js(`(() => { localStorage.setItem('${CHOICE}', '{"on":"<img src=x>","got":[],"stops":1e99}'); localStorage.setItem('${BUSY}', '<img src=x>'); })()`); await p.go('?x#/settings'); await p.says('Download ('); assert.equal(await p.js("document.querySelectorAll('main img').length"), 0);
    await p.js(`localStorage.setItem('${CHOICE}', '{"on":true,"got":true}')`); await p.go('?y#/settings'); await p.says('Some files are missing.'); await p.pretend(); await p.round('h', 1, 0); await p.gone('What we understood'); assert.deepEqual(parts(), []);
  });
  if (!webkit) for (const [name, w, h, scheme] of [['phone', 375, 812, 'dark'], ['tablet', 768, 1024, 'light'], ['laptop', 1280, 800, 'dark'], ['small', 320, 640, 'light']]) await step(`the layout on a ${name}`, async p => {
    hostile(answers(-9)); await p.start(); await p.says('Check my sounds'); assert.deepEqual(await layoutFaults(p.page), []); await p.download(); await p.pretend(); assert.deepEqual(await layoutFaults(p.page), []); await p.shot(`${name}-settings`, '.sounds');
    await p.js("(() => { const Real = Worker; window.Worker = class extends Real { postMessage(...a) { setTimeout(() => super.postMessage(...a), a[0].type === 'load' ? 1500 : 10); } }; })()");
    const fits = async at => { assert.ok(await p.out(), at); assert.deepEqual(await layoutFaults(p.page), [], at); await p.shot(`${name}-${at}`); };
    const all = await p.begin('ch-sh'); await p.record(); await p.says('Check it'); await fits('recorded'); await p.tap('Check it'); await p.says('Getting ready'); await fits('ready'); await p.answer(); await fits('answer'); await p.tap('Next'); for (let n = 2; n <= all; n++) { await p.says(`${n} of ${all}`); await p.record(); await p.check(); await p.tap('Next'); }
    await p.over(); await fits('after'); await p.begin('ed'); await p.record(); await p.check(); await fits('rough'); await p.at('#/settings'); await p.says('What the check has noted'); assert.deepEqual(await layoutFaults(p.page), []);
  }, [w, h], scheme);
} finally { finish(); }
