// One browser test for two browsers: Chromium, or with `--browser webkit` WebKit, the engine of Safari. e2e/check.mjs and e2e/sounds.mjs use it.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, option } from './serve.mjs';

export const wait = ms => new Promise(r => setTimeout(r, ms));
export const webkit = option('--browser') === 'webkit';
/** An honest answer to the safety test, for a worker that stands in for ours. */
export const TESTED = "{ type: 'tested', network: true, text: true, left: [] }";
const only = option('--only'), shots = option('--shots');
/** So long may one request to the driver take. No step needs more: whatever takes longer on the page is asked about again and again. */
const LIMIT = Number(option('--limit') ?? 90) * 1000;
class Stalled extends Error {}

/** `clip`: where the page says which word the made-up microphone has to say. `more`: what the pages under test can do besides. `reset`: before each test. */
export function both({ server, site, base, asked }, { clip, more, reset }) {
  let failures = 0, driver, port = 7000 + process.pid % 2000, browser; const stalls = [];
  const end = () => { if (driver) for (const [pid] of family(driver.pid)) try { process.kill(pid, 'SIGKILL'); } catch { /* already gone */ } driver = null; };
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { end(); process.exit(1); });
  /** What both browsers can do, so that every test runs in both. */
  async function open(size = [375, 812], scheme = 'light') {
    let js, click, close, shot = async () => {}, page = null;
    if (webkit) {
      driver ??= spawn('WebKitWebDriver', [`--port=${++port}`], { stdio: 'ignore' }); await wait(1500);
      const ask = async (method, path, body) => {
        const late = AbortSignal.timeout(LIMIT);
        try { const r = await fetch(`http://127.0.0.1:${port}/session${path}`, { method, body: body && JSON.stringify(body), signal: late }), { value } = await r.json(); if (!r.ok) throw new Error(JSON.stringify(value).slice(0, 500)); return value; } catch (e) { throw late.aborted ? new Stalled(`No answer to ${method} ${path.replace(/^\/[^/]+/, '')} in ${LIMIT / 1000} s`) : e; }
      };
      const { sessionId } = await ask('POST', '', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER ?? '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
      js = async script => ask('POST', `/${sessionId}/execute/async`, { script: `const done = arguments[arguments.length - 1]; (async () => (${script}))().then(x => done(x ?? null), e => done('ERROR ' + e));`, args: [] });
      click = async xpath => { const e = Object.values(await ask('POST', `/${sessionId}/element`, { using: 'xpath', value: xpath }))[0]; await ask('POST', `/${sessionId}/element/${e}/click`, {}); };
      close = () => ask('DELETE', `/${sessionId}`).catch(e => { if (e instanceof Stalled) throw e; });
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
      tap: async name => { const x = `//button[not(@disabled) and starts-with(normalize-space(), '${name}')]`; await until(`the button ${name}`, `!!document.evaluate(${JSON.stringify(x)}, document, null, 9).singleNodeValue`); if (webkit) await wait(500); await click(x); }, // no faster than a person: WebKitGTK often hangs if a sound is changed in the moment when it starts
      says: (text, ms) => until(text, `document.body.innerText.includes(${JSON.stringify(text)})`, ms),
      text: () => js('document.querySelector("main").innerText'),
      hide: () => js(`(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); })()`),
      show: () => js(`(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); })()`),
      /** The microphone gives our own clip of the phrase on the screen, as soon as the page says that it records. On a busy computer that takes a while. Then `window.spoken` says when it is over. */
      pretend: () => js(`(() => { const Real = window.AudioContext; window.mics = []; MediaDevices.prototype.getUserMedia = async () => {
        const word = ${clip}, a = new Real(), to = a.createMediaStreamDestination(), s = a.createBufferSource(); s.buffer = await a.decodeAudioData(await (await fetch('./audio/general/again/emma/' + word + '.mp3')).arrayBuffer());
        s.connect(to); window.spoken = false; const go = setInterval(() => { if (/We are recording|Speak now/.test(document.body.innerText) || a.currentTime > 10) { clearInterval(go); s.start(a.currentTime + .3); } }, 50); s.onended = () => { window.spoken = true; setTimeout(() => a.close(), 3000); }; window.mics.push(...to.stream.getTracks()); return to.stream; }; })()`),
    };
    return Object.assign(p, more(p));
  }
  async function step(name, run, ...how) {
    if (only && !name.includes(only)) return;
    for (const again of [false, true]) {
      const t = Date.now(); let p, error;
      site.edit = null; site.headers = null; asked.length = 0; reset();
      try { p = await open(...how); await run(p); } catch (e) { error = e; }
      if (!(error instanceof Stalled)) await p?.close().catch(e => { if (error) end(); else error = e; });
      if (!error) return console.log(`ok ${name} (${Date.now() - t} ms${again ? ', at the second try' : ''})`);
      if (!(error instanceof Stalled)) { failures++; return console.error(`FAILED ${name}\n${error.stack}`); }
      const known = inGStreamer(); end(); // the next step gets a fresh browser
      stalls.push(name); console.error(`STALLED ${name}: ${error.message}. ${known ? 'The page hangs in GStreamer, the media layer of WebKitGTK, which Safari does not have.' : 'The cause is not known.'}`);
      if (!known || again) { failures++; return console.error(`FAILED ${name}`); }
    }
  }
  /** Saves what the threads of each page are doing. The main thread decides. True only if one of them hangs in GStreamer. */
  function inGStreamer() {
    const pages = driver ? family(driver.pid).filter(([, { command }]) => command.includes('WebKitWebProcess')) : [], folder = mkdtempSync(join(tmpdir(), 'stalled-'));
    return pages.map(([pid]) => {
      const { stdout } = spawnSync('gdb', ['-batch', '-iex', 'set debuginfod enabled off', '-p', String(pid), '-ex', 'thread 1', '-ex', 'bt', '-ex', 'echo ---all---\\n', '-ex', 'thread apply all bt'], { encoding: 'utf8', timeout: 180e3 }), main = stdout?.split('---all---')[0] ?? '', stack = main.slice(main.lastIndexOf('[Switching to thread 1')), file = join(folder, `${pid}.txt`);
      writeFileSync(file, stdout || 'gdb gave nothing. Is it installed?'); console.error(`   the stack: ${file}`); return /^#\d+ .*\bgst_/m.test(stack);
    }).includes(true);
  }
  /** A worker that says whatever a test wants, in place of ours. */
  const hostile = code => { site.edit = (file, body) => (file.startsWith('/check/') ? code : body); };
  return { step, hostile, renderers, worklets, finish() { if (stalls.length) console.error(`${stalls.length} stalled: ${stalls.join('; ')}`); else if (webkit) console.log('0 stalled'); end(); void browser?.close(); server.close(); process.exit(failures ? 1 : 0); } };
}

/** A process and all that it started, parents first. Only those: other browsers on this computer are none of our business. */
function family(root) {
  const all = new Map(readdirSync('/proc').filter(x => /^\d+$/.test(x)).flatMap(pid => { try { return [[Number(pid), { parent: Number(/PPid:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]), command: readFileSync(`/proc/${pid}/cmdline`, 'utf8') }]]; } catch { return []; } }));
  const found = [root]; for (const pid of found) for (const [x, { parent }] of all) if (parent === pid) found.push(x);
  return found.filter(pid => all.has(pid)).map(pid => [pid, all.get(pid)]);
}
/** The threads for sound worklets in the pages of WebKit. Each holds a JavaScript engine of its own. */
const worklets = () => family(process.pid).filter(([, { command }]) => command.includes('WebKitWebProcess')).flatMap(([pid]) => readdirSync(`/proc/${pid}/task`).filter(t => { try { return readFileSync(`/proc/${pid}/task/${t}/comm`, 'utf8').includes('AudioWorklet'); } catch { return false; } })).length;
const renderers = () => family(process.pid).filter(([, { command }]) => /type=renderer/.test(command)).map(([pid]) => pid);
