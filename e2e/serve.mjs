// Builds the site and serves it as Cloudflare Pages does: the headers from dist/_headers, the old addresses from dist/_redirects, /trial-chat for trial-chat.html (and so on), and 404.html.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headersFor, redirectFor } from '../scripts/headers.ts';

export const root = fileURLToPath(new URL('..', import.meta.url));
/** What a saved state holds for Grade 7. */
export const g7 = s => s?.exams['gese-7'] ?? { practices: [], topic: { title: '', points: [], at: 0 }, examDate: null, dateAt: 0 };
/** A state in which nothing has been done yet, with an exam chosen. */
export const blank = exam => ({ v: 5, createdAt: 1, updatedAt: 1, backupAt: null, resetAt: 0, exam, examAt: 1, exams: {}, settings: { theme: 'system', text: 'normal', opening: 'short' }, general: [], tries: { forgotAt: 0, lists: [] } });
/** Written before a page loads, unless something is saved. */
export const prepare = (context, exam) => context.addInitScript(([key, s]) => { try { if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(s)); } catch { /* a page without storage */ } }, ['speakeasy:state', blank(exam)]);
/** The entrance that the app draws. The panel that is there before it (#early) looks the same. */
export const DOOR = '.entrance:not(#early)';
export const option = name => { const at = process.argv.indexOf(name); return at < 0 ? null : process.argv[at + 1]; };
function playwright() {
  for (const load of [() => createRequire(join(root, 'x.js'))('playwright'), () => createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright')]) try { return load(); } catch { /* try the next place */ }
  throw new Error('Playwright was not found. Install it outside this project.');
}
/** A browser with a made-up microphone. It cannot look up any outside name, so nothing can reach a real site. */
export const launch = (...more) => playwright().chromium.launch({ args: [...more, '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8' };
/** `--dist` uses a finished build. Otherwise one is made with the invented content of test/fixture. */
export function serve() {
  const ready = option('--dist'), out = join(root, ready ?? `dist-e2e/${process.pid}`);
  if (!ready) {
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'fixture', '--outDir', out, '--emptyOutDir'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } });
    process.on('exit', () => rmSync(out, { recursive: true, force: true }));
  }
  const site = { /** Another build to serve in place of this one, such as an earlier version. */ dir: out, edition: 1, /** Changes a file on its way out, for tests with a stand-in. */ change: (_path, body) => body }, asked = [];
  // A later edition is the same app after a new release: the main script and every file that names it, directly or not, has another name and so other
  // content. The other files stay as they are. That is what a build does when only the main script changes.
  const js = new Map(readdirSync(join(out, 'assets')).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(join(out, 'assets', f), 'utf8')])), moved = new Set([/src="\.\/assets\/(index-[\w-]+\.js)"/.exec(readFileSync(join(out, 'index.html'), 'utf8'))[1]]);
  for (let n = 0; n !== moved.size;) { n = moved.size; for (const [f, text] of js) if ([...moved].some(m => text.includes(m))) moved.add(f); }
  const names = new RegExp([...moved].map(f => f.replace('.js', '\\.js')).join('|'), 'g'), print = text => createHash('sha256').update(text).digest('hex').slice(0, 16);
  const renamed = text => (site.edition === 1 ? text : text.replace(names, f => f.replace('.js', `.e${site.edition}.js`)).replace(/VERSION = '(\w+)'|(?<=name="version" content=")(\w+)/, (_, sw, page) => (sw ? `VERSION = '${sw}e${site.edition}'` : `${page}e${site.edition}`))
    .replace(/PRINTS = (\{.*?\})/, (_, had) => `PRINTS = ${JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(had)).map(([f, p]) => { const was = f.replace(/^assets\/(.+)\.e\d+\.js$/, '$1.js'); return [f, moved.has(was) ? print(renamed(js.get(was))) : p]; })))}`));
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)), sent = headersFor(readFileSync(join(site.dir, '_headers'), 'utf8'), path), headers = site.headers?.(path, sent) ?? sent;
    asked.push(path);
    if (site.answer?.(path, req, res, headers)) return; // addresses that only a test has
    const moved = redirectFor(readFileSync(join(out, '_redirects'), 'utf8'), path); if (moved) return res.writeHead(moved.status, { location: moved.to }).end();
    const to = { '/index.html': '/', '/trial-examiner.html': '/trial-examiner', '/trial-chat.html': '/trial-chat', '/privacy.html': '/privacy', '/terms.html': '/terms' }[path];
    if (to) return res.writeHead(308, { ...headers, location: to }).end();
    const file = path === '/' ? '/index.html' : ['/trial-examiner', '/trial-chat', '/privacy', '/terms'].includes(path) ? `${path}.html` : path.replace(/\.e\d+\.js$/, '.js');
    try {
      if (path === '/_headers' || path === '/_redirects') throw new Error('not served');
      let body = readFileSync(join(site.dir, file));
      if (file === '/index.html' || file.endsWith('.js')) body = renamed(String(body));
      body = site.swap?.(file, body) ?? body;
      body = site.edit?.(file, body) ?? body; // for tests of what happens when a file is broken
      res.writeHead(200, { 'cache-control': 'public, max-age=0, must-revalidate', ...headers, 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404, { ...headers, 'content-type': 'text/html; charset=utf-8' }).end(readFileSync(join(out, '404.html'))); }
  }).listen(0);
  /** Whether this build has the check of sounds. */
  const checks = readFileSync(join(out, 'sw.js'), 'utf8').includes('check/checker');
  if (checks !== readFileSync(join(out, 'privacy.html'), 'utf8').includes('Check my sounds')) throw new Error('The privacy notice and the stored files disagree about the check of sounds');
  /** What the app has of an exam that is taken skill by skill, from the description of the site: null for one that is not there. A build with less is made with SKILLS=…, see scripts/skills.ts. */
  const inPage = (file, name) => { const says = new RegExp(`${name} \\(([^)]+)\\)`).exec(readFileSync(join(out, file), 'utf8'))?.[1]; return says ? (/all four/.test(says) ? ['speaking', 'listening', 'reading', 'writing'] : says.match(/speaking|listening|reading|writing/g) ?? []) : null; };
  const general = inPage('index.html', 'LanguageCert General SELT') ?? [], [heard, reads, writes] = ['listening', 'reading', 'writing'].map(s => general.includes(s)), ukvi = inPage('index.html', 'IELTS for UKVI'), academic = inPage('index.html', 'LanguageCert Academic SELT'), pte = inPage('index.html', 'PTE Academic UKVI'), home = inPage('index.html', 'PTE Home B1'), easy = ['A1', 'A2'].filter(l => inPage('index.html', `PTE Home ${l}`)).map(l => `pte-home-${l.toLowerCase()}`), lower = inPage('index.html', 'Skills for English UKVI B1');
  for (const name of ['LanguageCert General SELT', 'LanguageCert Academic SELT', 'IELTS for UKVI', 'PTE Academic UKVI', 'PTE Home B1', 'PTE Home A2', 'PTE Home A1']) if (String(inPage('index.html', name)) !== String(inPage('terms.html', name))) throw new Error(`The terms and the description disagree about ${name}`);
  return { server, site, asked, out, checks, heard, reads, writes, ukvi, academic, pte, home, easy, lower, base: `http://localhost:${server.address().port}/` };
}

/** How a learner says how it went, with the check of sounds in the app and without. */
export const saying = checks => (checks ? { good: 'Next', hard: 'Bring it back tomorrow', ask: 'You can go on, or see it again tomorrow.', none: 'Nothing from this round comes back tomorrow.' }
  : { good: /^(Close enough|Yes)$/, hard: 'Not yet', ask: 'You decide. “Not yet” brings it back tomorrow.', none: 'Nothing from this round needs to come back.' });

/** Notes each tap on the page, what a person would expect of it, and whether an entrance came. Taps close to the moment when a skip becomes a new start count as either. */
export const tapsNoted = () => {
  window.taps = []; let shown = 0, open = 0, fading = false;
  new MutationObserver(l => { for (const m of l) { for (const n of m.addedNodes) if (n.querySelector?.('.encore')) { shown = performance.now(); open = 0; fading = false; const t = window.taps.at(-1); if (t) t.plays++; } if (m.type === 'attributes' && m.target.classList.contains('encore')) { if (m.target.dataset.step === 'open') open ||= performance.now(); if (m.target.dataset.step === 'fade') fading = true; } } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-step'] });
  addEventListener('pointerdown', () => { const now = performance.now(), there = document.querySelector('.encore'), age = now - shown, at = open ? now - open : 0; window.taps.push({ plays: 0, there: !!there, age: Math.round(age), want: !there || fading ? 'play' : Math.abs(age - 400) < 60 || Math.abs(at - 1230) < 60 || Math.abs(at - 1480) < 60 ? 'either' : age < 400 ? 'none' : at > 1230 ? 'play' : 'skip' }); }, true);
};
/** What was expected and did not happen. */
export const tapFaults = taps => taps.map((t, i) => ({ i, ...t })).filter(t => t.plays > 1 || (t.want === 'play' && !t.plays) || (['none', 'skip'].includes(t.want) && t.plays));

/** Nothing scrolls sideways, and everything to tap is big enough. Links inside text are left out. */
export const layoutFaults = page => page.evaluate(() => [
  ...[...document.querySelectorAll('html, .session-body, dialog, .card')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => `overflow ${e.className || e.tagName} ${e.scrollWidth}>${e.clientWidth}`),
  ...[...document.querySelectorAll('button, a.btn, .nav a, .doors a, select, summary, .choice label, .checks label, input[type=text], input[type=date]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5 && !e.closest('.tapwords')); }).map(e => `small ${e.className}:${e.textContent.slice(0, 20)}`),
  ...[...document.querySelectorAll('.btn, .nav li a span, .seg button')].filter(e => e.getBoundingClientRect().width && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => `cut ${e.textContent.slice(0, 20)}`),
]);

/** Words that are broken in two because their place is too narrow, and full stops that stand alone below the gap they belong to. */
export const wordFaults = page => page.evaluate(() => {
  const faults = [], all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange(), boxes = (n, from, to) => { range.setStart(n, from); range.setEnd(n, to); return [...range.getClientRects()].filter(r => r.width); };
  for (let n; (n = all.nextNode());) {
    const e = n.parentElement; if (e.closest('.sr, .heads, script, style, svg, .entrance') || !e.checkVisibility()) continue;
    for (const w of n.data.matchAll(/[\p{L}\p{N}’']+/gu)) { const tops = boxes(n, w.index, w.index + w[0].length).map(r => r.top); if (Math.max(...tops) - Math.min(...tops) > 3) faults.push(`broken ${w[0]}`); }
    const [sign] = /^[.,;:!?)]+/.exec(n.data) ?? [], before = n.previousSibling?.classList?.contains('sr') ? n.previousSibling.previousSibling : n.previousSibling; if (!sign || before?.nodeType !== 1) continue;
    const [s] = boxes(n, 0, sign.length), b = [...before.getClientRects()].at(-1); if (s && b && (s.top + s.bottom) / 2 > b.bottom) faults.push(`alone ${sign} after ${before.textContent || before.tagName}`);
  }
  return faults;
});

/** Waits until an asynchronous question is answered with yes. Playwright's `waitForFunction` does not wait for one: a promise counts as a yes. */
export async function until(page, ask, arg, ms = 30000) {
  for (const end = Date.now() + ms; ;) { if (await page.evaluate(ask, arg)) return; if (Date.now() > end) throw new Error(`Waited in vain for ${ask}`); await page.waitForTimeout(100); }
}
