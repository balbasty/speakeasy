// Builds the site and serves it as Cloudflare Pages does: the headers from dist/_headers, /trial for trial.html (and so on), and 404.html.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headersFor } from '../scripts/headers.ts';

export const root = fileURLToPath(new URL('..', import.meta.url));
/** What a saved state holds for Grade 7. */
export const g7 = s => s?.exams['gese-7'] ?? { practices: [], topic: { title: '', points: [], at: 0 }, examDate: null, dateAt: 0 };
/** A state in which nothing has been done yet, with an exam chosen. */
export const blank = exam => ({ v: 5, createdAt: 1, updatedAt: 1, backupAt: null, resetAt: 0, exam, examAt: 1, exams: {}, settings: { palette: 'a', theme: 'system', text: 'normal', opening: 'short' }, general: [], tries: { forgotAt: 0, lists: [] } });
/** Written before a page loads, unless something is saved. */
export const prepare = (context, exam) => context.addInitScript(([key, s]) => { try { if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(s)); } catch { /* a page without storage */ } }, ['speakeasy:state', blank(exam)]);
export const option = name => { const at = process.argv.indexOf(name); return at < 0 ? null : process.argv[at + 1]; };
function playwright() {
  for (const load of [() => createRequire(join(root, 'x.js'))('playwright'), () => createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright')]) try { return load(); } catch { /* try the next place */ }
  throw new Error('Playwright was not found. Install it outside this project.');
}
/** A browser with a made-up microphone. It cannot look up any outside name, so nothing can reach a real site. */
export const launch = () => playwright().chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8' };
/** `--dist` uses a finished build. Otherwise one is made with the invented content of test/fixture. */
export function serve() {
  const ready = option('--dist'), out = join(root, ready ?? `dist-e2e/${process.pid}`);
  if (!ready) {
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'fixture', '--outDir', out, '--emptyOutDir'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } });
    process.on('exit', () => rmSync(out, { recursive: true, force: true }));
  }
  const rules = readFileSync(join(out, '_headers'), 'utf8'), site = { edition: 1, /** Changes a file on its way out, for tests with a stand-in. */ change: (_path, body) => body }, asked = [];
  // A later edition is the same app with its script under another name, as after a new release.
  const renamed = text => (site.edition === 1 ? text : text.replace(/assets\/index-([\w-]+)\.js/g, `assets/index-$1.e${site.edition}.js`).replace(/VERSION = '(\w+)'/, `VERSION = '$1e${site.edition}'`));
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)), sent = headersFor(rules, path), headers = site.headers?.(path, sent) ?? sent;
    asked.push(path);
    if (site.answer?.(path, req, res, headers)) return; // addresses that only a test has
    const to = { '/index.html': '/', '/trial.html': '/trial', '/trial/': '/trial', '/trial-examiner.html': '/trial-examiner', '/trial-chat.html': '/trial-chat', '/trial-check.html': '/trial-check', '/privacy.html': '/privacy', '/terms.html': '/terms' }[path];
    if (to) return res.writeHead(308, { ...headers, location: to }).end();
    const file = path === '/' ? '/index.html' : ['/trial', '/trial-examiner', '/trial-chat', '/trial-check', '/privacy', '/terms'].includes(path) ? `${path}.html` : path.replace(/\.e\d+\.js$/, '.js');
    try {
      if (path === '/_headers') throw new Error('not served');
      let body = readFileSync(join(out, file));
      if (file === '/index.html' || file.endsWith('.js')) body = renamed(String(body));
      body = site.swap?.(file, body) ?? body;
      body = site.edit?.(file, body) ?? body; // for tests of what happens when a file is broken
      res.writeHead(200, { 'cache-control': 'public, max-age=0, must-revalidate', ...headers, 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404, { ...headers, 'content-type': 'text/html; charset=utf-8' }).end(readFileSync(join(out, '404.html'))); }
  }).listen(0);
  /** Whether this build has the check of sounds. */
  const checks = readFileSync(join(out, 'sw.js'), 'utf8').includes('check/checker');
  if (checks !== readFileSync(join(out, 'privacy.html'), 'utf8').includes('Check my sounds')) throw new Error('The privacy notice and the stored files disagree about the check of sounds');
  return { server, site, asked, out, checks, base: `http://localhost:${server.address().port}/` };
}

/** How a learner says how it went, with the check of sounds in the app and without. */
export const saying = checks => (checks ? { good: 'Next', hard: 'Bring it back tomorrow', ask: 'You can go on, or see it again tomorrow.', none: 'Nothing from this round comes back tomorrow.' }
  : { good: /^(Close enough|Yes)$/, hard: 'Not yet', ask: 'You decide. “Not yet” brings it back tomorrow.', none: 'Nothing from this round needs to come back.' });

/** Nothing scrolls sideways, and everything to tap is big enough. Links inside text are left out. */
export const layoutFaults = page => page.evaluate(() => [
  ...[...document.querySelectorAll('html, .session-body, dialog, .card')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => `overflow ${e.className || e.tagName} ${e.scrollWidth}>${e.clientWidth}`),
  ...[...document.querySelectorAll('button, a.btn, .nav a, .doors a, select, summary, .choice label, .checks label, input[type=text], input[type=date]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5); }).map(e => `small ${e.className}:${e.textContent.slice(0, 20)}`),
  ...[...document.querySelectorAll('.btn, .nav li a span, .seg button')].filter(e => e.getBoundingClientRect().width && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => `cut ${e.textContent.slice(0, 20)}`),
]);
