// One browser test for two browsers: Chromium, or with `--browser webkit` WebKit, the engine of Safari. e2e/check.mjs and e2e/sounds.mjs use it.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, option } from './serve.mjs';

export const wait = ms => new Promise(r => setTimeout(r, ms));
export const webkit = option('--browser') === 'webkit';
/** An honest answer to the safety test, for a worker that stands in for ours. */
export const TESTED = "{ type: 'tested', network: true, text: true, left: [] }";
const only = option('--only'), shots = option('--shots');

/** `clip`: where the page says which word the made-up microphone has to say. `more`: what the pages under test can do besides. `reset`: before each test. */
export function both({ server, site, base, asked }, { clip, more, reset }) {
  let failures = 0, driver, browser;
  /** What both browsers can do, so that every test runs in both. */
  async function open(size = [375, 812], scheme = 'light') {
    let js, click, close, shot = async () => {}, page = null;
    if (webkit) {
      const port = 7000 + process.pid % 2000; driver ??= spawn('WebKitWebDriver', [`--port=${port}`], { stdio: 'ignore' }); await wait(1500);
      const ask = async (method, path, body) => { const r = await fetch(`http://127.0.0.1:${port}/session${path}`, { method, body: body && JSON.stringify(body) }), { value } = await r.json(); if (!r.ok) throw new Error(JSON.stringify(value).slice(0, 500)); return value; };
      const { sessionId } = await ask('POST', '', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER ?? '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
      js = async script => ask('POST', `/${sessionId}/execute/async`, { script: `const done = arguments[arguments.length - 1]; (async () => (${script}))().then(x => done(x ?? null), e => done('ERROR ' + e));`, args: [] });
      click = async xpath => { const e = Object.values(await ask('POST', `/${sessionId}/element`, { using: 'xpath', value: xpath }))[0]; await ask('POST', `/${sessionId}/element/${e}/click`, {}); };
      close = () => ask('DELETE', `/${sessionId}`).catch(() => {});
      var go = path => ask('POST', `/${sessionId}/url`, { url: base + path });
    } else {
      browser ??= await launch();
      const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, colorScheme: scheme }); page = await context.newPage();
      page.on('pageerror', e => { console.error(`   page error: ${e}`); failures++; }); page.on('dialog', d => d.accept());
      js = script => page.evaluate(`(async () => (${script}))()`); click = xpath => page.click(`xpath=${xpath}`); close = () => context.close();
      go = path => page.goto(base + path); shot = async (name, from) => { if (!shots) return; if (from) await js(`document.querySelector('${from}').scrollIntoView()`); await page.screenshot({ path: join(shots, `${name}.png`), fullPage: !from }); };
    }
    const until = async (what, script, ms = 60e3) => { for (const end = Date.now() + ms; Date.now() < end; await wait(200)) { const x = await js(script); if (x) return x; } throw new Error(`${what} never came. The page says: ${String(await js('document.querySelector("main")?.innerText')).slice(0, 3000)}`); };
    const p = {
      get page() { return page; }, /** Goes on in another tab. */ use: n => { page = n; }, js, until, go, shot, close,
      tap: async name => { const x = `//button[not(@disabled) and starts-with(normalize-space(), '${name}')]`; await until(`the button ${name}`, `!!document.evaluate(${JSON.stringify(x)}, document, null, 9).singleNodeValue`); await click(x); },
      says: (text, ms) => until(text, `document.body.innerText.includes(${JSON.stringify(text)})`, ms),
      text: () => js('document.querySelector("main").innerText'),
      hide: () => js(`(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); })()`),
      show: () => js(`(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); })()`),
      /** The microphone gives our own clip of the phrase on the screen, and `window.spoken` says when it is over. */
      pretend: () => js(`(() => { const Real = window.AudioContext; window.mics = []; MediaDevices.prototype.getUserMedia = async () => {
        const word = ${clip}, a = new Real(), to = a.createMediaStreamDestination(), s = a.createBufferSource(); s.buffer = await a.decodeAudioData(await (await fetch('./audio/general/again/emma/' + word + '.mp3')).arrayBuffer());
        s.connect(to); s.start(a.currentTime + .3); window.spoken = false; s.onended = () => { window.spoken = true; }; window.mics.push(...to.stream.getTracks()); return to.stream; }; })()`),
    };
    return Object.assign(p, more(p));
  }
  async function step(name, run, ...how) {
    if (only && !name.includes(only)) return;
    const t = Date.now(); let p;
    site.edit = null; site.headers = null; asked.length = 0; reset();
    try { p = await open(...how); await run(p); console.log(`ok ${name} (${Date.now() - t} ms)`); } catch (e) { failures++; console.error(`FAILED ${name}\n${e.stack}`); } finally { await p?.close(); }
  }
  /** A worker that says whatever a test wants, in place of ours. */
  const hostile = code => { site.edit = (file, body) => (file.startsWith('/check/') ? code : body); };
  return { step, hostile, renderers, finish() { driver?.kill(); void browser?.close(); server.close(); process.exit(failures ? 1 : 0); } };
}

/** Only those that this test started: other browsers on this computer are none of its business. */
function renderers() {
  const all = new Map(readdirSync('/proc').filter(x => /^\d+$/.test(x)).flatMap(pid => { try { return [[Number(pid), { parent: Number(/PPid:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]), command: readFileSync(`/proc/${pid}/cmdline`, 'utf8') }]]; } catch { return []; } }));
  const mine = pid => { for (let p = pid; p > 1; p = all.get(p)?.parent ?? 0) if (p === process.pid) return true; return false; };
  return [...all].filter(([pid, { command }]) => /type=renderer/.test(command) && mine(pid)).map(([pid]) => pid);
}
